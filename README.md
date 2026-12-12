# Stock Dashboard

A React and TypeScript dashboard for exploring daily and weekly prices for SPY and IBIT. It uses D3 and SVG for interactive charts alongside a sortable price history.

**[Published demo](https://nlevick.github.io/stock-dashboard/)** · [Architecture](src/docs/ARCHITECTURE.md)

![SPY price history with a table row pinned to its matching candlestick](src/docs/dashboard.png)

I built it as a small, rate-limited API dashboard. Sort and scroll the price history, then select a row to pin that date on the chart. The chart supports keyboard and touch inspection. Use the theme button to switch between light and dark.

## Simulated live

Can React update the chart less often and still produce identical candles? Choose SPY or IBIT, open **Simulated live**, and select **Compare**. Keep the tab visible while the dashboard replays the same 12,000 simulated trades twice.

1. **Per trade** requests a chart update after every trade.
2. After a one-second pause, the chart resets. **Per refresh** groups trades into at most one update request per animation frame.

Both passes start with the same 12 candles to the left of **Replay start**. Every trade contributes to one of the six one-second candles on the right. **Cancel** stops the comparison and keeps the last chart on screen. Select **Compare** to start both passes again.

The summary shows how the **React commits** count changed only if both passes processed every trade and all six candles match. React can combine several requests into one commit. Check **Tick-to-chart latency (p95)** separately. Fewer commits can come with higher, lower or similar latency.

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
