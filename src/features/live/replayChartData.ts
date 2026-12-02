import type { StockDataPoint } from '@/types/stock';

import {
  CANDLE_DURATION_MS,
  CANDLE_LIMIT,
  createCandleSeries,
  type Candle,
} from './candleSeries';
import { createTickTrace, REPLAY_TICKS_PER_SECOND } from './tickReplay';

const PRELUDE_TICKS_PER_SECOND = 8;
const PRELUDE_DURATION_MS = CANDLE_LIMIT * CANDLE_DURATION_MS;

export function prepareReplay(closeCents: number) {
  const trace = createTickTrace(closeCents);
  const prelude = createTickTrace(
    closeCents,
    CANDLE_LIMIT * PRELUDE_TICKS_PER_SECOND,
    PRELUDE_TICKS_PER_SECOND
  ).reverse();
  const series = createCandleSeries();
  prelude.forEach((tick, index) => {
    series.accept({
      ...tick,
      timestamp:
        (index * CANDLE_DURATION_MS) / PRELUDE_TICKS_PER_SECOND -
        PRELUDE_DURATION_MS,
      size: tick.size * (REPLAY_TICKS_PER_SECOND / PRELUDE_TICKS_PER_SECOND),
    });
  });
  const { closed, open } = series.snapshot();
  return { trace, initial: open ? [...closed, open] : closed };
}

export function toObservation(candle: Readonly<Candle>): StockDataPoint {
  return {
    date: new Date(candle.timestamp).toISOString(),
    open: candle.open / 100,
    high: candle.high / 100,
    low: candle.low / 100,
    close: candle.close / 100,
    volume: candle.volume,
  };
}
