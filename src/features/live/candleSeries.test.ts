import { expect, it } from 'vitest';

import { candlesMatch, CANDLE_LIMIT, createCandleSeries } from './candleSeries';

it('aggregates OHLCV in inclusive-start, exclusive-end event-time buckets', () => {
  const series = createCandleSeries();
  const trades = [
    [50, 12, 1],
    [900, 15, 2],
    [999.5, 10, 3],
    [1_000, 20, 4],
    [1_250, 19, 5],
    [2_000, 22, 6],
    [2_999, 25, 7],
  ];
  for (const [timestamp, priceCents, size] of trades) {
    series.accept({ timestamp, priceCents, size });
  }

  expect(series.snapshot()).toEqual({
    closed: [
      { timestamp: 0, open: 12, high: 15, low: 10, close: 10, volume: 6 },
      { timestamp: 1_000, open: 20, high: 20, low: 19, close: 19, volume: 9 },
    ],
    open: {
      timestamp: 2_000,
      open: 22,
      high: 25,
      low: 22,
      close: 25,
      volume: 13,
    },
  });
});

it('retains closed candle identity, isolates published snapshots and evicts the oldest candle at cap', () => {
  const series = createCandleSeries();
  const lastStart = (CANDLE_LIMIT - 1) * 1_000;
  for (let index = 0; index < CANDLE_LIMIT; index++) {
    series.accept({
      timestamp: index * 1_000,
      priceCents: 10 + index,
      size: 1,
    });
  }
  const snapshot = series.snapshot();
  series.accept({ timestamp: lastStart + 100, priceCents: 99, size: 1 });

  expect(series.snapshot().closed).toBe(snapshot.closed);
  expect(snapshot.open).toMatchObject({
    close: 10 + CANDLE_LIMIT - 1,
    volume: 1,
  });

  series.accept({ timestamp: lastStart + 1_000, priceCents: 5, size: 1 });
  const rolled = series.snapshot();
  expect(rolled.closed).toHaveLength(CANDLE_LIMIT - 1);
  expect(rolled.closed[0]).toBe(snapshot.closed[1]);
  expect(rolled.closed[0]).toMatchObject({
    timestamp: 1_000,
    close: 11,
    volume: 1,
  });
  expect(rolled.closed[rolled.closed.length - 1]).toMatchObject({
    timestamp: lastStart,
    close: 99,
    volume: 2,
  });
  expect(rolled.open?.timestamp).toBe(lastStart + 1_000);
});

it('checks every replay candle and every field before reporting a match', () => {
  const candle = {
    timestamp: 0,
    open: 12,
    high: 16,
    low: 10,
    close: 14,
    volume: 72,
  };
  const last = { ...candle, timestamp: 1000 };
  expect(candlesMatch([], [])).toBe(false);
  expect(candlesMatch([candle], [candle, last])).toBe(false);
  expect(candlesMatch([candle, last], [{ ...candle }, { ...last }])).toBe(true);
  for (const key of Object.keys(candle)) {
    expect(candlesMatch([candle, last], [{ ...candle, [key]: 99 }, last])).toBe(
      false
    );
  }
});
