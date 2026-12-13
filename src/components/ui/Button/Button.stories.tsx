import type { Meta, StoryObj } from '@storybook/react-vite';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { Button } from './Button';

const meta = {
  title: 'Components/Button',
  component: Button,
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { children: 'Compare' },
};

export const Disabled: Story = {
  args: { ...Default.args, disabled: true },
};

export const NamedIcon: Story = {
  args: {
    'aria-label': 'Close',
    children: <CloseIcon />,
    style: {
      display: 'grid',
      placeItems: 'center',
      width: '2.5rem',
      height: '2.5rem',
      padding: '0.375rem',
    },
  },
};
