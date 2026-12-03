import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';

import { instruments } from '../src/data/instruments.ts';
import { parseStockData } from '../src/services/parseStockData.ts';
import {
  ALPHA_VANTAGE_URL,
  OBSERVATION_LIMIT,
  REQUEST_SPACING_MS,
  STOCK_SERIES,
} from '../src/services/stockSeries.ts';
import type { StockInterval } from '../src/types/stock.ts';

type ResponseKey = (typeof STOCK_SERIES)[StockInterval]['responseKey'];
type ProviderPayload = {
  'Meta Data'?: { '2. Symbol'?: string };
} & Partial<Record<ResponseKey, Record<string, Record<string, string>>>>;

async function downloadSnapshot(
  directory: string,
  symbol: string,
  interval: StockInterval,
  apiKey: string
) {
  const filename = `${symbol}-${interval}.json`;
  const path = join(directory, filename);
  const { endpoint, responseKey } = STOCK_SERIES[interval];
  const bundled: ProviderPayload = JSON.parse(await readFile(path, 'utf8'));
  const baseline = parseStockData(bundled[responseKey]);
  const baselineDate = baseline[baseline.length - 1]?.date;

  const url = new URL(ALPHA_VANTAGE_URL);
  url.searchParams.set('function', endpoint);
  url.searchParams.set('symbol', symbol);
  url.searchParams.set('apikey', apiKey);
  if (interval === 'daily') url.searchParams.set('outputsize', 'compact');

  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  }).catch(() => {
    throw new Error(`Alpha Vantage request failed for ${filename}.`);
  });
  if (!response.ok) {
    throw new Error(
      `Alpha Vantage returned HTTP ${response.status} for ${filename}.`
    );
  }

  const payload: ProviderPayload | null = await response
    .json()
    .catch(() => null);
  const series = payload?.[responseKey];
  if (!series || payload?.['Meta Data']?.['2. Symbol'] !== symbol) {
    throw new Error(
      `Alpha Vantage returned no ${interval} series for ${symbol}. Check API access and quota.`
    );
  }
  let observations: ReturnType<typeof parseStockData>;
  try {
    observations = parseStockData(series).slice(-OBSERVATION_LIMIT);
  } catch {
    throw new Error(
      `Alpha Vantage returned invalid price records for ${filename}.`
    );
  }
  const newest = observations[observations.length - 1]?.date;
  if (
    observations.length < baseline.length ||
    !newest ||
    (baselineDate && newest < baselineDate)
  ) {
    throw new Error(
      `Alpha Vantage returned incomplete or older history for ${filename}.`
    );
  }

  const prices = Object.fromEntries(
    observations.map(({ date }) => {
      const row = series[date];
      return [
        date,
        {
          '1. open': row['1. open'],
          '2. high': row['2. high'],
          '3. low': row['3. low'],
          '4. close': row['4. close'],
          '5. volume': row['5. volume'],
        },
      ];
    })
  );
  return {
    path,
    newest,
    contents: `${JSON.stringify({ [responseKey]: prices }, null, 2)}\n`,
  };
}

async function refreshHistory() {
  const directory = process.argv[2];
  if (!directory) throw new Error('Provide the history snapshot directory.');
  const apiKey = process.env.ALPHA_VANTAGE_API_KEY?.trim();
  if (!apiKey) throw new Error('Set ALPHA_VANTAGE_API_KEY to refresh history.');

  const snapshots = [];
  for (const { symbol } of instruments) {
    for (const interval of ['daily', 'weekly'] as const) {
      if (snapshots.length) await delay(REQUEST_SPACING_MS);
      snapshots.push(
        await downloadSnapshot(directory, symbol, interval, apiKey)
      );
    }
  }

  // Keep the build snapshots intact until every response has passed validation.
  for (const { path, contents, newest } of snapshots) {
    await writeFile(path, contents);
    console.log(`${path} through ${newest}`);
  }
}

try {
  await refreshHistory();
} catch (error) {
  console.error(
    error instanceof Error ? error.message : 'History refresh failed.'
  );
  process.exitCode = 1;
}
