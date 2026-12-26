import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, within } from 'storybook/test';

import type { ChartView } from '@/components/CandlestickChart/ChartControls/ChartControls';
import { CandlestickIcon } from '@/components/icons/CandlestickIcon';
import { LineChartIcon } from '@/components/icons/LineChartIcon';
import { OhlcBarIcon } from '@/components/icons/OhlcBarIcon';
import { SegmentedControl } from './SegmentedControl';

type OptionValue = 'list' | 'grid' | ChartView;

const meta = {
  render: function Controlled({ onChange, ...args }) {
    const [value, setValue] = useState(args.value);
    return (
      <SegmentedControl
        {...args}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
    );
  },
  title: 'Components/SegmentedControl',
  argTypes: { value: { table: { disable: true } } },
  component: SegmentedControl<OptionValue>,
} satisfies Meta<typeof SegmentedControl<OptionValue>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const View: Story = {
  args: {
    label: 'View',
    options: [
      { value: 'list', label: 'List' },
      { value: 'grid', label: 'Grid' },
    ],
    value: 'list',
    onChange: fn(),
  },
};

export const IconOptions: Story = {
  args: {
    label: 'Chart style',
    options: [
      {
        value: 'candles',
        label: 'Candles',
        title: 'Candles',
        icon: <CandlestickIcon />,
      },
      {
        value: 'bars',
        label: 'Bars',
        title: 'OHLC bars',
        icon: <OhlcBarIcon />,
      },
      { value: 'line', label: 'Line', title: 'Line', icon: <LineChartIcon /> },
    ],
    value: 'candles',
    onChange: fn(),
  },

  play: async ({ args, canvas, userEvent }) => {
    const group = within(canvas.getByRole('group', { name: 'Chart style' }));
    const candles = group.getByRole('button', { name: 'Candles' });
    const bars = group.getByRole('button', { name: 'Bars' });
    const line = group.getByRole('button', { name: 'Line' });
    candles.focus();
    await userEvent.tab();
    await expect(bars).toHaveFocus();
    await expect(args.onChange).not.toHaveBeenCalled();
    await expect(candles).toHaveAttribute('aria-pressed', 'true');
    await userEvent.keyboard(' ');
    await expect(bars).toHaveFocus();
    await expect(bars).toHaveAttribute('aria-pressed', 'true');
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(line).toHaveFocus();
    await expect(line).toHaveAttribute('aria-pressed', 'true');
  },
};
