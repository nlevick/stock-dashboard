// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import App from '@/App/App';
import { fetchStockData, fetchStockSnapshot } from '@/services/stockApi';

import { createTickTrace } from './tickReplay';

vi.mock('@/services/stockApi', () => ({
  fetchStockData: vi.fn(),
  fetchStockSnapshot: vi.fn(),
}));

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
        trace: createTickTrace(closeCents, 4, 20),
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

async function openReplay() {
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
  vi.mocked(fetchStockSnapshot).mockImplementation(async (symbol) => ({
    ...fixture,
    symbol,
  }));
  vi.mocked(fetchStockData).mockResolvedValue(fixture);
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
  const frozenCandle = chart.textContent;
  expect(frozenCandle).not.toBe(initialCandle);

  fireEvent.click(unbatched);
  expect(screen.getByRole('button', { name: 'Run unbatched replay' })).toBe(
    unbatched
  );
  expect(document.activeElement).toBe(unbatched);
  expect(unbatched.disabled).toBe(false);
  expect(batched.disabled).toBe(false);
  advance(500);
  expect(screen.queryByText('1/4')).toBeNull();
  expect(chart.textContent).toBe(frozenCandle);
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
  }
);
