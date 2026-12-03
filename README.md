# Stock Dashboard

A React and TypeScript dashboard for exploring daily and weekly prices for SPY and IBIT. It uses D3 and SVG for interactive charts alongside a sortable price history.

**[Published demo](https://nlevick.github.io/stock-dashboard/)** · [Architecture](src/docs/ARCHITECTURE.md)

![SPY price history with a table row pinned to its matching candlestick](src/docs/dashboard.png)

I built it as a small, rate-limited API dashboard. Sort and scroll the price history, then select a row to pin that date on the chart. The chart supports keyboard and touch inspection. Use the theme button to switch between light and dark.

## Simulated live

Trades can arrive faster than the screen refreshes. I built a replay to compare requesting a chart update for every tick with batching updates by animation frame. Each run delivers the same burst of 12,000 simulated ticks over six seconds of simulated time. Every tick contributes to its one-second candle.

Simulated live fetches the selected ticker’s bundled daily JSON snapshot in both development and production. It takes the latest close as the starting price, then generates, replays, and aggregates the ticks in the browser. History uses Alpha Vantage in development and bundled snapshots in production. The production build can run entirely on static hosting.

In the IBIT benchmark, batching cut chart update requests by **98.4%** and produced the same final candles. The tradeoff is a longer wait for each tick to show up in the chart.

In the local preview, choose SPY or IBIT and select **Simulated live**. Use **Unbatched** and **Batched** under **Replay benchmark** to compare the two modes.

<details>
<summary>Benchmark notes</summary>

Across five runs per mode on the IBIT candlestick chart, the median went from 12,000 to 193 chart update requests. The median p95 time from tick receipt to chart commit rose from 0.6 ms to 34.5 ms. I kept the tab in the foreground, warmed up each mode once, and alternated which ran first.

</details>

## Run locally

Use Node.js 22.12 or later. The production build reads bundled historical snapshots and needs no API key.

```sh
npm ci
npm run build
npm run preview
```

Open `/stock-dashboard/` at the address printed by Vite.

To fetch history from Alpha Vantage in development, set `VITE_ALPHA_VANTAGE_KEY` in
`.env.development.local` and run `npm run dev`.
[Get an API key](https://www.alphavantage.co/support/api-key/)
