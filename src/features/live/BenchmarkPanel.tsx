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

function difference(before: number, after: number, label: string) {
  if (!before) return label;
  if (before === after) return `Same number of ${label}`;
  const percent = (100 * Math.abs(before - after)) / before;
  const amount = percent < 0.05 ? '<0.1' : decimal(percent);
  return (
    <>
      <span>{amount}%</span> {after < before ? 'fewer' : 'more'} {label}
    </>
  );
}

function Comparison({ tick, frame, count }: ReplayPair & { count: number }) {
  if (
    tick.ticks !== count ||
    frame.ticks !== count ||
    tick.ticks !== tick.expectedTicks ||
    frame.ticks !== frame.expectedTicks
  ) {
    return (
      <strong className="benchmark-warning">
        Incomplete tick counts. Compare again.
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
        Replay candles differ or are incomplete.
      </strong>
    );
  }
  const scale = Math.max(1, tick.commits, frame.commits);
  const candles = tick.candles.length;
  return (
    <span className="benchmark-comparison">
      <strong>
        {difference(tick.commits, frame.commits, 'React commits')}
      </strong>
      {modes.map(({ mode, label }) => {
        const commits = mode === 'tick' ? tick.commits : frame.commits;
        return (
          <span key={mode} className="commit-row">
            {label}
            <span className="commit-track" aria-hidden="true">
              <span style={{ width: `${(100 * commits) / scale}%` }} />
            </span>
            <span>{formatShareCount(commits)}</span>
          </span>
        );
      })}
      <span className="benchmark-match">
        <span aria-hidden="true">✓ </span>
        {candles === 1
          ? 'The replay candle matches.'
          : `All ${candles} replay candles match`}
      </span>
      <span>
        {tick.publishes === 0
          ? `Chart update requests ${formatShareCount(tick.publishes)} vs ${formatShareCount(frame.publishes)}`
          : difference(
              tick.publishes,
              frame.publishes,
              'chart update requests'
            )}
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
      <div className="benchmark-results">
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
            <Comparison
              count={count}
              tick={results.tick}
              frame={results.frame}
            />
          )}
        </p>
      </div>
    </section>
  );
});
