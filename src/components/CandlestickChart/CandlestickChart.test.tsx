// @vitest-environment jsdom
/// <reference types="vitest/jsdom" />

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from '@/App/App';

import { CandlestickChart } from './CandlestickChart';
import { CHART_HEIGHT, CHART_WIDTH } from './chartModel';

const requestWait = { timeout: 2_500 };
const candleChartLabel = 'Candlestick price and volume chart';
const observations = [
  { date: '2025-01-10', open: 11, high: 13, low: 10, close: 12, volume: 7000 },
  { date: '2025-02-12', open: 12, high: 15, low: 11, close: 14, volume: 8000 },
  { date: '2025-03-12', open: 14, high: 16, low: 13, close: 15, volume: 9000 },
];

function stubDailyResponse() {
  vi.stubGlobal('localStorage', undefined);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(async () =>
      Response.json({
        'Time Series (Daily)': Object.fromEntries(
          [...observations]
            .reverse()
            .map(({ date, open, high, low, close, volume }) => [
              date,
              {
                '1. open': String(open),
                '2. high': String(high),
                '3. low': String(low),
                '4. close': String(close),
                '5. volume': String(volume),
              },
            ])
        ),
      })
    )
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('measures the chart on mount without ResizeObserver', async () => {
  stubDailyResponse();
  vi.stubGlobal('ResizeObserver', undefined);
  vi.spyOn(SVGSVGElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 480, 200)
  );

  render(<App />);

  const chart = await screen.findByRole(
    'img',
    { name: candleChartLabel },
    requestWait
  );
  expect(chart.getAttribute('viewBox')).toBe('0 0 480 200');
});

it('restores the pinned crosshair and readout when the pointer leaves', () => {
  vi.spyOn(SVGSVGElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(10, 0, CHART_WIDTH, CHART_HEIGHT)
  );
  render(
    <CandlestickChart
      data={observations}
      interval="daily"
      view="candles"
      tablePin={{ date: '2025-01-10' }}
    />
  );
  const chart = screen.getByRole('img', { name: candleChartLabel });
  const readout = within(
    screen.getByRole('group', { name: 'Inspected observation' })
  );
  const wicks = chart.querySelectorAll('.chart-candle line');
  const wickX = (index: number) => wicks[index].getAttribute('x1');
  const crosshairX = () =>
    chart.querySelector('.chart-crosshair')?.getAttribute('x1');

  expect(readout.getByText('2025-01-10')).toBeTruthy();
  expect(crosshairX()).toBe(wickX(0));

  fireEvent(
    chart,
    new MouseEvent('pointermove', {
      bubbles: true,
      clientX: 10 + Number(wickX(1)),
    })
  );
  expect(readout.getByText('2025-02-12')).toBeTruthy();
  expect(crosshairX()).toBe(wickX(1));

  fireEvent.pointerOut(chart);
  expect(readout.getByText('2025-01-10')).toBeTruthy();
  expect(crosshairX()).toBe(wickX(0));
});

