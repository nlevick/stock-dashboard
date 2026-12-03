/// <reference types="node" />

import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';

import { instruments } from '@/data/instruments';
import { fetchReplaySnapshot, fetchStockData } from '@/services/stockApi';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('requests and parses daily data for each curated ETF', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async () =>
    Response.json({
      'Time Series (Daily)': {
        '2025-03-12': {
          '1. open': '12',
          '2. high': '15',
          '3. low': '11',
          '4. close': '14',
          '5. volume': '20',
        },
      },
    })
  );
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => undefined,
  });

  expect(instruments.map(({ symbol }) => symbol)).toEqual(['SPY', 'IBIT']);
  for (const { symbol } of instruments) {
    await expect(fetchStockData(symbol)).resolves.toEqual({
      symbol,
      data: [
        {
          date: '2025-03-12',
          open: 12,
          high: 15,
          low: 11,
          close: 14,
          volume: 20,
        },
      ],
    });
  }

  expect(
    fetch.mock.calls.map(([request]) => {
      const url = new URL(String(request));
      return [url.searchParams.get('function'), url.searchParams.get('symbol')];
    })
  ).toEqual([
    ['TIME_SERIES_DAILY', 'SPY'],
    ['TIME_SERIES_DAILY', 'IBIT'],
  ]);
});

it('loads a production snapshot from the Pages base path', async () => {
  vi.stubEnv('PROD', true);
  vi.stubEnv('BASE_URL', '/stock-dashboard/');
  const signal = new AbortController().signal;
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
    Response.json({
      'Weekly Time Series': {
        '2026-11-20': {
          '1. open': '12',
          '2. high': '15',
          '3. low': '11',
          '4. close': '14',
          '5. volume': '20',
        },
      },
    })
  );
  vi.stubGlobal('fetch', fetch);

  await expect(fetchStockData('IBIT', 'weekly', signal)).resolves.toEqual({
    symbol: 'IBIT',
    data: [
      {
        date: '2026-11-20',
        open: 12,
        high: 15,
        low: 11,
        close: 14,
        volume: 20,
      },
    ],
  });
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    '/stock-dashboard/data/IBIT-weekly.json',
    { signal }
  );
});

it('uses the fixed replay close for either ticker from the Pages base path without a key', async () => {
  vi.stubEnv('PROD', false);
  vi.stubEnv('BASE_URL', '/stock-dashboard/');
  vi.stubEnv('VITE_ALPHA_VANTAGE_KEY', undefined);
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockImplementation(async (url) => {
      const filename = String(url).split('/').pop();
      return new Response(
        readFileSync(
          new URL(`../../public/data/replay/${filename}`, import.meta.url),
          'utf8'
        )
      );
    });
  vi.stubGlobal('fetch', fetch);

  for (const [symbol, close] of [
    ['SPY', 689.81],
    ['IBIT', 33.02],
  ] as const) {
    const signal = new AbortController().signal;
    const snapshot = await fetchReplaySnapshot(symbol, 'daily', signal);
    expect(snapshot.symbol).toBe(symbol);
    expect(snapshot.data[snapshot.data.length - 1]).toMatchObject({
      date: '2026-11-20',
      close,
    });
    expect(fetch).toHaveBeenLastCalledWith(
      `/stock-dashboard/data/replay/${symbol}-daily.json`,
      { signal }
    );
  }
  expect(fetch).toHaveBeenCalledTimes(2);
});
