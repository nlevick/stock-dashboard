# Design system

The [stock dashboard](https://nlevick.github.io/stock-dashboard/) shows daily and
weekly prices as a chart and a table. It has buttons in its stock list, chart
controls, price table, and error messages. This small design system keeps them
consistent in the light and dark themes.

## What's in it

Each link opens a live example.

| Part                                                                                                               | What it does                                                                                            |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| [Colors](https://nlevick.github.io/stock-dashboard/storybook/?path=/story/foundations--colors)                     | Names each color by its job, with a value for each theme. Text colors have a contrast of at least 4.5:1 |
| [Text](https://nlevick.github.io/stock-dashboard/storybook/?path=/story/foundations--typography)                   | Sets the size and weight for each kind of text, such as prices and labels                               |
| [Buttons](https://nlevick.github.io/stock-dashboard/storybook/?path=/docs/components-button--overview)             | Gives every button the same hover, selected, and loading behavior                                       |
| [Chart controls](https://nlevick.github.io/stock-dashboard/storybook/?path=/story/patterns-chartcontrols--history) | Groups two or three related choices, such as the chart styles                                           |

## Decisions and trade-offs

| Decision                                                                                                                                     | Why                                                                  | Trade-off                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [**Retry**](https://nlevick.github.io/stock-dashboard/storybook/?path=/story/patterns-datastatus--failed) stays in place while prices reload | If it disappeared, keyboard users would lose their place on the page | Developers must choose where the keyboard goes after each reload     |
| Tab moves between chart styles without selecting one                                                                                         | Changing the style cancels a running benchmark                       | Selecting a style takes an extra key press                           |
| Only recovery buttons, such as **Retry**, get the outline style                                                                              | They stand out when something goes wrong                             | The code can't enforce it, so it relies on written guidance          |
| Prices and tables use digits of equal width                                                                                                  | The numbers line up in columns                                       | Hyphens get wider too, so minus signs and dates needed their own fix |
