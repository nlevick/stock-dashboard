import { getCache, setCache } from '@/services/cache';
import { isStockDataPoint, parseStockData } from '@/services/parseStockData';
import {
  ALPHA_VANTAGE_URL,
  OBSERVATION_LIMIT,
  REQUEST_SPACING_MS,
  STOCK_SERIES,
} from '@/services/stockSeries';
import { StockApiError } from '@/types/error';
import type { StockData, StockInterval } from '@/types/stock';

let nextRequestAt = 0;

async function fetchStockSnapshot(
  directory: string,
  symbol: string,
  interval: StockInterval,
  signal?: AbortSignal
): Promise<StockData> {
  const { responseKey } = STOCK_SERIES[interval];
  const url = `${import.meta.env.BASE_URL}${directory}/${encodeURIComponent(symbol)}-${interval}.json`;
  const snapshot = await fetchStockJson(url, signal);
  const data = parseStockData(
    isRecord(snapshot) ? snapshot[responseKey] : undefined
  ).slice(-OBSERVATION_LIMIT);
  if (data.length === 0) {
    throw new StockApiError('PARSE_ERROR', 'Historical snapshot is empty');
  }
  return { symbol, data };
}

export function fetchReplaySnapshot(
  symbol: string,
  _interval: StockInterval,
  signal?: AbortSignal
): Promise<StockData> {
  return fetchStockSnapshot('data/replay', symbol, 'daily', signal);
}

export const fetchStockData = async (
  symbol: string,
  interval: StockInterval = 'daily',
  signal?: AbortSignal
): Promise<StockData> => {
  if (import.meta.env.PROD)
    return fetchStockSnapshot('data', symbol, interval, signal);

  const { endpoint, responseKey } = STOCK_SERIES[interval];
  const date = new Date().toISOString().slice(0, 10);
  const cacheKey =
    interval === 'daily'
      ? `${symbol}-${date}`
      : `${symbol}-${interval}-${date}`;
  const cached = getCache(
    cacheKey,
    (value): value is StockData =>
      isRecord(value) &&
      value.symbol === symbol &&
      Array.isArray(value.data) &&
      value.data.length > 0 &&
      value.data.every(isStockDataPoint) &&
      value.data.every(
        (point, index, points) =>
          index === 0 || points[index - 1].date < point.date
      )
  );
  if (cached) return { ...cached, data: cached.data.slice(-OBSERVATION_LIMIT) };

  const params = new URLSearchParams({
    function: endpoint,
    symbol,
    apikey: import.meta.env.VITE_ALPHA_VANTAGE_KEY ?? 'demo',
  });
  if (interval === 'daily') params.set('outputsize', 'compact');

  // A cold ticker can need both its daily quote and its weekly history.
  let wait = nextRequestAt - performance.now();
  while (wait > 0 && !signal?.aborted) {
    await new Promise((resolve) => setTimeout(resolve, wait));
    wait = nextRequestAt - performance.now();
  }
  signal?.throwIfAborted();
  nextRequestAt = performance.now() + REQUEST_SPACING_MS;
  const json = await fetchStockJson(`${ALPHA_VANTAGE_URL}?${params}`, signal);

  if (!isRecord(json)) {
    throw new StockApiError('PARSE_ERROR', 'Unexpected API response shape');
  }

  if (typeof json['Error Message'] === 'string') {
    throw new StockApiError('INVALID_SYMBOL', `Unknown symbol: ${symbol}`);
  }

  const providerMessage = json['Information'] ?? json['Note'];
  if (typeof providerMessage === 'string') {
    if (/per second|burst|spread out/i.test(providerMessage)) {
      throw new StockApiError(
        'RATE_LIMITED',
        'Requests are too close together. Wait a moment and retry.'
      );
    }
    if (
      /per day|daily.{0,20}(?:limit|quota)|(?:rate|frequency|quota) limit/i.test(
        providerMessage
      )
    ) {
      throw new StockApiError(
        'RATE_LIMITED',
        'Daily API limit reached. Retry after the quota resets or use your own key.'
      );
    }
    throw new StockApiError(
      'ACCESS_RESTRICTED',
      `Alpha Vantage did not return data for this key. Check your API key and access to ${interval} data.`
    );
  }

  const data = parseStockData(json[responseKey]).slice(-OBSERVATION_LIMIT);
  const result: StockData = { symbol, data };
  if (data.length && !signal?.aborted) setCache(cacheKey, result);
  return result;
};

async function fetchStockJson(
  url: string,
  signal?: AbortSignal
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new StockApiError('NETWORK_ERROR', 'Network request failed');
  }

  if (!response.ok) {
    throw new StockApiError(
      'HTTP_ERROR',
      `HTTP ${response.status}: ${response.statusText}`
    );
  }

  try {
    return await response.json();
  } catch {
    throw new StockApiError('PARSE_ERROR', 'Failed to parse API response');
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
