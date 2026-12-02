import { CandlestickIcon } from '@/components/icons/CandlestickIcon';
import { LineChartIcon } from '@/components/icons/LineChartIcon';
import { OhlcBarIcon } from '@/components/icons/OhlcBarIcon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { StockInterval } from '@/types/stock';

const modeOptions = [
  { value: 'history', label: 'History' },
  { value: 'live', label: 'Simulated live' },
] as const;

const intervalOptions = [
  { value: 'daily', label: '1D' },
  { value: 'weekly', label: '1W' },
] as const;

const viewOptions = [
  {
    value: 'candles',
    label: 'Candles',
    title: 'Candles',
    icon: <CandlestickIcon />,
  },
  { value: 'bars', label: 'Bars', title: 'OHLC bars', icon: <OhlcBarIcon /> },
  { value: 'line', label: 'Line', title: 'Line', icon: <LineChartIcon /> },
] as const;

export type ChartView = (typeof viewOptions)[number]['value'];
export type ChartMode = (typeof modeOptions)[number]['value'];

export interface ChartControlsProps {
  mode: ChartMode;
  interval: StockInterval;
  view: ChartView;
  onModeChange: (mode: ChartMode) => void;
  onIntervalChange: (interval: StockInterval) => void;
  onViewChange: (view: ChartView) => void;
}

export function ChartControls({
  mode,
  interval,
  view,
  onModeChange,
  onIntervalChange,
  onViewChange,
}: ChartControlsProps) {
  return (
    <div className="chart-controls">
      <SegmentedControl
        className="chart-modes"
        label="Chart mode"
        options={modeOptions}
        value={mode}
        onChange={onModeChange}
      />
      <div className="chart-interval-slot">
        {mode === 'live' ? (
          <span className="chart-live-interval">
            <span className="visually-hidden">Bar interval </span>1s
          </span>
        ) : (
          <SegmentedControl
            className="chart-intervals"
            label="Bar interval"
            options={intervalOptions}
            value={interval}
            onChange={onIntervalChange}
          />
        )}
      </div>
      <SegmentedControl
        className="chart-views"
        label="Chart style"
        options={viewOptions}
        value={view}
        onChange={onViewChange}
      />
    </div>
  );
}
