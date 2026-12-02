import {
  createCandleSeries,
  type Candle,
  type CandleSnapshot,
} from './candleSeries';
import type { Tick } from './tickReplay';

export type PublishMode = 'tick' | 'frame';

export function createCandlePublisher(
  mode: PublishMode,
  initial: readonly Readonly<Candle>[],
  onPublish: (snapshot: CandleSnapshot) => void,
  scheduler = {
    request: (callback: FrameRequestCallback) =>
      requestAnimationFrame(callback),
    cancel: (frame: number) => cancelAnimationFrame(frame),
  }
) {
  const series = createCandleSeries(initial);
  let pending: ReturnType<typeof scheduler.request> | undefined;
  let complete: (() => void) | undefined;
  let finished = false;

  function publish() {
    pending = undefined;
    if (finished) return;
    onPublish(series.snapshot());
    complete?.();
    complete = undefined;
  }

  return {
    accept(tick: Tick) {
      if (finished || complete) return;
      series.accept(tick);
      if (mode === 'tick') publish();
      else if (pending === undefined) pending = scheduler.request(publish);
    },
    finish(onComplete: () => void) {
      if (finished || complete) return;
      const finish = () => {
        finished = true;
        onComplete();
      };
      if (pending === undefined) finish();
      else complete = finish;
    },
    cancel() {
      finished = true;
      complete = undefined;
      if (pending !== undefined) scheduler.cancel(pending);
      pending = undefined;
    },
  };
}
