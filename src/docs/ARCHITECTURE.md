# Architecture

History and Simulated live share a chart component and its controls. React
manages data and interaction state and renders the SVG. D3 computes the chart
scales and geometry.

## Code map

| Area              | Responsibility                                                                                                              | Start here                                                                                                                                                                                            |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard state   | Tracks the ticker, mode, interval, and chart style. Coordinates the quote, history, and replay results.                     | [App](../App/App.tsx)                                                                                                                                                                                 |
| Data              | Selects the source, validates and normalizes observations, caches development responses, and maps failures to typed errors. | [API client](../services/stockApi.ts), [parser](../services/parseStockData.ts), [cache](../services/cache.ts)                                                                                         |
| Request lifecycle | Tracks the current request and retry attempt, aborts superseded requests, and ignores late results.                         | [Data hook](../hooks/useStockData.ts)                                                                                                                                                                 |
| Chart             | Computes scales and marks, measures the SVG, and handles pointer and keyboard inspection.                                   | [Chart model](../components/CandlestickChart/chartModel.ts), [chart interaction](../components/CandlestickChart/CandlestickChart.tsx), [SVG plot](../components/CandlestickChart/CandlestickPlot.tsx) |
| History table     | Sorts the active series and renders it in a bounded scroll area with a sticky header.                                       | [Stock table](../components/StockTable/StockTable.tsx)                                                                                                                                                |

## Shared UI

