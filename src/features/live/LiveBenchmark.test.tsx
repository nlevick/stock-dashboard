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

import App from '@/App/App';
import { fetchReplaySnapshot, fetchStockData } from '@/services/stockApi';

import { BenchmarkPanel } from './BenchmarkPanel';
import type { ReplayResult } from './replayMetrics';
import * as candleSeries from './candleSeries';
import { createTickTrace } from './tickReplay';

vi.mock('@/services/stockApi', () => ({
  fetchStockData: vi.fn(),
  fetchReplaySnapshot: vi.fn(),
}));

let replayTicksPerSecond: number;

vi.mock('./replayChartData', async (importOriginal) => {
  const original = await importOriginal<typeof import('./replayChartData')>();
  return {
    ...original,
    prepareReplay(closeCents: number) {
      return {
        initial: [
          {
            timestamp: -1_000,
            open: closeCents,
            high: closeCents,
            low: closeCents,
            close: closeCents,
            volume: 1_000,
          },
        ],
        trace: createTickTrace(closeCents, 4, replayTicksPerSecond),
      };
    },
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function openReplay(ticksPerSecond = 20) {
  replayTicksPerSecond = ticksPerSecond;
  const fixture = {
    symbol: 'SPY',
    data: [
      {
        date: '2026-11-20',
        open: 685,
        high: 692,
        low: 683,
        close: 689.81,
        volume: 100,
      },
    ],
  };
  vi.mocked(fetchReplaySnapshot).mockImplementation(async (symbol) => ({
    ...fixture,
    symbol,
  }));
  vi.mocked(fetchStockData).mockResolvedValue(fixture);
  vi.spyOn(console, 'info').mockImplementation(() => {});
  let hidden = false;
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Simulated live' }));
  await screen.findByRole('group', { name: 'Simulated quote' });

  vi.useFakeTimers({
    toFake: [
      'performance',
      'setTimeout',
      'clearTimeout',
      'requestAnimationFrame',
      'cancelAnimationFrame',
    ],
  });
  vi.stubGlobal(
    'MessageChannel',
    class {
      port1 = { onmessage: () => {}, close: () => {} };
      port2 = {
        postMessage: () => setTimeout(() => this.port1.onmessage(), 0),
        close: () => {},
      };
    }
  );

  return {
    advance: (milliseconds: number) =>
      act(() => vi.advanceTimersByTime(milliseconds)),
    setHidden(value: boolean) {
      hidden = value;
      fireEvent(document, new Event('visibilitychange'));
    },
  };
}

it.each(['tick', 'frame'])(
  'updates the quote and readout at candle close and completion in %s replay',
  async (mode) => {
    const { advance } = await openReplay(2);
    const quote = screen.getByRole('group', { name: 'Simulated quote' });
    const chart = screen.getByRole('group', { name: 'Inspected observation' });
    click('Compare');
    if (mode === 'frame') {
      advance(1600);
      advance(1000);
    }

    const initial = chart.textContent;
    advance(750);
    expect(chart.textContent).toBe(initial);
    expect(quote.textContent).toContain('$689.81');

    advance(500);
    expect(chart.textContent).toContain('+0:00');
    expect(chart.textContent).toContain('Volume322');
    expect(quote.textContent).toContain('$689.83');

    advance(350);
    expect(chart.textContent).toContain('+0:01');
    expect(chart.textContent).toContain('Volume166');
    expect(quote.textContent).toContain('$689.83');
  }
);

const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => fireEvent.click(button(name));
const readout = () =>
  within(screen.getByRole('group', { name: 'Inspected observation' }))
    .getAllByRole('definition')
    .map((item) => item.textContent)
    .join(' ');
const column = (index: number) =>
  within(screen.getByRole('table', { name: 'Replay results by mode' }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[index].textContent);
const status = () =>
  within(screen.getByRole('region', { name: 'Replay benchmark' })).getByRole(
    'status'
  ).textContent;

it('compares only matching completed passes and clears the pair on retry', async () => {
  const { advance } = await openReplay(1000);
  const finish = () => {
    advance(40);
    expect(status()).not.toContain('fewer');
    advance(1000);
    advance(40);
  };
  click('Compare');
  finish();
  expect(status()).toContain('React commits');
  expect(status()).toContain('The replay candle matches.');
  click('Compare');
  expect(status()).not.toContain('fewer');
  vi.spyOn(candleSeries, 'candlesMatch').mockReturnValue(false);
  finish();
  expect(status()).toContain('candles differ');
  expect(status()).not.toContain('fewer');
});

it('keeps Compare running until a focused chart style is activated', async () => {
  const { advance } = await openReplay();
  click('Compare');
  advance(25);
  expect(column(0)[0]).toBe('1/4');

  const line = button('Line');
  line.focus();
  advance(100);
  expect(document.activeElement).toBe(line);
  expect(column(0)[0]).toBe('3/4');
  expect(button('Candles').getAttribute('aria-pressed')).toBe('true');
  expect(line.getAttribute('aria-pressed')).toBe('false');

  fireEvent.click(line);
  expect(line.getAttribute('aria-pressed')).toBe('true');
  expect(
    screen.getByText('Chart style changed. Comparison cancelled.')
  ).toBeTruthy();
  expect(button('Compare')).toBeTruthy();
});

it.each(['tick', 'hold', 'frame'])(
  'cancels during %s without losing focus or keeping a partial pair',
  async (phase) => {
    const { advance } = await openReplay();
    const initial = readout();
    const control = button('Compare');
    control.focus();
    fireEvent.click(control);
    expect(button('Cancel')).toBe(control);
    if (phase !== 'tick') advance(175);
    if (phase === 'frame') advance(1000);
    advance(25);
    if (phase !== 'hold')
      expect(screen.getByRole('cell', { name: /^1 ?\/4/ })).toBeTruthy();
    click('Cancel');
    const frozen = readout();
    expect(frozen).not.toBe(initial);
    expect(button('Compare')).toBe(document.activeElement);
    advance(1500);
    expect(readout()).toBe(frozen);
    expect(screen.queryByRole('cell', { name: /^4 ?\/4/ })).toBeNull();
    expect(console.info).toHaveBeenCalledTimes(phase === 'tick' ? 0 : 1);
    click('Compare');
    expect(readout()).toBe(initial);
    advance(25);
    expect(column(0)[0]).toBe('1/4');
    expect(column(1)).not.toContain('4/4');
  }
);

it.each(['hidden', 'Line', 'History', 'IBIT', 'unmount'])(
  'discards the pending second pass on %s',
  async (change) => {
    const { advance, setHidden } = await openReplay();
    click('Compare');
    advance(175);
    if (change === 'hidden') {
      setHidden(true);
      setHidden(false);
      expect(screen.getByText(/Tab hidden/)).toBeTruthy();
    } else if (change === 'unmount') cleanup();
    else
      await act(async () => {
        click(change);
      });
    advance(2000);
    expect(console.info).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(screen.queryByRole('cell', { name: /^4 ?\/4/ })).toBeNull();
  }
);
it.each(['tab hiding', 'a chart style change'] as const)(
  'keeps the last committed candle when %s interrupts a queued chart update',
  async (interruption) => {
    const { advance, setHidden } = await openReplay();
    const chart = screen.getByRole('group', { name: 'Inspected observation' });
    const initialCandle = chart.textContent;
    click('Compare');
    advance(175);
    advance(1000);
    advance(25);
    fireEvent.keyDown(screen.getByRole('img'), { key: 'End' });
    const committedCandle = chart.textContent;
    expect(committedCandle).not.toBe(initialCandle);

    act(() => {
      vi.advanceTimersByTime(50);
      expect(chart.textContent).toBe(committedCandle);
      if (interruption === 'tab hiding') {
        setHidden(true);
      } else {
        fireEvent.click(screen.getByRole('button', { name: 'Line' }));
      }
    });

    expect(chart.textContent).toBe(committedCandle);
    expect(screen.getByRole('button', { name: 'Compare' })).toBeTruthy();
    expect(console.info).toHaveBeenCalledOnce();
  }
);

it('holds the committed result for one second, resets before the second clock and saves one pair per view', async () => {
  const { advance } = await openReplay();
  const initial = readout();
  click('Compare');
  advance(175);
  const final = readout();
  expect(final).not.toBe(initial);
  const tick = column(0);
  expect(tick).toEqual([
    '4/4',
    expect.stringMatching(/ s$/),
    '4',
    '1',
    expect.stringMatching(/ ms$/),
  ]);
  advance(999);
  expect(readout()).toBe(final);
  expect(console.info).toHaveBeenCalledOnce();
  const requestFrame = window.requestAnimationFrame;
  const beforeClock = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementationOnce((callback) => {
      expect(readout()).toBe(initial);
      return requestFrame(callback);
    });
  advance(1);
  expect(beforeClock).toHaveBeenCalled();
  beforeClock.mockRestore();
  advance(120);
  expect(column(0)).toEqual(tick);
  expect(column(1)[0]).toMatch(/^[23]\/4$/);
  const height = () =>
    screen
      .getByRole('img')
      .querySelector('.chart-volume:last-of-type')
      ?.getAttribute('height');
  const before = height();
  let atCompletion: string | null | undefined;
  vi.mocked(console.info).mockImplementationOnce(() => {
    atCompletion = height();
  });
  advance(60);
  expect(height()).toBeTruthy();
  expect(height()).not.toBe(before);
  expect(atCompletion).toBe(height());
  expect(console.info).toHaveBeenCalledTimes(2);
  expect(console.info).toHaveBeenLastCalledWith(
    'Replay benchmark',
    expect.objectContaining({
      mode: 'frame',
      ticks: 4,
      ticksPerSecond: expect.any(Number),
      publishesPerSecond: expect.any(Number),
      latencySamples: 4,
      p95TickToChartMs: expect.any(Number),
      p95FrameIntervalMs: expect.any(Number),
      frameGapsOver33Ms: expect.any(Number),
    })
  );
  expect(readout()).toBe(final);
  expect(column(1)).not.toContain('—');
  const frame = column(1);
  click('Line');
  expect(screen.queryByRole('cell', { name: /^4 ?\/4/ })).toBeNull();
  click('Compare');
  advance(25);
  click('Candles');
  expect(screen.getByText(/Chart style changed/)).toBeTruthy();
  expect(column(0)).toEqual(tick);
  expect(column(1)).toEqual(frame);
  click('History');
  await act(async () => {
    click('Simulated live');
  });
  expect(readout()).toBe(initial);
  expect(screen.getAllByRole('cell', { name: /^4 ?\/4/ })).toHaveLength(2);
  await act(async () => {
    click('IBIT');
  });
  expect(screen.queryByRole('cell', { name: /^4 ?\/4/ })).toBeNull();
});

it('samples requests and commits together and replaces samples with final pass totals', async () => {
  const { advance } = await openReplay();
  expect(column(0)).toEqual(['0/4', '—', '—', '—', '—']);
  expect(column(1)).toEqual(column(0));
  click('Compare');
  const progress = screen.getByRole('progressbar', {
    name: 'Trades received, per trade',
  });
  expect(progress.getAttribute('aria-valuemax')).toBe('4');
  advance(25);
  expect(column(0)).toEqual(['1/4', '—', '1', '0', '—']);
  advance(100);
  expect(progress.getAttribute('aria-valuenow')).toBe('3');
  expect(column(0)).toEqual(['3/4', '—', '3', '1', '—']);
  advance(50);
  const final = column(0);
  expect(final.slice(2, 4)).toEqual(['4', '3']);
  advance(1000);
  advance(25);
  expect(column(1)).toEqual(['1/4', '—', '0', '0', '—']);
  advance(100);
  expect(column(1)).toEqual(['3/4', '—', '2', '1', '—']);
  advance(60);
  expect(column(0)).toEqual(final);
  expect(column(1).slice(2, 4)).toEqual(['4', '3']);
  expect(column(1)).not.toContain('—');
});

it('summarizes only the commit difference and highlights its row for valid pairs', () => {
  const tick: ReplayResult = {
    ticks: 12000,
    expectedTicks: 12000,
    commits: 4000,
    publishes: 12000,
    expectedCandles: 6,
    candles: Array.from({ length: 6 }, (_, i) => ({
      timestamp: i * 1000,
      open: 12,
      high: 13,
      low: 11,
      close: 12,
      volume: 50,
    })),
    elapsedMs: 6000,
    p95TickToChartMs: 16,
    ticksPerSecond: 2000,
    publishesPerSecond: 2000,
    latencySamples: 12000,
    frameSamples: 350,
    p95FrameIntervalMs: 16,
    frameGapsOver33Ms: 0,
    maxDeliveryLagMs: 1,
  };
  const frame = { ...tick, commits: 200, publishes: 300 };
  const pair = (before: ReplayResult, after: ReplayResult) => (
    <BenchmarkPanel
      results={{ tick: before, frame: after }}
      totalTicks={12000}
      activeMode={null}
      progress={{ ticks: 0, publishes: 0, commits: 0 }}
      onPlayback={() => {}}
    />
  );
  const { rerender } = render(pair(tick, frame));
  expect(status()).toContain('95.0% fewer React commits');
  expect(status()).not.toMatch(/requests|4,000|200/);
  expect(status()).toContain('All 6 replay candles match');
  expect(screen.getAllByText('16.0 ms')).toHaveLength(2);
  const commitRow = screen.getByRole('row', { name: /React commits/ });
  expect(commitRow.classList.contains('commit-row')).toBe(true);
  rerender(pair(frame, tick));
  expect(status()).toContain('1,900.0% more React commits');
  rerender(pair(tick, { ...tick, p95TickToChartMs: null }));
  expect(status()).toContain('Same number of React commits');
  expect(column(1)[4]).toBe('—');
  rerender(pair({ ...tick, commits: 0, publishes: 0 }, frame));
  expect(status()).toContain('More React commits');
  expect(status()).not.toMatch(/%|Infinity|NaN/);
  for (const bad of [
    { ...frame, ticks: 11999 },
    { ...frame, candles: frame.candles.slice(1) },
    { ...frame, candles: frame.candles.map((c) => ({ ...c, volume: 55 })) },
  ]) {
    rerender(pair(tick, bad));
    expect(status()).toMatch(/incomplete|differ/i);
    expect(status()).not.toMatch(/%|match/);
    expect(commitRow.classList.contains('commit-row')).toBe(false);
  }
});
