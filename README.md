# Stock Dashboard

A React and TypeScript dashboard for exploring daily and weekly prices for SPY and IBIT. It uses D3 and SVG for interactive charts alongside a sortable price history.

**[Published demo](https://nlevick.github.io/stock-dashboard/)** | [Storybook](https://nlevick.github.io/stock-dashboard/storybook/?path=/docs/components-segmentedcontrol--overview) | [Architecture](src/docs/ARCHITECTURE.md)

![SPY price history with a table row pinned to its matching candlestick](src/docs/dashboard.png)

I built it as a small, rate-limited API dashboard. Sort and scroll the price history, then select a row to pin that date on the chart. The chart supports keyboard and touch inspection. Use the theme button to switch between light and dark.

## Simulated live

Can React update the chart less often and still produce identical candles? Open the [Replay benchmark](https://nlevick.github.io/stock-dashboard/?mode=live), choose SPY or IBIT, and select **Compare**. Keep the tab visible while the dashboard replays the same 12,000 simulated trades twice.

1. **Per trade** requests a chart update after every trade.
2. After a one-second pause, the chart resets. **Per refresh** groups trades into at most one update request per animation frame.

Both passes start with the same 12 candles to the left of **Replay start**. Every trade contributes to one of the six one-second candles on the right. **Cancel** stops the comparison and keeps the last chart on screen. Select **Compare** to start both passes again.

The summary shows how the **React commits** count changed only if both passes processed every trade and all six candles match. React can combine several requests into one commit. Check **Tick-to-chart latency (p95)** separately. Fewer commits can come with higher, lower or similar latency.

## Design system

This is a small public example of a design system, built for one dashboard. It
starts with named colors, type, spacing, corners, and motion in
[theme.css](src/styles/theme.css). The
[Foundations stories](https://nlevick.github.io/stock-dashboard/storybook/?path=/story/foundations--colors)
show them in both themes.

One [Button](src/components/ui/Button/Button.tsx) sets the look of every action and
its states. Its [Storybook page](https://nlevick.github.io/stock-dashboard/storybook/?path=/docs/components-button--overview)
says when to use each style. [Design system](src/docs/DESIGN_SYSTEM.md) explains
the main choices and their trade-offs.

The dashboard uses the same [segmented control](src/components/ui/SegmentedControl.tsx)
for chart mode, interval and style. Try List and Grid in the
[component overview](https://nlevick.github.io/stock-dashboard/storybook/?path=/docs/components-segmentedcontrol--overview),
then use Tab to explore the chart icons. In the dashboard, changing styles interrupts a running comparison. Moving focus leaves it running.

In [Narrow container](https://nlevick.github.io/stock-dashboard/storybook/?path=/story/patterns-chartcontrols--narrow-container),
the toolbar wraps at 320px. Set **Width (px)** to 384 and compare a mouse with touch emulation.
At the default font size, the mouse layout fits on one row. The
[toolbar layout](src/components/CandlestickChart/ChartControls/ChartControls.css)
moves the mode buttons above the other groups to keep touch targets at least 44px wide and tall.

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

| Story | Expected result |
| --- | --- |
| [Icon options](http://localhost:6006/?path=/story/components-segmentedcontrol--icon-options) | Tab moves focus to Bars without selecting it. Space selects Bars. Tab, then Enter, selects Line. Focus stays on the selected button. |
| [History](http://localhost:6006/?path=/story/patterns-chartcontrols--history) | Simulated live replaces the interval buttons with 1s. History restores 1W. Line stays selected throughout. |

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
