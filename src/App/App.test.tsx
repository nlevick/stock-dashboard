// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { fetchReplaySnapshot, fetchStockData } from '@/services/stockApi';
import type { StockData } from '@/types/stock';

import App from './App';

vi.mock('@/services/stockApi', () => ({
  fetchStockData: vi.fn(),
  fetchReplaySnapshot: vi.fn(),
}));

const originalUrl = window.location.href;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', originalUrl);
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('replaces the ticker data in place and keeps the quote fixed during chart inspection', async () => {
  const spy: StockData = {
    symbol: 'SPY',
    data: [
      {
        date: '2025-03-11',
        open: 19,
        low: 18,
        high: 21,
        close: 20,
        volume: 5000,
      },
      {
        date: '2025-03-12',
        open: 20,
        low: 19,
        high: 23,
        close: 22,
        volume: 8000,
      },
    ],
  };
  const ibit: StockData = {
    symbol: 'IBIT',
    data: [
      {
        date: '2025-03-12',
        open: 42,
        low: 39,
        high: 43,
        close: 40,
        volume: 9000,
      },
      {
        date: '2025-03-13',
        open: 41,
        low: 37,
        high: 42,
        close: 38,
        volume: 15000,
      },
    ],
  };
  let resolveIbit!: (data: StockData) => void;
  const ibitRequest = new Promise<StockData>((resolve) => {
    resolveIbit = resolve;
  });
  vi.mocked(fetchStockData).mockImplementation((symbol) =>
    symbol === 'SPY' ? Promise.resolve(spy) : ibitRequest
  );

  render(<App />);
  await screen.findByRole('group', { name: 'Latest close' });
  const expectQuote = (
    price: string,
    change: string,
    date: string,
    stats: string[]
  ) => {
    const quote = within(screen.getByRole('group', { name: 'Latest close' }));
    for (const text of [price, change, date]) {
      expect(quote.getByText(text)).toBeTruthy();
    }
    const summary = within(quote.getByLabelText('Daily statistics'));
    expect(
      summary.getAllByRole('definition').map((item) => item.textContent)
    ).toEqual([...stats, date]);
  };
  expect(
    screen.getByRole('heading', { name: 'Daily statistics' })
  ).toBeTruthy();
  expectQuote('$22.00', '+$2.00 (+10.00%)', 'Mar 12, 2025', [
    '$20.00',
    '$19.00 – $23.00',
    '8,000',
  ]);

  const chart = screen.getByRole('img', {
    name: 'Candlestick price and volume chart',
  });
  const table = screen.getByRole('table', { name: 'Historical prices' });
  fireEvent.click(screen.getByRole('button', { name: 'IBIT' }));
  expect(screen.getByText('Loading...', { exact: true })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'SPY' })).toBeTruthy();
  expect(within(table).getByText('Mar 11, 2025')).toBeTruthy();

  await act(async () => resolveIbit(ibit));

  expect(screen.getByRole('heading', { name: 'IBIT' })).toBeTruthy();
  expect(within(table).getByText('Mar 13, 2025')).toBeTruthy();
  expect(
    screen.getByRole('img', { name: 'Candlestick price and volume chart' })
  ).toBe(chart);
  expect(screen.getByRole('table', { name: 'Historical prices' })).toBe(table);
  const ibitStats = ['$41.00', '$37.00 – $42.00', '15,000'];
  expectQuote('$38.00', '−$2.00 (−5.00%)', 'Mar 13, 2025', ibitStats);

  fireEvent.keyDown(chart, { key: 'ArrowLeft' });
  expect(
    within(
      screen.getByRole('group', { name: 'Inspected observation' })
    ).getByText('Mar 12, 2025')
  ).toBeTruthy();
  expectQuote('$38.00', '−$2.00 (−5.00%)', 'Mar 13, 2025', ibitStats);
});

it.each([
  ['daily', 'Daily close unavailable. Network request failed'],
  ['weekly', 'Weekly history unavailable. Network request failed'],
] as const)(
  'identifies a failed %s request while the other result remains available',
  async (failedInterval, message) => {
    vi.mocked(fetchStockData).mockImplementation(async (symbol, interval) => {
      if (interval === failedInterval) {
        throw new Error('Network request failed');
      }

      const date = interval === 'weekly' ? '2025-03-07' : '2025-03-12';
      return {
        symbol,
        data: [{ date, open: 20, low: 19, high: 23, close: 22, volume: 8000 }],
      };
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '1W' }));
    expect((await screen.findByRole('alert')).textContent).toBe(message);

    if (failedInterval === 'daily') {
      expect(
        await screen.findByRole('img', {
          name: 'Candlestick price and volume chart',
        })
      ).toBeTruthy();
      expect(screen.queryByRole('group', { name: 'Latest close' })).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Retry daily close' })
      ).toBeTruthy();
    } else {
      const quote = await screen.findByRole('group', { name: 'Latest close' });
      expect(within(quote).getByText('Mar 12, 2025')).toBeTruthy();
      expect(
        screen.queryByRole('img', {
          name: 'Candlestick price and volume chart',
        })
      ).toBeNull();
      expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    }
  }
);

