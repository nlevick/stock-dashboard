import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, within } from 'storybook/test';

import type { ChartView } from '@/components/CandlestickChart/ChartControls/ChartControls';
import { CandlestickIcon } from '@/components/icons/CandlestickIcon';
import { LineChartIcon } from '@/components/icons/LineChartIcon';
import { OhlcBarIcon } from '@/components/icons/OhlcBarIcon';
import type { StockInterval } from '@/types/stock';
import { SegmentedControl } from './SegmentedControl';

type OptionValue = 'list' | 'grid' | StockInterval | ChartView;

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

export const TextOptions: Story = {
  args: {
    label: 'Bar interval',
    options: [
      { value: 'daily', label: '1D' },
      { value: 'weekly', label: '1W' },
    ],
    value: 'daily',
    onChange: fn(),
  },
};

export const ControlledSelection: Story = {
  ...TextOptions,
  play: async ({ args, canvas, userEvent }) => {
    const weekly = canvas.getByRole('button', { name: '1W', pressed: false });
    canvas.getByRole('button', { name: '1D' }).focus();
    await userEvent.tab();
    await expect(weekly).toHaveFocus();
    await expect(args.onChange).not.toHaveBeenCalled();
    await expect(weekly).toHaveAttribute('aria-pressed', 'false');
    await userEvent.keyboard(' ');
    await expect(weekly).toHaveFocus();
    await expect(args.onChange).toHaveBeenCalledWith('weekly');
    await expect(
      canvas.getByRole('button', { pressed: true })
    ).toHaveAccessibleName('1W');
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

  play: async ({ canvas, userEvent }) => {
    const group = within(canvas.getByRole('group', { name: 'Chart style' }));
    group.getByRole('button', { name: 'Candles', pressed: true });
    group.getByRole('button', { name: 'Bars' });
    const line = group.getByRole('button', { name: 'Line' });
    line.focus();
    await userEvent.keyboard('{Enter}');
    await expect(line).toHaveFocus();
    await expect(line).toHaveAttribute('aria-pressed', 'true');
  },
};
