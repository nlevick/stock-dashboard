import { memo, useId } from 'react';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { PlayIcon } from '@/components/icons/PlayIcon';
import { Button } from '@/components/ui/Button/Button';
import { formatShareCount } from '@/utils/stockFormatting';

import { candlesMatch, CANDLE_DURATION_MS } from './candleSeries';
import type { PublishMode } from './candlePublisher';
import type { ReplayPair } from './useLiveReplay';
import type { ReplayResult } from './replayMetrics';
import { REPLAY_TICK_COUNT } from './tickReplay';

const decimal = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
}).format;
const metrics = [
  ['Replay duration', 'elapsedMs', (ms: number) => `${decimal(ms / 1_000)} s`],
  ['Chart update requests', 'publishes', formatShareCount],
  ['React commits', 'commits', formatShareCount],
  [
    'Tick-to-chart latency (p95)',
    'p95TickToChartMs',
    (ms: number) => `${decimal(ms)} ms`,
    'Time from tick receipt to the React chart commit that first includes it, at the 95th percentile.',
  ],
] as const;

const modes = [
  { mode: 'tick', label: 'Per trade' },
  { mode: 'frame', label: 'Per refresh' },
] as const;

function Comparison({
  tick,
  frame,
}: {
  tick: ReplayResult;
  frame: ReplayResult;
}) {
  if (
    tick.ticks !== frame.ticks ||
    tick.ticks !== tick.expectedTicks ||
    frame.ticks !== frame.expectedTicks
  ) {
    return (
      <strong className="benchmark-warning">
        Incomplete tick counts. Run both modes again.
      </strong>
    );
  }
  if (
    tick.candles.length !== tick.expectedCandles ||
    frame.candles.length !== frame.expectedCandles ||
    tick.candles.some((c, i) => c.timestamp !== i * CANDLE_DURATION_MS) ||
    !candlesMatch(tick.candles, frame.candles)
  ) {
    return (
      <strong className="benchmark-warning">
        The replay candles differ between modes.
      </strong>
    );
  }
  const reduction = (100 * (tick.publishes - frame.publishes)) / tick.publishes;
  const count = tick.candles.length;
  return (
    <span className="benchmark-comparison">
      <strong>
        {reduction === 0
          ? 'Both modes requested the same number of chart updates'
          : `${decimal(Math.abs(reduction))}% ${reduction > 0 ? 'fewer' : 'more'} chart update requests with batching`}
      </strong>
      <span>
        Both modes processed {formatShareCount(tick.ticks)} trades.{' '}
        {count === 1
          ? 'The replay candle matches.'
          : `All ${count} replay candles match.`}
      </span>
      {tick.p95TickToChartMs !== null && frame.p95TickToChartMs !== null && (
        <span>
          Tick-to-chart latency (p95) was {decimal(tick.p95TickToChartMs)} ms
          per trade and {decimal(frame.p95TickToChartMs)} ms per refresh.
        </span>
      )}
    </span>
  );
}

export const BenchmarkPanel = memo(function BenchmarkPanel({
  results: completed,
  first,
  activeMode,
  progress,
  totalTicks,
  onPlayback,
}: {
  results?: ReplayPair;
  first?: ReplayResult;
  activeMode: PublishMode | 'hold' | null;
  progress: Pick<ReplayResult, 'ticks' | 'publishes' | 'commits'>;
  totalTicks: number;
  onPlayback: () => void;
}) {
  const heading = useId();
  const count = totalTicks || REPLAY_TICK_COUNT;
  const results: Partial<ReplayPair> = activeMode
    ? { tick: first }
    : (completed ?? {});
  const phase =
    activeMode === 'tick'
      ? 'Per trade running.'
      : activeMode === 'hold'
        ? 'Per trade complete. Per refresh starts in one second.'
        : activeMode === 'frame'
          ? 'Per refresh running.'
          : undefined;

  return (
    <section
      className="benchmark table-panel glass-panel"
      aria-labelledby={heading}
    >
      <div className="benchmark-heading">
        <h2 id={heading}>Replay benchmark</h2>
        <Button
          className="benchmark-playback"
          disabled={!totalTicks}
          onClick={onPlayback}
        >
          {activeMode ? <CloseIcon /> : <PlayIcon />}
          {activeMode ? 'Cancel' : 'Compare'}
        </Button>
      </div>
      <p className="benchmark-intro">
        Replay the same {formatShareCount(count)} trades twice, updating the
        chart after each trade or grouping trades by screen refresh.
      </p>
      <table aria-label="Replay results by mode">
        <thead>
          <tr>
            <th scope="col">Metric</th>
            {modes.map(({ mode, label }) => (
              <th
                key={mode}
                scope="col"
                data-active={mode === activeMode || undefined}
              >
                {label}
                {mode === activeMode && (
                  <span className="visually-hidden"> running</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Ticks received</th>
            {modes.map(({ mode, label }) => {
              const active = mode === activeMode;
              const ticks = active
                ? progress.ticks
                : (results[mode]?.ticks ?? 0);
              return (
                <td key={mode} data-active={active || undefined}>
                  {formatShareCount(ticks)}/{formatShareCount(count)}
                  <span
                    className="tick-track"
                    role="progressbar"
                    aria-label={label + ' ticks received'}
                    aria-valuemin={0}
                    aria-valuenow={ticks}
                    aria-valuemax={count}
                  >
                    <span style={{ width: `${(100 * ticks) / count}%` }} />
                  </span>
                </td>
              );
            })}
          </tr>
          {metrics.map(([label, metric, format, description]) => (
            <tr key={metric}>
              <th scope="row" title={description}>
                {label}
              </th>
              {modes.map(({ mode }) => {
                const active = mode === activeMode;
                const result = results[mode];
                const value = active
                  ? metric === 'publishes' || metric === 'commits'
                    ? progress[metric]
                    : undefined
                  : result?.[metric];
                const emptyLabel = active
                  ? 'Run in progress'
                  : result
                    ? 'Unavailable'
                    : 'No completed run';
                return (
                  <td
                    key={mode}
                    data-active={active || undefined}
                    data-empty={value == null || undefined}
                    aria-label={value == null ? emptyLabel : undefined}
                  >
                    {value == null ? '—' : format(value)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="benchmark-status" role="status">
        <span className="visually-hidden">{phase}</span>
        {!activeMode && results.tick && results.frame && (
          <Comparison tick={results.tick} frame={results.frame} />
        )}
      </p>
    </section>
  );
});
