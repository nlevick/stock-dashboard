export type StockApiErrorCode =
  | 'RATE_LIMITED'
  | 'ACCESS_RESTRICTED'
  | 'INVALID_SYMBOL'
  | 'NETWORK_ERROR'
  | 'PARSE_ERROR'
  | 'HTTP_ERROR';

export class StockApiError extends Error {
  readonly code: StockApiErrorCode;

  constructor(code: StockApiErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'StockApiError';
  }
}

export interface ApiError {
  code: StockApiErrorCode;
  message: string;
}
