import { afterEach, expect, it, vi } from 'vitest';

import { measureReplay } from './replayMetrics';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('measures every tick through its first chart commit and tracks frame gaps independently', () => {
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  });
  vi.stubGlobal('cancelAnimationFrame', (frame: number) =>
    frames.delete(frame)
  );
  const now = vi.spyOn(performance, 'now').mockReturnValue(100);
  const metrics = measureReplay(75);

  let timestamp = 110;
  const gaps = [80, 33, ...Array<number>(17).fill(16), 42];
  for (const gap of [0, ...gaps]) {
    timestamp += gap;
    const [[frame, callback]] = frames;
    frames.delete(frame);
    callback(timestamp);
  }
  for (let index = 0; index < 60; index++)
    metrics.recordTick(501 + index, index / 10);
  for (let index = 0; index < 15; index++) metrics.recordPublish();

  now.mockReturnValue(580);
  metrics.recordChartCommit(20);
  now.mockReturnValue(600);
  metrics.recordChartCommit(60);
  now.mockReturnValue(900);
  metrics.recordChartCommit(60);
  metrics.recordChartCommit(30);
  expect(metrics.commits).toBe(2);
  expect(metrics.finish()).toEqual({
    elapsedMs: 500,
    ticks: 60,
    expectedTicks: 75,
    publishes: 15,
    commits: 2,
    ticksPerSecond: 120,
    publishesPerSecond: 30,
    latencySamples: 60,
    p95TickToChartMs: 78,
    frameSamples: 20,
    p95FrameIntervalMs: 42,
    frameGapsOver33Ms: 0.1,
    maxDeliveryLagMs: 5.9,
  });
  expect(frames.size).toBe(0);

  expect(measureReplay(0).finish()).toMatchObject({
    ticksPerSecond: null,
    publishesPerSecond: null,
    latencySamples: 0,
    p95TickToChartMs: null,
    p95FrameIntervalMs: null,
    frameGapsOver33Ms: null,
  });
  expect(frames.size).toBe(0);
});
