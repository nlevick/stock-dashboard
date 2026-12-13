import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';

import type { StockInterval } from '@/types/stock';
import { ChartControls, type ChartMode, type ChartView } from './ChartControls';

function Toolbar({
  initialMode,
  width,
  inContext = false,
}: {
  initialMode: ChartMode;
  width: number;
  inContext?: boolean;
}) {
  const [mode, setMode] = useState(initialMode);
  const [interval, setInterval] = useState<StockInterval>('daily');
  const [view, setView] = useState<ChartView>('candles');

  return (
    <div
      className={inContext ? 'glass-panel' : undefined}
      style={{
        containerType: 'inline-size',
        width,
        boxSizing: 'content-box',
        padding: inContext ? '1rem' : undefined,
        backgroundColor: inContext ? undefined : 'var(--bg-secondary)',
        outline: inContext ? undefined : '1px dashed var(--text-secondary)',
        outlineOffset: '0.5rem',
      }}
    >
      <ChartControls
        mode={mode}
        interval={interval}
        view={view}
        onModeChange={setMode}
        onIntervalChange={setInterval}
        onViewChange={setView}
      />
    </div>
  );
}

const meta = {
  title: 'Patterns/ChartControls',
  component: Toolbar,
  args: { initialMode: 'history', width: 416 },
  parameters: { controls: { include: /^width\b/i } },
  argTypes: {
    width: {
      name: 'Width (px)',
      control: { type: 'range', min: 256, max: 576, step: 1 },
    },
  },
} satisfies Meta<typeof Toolbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const History: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Line' }));
    await userEvent.click(canvas.getByRole('button', { name: '1W' }));
    await userEvent.click(
      canvas.getByRole('button', { name: 'Simulated live' })
    );
    await expect(canvas.getByText('1s')).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Line', pressed: true })
    ).toBeVisible();
    await expect(
      canvas.queryAllByRole('button', { name: /1D|1W|1s/ })
    ).toHaveLength(0);
    await userEvent.click(canvas.getByRole('button', { name: 'History' }));
    await expect(
      canvas.getByRole('button', { name: 'Line', pressed: true })
    ).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: '1W', pressed: true })
    ).toBeVisible();
  },
};

export const SimulatedLive: Story = {
  args: { initialMode: 'live' },
};

export const NarrowContainer: Story = {
  args: { width: 320 },
};

export const DashboardSurface: Story = {
  parameters: { dashboardSurface: true },
  args: { inContext: true },
};
