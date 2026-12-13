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

## Inspect the controls in Storybook

Run `npm ci` in a fresh checkout, then `npm run storybook`.
Open [Components → SegmentedControl → Overview](http://localhost:6006/?path=/docs/components-segmentedcontrol--overview)
to compare the standalone segmented control with the chart toolbar.
The stories use local state and need no API key or running dashboard.

Open each story below and check its **Interactions** panel. Reload the story to replay the steps.

| Check | Story | Expected result |
| --- | --- | --- |
| T1 | [Controlled selection](http://localhost:6006/?path=/story/components-segmentedcontrol--controlled-selection) | The caller receives `weekly` and only 1W is pressed. |
| T2 | [Icon options](http://localhost:6006/?path=/story/components-segmentedcontrol--icon-options) | Enter selects Line and focus stays on it. |
| T3 | [History](http://localhost:6006/?path=/story/patterns-chartcontrols--history) | Simulated live replaces interval buttons with 1s. History restores 1W. |

Switch the dashboard theme in the toolbar. Inspect hover, selection and keyboard focus
in each story and review the **Accessibility** panel. In **Patterns → ChartControls → Narrow container**,
start at 320px, then use **Width (px)** to compare 384px and 416px. Repeat with touch emulation.

To check the static catalog from the repository root, run the following commands.

```sh
npm run build-storybook
python3 -m http.server 6007 --bind 127.0.0.1 --directory storybook-static
```

Open [the static History story](http://127.0.0.1:6007/?path=/story/patterns-chartcontrols--history)
and refresh it. The catalog runs independently of the dashboard's `/stock-dashboard/` base.
Run `npx vitest run` and `npm run build` separately for the dashboard.