it('shows an empty-history message and keeps the chart and table panels in place', async () => {
  vi.mocked(fetchStockData).mockImplementation(async (symbol) => ({
    symbol,
    data: [],
  }));

  render(<App />);

  expect(
    await screen.findByText('No daily observations returned.')
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  expect(
    screen.getByRole('heading', { name: 'Historical prices' })
  ).toBeTruthy();
  expect(
    screen.queryByRole('img', { name: 'Candlestick price and volume chart' })
  ).toBeNull();
  expect(screen.queryByRole('table', { name: 'Historical prices' })).toBeNull();
});

const snapshot = (symbol: string, interval = 'daily') => {
  const close = symbol === 'SPY' ? 689.81 : 33.02;
  return {
    symbol,
    data: [
      interval === 'weekly' ? '2026-11-13' : '2026-11-19',
      '2026-11-20',
    ].map((date) => ({
      date,
      open: close,
      low: close,
      high: close,
      close,
      volume: 1,
    })),
  };
};

it('opens a live link ready to compare without loading history', async () => {
  window.history.replaceState(null, '', '?mode=live');
  vi.mocked(fetchReplaySnapshot).mockImplementation(async (symbol) =>
    snapshot(symbol)
  );

  render(<App />);

  expect(
    screen.getByRole('button', { name: 'Simulated live', pressed: true })
  ).toBeTruthy();
  await screen.findByRole('group', { name: 'Simulated quote' });
  expect(screen.getByRole('button', { name: 'Compare' })).not.toHaveProperty(
    'disabled',
    true
  );
  expect(fetchStockData).not.toHaveBeenCalled();
});

it('starts in History for missing and unknown modes', async () => {
  vi.mocked(fetchStockData).mockResolvedValue(snapshot('SPY'));

  for (const search of ['', '?mode=unknown']) {
    window.history.replaceState(null, '', window.location.pathname + search);
    const { unmount } = render(<App />);
    expect(
      screen.getByRole('button', { name: 'History', pressed: true })
    ).toBeTruthy();
    await screen.findByRole('table', { name: 'Historical prices' });
    unmount();
  }
});

it('cancels a pending replay frame on ticker or source changes and restores historical row inspection', async () => {
  vi.mocked(fetchStockData).mockImplementation(async (symbol, interval) =>
    snapshot(symbol, interval)
  );
  vi.mocked(fetchReplaySnapshot).mockImplementation(async (symbol) =>
    snapshot(symbol)
  );

  const messages: (() => void)[] = [];
  vi.stubGlobal(
    'MessageChannel',
    class {
      port1 = { onmessage: () => {}, close: () => {} };
      port2 = {
        postMessage: () => messages.push(() => this.port1.onmessage()),
        close: () => {},
      };
    }
  );
  const frames: FrameRequestCallback[] = [];
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) =>
    frames.push(callback)
  );
  const cancelFrame = vi
    .spyOn(window, 'cancelAnimationFrame')
    .mockImplementation(() => {});

  render(<App />);
  expect(
    screen.getByRole('button', { name: '1D', pressed: true })
  ).toBeTruthy();
  await screen.findByRole('table', { name: 'Historical prices' });
  fireEvent.click(screen.getByRole('button', { name: '1W' }));
  await screen.findByRole('button', { name: 'Nov 13, 2026' });
  const live = screen.getByRole('button', { name: 'Simulated live' });
  live.focus();
  fireEvent.click(live);
  expect(document.activeElement).toBe(live);
  expect(screen.queryByRole('group', { name: 'Bar interval' })).toBeNull();
  expect(screen.getByText('1s')).toBeTruthy();
  expect(screen.queryByRole('table', { name: 'Historical prices' })).toBeNull();
  await screen.findByRole('group', { name: 'Simulated quote' });
  expect(
    screen.getByText('$689.81', { selector: '.quote-price' })
  ).toBeTruthy();
  const markCount = () =>
    screen.getByRole('img').querySelectorAll('.chart-candle').length;
  expect(markCount()).toBe(12);
  fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
  const firstFrame = frames.length;
  act(() => messages.shift()?.());
  expect(frames).toHaveLength(firstFrame);

  fireEvent.click(screen.getByRole('button', { name: 'IBIT' }));
  expect(cancelFrame).toHaveBeenCalledWith(firstFrame);
  act(() => frames[firstFrame - 1](16));
  await screen.findByRole('group', { name: 'Simulated quote' });
  expect(screen.getByText('$33.02', { selector: '.quote-price' })).toBeTruthy();
  expect(screen.queryByText('$689.81')).toBeNull();
  expect(markCount()).toBe(12);
  expect(
    within(
      screen.getByRole('group', { name: 'Inspected observation' })
    ).getByText('−0:01')
  ).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
  const secondFrame = frames.length;
  act(() => {
    messages.shift()?.();
    messages.shift()?.();
  });
  expect(frames).toHaveLength(secondFrame);
  const history = screen.getByRole('button', { name: 'History' });
  history.focus();
  fireEvent.click(history);
  expect(document.activeElement).toBe(history);
  expect(
    screen.getByRole('button', { name: '1W', pressed: true })
  ).toBeTruthy();
  expect(cancelFrame).toHaveBeenCalledWith(secondFrame);
  act(() => frames[secondFrame - 1](32));

  async function expectHistoricalPin(date: string) {
    const row = await screen.findByRole('button', { name: date });
    fireEvent.click(row);
    expect(row.getAttribute('aria-current')).toBe('true');
    expect(
      within(
        screen.getByRole('group', { name: 'Inspected observation' })
      ).getByText(date)
    ).toBeTruthy();
  }

  await expectHistoricalPin('Nov 13, 2026');
  fireEvent.click(screen.getByRole('button', { name: '1D' }));
  await expectHistoricalPin('Nov 19, 2026');
  fireEvent.click(screen.getByRole('button', { name: 'Line' }));
  for (const interval of ['1D', '1W']) {
    fireEvent.click(screen.getByRole('button', { name: interval }));
    await screen.findByRole('button', {
      name: interval === '1D' ? 'Nov 19, 2026' : 'Nov 13, 2026',
    });
    fireEvent.click(live);
    const quote = await screen.findByRole('group', { name: 'Simulated quote' });
    expect(within(quote).getByLabelText('Replay statistics').textContent).toBe(
      'At closeNov 20, 2026'
    );
    expect(screen.getByText('1s')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Line', pressed: true })
    ).toBeTruthy();
    fireEvent.click(history);
    await screen.findByRole('group', { name: 'Latest close' });
    expect(
      screen.getByRole('button', { name: interval, pressed: true })
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Line', pressed: true })
    ).toBeTruthy();
  }
});

