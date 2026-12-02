export interface Tick {
  readonly timestamp: number;
  readonly priceCents: number;
  readonly size: number;
}

export const REPLAY_TICK_COUNT = 12_000;
export const REPLAY_TICKS_PER_SECOND = 2_000;
const REPLAY_SEED = 0x773459ab;

export function createTickTrace(
  closeCents: number,
  count = REPLAY_TICK_COUNT,
  ticksPerSecond = REPLAY_TICKS_PER_SECOND,
  seed = REPLAY_SEED
): Tick[] {
  // A 32-bit linear congruential generator keeps the replay seed portable.
  let state = seed >>> 0;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  }

  let priceCents = closeCents;
  const maxStep = Math.max(1, Math.round(closeCents * 0.00005));
  return Array.from({ length: count }, (_, index) => {
    if (index > 0) {
      const step = Math.floor(random() * (2 * maxStep + 1)) - maxStep;
      priceCents = Math.max(1, priceCents + step);
    }
    return {
      timestamp: (index * 1_000) / ticksPerSecond,
      priceCents,
      size: 1 + Math.floor(random() * 199),
    };
  });
}

export function replayTicks(
  trace: readonly Tick[],
  onTick: (tick: Tick, deliveredAt: number, lagMs: number) => void,
  onComplete: () => void
) {
  const channel = new MessageChannel();
  let origin = performance.now();
  let next = 0;
  let pausedAt: number | undefined;
  let wake: ReturnType<typeof setTimeout> | undefined;
  let queued = false;
  let closed = false;

  function queueDelivery() {
    if (closed || pausedAt !== undefined || queued || wake !== undefined)
      return;
    queued = true;
    channel.port2.postMessage(null);
  }

  function cancelWake() {
    clearTimeout(wake);
    wake = undefined;
  }

  function cancel() {
    if (closed) return;
    closed = true;
    cancelWake();
    channel.port1.close();
    channel.port2.close();
  }

  channel.port1.onmessage = () => {
    queued = false;
    if (closed || pausedAt !== undefined) return;
    const tick = trace[next];
    const deliveredAt = performance.now();
    const lagMs = tick ? deliveredAt - origin - tick.timestamp : 0;
    if (lagMs < 0) {
      wake = setTimeout(() => {
        wake = undefined;
        queueDelivery();
      }, Math.ceil(-lagMs));
      return;
    }

    if (tick) {
      next += 1;
      onTick(tick, deliveredAt, lagMs);
    }
    if (closed) return;
    if (next === trace.length) {
      cancel();
      onComplete();
    } else {
      queueDelivery();
    }
  };

  queueDelivery();
  return {
    cancel,
    pause() {
      if (closed || pausedAt !== undefined) return;
      pausedAt = performance.now();
      cancelWake();
    },
    resume() {
      if (closed || pausedAt === undefined) return;
      origin += performance.now() - pausedAt;
      pausedAt = undefined;
      queueDelivery();
    },
  };
}
