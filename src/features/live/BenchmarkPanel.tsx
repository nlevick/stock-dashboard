import { memo, useId } from 'react';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { PlayIcon } from '@/components/icons/PlayIcon';
import { Button } from '@/components/ui/Button/Button';
import { formatShareCount } from '@/utils/stockFormatting';

import type { PublishMode } from './candlePublisher';
import type { ReplayResult } from './replayMetrics';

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
  progress: number;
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
              const ticks = active ? progress : results[mode]?.ticks;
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
                const result = active ? undefined : results[mode];
                const value = result?.[metric];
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
      </p>
    </section>
  );
});
