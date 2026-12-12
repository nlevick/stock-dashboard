import { memo, useId } from 'react';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { PlayIcon } from '@/components/icons/PlayIcon';
import { Button } from '@/components/ui/Button/Button';
import { formatShareCount } from '@/utils/stockFormatting';

import { candlesMatch, CANDLE_DURATION_MS } from './candleSeries';
import type { PublishMode } from './candlePublisher';
import type { ReplayResult } from './replayMetrics';
import { REPLAY_TICK_COUNT, REPLAY_TICKS_PER_SECOND } from './tickReplay';

const decimal = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
}).format;
const metrics = [
  ['Replay duration', 'elapsedMs', (ms: number) => `${decimal(ms / 1_000)} s`],
  ['Chart update requests', 'publishes', formatShareCount],
  [
    'Tick-to-chart latency (p95)',
    'p95TickToChartMs',
    (ms: number) => `${decimal(ms)} ms`,
    'Time from tick receipt to the React chart commit that first includes it, at the 95th percentile.',
  ],
] as const;

const modes = [
  { mode: 'tick', label: 'Unbatched' },
  { mode: 'frame', label: 'Batched' },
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
          unbatched and {decimal(frame.p95TickToChartMs)} ms batched.
        </span>
      )}
    </span>
  );
}

export const BenchmarkPanel = memo(function BenchmarkPanel({
  results,
  activeMode,
  progress,
  totalTicks,
  message,
  onPlayback,
}: {
  results: Partial<Record<PublishMode, ReplayResult>>;
  activeMode: PublishMode | null;
  progress: Pick<ReplayResult, 'ticks' | 'publishes'>;
  totalTicks: number;
  message?: string;
  onPlayback: (mode: PublishMode) => void;
}) {
  const heading = useId();

  return (
    <section
      className="benchmark table-panel glass-panel"
      aria-labelledby={heading}
    >
      <h2 id={heading}>Replay benchmark</h2>
      <p className="benchmark-intro">
        Run both modes with the same {formatShareCount(REPLAY_TICK_COUNT)}{' '}
        trades over {REPLAY_TICK_COUNT / REPLAY_TICKS_PER_SECOND} simulated
        seconds. Unbatched requests a chart update per trade. Batched requests
        one per animation frame.
      </p>
      <table aria-label="Replay results by mode">
        <thead>
          <tr>
            <th scope="col">Metric</th>
            {modes.map(({ mode, label }) => {
              const active = mode === activeMode;
              const action = active ? 'Cancel' : 'Run';
              const playbackLabel = `${action} ${label.toLowerCase()} replay`;
              return (
                <th key={mode} scope="col" aria-label={label}>
                  <Button
                    className="benchmark-playback"
                    disabled={
                      totalTicks === 0 || (activeMode !== null && !active)
                    }
                    title={playbackLabel}
                    aria-label={playbackLabel}
                    onClick={() => onPlayback(mode)}
                  >
                    {active ? <CloseIcon /> : <PlayIcon />}
                    {label}
                  </Button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Ticks received</th>
            {modes.map(({ mode }) => {
              const active = mode === activeMode;
              const ticks = active ? progress.ticks : results[mode]?.ticks;
              const expectedTicks = active
                ? totalTicks
                : results[mode]?.expectedTicks;
              return (
                <td
                  key={mode}
                  data-empty={ticks == null || undefined}
                  aria-label={ticks == null ? 'No completed run' : undefined}
                >
                  {ticks == null || expectedTicks == null ? (
                    '—'
                  ) : (
                    <>
                      {formatShareCount(ticks)}/<wbr />
                      {formatShareCount(expectedTicks)}
                    </>
                  )}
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
                  ? metric === 'publishes'
                    ? progress.publishes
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
        {message}
        {!activeMode && results.tick && results.frame && (
          <Comparison tick={results.tick} frame={results.frame} />
        )}
      </p>
    </section>
  );
});
