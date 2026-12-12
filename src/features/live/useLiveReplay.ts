import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { ChartView } from '@/components/CandlestickChart/ChartControls/ChartControls';
import type { InstrumentSymbol } from '@/data/instruments';
import { useStockData } from '@/hooks/useStockData';
import { fetchReplaySnapshot } from '@/services/stockApi';

import { createCandlePublisher, type PublishMode } from './candlePublisher';
import { CANDLE_DURATION_MS, type CandleSnapshot } from './candleSeries';
import { prepareReplay, toObservation } from './replayChartData';
import { measureReplay, type ReplayResult } from './replayMetrics';
import { replayTicks } from './tickReplay';

const INITIAL_PROGRESS = { ticks: 0, publishes: 0, commits: 0 };
const PROGRESS_INTERVAL_MS = 100;
const VISIBLE_CANDLE_LIMIT = 30;

export type ReplayPair = Record<PublishMode, ReplayResult>;

type PlaybackState =
  | { activeMode: null; message?: string; first?: never }
  | { activeMode: PublishMode | 'hold'; message?: never; first?: ReplayResult };

interface ReplaySnapshot {
  candles: CandleSnapshot;
  ticks: number;
}

interface ActiveReplay {
  timer?: ReturnType<typeof setTimeout>;
  transport: ReturnType<typeof replayTicks>;
  publisher: ReturnType<typeof createCandlePublisher>;
  measurement: ReturnType<typeof measureReplay>;
  finish: () => void;
  received: number;
  committedSnapshot: ReplaySnapshot | null;
  publishedAll: boolean;
}

