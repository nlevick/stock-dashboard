import { memo, useCallback, type ReactNode } from 'react';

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
import { useLiveReplay } from '@/features/live/useLiveReplay';

const ReplayChart = memo(CandlestickChart);
const WorkspaceChartControls = memo(ChartControls);

export function PriceWorkspace({
  liveSymbol,
  controls,
  history,
}: {
  liveSymbol: InstrumentSymbol | null;
  controls: ChartControlsProps;
  history: { quote: ReactNode; chart: ReactNode; table: ReactNode } | null;
}) {
  const { view, onViewChange } = controls;
  const { seed, seedRequest, data, playback, stopPlayback } =
    useLiveReplay(liveSymbol);
  const selectView = useCallback(
    (nextView: ChartView) => {
      if (view === nextView) return;
      stopPlayback('Chart style changed. Run the burst again.');
      onViewChange(nextView);
    },
    [onViewChange, stopPlayback, view]
  );

  return (
    <>
      <section
        className="price-history glass-panel"
        aria-label={liveSymbol ? 'Simulated price chart' : 'Price history'}
      >
        {liveSymbol ? (
          <QuoteHeader
            symbol={liveSymbol}
            latest={data[data.length - 1]}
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
            interval="live"
            view={view}
            loading={seedRequest.loading}
            status={
              playback.totalTicks ? undefined : (
                <DataStatus
                  loading={seedRequest.loading}
                  error={seedRequest.error}
                  empty
                  emptyMessage="Replay seed unavailable."
                  errorLabel="Replay seed unavailable"
                  retry={seedRequest.retry}
                />
              )
            }
          />
        ) : (
          history?.chart
        )}
      </section>
      {liveSymbol ? <BenchmarkPanel {...playback} /> : history?.table}
    </>
  );
}
