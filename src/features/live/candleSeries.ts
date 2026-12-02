import type { Tick } from './tickReplay';

export const CANDLE_LIMIT = 250;
export const CANDLE_DURATION_MS = 1_000;

export interface Candle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface CandleSnapshot {
  readonly closed: readonly Readonly<Candle>[];
  readonly open: Readonly<Candle> | undefined;
}

export function createCandleSeries(initial: readonly Readonly<Candle>[] = []) {
  let closed = initial.slice(-CANDLE_LIMIT);
  let open: Candle | undefined;

  return {
    accept({ timestamp, priceCents, size }: Tick) {
      const start =
        Math.floor(timestamp / CANDLE_DURATION_MS) * CANDLE_DURATION_MS;
      if (open?.timestamp === start) {
        open.high = Math.max(open.high, priceCents);
        open.low = Math.min(open.low, priceCents);
        open.close = priceCents;
        open.volume += size;
        return;
      }

      if (open) closed = [...closed, open];
      if (closed.length === CANDLE_LIMIT) closed = closed.slice(1);
      open = {
        timestamp: start,
        open: priceCents,
        high: priceCents,
        low: priceCents,
        close: priceCents,
        volume: size,
      };
    },
    snapshot(): CandleSnapshot {
      return { closed, open: open && { ...open } };
    },
  };
}
