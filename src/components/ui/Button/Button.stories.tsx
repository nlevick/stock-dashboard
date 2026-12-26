import type { Meta, StoryObj } from '@storybook/react-vite';

import { CloseIcon } from '@/components/icons/CloseIcon';
import { Button } from './Button';

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Compare' },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

const plainLayout = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: 'var(--space-8) var(--space-12)',
  font: 'var(--type-label)',
  whiteSpace: 'nowrap',
} as const;

export const Default: Story = {};

export const Plain: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div
      role="group"
      aria-label="View"
      style={{
        display: 'inline-flex',
        gap: 'var(--space-2)',
        padding: 'var(--space-2)',
        borderRadius: 'var(--corner-group)',
        boxShadow: 'inset 0 0 0 1px var(--control-edge)',
        color: 'var(--text-secondary)',
      }}
    >
      <Button variant="plain" style={plainLayout} aria-pressed>
        List
      </Button>
      <Button variant="plain" style={plainLayout} aria-pressed={false}>
        Grid
      </Button>
    </div>
  ),
};

export const Outline: Story = {
  args: { variant: 'outline', children: 'Retry' },
};

export const States: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <table style={{ borderSpacing: 'var(--space-16)' }}>
      <thead>
        <tr>
          <th scope="col" style={{ textAlign: 'start' }}>
            State
          </th>
          <th scope="col" style={{ textAlign: 'start' }}>
            Default
          </th>
          <th scope="col" style={{ textAlign: 'start' }}>
            Plain
          </th>
          <th scope="col" style={{ textAlign: 'start' }}>
            Outline
          </th>
        </tr>
      </thead>
      <tbody>
        {[
          { state: 'Enabled', props: { children: 'Compare' } },
          {
            state: 'Selected',
            props: { children: 'Compare', 'aria-pressed': true },
          },
          { state: 'Disabled', props: { children: 'Compare', disabled: true } },
          {
            state: 'Disabled, keeps focus',
            props: { children: 'Compare', 'aria-disabled': true },
          },
          { state: 'Pending', props: { children: 'Compare', pending: true } },
          {
            state: 'Icon and text',
            props: { children: 'Cancel', icon: <CloseIcon /> },
          },
          {
            state: 'Icon only',
            props: { 'aria-label': 'Close', icon: <CloseIcon /> },
          },
        ].map(({ state, props }) => (
          <tr key={state}>
            <th scope="row" style={{ textAlign: 'start' }}>
              {state}
            </th>
            <td>
              <Button {...props} />
            </td>
            <td style={{ color: 'var(--text-secondary)' }}>
              <Button variant="plain" style={plainLayout} {...props} />
            </td>
            <td>
              <Button variant="outline" {...props} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  ),
};
