import {
  memo,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';

import { Statistic } from '@/components/ui/Statistic/Statistic';
import type { ChartSource, StockDataPoint } from '@/types/stock';
import {
  formatObservationDate,
  formatPrice,
  formatReplayTime,
  formatShareCount,
} from '@/utils/stockFormatting';

import { CandlestickPlot } from './CandlestickPlot';
import { buildChartModel, CHART_HEIGHT, CHART_WIDTH } from './chartModel';
import type { ChartView } from './ChartControls/ChartControls';

interface CandlestickChartProps {
  data: readonly StockDataPoint[];
  defaultObservation?: StockDataPoint;
  interval: ChartSource;
  view: ChartView;
  running?: boolean;
  loading?: boolean;
  status?: ReactNode;
  chartRef?: RefObject<SVGSVGElement>;
  // A new object represents a new table activation, even for the same date.
  tablePin?: { date: string };
  onTablePinClear?: () => void;
}

interface ObservationSelection {
  data?: readonly StockDataPoint[];
  date: string;
  source: 'pointer' | 'touch' | 'keyboard';
  announcement?: string;
  tablePin?: CandlestickChartProps['tablePin'];
}

const observationFields = [
  { label: 'Open', key: 'open', format: formatPrice },
  { label: 'High', key: 'high', format: formatPrice },
  { label: 'Low', key: 'low', format: formatPrice },
  { label: 'Close', key: 'close', format: formatPrice },
  { label: 'Volume', key: 'volume', format: formatShareCount },
] as const;

const MIN_CHART_WIDTH = 160;
const MIN_CHART_HEIGHT = 120;

const ChartReadout = memo(function ChartReadout({
  observation,
  live,
  lastClose,
}: {
  observation?: StockDataPoint;
  live: boolean;
  lastClose: boolean;
}) {
  const readoutTime = observation
    ? live
      ? formatReplayTime(observation.date)
      : formatObservationDate(observation.date)
    : '—';

  return (
    <div
      className="chart-observation"
      role="group"
      aria-label="Inspected observation"
    >
      <dl className="chart-readout">
        <Statistic
          label={live ? 'Replay time' : 'Date'}
          value={
            observation && !live ? (
              <time dateTime={observation.date}>{readoutTime}</time>
            ) : (
              readoutTime
            )
          }
        />
        {observationFields.map(({ label, key, format }) => (
          <Statistic
            key={key}
            label={lastClose && key === 'close' ? 'Last close' : label}
            value={observation ? format(observation[key]) : '—'}
          />
        ))}
      </dl>
    </div>
  );
});

export function CandlestickChart({
  data,
  defaultObservation,
  interval,
  view,
  running = false,
  loading = false,
  status,
  chartRef: sharedChartRef,
  tablePin,
  onTablePinClear,
}: CandlestickChartProps) {
  const ownChartRef = useRef<SVGSVGElement>(null);
  const chartRef = sharedChartRef ?? ownChartRef;
  const instructionsId = useId();
  const [{ width, height }, setSize] = useState({
    width: CHART_WIDTH,
    height: CHART_HEIGHT,
  });
  const [observationSelection, setObservationSelection] =
    useState<ObservationSelection | null>(null);
  const live = interval === 'live';
  if (
    observationSelection &&
    ((live
      ? !data.some(({ date }) => observationSelection.date === date)
      : observationSelection.data !== data) ||
      (tablePin && observationSelection.tablePin !== tablePin))
  ) {
    setObservationSelection(null);
  }
  const model = useMemo(
    () => buildChartModel(data, width, height, live),
    [data, width, height, live]
  );
  const hasData = data.length > 0;
  const latestObservation = data[data.length - 1];
  const selectedDate = observationSelection?.date ?? tablePin?.date;
  const selectedIndex = selectedDate
    ? data.findIndex(({ date }) => date === selectedDate)
    : -1;
  const selectedObservation =
    selectedIndex === -1 ? undefined : data[selectedIndex];

  const displayed =
    selectedObservation ?? defaultObservation ?? latestObservation;

  useLayoutEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const measureChart = () => {
      const bounds = chart.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const width = Math.max(MIN_CHART_WIDTH, Math.round(bounds.width));
      const height = Math.max(MIN_CHART_HEIGHT, Math.round(bounds.height));
      setSize((size) =>
        size.width === width && size.height === height
          ? size
          : { width, height }
      );
    };

    measureChart();
    if (typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(measureChart);
    observer.observe(chart);
    return () => observer.disconnect();
  }, [chartRef]);

  function inspect(index: number, source: ObservationSelection['source']) {
    const observation = data[index];
    const { date } = observation;
    if (
      observationSelection?.source !== source ||
      observationSelection.date !== date ||
      source === 'keyboard'
    ) {
      const time = live ? formatReplayTime(date) : formatObservationDate(date);
      const announcement =
        source === 'keyboard'
          ? `${time}. ${observationFields.map(({ label, key, format }) => `${label} ${format(observation[key])}`).join(', ')}.`
          : undefined;
      setObservationSelection({
        data: live ? undefined : data,
        date,
        source,
        announcement,
        tablePin,
      });
    }
    if (source !== 'pointer' && tablePin) onTablePinClear?.();
  }

  function inspectPointer(
    event: PointerEvent<SVGSVGElement>,
    source: 'pointer' | 'touch'
  ) {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!hasData || bounds.width <= 0) return;
    inspect(
      model.indexAt(((event.clientX - bounds.left) * width) / bounds.width),
      source
    );
  }

  function handleChartKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    if (!hasData) return;
    const current = data.findIndex(({ date }) => date === displayed.date);
    const previous = current < 0 ? data.length - 1 : current;
    let index: number;

    switch (event.key) {
      case 'ArrowLeft':
        index = Math.max(0, previous - 1);
        break;
      case 'ArrowRight':
        index = Math.min(data.length - 1, previous + 1);
        break;
      case 'Home':
        index = 0;
        break;
      case 'End':
        index = data.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    inspect(index, 'keyboard');
  }

  return (
    <>
      <ChartReadout
        observation={displayed}
        live={live}
        lastClose={live && running && !selectedObservation}
      />
      <p className="visually-hidden" role="status" aria-atomic="true">
        {observationSelection?.announcement}
      </p>
      <div className="chart-plot" data-empty={!hasData} data-loading={loading}>
        <CandlestickPlot
          data={data}
          interval={interval}
          view={view}
          width={width}
          height={height}
          model={model}
          selectedObservation={selectedObservation}
          instructionsId={instructionsId}
          chartRef={chartRef}
          onKeyDown={handleChartKeyDown}
          onPointerMove={(event) => inspectPointer(event, 'pointer')}
          onPointerUp={(event) => {
            if (event.pointerType === 'touch' && event.isPrimary) {
              inspectPointer(event, 'touch');
            }
          }}
          onPointerLeave={() => {
            if (observationSelection?.source === 'pointer') {
              setObservationSelection(null);
            }
          }}
        />
        <div className="chart-status">{status}</div>
      </div>
      <p id={instructionsId} className="chart-instructions" hidden={!hasData}>
        Arrows inspect. Home/End go to first/last.
      </p>
    </>
  );
}
