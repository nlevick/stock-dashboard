import { memo, useId } from 'react';

import { ArrowLeftIcon } from '@/components/icons/ArrowLeftIcon';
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

function commitDifference(before: number, after: number) {
  if (before === after) return 'Same number of React commits';
  if (!before) return 'More React commits';
  const percent = (100 * Math.abs(before - after)) / before;
  const amount = percent < 0.05 ? '<0.1' : decimal(percent);
  return (
    <>
      <span>{amount}%</span> {after < before ? 'fewer' : 'more'} React commits
    </>
  );
}

function comparisonWarning({ tick, frame }: ReplayPair, count: number) {
  if (
    tick.ticks !== count ||
    frame.ticks !== count ||
    tick.ticks !== tick.expectedTicks ||
    frame.ticks !== frame.expectedTicks
  ) {
    return 'Incomplete trade counts. Compare again.';
  }
  if (
    tick.candles.length !== tick.expectedCandles ||
    frame.candles.length !== frame.expectedCandles ||
    tick.candles.some((c, i) => c.timestamp !== i * CANDLE_DURATION_MS) ||
    !candlesMatch(tick.candles, frame.candles)
  ) {
    return 'Replay candles differ or are incomplete.';
  }
}

function Comparison({ tick, frame }: ReplayPair) {
  const candles = tick.candles.length;
  return (
    <span className="benchmark-comparison">
      <strong>{commitDifference(tick.commits, frame.commits)}</strong>
      <span className="benchmark-match">
        <span aria-hidden="true">✓ </span>
        {candles === 1
          ? 'The replay candle matches.'
          : `All ${candles} replay candles match`}
      </span>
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
  const pair = activeMode ? undefined : completed;
  const warning = pair && comparisonWarning(pair, count);
  const comparison = warning ? undefined : pair;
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
          icon={activeMode ? <CloseIcon /> : <PlayIcon />}
          disabled={!totalTicks}
          onClick={onPlayback}
        >
          {activeMode ? 'Cancel' : 'Compare'}
        </Button>
      </div>
      <p className="benchmark-intro">
        Compare two ways to chart {formatShareCount(count)} trades. Keep this
        tab visible for about 13 seconds.
      </p>
      <div className="benchmark-results">
        <div className="benchmark-table">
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
                <th scope="row">Trades received</th>
                {modes.map(({ mode, label }) => {
                  const active = mode === activeMode;
                  const ticks = active
                    ? progress.ticks
                    : (results[mode]?.ticks ?? 0);
                  return (
                    <td key={mode} data-active={active || undefined}>
                      {formatShareCount(ticks)}
                      <span className="trade-total">
                        /{formatShareCount(count)}
                      </span>
                      <span
                        className="tick-track"
                        role="progressbar"
                        aria-label={'Trades received, ' + label.toLowerCase()}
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
                <tr
                  key={metric}
                  className={
                    comparison && metric === 'commits'
                      ? 'commit-row'
                      : undefined
                  }
                >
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
                        {comparison &&
                          metric === 'commits' &&
                          mode === 'frame' && <ArrowLeftIcon />}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="benchmark-status" role="status">
          <span className="visually-hidden">{phase}</span>
          {warning && <strong className="benchmark-warning">{warning}</strong>}
          {comparison && <Comparison {...comparison} />}
        </p>
      </div>
    </section>
  );
});