it.each([
  ['Candles', candleChartLabel],
  ['Bars', 'OHLC price and volume bar chart'],
  ['Line', 'Closing price and volume line chart'],
])(
  'inspects the same OHLCV with the pointer and keys in the %s view',
  async (view, chartLabel) => {
    stubDailyResponse();
    render(<App />);
    await screen.findByRole('img', { name: candleChartLabel }, requestWait);
    fireEvent.click(screen.getByRole('button', { name: view }));

    const chart = screen.getByRole('img', { name: chartLabel });
    const readout = screen.getByRole('group', {
      name: 'Inspected observation',
    });
    const quote = screen.getByRole('group', { name: 'Latest close' });
    const assertLatestQuote = () => {
      expect(within(quote).getByText('$15.00')).toBeTruthy();
      expect(within(quote).getByText('Mar 12, 2025')).toBeTruthy();
    };

    expect(chart.tabIndex).toBe(0);
    chart.focus();
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    const expectedReadout = readout.textContent;
    expect(within(readout).getByText('2025-02-12')).toBeTruthy();
    for (const [label, value] of Object.entries({
      Open: '$12.00',
      High: '$15.00',
      Low: '$11.00',
      Close: '$14.00',
      Volume: '8,000',
    })) {
      expect(
        within(readout).getByText(label, { selector: 'dt' }).nextElementSibling
          ?.textContent
      ).toBe(value);
    }
    assertLatestQuote();

    fireEvent.keyDown(chart, { key: 'End' });
    expect(within(readout).getByText('2025-03-12')).toBeTruthy();
    vi.spyOn(chart, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(10, 0, CHART_WIDTH, CHART_HEIGHT)
    );
    fireEvent(
      chart,
      new MouseEvent('pointermove', { bubbles: true, clientX: 300 })
    );
    expect(readout.textContent).toBe(expectedReadout);
    assertLatestQuote();

    fireEvent.keyDown(chart, { key: 'Home' });
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(within(readout).getByText('2025-01-10')).toBeTruthy();
    fireEvent.keyDown(chart, { key: 'End' });
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(within(readout).getByText('2025-03-12')).toBeTruthy();
  }
);

it('keeps a tapped observation after the touch pointer leaves the chart', async () => {
  stubDailyResponse();
  vi.spyOn(SVGSVGElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(10, 0, CHART_WIDTH, CHART_HEIGHT)
  );
  render(<App />);

  const chart = await screen.findByRole(
    'img',
    { name: candleChartLabel },
    requestWait
  );
  const readout = within(
    screen.getByRole('group', { name: 'Inspected observation' })
  );

  fireEvent(
    chart,
    Object.assign(new MouseEvent('pointerup', { bubbles: true, clientX: 60 }), {
      pointerType: 'touch',
      isPrimary: true,
    })
  );
  fireEvent.pointerOut(chart);
  expect(readout.getByText('2025-01-10')).toBeTruthy();

  fireEvent(
    chart,
    new MouseEvent('pointermove', { bubbles: true, clientX: 300 })
  );
  expect(readout.getByText('2025-02-12')).toBeTruthy();
  fireEvent.pointerOut(chart);
  expect(readout.getByText('2025-03-12')).toBeTruthy();
});

