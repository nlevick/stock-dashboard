import type { Candle } from './candleSeries';

export interface ReplayResult extends ReplayMetrics {
  expectedCandles: number;
  candles: readonly Readonly<Candle>[];
}

interface ReplayMetrics {
  elapsedMs: number;
  ticks: number;
  expectedTicks: number;
  publishes: number;
  commits: number;
  ticksPerSecond: number | null;
  publishesPerSecond: number | null;
  latencySamples: number;
  p95TickToChartMs: number | null;
  frameSamples: number;
  p95FrameIntervalMs: number | null;
  frameGapsOver33Ms: number | null;
  maxDeliveryLagMs: number | null;
}

const LONG_FRAME_MS = 33;

function p95(values: number[] | Float64Array): number | null {
  const index = Math.ceil(0.95 * values.length) - 1;
  values.sort((left, right) => left - right);
  return values[index] ?? null;
}

export function measureReplay(expectedTicks: number) {
  const startedAt = performance.now();
  const gaps: number[] = [];
  // Replace each receipt timestamp with its latency at the first chart commit that includes it.
  const tickTimings = new Float64Array(expectedTicks);
  let ticks = 0;
  let publishes = 0;
  let commits = 0;
  let committedTicks = 0;
  let lastCommitAt: number | undefined;
  let maxDeliveryLagMs: number | null = null;
  let previousFrame: number | undefined;
  let frame: number | undefined = requestAnimationFrame(sample);

  function sample(timestamp: number) {
    if (frame === undefined) return;
    if (timestamp >= startedAt) {
      if (previousFrame !== undefined) gaps.push(timestamp - previousFrame);
      previousFrame = timestamp;
    }
    frame = requestAnimationFrame(sample);
  }

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }

  return {
    recordTick(deliveredAt: number, lagMs: number) {
      tickTimings[ticks] = deliveredAt;
      ticks += 1;
      maxDeliveryLagMs = Math.max(maxDeliveryLagMs ?? 0, lagMs);
    },
    recordPublish() {
      publishes += 1;
    },
    recordChartCommit(throughTick: number) {
      if (throughTick <= committedTicks) return;
      commits += 1;
      const committedAt = performance.now();
      for (; committedTicks < throughTick; committedTicks++) {
        tickTimings[committedTicks] = committedAt - tickTimings[committedTicks];
      }
      lastCommitAt = committedAt;
    },
    get commits() {
      return commits;
    },
    get publishes() {
      return publishes;
    },
    get committedTicks() {
      return committedTicks;
    },
    stop,
    finish(): ReplayMetrics {
      const elapsedMs = (lastCommitAt ?? performance.now()) - startedAt;
      stop();
      const frameSamples = gaps.length;
      return {
        elapsedMs,
        ticks,
        expectedTicks,
        publishes,
        commits,
        ticksPerSecond: elapsedMs > 0 ? (ticks * 1_000) / elapsedMs : null,
        publishesPerSecond:
          elapsedMs > 0 ? (publishes * 1_000) / elapsedMs : null,
        latencySamples: committedTicks,
        p95TickToChartMs: p95(tickTimings.subarray(0, committedTicks)),
        frameSamples,
        p95FrameIntervalMs: p95(gaps),
        frameGapsOver33Ms: frameSamples
          ? gaps.filter((gap) => gap > LONG_FRAME_MS).length / frameSamples
          : null,
        maxDeliveryLagMs,
      };
    },
  };
}
