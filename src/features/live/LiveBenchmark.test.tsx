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

it.each(['batched', 'unbatched'])(
  'updates the quote and readout at candle close and completion in %s replay',
  async (mode) => {
    const { advance } = await openReplay(2);
    const quote = screen.getByRole('group', { name: 'Simulated quote' });
    const chart = screen.getByRole('group', { name: 'Inspected observation' });
    const initial = chart.textContent;
    fireEvent.click(screen.getByRole('button', { name: `Run ${mode} replay` }));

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

it('compares completed runs and hides stale results during a rerun', async () => {
  const { advance } = await openReplay(1000);
  const status = within(
    screen.getByRole('region', { name: 'Replay benchmark' })
  ).getByRole('status');
  const batched = screen.getByRole('button', { name: 'Run batched replay' });
  fireEvent.click(batched);
  advance(40);
  expect(status.textContent).toBe('');
  fireEvent.click(screen.getByRole('button', { name: 'Run unbatched replay' }));
  advance(40);
  expect(status.textContent).toContain('75.0% fewer chart update requests');
  expect(status.textContent).toContain('Both modes processed 4 trades');
  expect(status.textContent).toContain('The replay candle matches.');
  expect(status.textContent).toContain('ms unbatched and');
  fireEvent.click(batched);
  expect(status.textContent).toBe('');
  fireEvent.click(batched);
  expect(status.textContent).toContain('75.0% fewer');

  vi.spyOn(candleSeries, 'candlesMatch').mockReturnValue(false);
  fireEvent.click(batched);
  advance(40);
  expect(status.textContent).toContain('candles differ');
  expect(status.textContent).not.toContain('fewer');
});

it('cancels a run without losing focus and starts the other mode from the first tick', async () => {
  const { advance, setHidden } = await openReplay();
  const chart = screen.getByRole('group', { name: 'Inspected observation' });
  const initialCandle = chart.textContent;
  const unbatched = screen.getByRole('button', {
    name: 'Run unbatched replay',
  }) as HTMLButtonElement;
  const batched = screen.getByRole('button', {
    name: 'Run batched replay',
  }) as HTMLButtonElement;
  expect(unbatched.title).toBe('Run unbatched replay');
  unbatched.focus();
  fireEvent.click(unbatched);
  expect(screen.getByRole('button', { name: 'Cancel unbatched replay' })).toBe(
    unbatched
  );
  expect(document.activeElement).toBe(unbatched);
  expect(unbatched.title).toBe('Cancel unbatched replay');
  expect(unbatched.textContent).toBe('Unbatched');
  expect(batched.disabled).toBe(true);
  advance(25);
  expect(screen.getByText('1/4')).toBeTruthy();
  expect(chart.textContent).toBe(initialCandle);

  fireEvent.click(unbatched);
  const frozenCandle = chart.textContent;
  expect(frozenCandle).not.toBe(initialCandle);
  expect(screen.getByRole('button', { name: 'Run unbatched replay' })).toBe(
    unbatched
  );
  expect(document.activeElement).toBe(unbatched);
  expect(unbatched.disabled).toBe(false);
  expect(batched.disabled).toBe(false);
  advance(500);
  expect(screen.queryByText('1/4')).toBeNull();
  expect(chart.textContent).toBe(frozenCandle);
  expect(console.info).not.toHaveBeenCalled();
  fireEvent.click(batched);
  expect(screen.getByRole('button', { name: 'Cancel batched replay' })).toBe(
    batched
  );
  expect(batched.textContent).toBe('Batched');
  expect(screen.getByText('0/4')).toBeTruthy();
  expect(chart.textContent).toBe(initialCandle);
  advance(110);
  expect(screen.getByText(/^[23]\/4$/)).toBeTruthy();
  advance(65);
  expect(screen.getByRole('button', { name: 'Run batched replay' })).toBe(
    batched
  );
  expect(unbatched.disabled).toBe(false);
  expect(screen.getByText('4/4')).toBeTruthy();
  expect(console.info).toHaveBeenCalledOnce();

  fireEvent.click(batched);
  advance(25);
  setHidden(true);
  expect(screen.getByRole('button', { name: 'Run batched replay' })).toBe(
    batched
  );
  expect(unbatched.disabled).toBe(false);
  expect(screen.getByText('Tab hidden. Run the burst again.')).toBeTruthy();
});

it.each(['tab hiding', 'a chart style change'] as const)(
  'keeps the last committed candle when %s interrupts a queued chart update',
  async (interruption) => {
    const { advance, setHidden } = await openReplay();
    const chart = screen.getByRole('group', { name: 'Inspected observation' });
    const initialCandle = chart.textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Run batched replay' }));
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
    expect(
      screen.getByRole('button', { name: 'Run batched replay' })
    ).toBeTruthy();
    expect(console.info).not.toHaveBeenCalled();
  }
);

it('records only uninterrupted runs in the selected mode and resets the comparison on a ticker change', async () => {
  const { advance, setHidden } = await openReplay();
  const table = within(
    screen.getByRole('table', { name: 'Replay results by mode' })
  );
  const batched = within(
    table.getByRole('columnheader', { name: 'Batched' })
  ).getByRole('button', { name: 'Run batched replay' });
  const unbatched = within(
    table.getByRole('columnheader', { name: 'Unbatched' })
  ).getByRole('button', { name: 'Run unbatched replay' });
  const body = within(table.getAllByRole('rowgroup')[1]);
  const tickCounts = within(
    table.getByRole('row', { name: /^Ticks received/ })
  );
  const empty = ['—', '—', '—', '—'];
  const results = (column: number) =>
    body
      .getAllByRole('row')
      .map((row) => within(row).getAllByRole('cell')[column].textContent);
  const chartReadout = () =>
    screen.getByRole('group', { name: 'Inspected observation' }).textContent;
  const initialCandle = chartReadout();

  expect(results(0)).toEqual(empty);
  expect(results(1)).toEqual(empty);
  fireEvent.click(batched);
  advance(155);
  expect(results(1).slice(1)).toEqual([
    '—',
    expect.stringMatching(/^[23]$/),
    '—',
  ]);
  expect(tickCounts.getByText(/^[34]\/4$/)).toBeTruthy();
  const lastVolumeHeight = () =>
    screen
      .getByRole('img')
      .querySelector('.chart-volume:last-of-type')
      ?.getAttribute('height');
  const beforeFinalCommit = lastVolumeHeight();
  let volumeHeightAtCompletion: string | null | undefined;
  vi.mocked(console.info).mockImplementationOnce(() => {
    volumeHeightAtCompletion = lastVolumeHeight();
  });
  advance(15);
  const finalVolumeHeight = lastVolumeHeight();
  expect(finalVolumeHeight).toBeTruthy();
  expect(finalVolumeHeight).not.toBe(beforeFinalCommit);
  expect(volumeHeightAtCompletion).toBe(finalVolumeHeight);
  const frameResult = results(1);
  const finalCandle = chartReadout();
  expect(frameResult).not.toContain('—');
  expect(results(0)).toEqual(empty);
  expect(finalCandle).not.toBe(initialCandle);
  expect(tickCounts.getByText('4/4')).toBeTruthy();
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

  const requestFrame = window.requestAnimationFrame;
  const beforeClock = vi
    .spyOn(window, 'requestAnimationFrame')
    .mockImplementationOnce((callback) => {
      expect(chartReadout()).toBe(initialCandle);
      return requestFrame(callback);
    });
  fireEvent.click(unbatched);
  expect(beforeClock).toHaveBeenCalled();
  beforeClock.mockRestore();
  advance(170);
  const tickResult = results(0);
  expect(tickResult).toEqual([
    '4/4',
    expect.stringMatching(/ s$/),
    '4',
    expect.stringMatching(/ ms$/),
  ]);
  expect(results(1)).toEqual(frameResult);
  expect(chartReadout()).toBe(finalCandle);

  fireEvent.click(batched);
  advance(25);
  expect(results(1)).toEqual(['1/4', '—', '0', '—']);
  expect(results(0)).toEqual(tickResult);
  fireEvent.click(batched);
  expect(results(1)).toEqual(frameResult);
  expect(results(0)).toEqual(tickResult);
  fireEvent.click(batched);
  advance(25);
  setHidden(true);
  advance(175);
  expect(results(1)).toEqual(frameResult);
  expect(results(0)).toEqual(tickResult);

  setHidden(false);
  fireEvent.click(batched);
  advance(175);
  expect(results(1)).not.toContain('—');
  expect(results(1)).not.toEqual(frameResult);
  expect(results(0)).toEqual(tickResult);

  const latestFrameResult = results(1);
  fireEvent.click(batched);
  advance(25);
  fireEvent.click(screen.getByRole('button', { name: 'Line' }));
  expect(table.getByRole('button', { name: 'Run batched replay' })).toBe(
    batched
  );
  expect(
    screen.getByText('Chart style changed. Run the burst again.')
  ).toBeTruthy();
  advance(175);
  expect(results(1)).toEqual(empty);
  expect(results(0)).toEqual(empty);

  fireEvent.click(batched);
  advance(175);
  expect(results(1)).not.toContain('—');
  expect(results(0)).toEqual(empty);
  fireEvent.click(screen.getByRole('button', { name: 'Candles' }));
  expect(results(1)).toEqual(latestFrameResult);
  expect(results(0)).toEqual(tickResult);

  fireEvent.click(screen.getByRole('button', { name: 'History' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Simulated live' }));
  });
  expect(chartReadout()).toBe(initialCandle);
  const reopened = screen.getByRole('table', {
    name: 'Replay results by mode',
  });
  expect(within(reopened).getAllByText('4/4')).toHaveLength(2);

  fireEvent.click(screen.getByRole('button', { name: 'IBIT' }));
  const nextTable = screen.getByRole('table', {
    name: 'Replay results by mode',
  });
  expect(
    within(nextTable).getAllByRole('cell', { name: 'No completed run' })
  ).toHaveLength(8);
});