it('shows the latest 100 observations and reuses each ticker and interval independently', async () => {
  const storage = jsdom.window.localStorage;
  storage.clear();
  vi.stubGlobal('localStorage', storage);
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockImplementation(async (request) => {
      const params = new URL(String(request)).searchParams;
      const weekly = params.get('function') === 'TIME_SERIES_WEEKLY';
      const close = params.get('symbol') === 'SPY' ? 15 : 25;
      const dates = Array.from({ length: 105 }, (_, index) =>
        new Date(Date.UTC(2025, 2, weekly ? 7 - 7 * index : 12 - index))
          .toISOString()
          .slice(0, 10)
      );
      return Response.json({
        [weekly ? 'Weekly Time Series' : 'Time Series (Daily)']:
          Object.fromEntries(
            dates.map((date) => [
              date,
              {
                '1. open': '12',
                '2. high': '30',
                '3. low': '11',
                '4. close': String(close),
                '5. volume': '20',
              },
            ])
          ),
      });
    });
  vi.stubGlobal('fetch', fetch);

  render(<App />);
  const ticker = screen.getByRole('group', { name: 'Ticker' });
  expect(within(ticker).getAllByRole('button')).toEqual([
    within(ticker).getByRole('button', { name: 'SPY' }),
    within(ticker).getByRole('button', { name: 'IBIT' }),
  ]);
  expect(
    within(ticker).getByRole('button', { name: 'SPY', pressed: true })
  ).toBeTruthy();
  expect(
    screen.getByRole('button', { name: '1D', pressed: true })
  ).toBeTruthy();
  const candleChart = await screen.findByRole(
    'img',
    { name: candleChartLabel },
    requestWait
  );
  const volumeMarks = (chart: HTMLElement, interval: 'Daily' | 'Weekly') =>
    chart.querySelectorAll(`[aria-label="${interval} volume"] rect`);
  expect(volumeMarks(candleChart, 'Daily')).toHaveLength(100);
  fireEvent.keyDown(candleChart, { key: 'Home' });
  const observation = screen.getByRole('group', {
    name: 'Inspected observation',
  });
  expect(within(observation).getByText('2024-12-03')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Bars' }));
  const barLabel = 'OHLC price and volume bar chart';
  expect(
    volumeMarks(screen.getByRole('img', { name: barLabel }), 'Daily')
  ).toHaveLength(100);
  expect(fetch).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: '1W' }));
  await waitFor(
    () => expect(volumeMarks(candleChart, 'Weekly')).toHaveLength(100),
    requestWait
  );
  expect(screen.getByRole('img', { name: barLabel })).toBe(candleChart);
  expect(
    within(
      screen.getByRole('group', { name: 'Inspected observation' })
    ).getByText('2025-03-07')
  ).toBeTruthy();
  expect(
    within(screen.getByRole('group', { name: 'Latest close' })).getByText(
      'Mar 12, 2025'
    )
  ).toBeTruthy();

  fireEvent.click(within(ticker).getByRole('button', { name: 'IBIT' }));
  await waitFor(
    () =>
      expect(
        within(screen.getByRole('group', { name: 'Latest close' })).getByText(
          '$25.00'
        )
      ).toBeTruthy(),
    requestWait
  );
  expect(
    screen.getByRole('button', { name: '1W', pressed: true })
  ).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Bars', pressed: true })
  ).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: '1D' }));
  await waitFor(
    () => expect(volumeMarks(candleChart, 'Daily')).toHaveLength(100),
    requestWait
  );
  fireEvent.click(within(ticker).getByRole('button', { name: 'SPY' }));
  await screen.findByRole('heading', { name: 'SPY' }, requestWait);
  fireEvent.click(screen.getByRole('button', { name: '1W' }));
  await waitFor(
    () => expect(volumeMarks(candleChart, 'Weekly')).toHaveLength(100),
    requestWait
  );

  expect(
    fetch.mock.calls
      .map(([request]) => {
        const params = new URL(String(request)).searchParams;
        return `${params.get('symbol')}:${params.get('function')}`;
      })
      .sort()
  ).toEqual([
    'IBIT:TIME_SERIES_DAILY',
    'IBIT:TIME_SERIES_WEEKLY',
    'SPY:TIME_SERIES_DAILY',
    'SPY:TIME_SERIES_WEEKLY',
  ]);
}, 8_000);

it('draws the high–low stem with the open tick on the left and the close tick on the right', async () => {
  stubDailyResponse();
  render(<App />);
  const candleChart = await screen.findByRole(
    'img',
    { name: candleChartLabel },
    requestWait
  );
  const candle = candleChart.querySelectorAll('.chart-candle')[2];
  const wick = candle.querySelector('line')!;
  const body = candle.querySelector('rect')!;
  const coordinates = ['x1', 'x2', 'y1', 'y2'];
  const wickCoordinates = coordinates.map((coordinate) =>
    wick.getAttribute(coordinate)
  );
  const candleTop = Number(body.getAttribute('y'));
  const candleBottom = candleTop + Number(body.getAttribute('height'));

  fireEvent.click(screen.getByRole('button', { name: 'Bars' }));
  const barChart = screen.getByRole('img', {
    name: 'OHLC price and volume bar chart',
  });
  const bars = barChart.querySelectorAll('.chart-bar');
  expect(bars).toHaveLength(3);
  const lines = bars[2].querySelectorAll('line');
  expect(lines).toHaveLength(3);
  const [stem, open, close] = lines;

  expect(
    coordinates.map((coordinate) => stem.getAttribute(coordinate))
  ).toEqual(wickCoordinates);
  const center = Number(stem.getAttribute('x1'));
  expect(Number(open.getAttribute('x1'))).toBeLessThan(center);
  expect(Number(open.getAttribute('x2'))).toBe(center);
  expect(Number(close.getAttribute('x1'))).toBe(center);
  expect(Number(close.getAttribute('x2'))).toBeGreaterThan(center);

  expect(Number(open.getAttribute('y1'))).toBeCloseTo(candleBottom);
  expect(open.getAttribute('y2')).toBe(open.getAttribute('y1'));
  expect(Number(close.getAttribute('y1'))).toBeCloseTo(candleTop);
  expect(close.getAttribute('y2')).toBe(close.getAttribute('y1'));
});