`src/components/ui` holds the reusable controls and label–value display.
`Button` wraps a native button and defaults to `type="button"`. It sets the look
of each state and the size of its icon. Its
[Storybook page](https://nlevick.github.io/stock-dashboard/storybook/?path=/docs/components-button--overview)
says when to use each style.
`SegmentedControl` renders the buttons for mode, history interval, and chart
style. `Statistic` renders labels and values for the quote and chart readout.
[Chart controls](../components/CandlestickChart/ChartControls/ChartControls.tsx) ·
[Daily stock summary](../components/QuoteHeader/StockSummary.tsx) ·
[Chart readout](../components/CandlestickChart/CandlestickChart.tsx)

Features own their layout and domain-specific rendering. `SymbolRail` owns
`TickerItem`, which composes `Button` with ticker details. The chart owns its
scales, axes, and SVG marks. Component styles live alongside the components
that use them. `index.html` loads `theme.css`, which imports feature styles and
defines the foundations, base styles, and the focus ring that every control
shares. The dashboard starts in dark mode and the header button switches themes.
[Dashboard layout](../components/DashboardShell/DashboardShell.css) · [Theme hook](../hooks/useTheme.ts) ·
[Theme stylesheet](../styles/theme.css)

[Design system](DESIGN_SYSTEM.md) explains the main design choices and their
trade-offs.

### Segmented controls

[SegmentedControl](../components/ui/SegmentedControl.tsx) imports its own
[stylesheet](../components/ui/SegmentedControl.css) for the group's edge, button
spacing, and target size. [Button.css](../components/ui/Button/Button.css) sets the
hover, pressed, and selected looks and the icon size.
The parent supplies the selected value and handles changes. Tab moves focus among
the buttons without changing which one is pressed. This lets someone inspect
chart styles during Compare without interrupting the replay.

[ChartControls.css](../components/CandlestickChart/ChartControls/ChartControls.css)
arranges the groups using the available container width and pointer type.
The interval slot reserves room for both history buttons even when it shows
only 1s. When a compact row no longer fits, mode moves above interval and style.
At very narrow widths, each group gets its own row.

### Storybook and deployment

The [overview](https://nlevick.github.io/stock-dashboard/storybook/?path=/docs/components-segmentedcontrol--overview)
uses the same [component examples](../components/ui/SegmentedControl.stories.tsx)
and [toolbar story](../components/CandlestickChart/ChartControls/ChartControls.stories.tsx)
as the catalog. They keep state locally. The [preview](../../.storybook/preview.ts)
loads the dashboard theme so both surfaces use the same colors and focus treatment.

The [Pages workflow](../../.github/workflows/deploy.yml) builds the dashboard into
`dist/` first, then builds Storybook into `dist/storybook/`. It refreshes history in
`dist/data/` and uploads the whole site once. Both builds must pass for the site to deploy.

## Data sources and request budget

- **History in development.** Daily history supplies both the quote and the
  daily chart. Selecting weekly history loads a separate series. Switching to
  an uncached ticker with weekly history selected can require two Alpha Vantage
  requests. All three chart styles use the same observations.
- **Data size.** The daily request uses Alpha Vantage's compact output of up to
  100 observations. The weekly endpoint can return a longer history. The same
  parser validates and sorts API data and bundled snapshots. The loader then
  keeps the latest 100 observations.
  [Alpha Vantage time-series documentation](https://www.alphavantage.co/documentation/)
- **Cache and pacing.** Validated, nonempty development responses are cached
  in `localStorage` by ticker, interval, and UTC date. Entries expire after
  12 hours or fall out of use at UTC midnight. Invalid entries and storage
  failures act as cache misses. API requests are spaced about one second
  apart within the running app.
- **History in production.** The build includes four [snapshot files](../../public/data)
  for daily and weekly history. The app fetches them under the configured base
  path on static hosting. The Pages workflow refreshes the four build copies
  using Alpha Vantage before it uploads the site.
  [Pages workflow](../../.github/workflows/deploy.yml)
- **Simulated live.** In both environments, the replay fetches the selected
  ticker’s [fixed November 20, 2026 snapshot](../../public/data/replay) over
  HTTP. The browser uses that close as the starting price for a repeatable
  tick sequence, independent of history refreshes.
  Simulated timestamps set a target of 2,000 ticks per second, and a
  `MessageChannel` delivers each tick in its own browser task.
  [Snapshot loader](../services/stockApi.ts) ·
  [Tick replay](../features/live/tickReplay.ts)

## Loading and recovery

1. The [data hook](../hooks/useStockData.ts) associates each result with its
   ticker, interval, and retry attempt. Effect cleanup aborts superseded work,
   so a late response cannot replace the current selection.
2. When a ticker or interval changes in History, any previously loaded data
   stays visible while the new requests settle. The quote still identifies the
   ticker on screen, and the chart dims beneath a loading message.
   [Dashboard](../App/App.tsx)
3. The [parser](../services/parseStockData.ts) validates the response at runtime,
   including dates, finite prices, OHLC bounds, and whole-number volume.
   The [API client](../services/stockApi.ts) separates network, HTTP, invalid
   data, invalid symbol, key access, and rate-limit errors. A successful
   Alpha Vantage response with an empty series shows an empty-data status.
   An empty bundled snapshot shows a parse error. Both offer Retry.
4. The quote still uses the latest daily close when the chart shows weekly
   history. The quote and weekly history load separately, so either request
   can be retried while the other result remains visible.
5. Retry stays in place and keeps keyboard focus while data loads and after
   another failure. After a success, focus moves to the chart, or to the symbol
   when the daily close was retried. Each use of
   [DataStatus](../components/DataStatus/DataStatus.tsx) names that target.

## Chart and interaction

- **Rendering.** D3 builds the band and linear scales and generates the
  closing-price path. React renders the axes, marks, volume bars, and
  crosshair in SVG. A band scale spaces observations evenly across market
  closures. The history chart shows up to 100 observations, and the three
  price views share the same scales.
- **Inspection.** The chart converts pointer position into the nearest
  observation using D3's `bisectCenter`. A touch selection stays visible
  after release. Keyboard navigation updates the same readout and publishes
  the selected date and values in a status region for screen readers.
- **Table selection.** Selecting a row or activating its date button pins that
  observation. `App` stores the pin by displayed ticker, interval, and date.
  The table marks the pinned row, and the chart uses the date to position its
  crosshair and update the readout. Hover previews another observation and
  restores the pin when the pointer leaves. Using the chart’s inspection keys
  or tapping the plot replaces the pin with a chart selection. The pin also
  clears when the displayed series changes or the selected date disappears.
  The daily quote continues to show the latest daily observation.
- **Table scrolling.** Sorting keeps the pin and resets the table’s vertical
  scroll. When the displayed series changes, the table returns to newest-first
  order and scrolls to the top. If a row had keyboard focus, focus moves to the
  scroll region. If the table becomes empty while focus is anywhere in the
  scroll region, focus moves to the table heading.
- **Layout and access.** A `ResizeObserver` remeasures the plot, and the chart
  shows fewer time labels as it gets narrower. CSS reflows the ticker controls
  and chart readout, increases key control sizes for coarse pointers, and
  gives keyboard focus a visible outline. The semantic table exposes the same
  observations and reports the active sort.

## Replay benchmark

**Compare** replays the same 12,000 trades twice, always in the same order. **Per trade**
publishes a chart snapshot after every trade. After React commits the final
snapshot, the chart holds for one second. The [replay hook](../features/live/useLiveReplay.ts)
resets the chart to the same starting state before starting the second clock.
**Per refresh** processes every trade but schedules at most one
[publication](../features/live/candlePublisher.ts) per animation frame.

### What the chart shows

The time axis reserves 12 one-second candles before **Replay start** and six
measured seconds after it. The synthetic lead-in ends at the snapshot close.
The price tag follows the forming candle while the quote and default **Last
close** readout follow completed seconds. At the end of a pass the readout
includes the final candle, even though no later trade arrives to close it.

**Cancel** works during either pass or the pause. It keeps the last committed
chart and discards the unfinished comparison. Hiding the tab, switching chart
styles, leaving Simulated live or changing tickers also interrupts playback.
Returning to the tab never resumes it. The dashboard keeps one completed pair
per chart style. Starting again clears that style’s pair. Changing tickers
clears all pairs.

### How to read a comparison

The [metrics collector](../features/live/replayMetrics.ts) tracks each pass
separately. The table samples live counts at most once every 100 ms and
replaces them with final totals after the last chart commit.

- **Replay duration** runs from the start of a pass through its last chart
  commit. It excludes the pause. Six seconds of simulated time can take
  longer to process.
- **Chart update requests** records how many snapshots the publisher sends to React. **React commits**
  counts how often the committed chart advances to a new tick count. If
  React combines several requests, they contribute one commit. Neither
  count measures browser paints or CPU time.
- **Tick-to-chart latency (p95)** is the 95th percentile of the time from
  receipt of each trade to the first React chart commit that includes it.
  Trades in one commit share an end time but can have different arrival
  times. This excludes delivery delays before receipt and the wait for
  paint after the commit.

The [benchmark panel](../features/live/BenchmarkPanel.tsx) checks both tick
totals and the six expected candle timestamps. It [compares](../features/live/candleSeries.ts)
each candle’s open, high, low, close and volume across passes, excluding the
lead-in. Missing trades or mismatched candles suppress the summary.

The highlighted row compares React commits. The percentage uses the
Per trade count as its baseline. A tie or zero baseline gets a text result.
Latency can move in either direction or stay the same. Each comparison
describes one fixed-order pair on that browser and device. For repeatable
checks, use the production preview, keep the ticker and chart style fixed,
and record the browser, device and number of pairs alongside any results.

## Tests

```sh
npm test
npm run lint
npm run format:check
npm run build
```

Vitest covers data loading, chart calculations, and replay. React Testing
Library exercises dashboard interactions with mocked responses.

[Dashboard tests](../App/App.test.tsx) · [Request tests](../hooks/useStockData.test.tsx) ·
[Chart tests](../components/CandlestickChart/CandlestickChart.test.tsx) ·
[Table tests](../components/StockTable/StockTable.test.tsx)
