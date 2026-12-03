# Stock Dashboard

A React and TypeScript dashboard with interactive D3/SVG charts for SPY and IBIT. Compare per-tick and animation-frame chart updates using simulated ticks seeded from historical closes, or explore daily and weekly prices in the sortable history.

**[Live demo](https://nlevick.github.io/stock-dashboard/)** · [Architecture](src/docs/ARCHITECTURE.md)

## Replay benchmark

Choose **IBIT** or **SPY**, select **Simulated live**, and run **Unbatched** and **Batched** below the chart. Both modes start with the same 250 preloaded one-second candles, show the most recent 30, and replay all 12,000 ticks. Unbatched requests a chart update on every received tick. Batched requests at most one update per animation frame.

### Measured results

IBIT candlestick chart, median of five runs per mode.

| Metric | Unbatched | Batched |
| --- | ---: | ---: |
| Ticks received | 12,000 / 12,000 | 12,000 / 12,000 |
| Replay duration | 6.001 s | 6.012 s |
| Chart update requests | 12,000 | 193 |
| Tick-to-chart latency (p95) | 0.6 ms | 34.5 ms |

Batching reduced chart update requests by **98.4%**. Both modes processed roughly 2,000 ticks per second and produced the same final candlesticks and volume bars. Batched requests ranged from 179 to 221. Its p95 tick-to-chart latency ranged from 28.4 to 40.1 ms, while Unbatched ranged from 0.6 to 0.7 ms. Waiting for a frame trades some update latency for fewer requests.

Across runs, the maximum delay from scheduled to actual tick delivery ranged from 16.1 to 138.5 ms in Unbatched and from 5.9 to 10.9 ms in Batched. That delay occurs before the tick-to-chart latency timer starts.

**Measurement setup.** The December 3, 2026 runs used a standard production preview built from local revision `a49acf6`. The production JavaScript and CSS match `8eb1d7e`, the current replay implementation. Chromium 159.0.8154.6 ran on EndeavourOS with an Intel Xeon E3-1505M v5, a focused tab in a 1276 × 671 viewport, and an isolated 60 Hz virtual display. The IBIT trace starts from its November 20, 2026 close of $33.02. One additional run in each mode verified SPY.

### Reproduce the comparison

1. Start the local production preview. Select **IBIT**, **Simulated live**, and **Candles**. Keep the tab in the foreground with the same viewport throughout. [Local setup](#run-locally).
2. Warm up each mode with one full replay. Then record five completed runs per mode, alternating which mode goes first in each pair. The **X** cancels the active run. For the selected ticker, the comparison keeps the latest uninterrupted result for each mode and chart style.
3. Save the `Replay benchmark` entry from the browser console after each run and calculate the median per metric. Record your browser, device, viewport, and display refresh rate with the results. The console entries include unrounded values, actual tick delivery rates, delivery lag, and animation-frame callback diagnostics.

**Replay duration** runs from the start of the replay through the final chart commit. **Chart update requests** count state update requests. React can combine requests into one commit. **Tick-to-chart latency** runs from receipt of each tick to the first chart DOM commit that includes it, before paint. Each replay reports its own 95th percentile, and the table takes the median of those run-level p95 values.

The trace targets 2,000 ticks per second for six seconds. The fixed seed makes the tick sequence repeatable, while browser scheduling determines the actual delivery times. [Replay architecture](src/docs/ARCHITECTURE.md#simulated-replay).

## Historical prices

Sort or scroll the history and select a row to pin its date on the chart. The chart supports keyboard and touch inspection. The dashboard shows loading and retry states when fetching history.

![Stock Dashboard in dark mode with a historical SPY row pinned to the matching candlestick](src/docs/dashboard.png)

## Run locally

Use Node.js 22.12 or later. The production build includes the same historical snapshot as the public demo and needs no API key.

```sh
npm ci
npm run build
npm run preview
```

Open `/stock-dashboard/` at the address printed by Vite.

To develop against Alpha Vantage, set `VITE_ALPHA_VANTAGE_KEY` in
`.env.development.local` and run `npm run dev`.
[Get an API key](https://www.alphavantage.co/support/api-key/)
