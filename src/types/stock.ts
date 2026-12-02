export type StockInterval = 'daily' | 'weekly';
export type ChartSource = StockInterval | 'live';

export interface StockDataPoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockData {
  symbol: string;
  data: StockDataPoint[];
}
