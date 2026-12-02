import { useCallback, useState } from 'react';

import { CandlestickChart } from '@/components/CandlestickChart/CandlestickChart';
import type {
  ChartMode,
  ChartView,
} from '@/components/CandlestickChart/ChartControls/ChartControls';
import { DashboardShell } from '@/components/DashboardShell/DashboardShell';
import { DataStatus } from '@/components/DataStatus/DataStatus';
import { QuoteHeader } from '@/components/QuoteHeader/QuoteHeader';
import { StockTable } from '@/components/StockTable/StockTable';
import { SymbolRail } from '@/components/SymbolRail/SymbolRail';
import { ThemeToggle } from '@/components/ThemeToggle/ThemeToggle';
import { instruments, type InstrumentSymbol } from '@/data/instruments';
import type { PublishMode } from '@/features/live/candlePublisher';
import type { ReplayResult } from '@/features/live/replayMetrics';
import { useStockData } from '@/hooks/useStockData';
import { useTheme } from '@/hooks/useTheme';
import type { StockDataPoint, StockInterval } from '@/types/stock';

import { PriceWorkspace } from './PriceWorkspace';

interface Selection {
  symbol: InstrumentSymbol;
  interval: StockInterval;
  mode: ChartMode;
}

interface Prices extends Pick<Selection, 'symbol' | 'interval'> {
  quote: readonly StockDataPoint[];
  history: readonly StockDataPoint[];
}

type ReplayResults = Partial<Record<PublishMode, ReplayResult>>;

const noObservations: readonly StockDataPoint[] = [];
const noResults: ReplayResults = {};

function App() {
  const { theme, toggleTheme } = useTheme();
  const [{ symbol, interval, mode }, setSelection] = useState<Selection>({
    symbol: instruments[0].symbol,
    interval: 'daily',
    mode: 'history',
  });
  const [results, setResults] = useState<
    Partial<Record<ChartView, ReplayResults>>
  >({});
  const [view, setView] = useState<ChartView>('candles');
  const [previous, setPrevious] = useState<Prices | null>(null);
  const [tablePin, setTablePin] = useState<{
    series: string;
    date: string;
  } | null>(null);
  const live = mode === 'live';
  const daily = useStockData(live ? null : symbol);
  const weekly = useStockData(
    !live && interval === 'weekly' ? symbol : null,
    'weekly'
  );
  const active = interval === 'daily' ? daily : weekly;
  // Weekly history and the daily quote can arrive at different times.
  const pending = daily.loading || active.loading;
  const showingPrevious = pending && previous !== null;
  const displayed: Prices = showingPrevious
    ? previous
    : {
        symbol,
        interval,
        quote: daily.stockData?.data ?? noObservations,
        history: active.stockData?.data ?? noObservations,
      };
  const { quote, history } = displayed;
  const historyLoading = active.loading || showingPrevious;
  const series = `${displayed.symbol}-${displayed.interval}`;
  const activePin =
    !live &&
    tablePin?.series === series &&
    history.some(({ date }) => date === tablePin.date)
      ? tablePin
      : undefined;
  if (tablePin && !activePin) setTablePin(null);

  const recordResult = useCallback(
    (mode: PublishMode, result: ReplayResult) => {
      setResults((previous) => ({
        ...previous,
        [view]: { ...previous[view], [mode]: result },
      }));
    },
    [view]
  );

  function select(next: Selection) {
    if (
      next.symbol === symbol &&
      next.interval === interval &&
      next.mode === mode
    ) {
      return;
    }
    setPrevious(!live && (quote.length || history.length) ? displayed : null);
    if (next.symbol !== symbol) setResults({});
    setSelection(next);
  }

  function retry(load: () => void) {
    setPrevious(null);
    load();
  }

  const historicalContent = live
    ? null
    : {
        quote: (
          <QuoteHeader
            symbol={displayed.symbol}
            latest={quote[quote.length - 1]}
            previous={quote[quote.length - 2]}
            status={
              interval === 'weekly' &&
              !showingPrevious &&
              quote.length === 0 &&
              (!daily.loading || !historyLoading) && (
                <DataStatus
                  loading={daily.loading}
                  error={daily.error}
                  empty
                  emptyMessage="Daily close unavailable."
                  errorLabel="Daily close unavailable"
                  retry={() => retry(daily.retry)}
                  retryLabel="Retry daily close"
                />
              )
            }
          />
        ),
        chart: (
          <CandlestickChart
            data={history}
            interval={displayed.interval}
            view={view}
            loading={historyLoading}
            tablePin={activePin}
            onTablePinClear={() => setTablePin(null)}
            status={
              <DataStatus
                loading={historyLoading}
                error={active.error}
                empty={history.length === 0}
                emptyMessage={`No ${interval} observations returned.`}
                errorLabel={
                  interval === 'weekly'
                    ? 'Weekly history unavailable'
                    : 'Daily history unavailable'
                }
                retry={() => retry(active.retry)}
              />
            }
          />
        ),
        table: (
          <StockTable
            observations={history}
            series={series}
            selectedDate={activePin?.date}
            onObservationSelect={(date) => setTablePin({ series, date })}
          />
        ),
      };

  return (
    <DashboardShell
      rail={
        <SymbolRail
          symbol={symbol}
          onSelect={(symbol) => select({ symbol, interval, mode })}
        />
      }
      themeControl={<ThemeToggle theme={theme} onToggle={toggleTheme} />}
    >
      <PriceWorkspace
        liveSymbol={live ? symbol : null}
        results={results[view] ?? noResults}
        onResult={recordResult}
        history={historicalContent}
        controls={{
          mode,
          interval,
          view,
          onModeChange: (mode) => select({ symbol, interval, mode }),
          onIntervalChange: (interval) => select({ symbol, interval, mode }),
          onViewChange: setView,
        }}
      />
    </DashboardShell>
  );
}

export default App;
