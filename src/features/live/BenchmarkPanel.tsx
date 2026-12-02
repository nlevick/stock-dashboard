import { memo, useId } from 'react';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { PlayIcon } from '@/components/icons/PlayIcon';
import { Button } from '@/components/ui/Button/Button';
import { formatShareCount } from '@/utils/stockFormatting';

import type { PublishMode } from './candlePublisher';

const modes = [
  { mode: 'tick', label: 'Unbatched' },
  { mode: 'frame', label: 'Batched' },
] as const;

export const BenchmarkPanel = memo(function BenchmarkPanel({
  activeMode,
  progress,
  totalTicks,
  message,
  onPlayback,
}: {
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
      <h2 id={heading}>Replay</h2>
      <table aria-label="Replay progress by mode">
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
              return (
                <td
                  key={mode}
                  data-empty={!active || undefined}
                  aria-label={active ? undefined : 'No active run'}
                >
                  {!active ? (
                    '—'
                  ) : (
                    <>
                      {formatShareCount(progress)}/<wbr />
                      {formatShareCount(totalTicks)}
                    </>
                  )}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
      <p className="benchmark-status" role="status">
        {message}
      </p>
    </section>
  );
});