it.each([
  ['daily history', '', '1D', 'Retry', 'img'],
  ['the daily close', '', '1W', 'Retry daily close', 'heading'],
  ['the replay', '?mode=live', 'Candles', 'Retry', 'img'],
] as const)(
  'keeps focus on Retry until %s loads, then moves it to the content',
  async (_, search, view, retryName, contentRole) => {
    window.history.replaceState(null, '', window.location.pathname + search);
    let fail!: () => void;
    let load!: () => void;
    const request = () =>
      new Promise<StockData>((resolve, reject) => {
        fail = () => reject(new Error());
        load = () => resolve(snapshot('SPY'));
      });
    vi.mocked(fetchReplaySnapshot).mockImplementation(request);
    const weeklyHistory = new Promise<StockData>(() => {});
    vi.mocked(fetchStockData).mockImplementation((_, interval) =>
      interval === 'weekly' ? weeklyHistory : request()
    );
    render(<App />);
    const press = (button: HTMLElement) =>
      act(async () => void fireEvent.click(button));
    await press(screen.getByRole('button', { name: view }));
    await act(async () => fail());

    const retry = screen.getByRole('button', { name: retryName });
    const liveRegions = screen.getAllByRole('status');
    retry.focus();
    await press(retry);
    for (const message of screen.getAllByText('Loading...')) {
      expect(liveRegions).toContain(message);
    }
    expect(retry.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(retry);
    await act(async () => fail());
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(document.activeElement).toBe(retry);

    await press(retry);
    await act(async () => load());
    const content =
      contentRole === 'img'
        ? screen.getByRole('img')
        : screen.getByRole('heading', { name: 'SPY' });
    expect(document.activeElement).toBe(content);
  }
);

it('leaves focus alone when the user moves on during a reload', async () => {
  let load!: () => void;
  vi.mocked(fetchStockData)
    .mockRejectedValueOnce(new Error())
    .mockReturnValueOnce(
      new Promise((resolve) => {
        load = () => resolve(snapshot('SPY'));
      })
    );
  render(<App />);
  const retry = await screen.findByRole('button', { name: 'Retry' });
  retry.focus();
  fireEvent.click(retry);
  const lineButton = screen.getByRole('button', { name: 'Line' });
  lineButton.focus();
  await act(async () => load());
  expect(screen.queryByText('Loading...')).toBeNull();
  expect(document.activeElement).toBe(lineButton);
});
