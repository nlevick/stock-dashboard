import { expect, it, vi } from 'vitest';

import { createCandlePublisher } from './candlePublisher';
import type { CandleSnapshot } from './candleSeries';
import { createTickTrace } from './tickReplay';

it('publishes by tick or frame and waits for the last frame before completing with identical OHLCV', () => {
  const pending = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  const scheduler = {
    request(callback: FrameRequestCallback) {
      frameId += 1;
      pending.set(frameId, callback);
      return frameId;
    },
    cancel: (frame: number) => pending.delete(frame),
  };
  function paint() {
    expect(pending.size).toBe(1);
    const [[frame, callback]] = pending;
    pending.delete(frame);
    callback(frame * 16);
  }

  const perTick = vi.fn<(snapshot: CandleSnapshot) => void>();
  const perFrame = vi.fn<(snapshot: CandleSnapshot) => void>();
  const tickPublisher = createCandlePublisher('tick', [], perTick, scheduler);
  const framePublisher = createCandlePublisher(
    'frame',
    [],
    perFrame,
    scheduler
  );
  const trace = createTickTrace(3_302, 9, 3);
  trace.forEach((tick, index) => {
    tickPublisher.accept(tick);
    framePublisher.accept(tick);
    if (index === 4) paint();
  });

  const tickDone = vi.fn();
  const frameDone = vi.fn(() => expect(perFrame).toHaveBeenCalledTimes(2));
  tickPublisher.finish(tickDone);
  framePublisher.finish(frameDone);
  expect(tickDone).toHaveBeenCalledOnce();
  expect(frameDone).not.toHaveBeenCalled();
  expect(perTick).toHaveBeenCalledTimes(trace.length);
  expect(perFrame).toHaveBeenCalledOnce();
  paint();
  expect(frameDone).toHaveBeenCalledOnce();
  expect(perFrame.mock.lastCall).toEqual(perTick.mock.lastCall);
  expect(perFrame.mock.lastCall?.[0].closed).toHaveLength(2);
  expect(perFrame.mock.lastCall?.[0].open).toMatchObject({
    timestamp: 2_000,
    close: trace[8].priceCents,
    volume: trace.slice(6).reduce((sum, tick) => sum + tick.size, 0),
  });
});
