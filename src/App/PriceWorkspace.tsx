import { memo, useCallback, useRef, type ReactNode } from 'react';

import { CandlestickChart } from '@/components/CandlestickChart/CandlestickChart';
import {
  ChartControls,
  type ChartControlsProps,
  type ChartView,
} from '@/components/CandlestickChart/ChartControls/ChartControls';
import { DataStatus } from '@/components/DataStatus/DataStatus';
import { QuoteHeader } from '@/components/QuoteHeader/QuoteHeader';
import type { InstrumentSymbol } from '@/data/instruments';
import { BenchmarkPanel } from '@/features/live/BenchmarkPanel';
import type { ReplayPair } from '@/features/live/useLiveReplay';
import { useLiveReplay } from '@/features/live/useLiveReplay';

const ReplayQuote = memo(QuoteHeader);
const ReplayChart = memo(CandlestickChart);
const WorkspaceChartControls = memo(ChartControls);

export function PriceWorkspace({
  liveSymbol,
  controls,
  history,
  results,
  onResult,
}: {
  liveSymbol: InstrumentSymbol | null;
  controls: ChartControlsProps;
  history: { quote: ReactNode; chart: ReactNode; table: ReactNode } | null;
  results?: ReplayPair;
  onResult: (pair?: ReplayPair) => void;
}) {
  const chartRef = useRef<SVGSVGElement>(null);
  const { view, onViewChange } = controls;
  const { seed, seedRequest, data, readout, playback, stopPlayback } =
    useLiveReplay(liveSymbol, view, onResult);
  const selectView = useCallback(
    (nextView: ChartView) => {
      if (view === nextView) return;
      stopPlayback('Chart style changed. Comparison cancelled.');
      onViewChange(nextView);
    },
    [onViewChange, stopPlayback, view]
  );

  return (
    <>
      <span className="visually-hidden" role="status">
        {playback.message}
      </span>
      <section
        className="price-history glass-panel"
        aria-label={liveSymbol ? 'Simulated price chart' : 'Price history'}
      >
        {liveSymbol ? (
          <ReplayQuote
            symbol={liveSymbol}
            latest={readout}
            previous={seed}
            replay
          />
        ) : (
          history?.quote
        )}
        <WorkspaceChartControls {...controls} onViewChange={selectView} />
        {liveSymbol ? (
          <ReplayChart
            key={liveSymbol}
            data={data}
            defaultObservation={readout}
            running={
              playback.activeMode === 'tick' || playback.activeMode === 'frame'
            }
            interval="live"
            view={view}
            loading={seedRequest.loading}
            chartRef={chartRef}
            status={
              playback.totalTicks ? undefined : (
                <DataStatus
                  loading={seedRequest.loading}
                  error={seedRequest.error}
                  empty
                  emptyMessage="Replay seed unavailable."
                  errorLabel="Replay seed unavailable"
                  contentRef={chartRef}
                  retry={seedRequest.retry}
                />
              )
            }
          />
        ) : (
          history?.chart
        )}
      </section>
      {liveSymbol ? (
        <BenchmarkPanel results={results} {...playback} />
      ) : (
        history?.table
      )}
    </>
  );
}