export function useLiveReplay(
  symbol: InstrumentSymbol | null,
  view: ChartView,
  onResult: (pair?: ReplayPair) => void
) {
  const seedRequest = useStockData(symbol, 'daily', fetchReplaySnapshot);
  const observations = seedRequest.stockData?.data;
  const seed = observations?.[observations.length - 1];
  const closeCents = seed ? Math.round(seed.close * 100) : 0;
  const prepared = useMemo(
    () => (closeCents > 0 ? prepareReplay(closeCents) : null),
    [closeCents]
  );
  const [playback, setPlayback] = useState<PlaybackState>({ activeMode: null });
  const [progress, setProgress] = useState(INITIAL_PROGRESS);
  const [snapshot, setSnapshot] = useState<ReplaySnapshot | null>(null);
  const [previousSymbol, setPreviousSymbol] = useState(symbol);
  if (symbol !== previousSymbol) {
    setPreviousSymbol(symbol);
    setPlayback({
      activeMode: null,
      message: playback.activeMode ? 'Comparison cancelled.' : undefined,
    });
    setProgress(INITIAL_PROGRESS);
    setSnapshot(null);
  }
  const activeReplay = useRef<ActiveReplay | null>(null);
  const closed = snapshot?.candles.closed ?? prepared?.initial;
  const open = snapshot?.candles.open;
  const visibleClosedCount = open
    ? VISIBLE_CANDLE_LIMIT - 1
    : VISIBLE_CANDLE_LIMIT;
  const closedObservations = useMemo(
    () => closed?.slice(-visibleClosedCount).map(toObservation) ?? [],
    [closed, visibleClosedCount]
  );
  const data = useMemo(
    () =>
      open ? [...closedObservations, toObservation(open)] : closedObservations,
    [closedObservations, open]
  );

  // Include the open candle on the final commit or when playback stops.
  const readoutData =
    playback.activeMode && snapshot?.ticks !== prepared?.trace.length
      ? closedObservations
      : data;

  const cancelActiveReplay = useCallback(() => {
    const run = activeReplay.current;
    if (!run) return;
    activeReplay.current = null;
    clearTimeout(run.timer);
    run.transport.cancel();
    run.publisher.cancel();
    run.measurement.stop();
    return run;
  }, []);

  const stopPlayback = useCallback(
    (message?: string) => {
      const run = cancelActiveReplay();
      if (!run) return;
      setSnapshot(run.committedSnapshot);
      setPlayback({ activeMode: null, message });
    },
    [cancelActiveReplay]
  );

  const interrupt = useCallback(() => {
    stopPlayback('Tab hidden. Comparison cancelled.');
  }, [stopPlayback]);

  useLayoutEffect(() => {
    if (!symbol) return;

    function handleVisibility() {
      if (document.hidden) interrupt();
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      cancelActiveReplay();
    };
  }, [cancelActiveReplay, interrupt, symbol]);

  useLayoutEffect(() => {
    const run = activeReplay.current;
    if (!run || !snapshot) return;
    // The SVG has committed this snapshot. A commit can cover several requests.
    run.committedSnapshot = snapshot;
    run.measurement.recordChartCommit(snapshot.ticks);
    if (run.publishedAll) run.finish();
  }, [snapshot]);

  const togglePlayback = useCallback(() => {
    if (activeReplay.current) {
      stopPlayback('Comparison cancelled.');
      return;
    }
    if (!symbol || !prepared || document.hidden) return;
    const { trace, initial } = prepared;
    function startPass(first?: ReplayResult) {
      const mode = first ? 'frame' : 'tick';
      // React queues state updates. Commit the initial chart before starting the clock.
      flushSync(() => {
        setSnapshot(null);
        setProgress(INITIAL_PROGRESS);
        if (!first) onResult();
        setPlayback({ activeMode: mode, first });
      });
      let lastProgressAt = -Infinity;

      const measurement = measureReplay(trace.length);
      const publisher = createCandlePublisher(mode, initial, (candles) => {
        if (activeReplay.current !== run) return;
        measurement.recordPublish();
        setSnapshot({ candles, ticks: run.received });
      });
      const transport = replayTicks(
        trace,
        (tick, deliveredAt, lagMs) => {
          if (activeReplay.current !== run) return;
          if (document.hidden) {
            interrupt();
            return;
          }
          run.received += 1;
          measurement.recordTick(deliveredAt, lagMs);
          publisher.accept(tick);
          if (deliveredAt - lastProgressAt >= PROGRESS_INTERVAL_MS) {
            lastProgressAt = deliveredAt;
            setProgress({
              ticks: run.received,
              publishes: measurement.publishes,
              commits: measurement.commits,
            });
          }
        },
        () =>
          publisher.finish(() => {
            run.publishedAll = true;
            run.finish();
          })
      );
      const run: ActiveReplay = {
        transport,
        publisher,
        measurement,
        finish() {
          if (
            !run.committedSnapshot ||
            measurement.committedTicks < run.received
          )
            return;
          if (activeReplay.current !== run) return;
          if (document.hidden) {
            interrupt();
            return;
          }
          const result = measurement.finish();
          // Exclude the synthetic lead-in and include the final, still-open candle.
          const { closed, open } = run.committedSnapshot.candles;
          const candles = closed.filter((candle) => candle.timestamp >= 0);
          if (open) candles.push(open);
          const last = trace[trace.length - 1];
          const pass = {
            ...result,
            candles,
            expectedCandles:
              1 + Math.floor(last.timestamp / CANDLE_DURATION_MS),
          };
          if (first) {
            activeReplay.current = null;
            setPlayback({ activeMode: null });
            onResult({ tick: first, frame: pass });
          } else {
            setPlayback({ activeMode: 'hold', first: pass });
            run.timer = setTimeout(() => {
              if (activeReplay.current !== run) return;
              if (document.hidden) return interrupt();
              startPass(pass);
            }, 1000);
          }
          console.info('Replay benchmark', { symbol, mode, view, ...result });
        },
        received: 0,
        committedSnapshot: null,
        publishedAll: false,
      };
      activeReplay.current = run;
    }
    startPass();
  }, [prepared, interrupt, onResult, symbol, view, stopPlayback]);

  return {
    seed,
    seedRequest,
    data,
    readout: readoutData[readoutData.length - 1],
    stopPlayback,
    playback: {
      ...playback,
      progress,
      totalTicks: prepared?.trace.length ?? 0,
      onPlayback: togglePlayback,
    },
  };
}
