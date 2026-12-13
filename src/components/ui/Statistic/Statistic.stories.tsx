import type { Meta, StoryObj } from '@storybook/react-vite';

import { Statistic } from './Statistic';

const meta = {
  title: 'Components/Statistic',
  component: Statistic,
  render: (args) => (
    <dl>
      <Statistic {...args} />
    </dl>
  ),
} satisfies Meta<typeof Statistic>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LabelAndFormattedValue: Story = {
  args: { label: 'Previous close', value: '$582.34' },
};
