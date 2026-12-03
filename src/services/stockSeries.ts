export const ALPHA_VANTAGE_URL = 'https://www.alphavantage.co/query';
export const OBSERVATION_LIMIT = 100;
export const REQUEST_SPACING_MS = 1_050;

export const STOCK_SERIES = {
  daily: { endpoint: 'TIME_SERIES_DAILY', responseKey: 'Time Series (Daily)' },
  weekly: { endpoint: 'TIME_SERIES_WEEKLY', responseKey: 'Weekly Time Series' },
} as const;
