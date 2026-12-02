import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createTickTrace, replayTicks } from './tickReplay';

const messages: (() => void)[] = [];
const close = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] });
  messages.length = 0;
  close.mockClear();
  vi.stubGlobal(
    'MessageChannel',
    class {
      port1 = { onmessage: () => {}, close };
      port2 = {
        postMessage: () => messages.push(() => this.port1.onmessage()),
        close,
      };
    }
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function deliverMessage() {
  const message = messages.shift();
  expect(message).toBeDefined();
  message?.();
}

it('generates a repeatable event-time trace in integer cents and shares from the starting close', () => {
  const trace = createTickTrace(68_981, 2_001, 2_000, 42);
  expect(JSON.stringify(trace)).toBe(
    JSON.stringify(createTickTrace(68_981, 2_001, 2_000, 42))
  );
  expect(trace.map((tick) => tick.timestamp)).toEqual(
    Array.from({ length: 2_001 }, (_, index) => index / 2)
  );
  expect(
    trace.every(
      ({ priceCents, size }) =>
        Number.isInteger(priceCents) &&
        priceCents > 0 &&
        Number.isInteger(size) &&
        size > 0
    )
  ).toBe(true);
  expect(
    new Set(trace.map(({ priceCents }) => priceCents)).size
  ).toBeGreaterThan(1);
  expect(new Set(trace.map(({ size }) => size)).size).toBeGreaterThan(1);
  expect(trace[0].priceCents).toBe(68_981);
  expect(createTickTrace(3_302, 1, 2_000, 42)[0].priceCents).toBe(3_302);
});

it('paces at most one trade per message and cancels pending delivery and wake-ups', () => {
  const trace = createTickTrace(100, 4, 100);
  const onTick = vi.fn();
  const onComplete = vi.fn();
  const replay = replayTicks(trace, onTick, onComplete);

  expect(onTick).not.toHaveBeenCalled();
  expect(messages).toHaveLength(1);
  deliverMessage();
  expect(onTick.mock.calls).toEqual([[trace[0], 0, 0]]);
  deliverMessage();
  vi.advanceTimersByTime(9);
  expect(messages).toHaveLength(0);
  vi.advanceTimersByTime(1);
  deliverMessage();
  expect(onTick.mock.calls[1]).toEqual([trace[1], 10, 0]);
  expect(onTick).toHaveBeenCalledTimes(2);

  replay.cancel();
  deliverMessage();
  expect(onTick).toHaveBeenCalledTimes(2);
  expect(onComplete).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledTimes(2);

  const waiting = replayTicks(trace, onTick, onComplete);
  deliverMessage();
  deliverMessage();
  expect(vi.getTimerCount()).toBe(1);
  waiting.cancel();
  expect(vi.getTimerCount()).toBe(0);
  vi.advanceTimersByTime(100);
  expect(messages).toHaveLength(0);
});

it('replays the same next trade after a pause and shifts the pacing by the paused interval', () => {
  const trace = createTickTrace(100, 3, 100);
  const accepted: typeof trace = [];
  const delivered: number[] = [];
  const onComplete = vi.fn();
  const replay = replayTicks(
    trace,
    (tick, now) => {
      accepted.push(tick);
      delivered.push(now);
    },
    onComplete
  );

  deliverMessage();
  vi.advanceTimersByTime(4);
  replay.pause();
  vi.advanceTimersByTime(200);
  deliverMessage();
  expect(accepted).toEqual(trace.slice(0, 1));

  replay.resume();
  deliverMessage();
  vi.advanceTimersByTime(5);
  expect(messages).toHaveLength(0);
  vi.advanceTimersByTime(1);
  deliverMessage();
  expect(accepted).toEqual(trace.slice(0, 2));

  deliverMessage();
  vi.advanceTimersByTime(10);
  deliverMessage();
  expect(accepted).toEqual(trace);
  expect(delivered).toEqual([0, 210, 220]);
  expect(onComplete).toHaveBeenCalledOnce();
  expect(messages).toHaveLength(0);
});
