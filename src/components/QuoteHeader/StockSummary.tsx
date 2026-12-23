import { useId } from 'react';

import { Statistic } from '@/components/ui/Statistic/Statistic';
import type { StockDataPoint } from '@/types/stock';
import {
  formatObservationDate,
  formatPrice,
  formatShareCount,
} from '@/utils/stockFormatting';

export function StockSummary({
  observation,
  replay = false,
}: {
  observation?: StockDataPoint;
  replay?: boolean;
}) {
  const heading = useId();

  return (
    <div className="quote-summary">
      <h3 className="visually-hidden" id={heading}>
        {replay ? 'Replay statistics' : 'Daily statistics'}
      </h3>
      <div className="stock-summary" role="group" aria-labelledby={heading}>
        {!replay && (
          <dl className="visually-hidden">
            <Statistic
              label="Open"
              value={observation ? formatPrice(observation.open) : '—'}
            />
            <Statistic
              label="Day range"
              value={
                observation
                  ? `${formatPrice(observation.low)} – ${formatPrice(observation.high)}`
                  : '—'
              }
            />
            <Statistic
              label="Volume"
              value={observation ? formatShareCount(observation.volume) : '—'}
            />
          </dl>
        )}
        <dl>
          <Statistic
            label="At close"
            value={
              observation ? (
                <time dateTime={observation.date}>
                  {formatObservationDate(observation.date)}
                </time>
              ) : (
                '—'
              )
            }
          />
        </dl>
      </div>
    </div>
  );
}