it('keeps keyboard inspection and SVG marks by replay timestamp until eviction', () => {
  const [first, second, last] = observations.map((observation, index) => ({
    ...observation,
    date: new Date(index * 1_000).toISOString(),
  }));
  const { rerender } = render(
    <CandlestickChart data={[first, second]} interval="live" view="candles" />
  );
  const chart = screen.getByRole('img', { name: candleChartLabel });
  const readout = within(
    screen.getByRole('group', { name: 'Inspected observation' })
  );
  const firstMark = chart.querySelector('.chart-candle');
  fireEvent.keyDown(chart, { key: 'Home' });
  expect(readout.getByText('+0:00')).toBeTruthy();
  const announcement = screen.getByRole('status');
  const firstAnnouncement = announcement.textContent;
  expect(firstAnnouncement).toContain('Volume 7,000');

  rerender(
    <CandlestickChart
      data={[{ ...first, volume: 19_000 }, second, last]}
      interval="live"
      view="candles"
    />
  );
  expect(readout.getByText('+0:00')).toBeTruthy();
  expect(readout.getByText('19,000')).toBeTruthy();
  expect(announcement.textContent).toBe(firstAnnouncement);
  fireEvent.keyDown(chart, { key: 'Home' });
  expect(announcement.textContent).toContain('Volume 19,000');
  expect(chart.querySelector('.chart-crosshair')).toBeTruthy();
  expect(chart.querySelector('.chart-candle')).toBe(firstMark);

  rerender(
    <CandlestickChart data={[second, last]} interval="live" view="candles" />
  );
  expect(readout.getByText('+0:02')).toBeTruthy();
  expect(chart.querySelector('.chart-crosshair')).toBeNull();
  expect(chart.contains(firstMark)).toBe(false);
});

it('keeps the forming price separate from Last close and inspected values', () => {
  const [earlier, closed, forming] = observations.map((item, i) => ({
    ...item,
    date: new Date((i - 1) * 1000).toISOString(),
  }));
  const { rerender } = render(
    <CandlestickChart
      interval="live"
      view="line"
      data={[earlier, closed, forming]}
      defaultObservation={closed}
      running
    />
  );
  const chart = screen.getByRole('img');
  const readout = within(
    screen.getByRole('group', { name: 'Inspected observation' })
  );
  expect(readout.getByText('Last close').nextElementSibling?.textContent).toBe(
    '$14.00'
  );
  expect(chart.querySelector('.chart-price-tag')?.textContent).toBe('$15.00');
  fireEvent.keyDown(chart, { key: 'ArrowLeft' });
  expect(readout.getByText('−0:01')).toBeTruthy();
  fireEvent.keyDown(chart, { key: 'End' });
  expect(readout.getByText('Close').nextElementSibling?.textContent).toBe(
    '$15.00'
  );
  fireEvent.keyDown(chart, { key: 'Home' });
  expect(readout.getByText('Close').nextElementSibling?.textContent).toBe(
    '$12.00'
  );
  const latest = { ...forming, close: 16 };
  rerender(<CandlestickChart interval="live" view="line" data={[latest]} />);
  expect(chart.querySelector('.chart-price-tag')?.textContent).toBe('$16.00');
  expect(readout.getByText('Close').nextElementSibling?.textContent).toBe(
    '$16.00'
  );
});
