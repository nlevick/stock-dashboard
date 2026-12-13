import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@/components/ui/Button/Button';

const meta = { title: 'Foundations' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Colors: Story = {
  render: () => (
    <dl style={{ display: 'grid', gap: '0.75rem' }}>
      {[
        '--bg-primary',
        '--bg-secondary',
        '--text-primary',
        '--text-secondary',
        '--accent',
        '--chart-up',
        '--chart-down',
        '--control-surface',
        '--control-hover',
        '--selected-surface',
        '--selected-edge',
      ].map((token) => (
        <div
          key={token}
          style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}
        >
          <dt style={{ width: '12rem' }}>
            <code>{token}</code>
          </dt>
          <dd
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                width: '3rem',
                height: '2rem',
                background: `var(${token})`,
                border: '1px solid var(--panel-edge)',
              }}
            />
            <code>
              {getComputedStyle(document.documentElement).getPropertyValue(
                token
              )}
            </code>
          </dd>
        </div>
      ))}
    </dl>
  ),
};

export const Typography: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <h1>Price history</h1>
      <p>Latest close</p>
      <p style={{ color: 'var(--text-secondary)' }}>Previous session</p>
      <p style={{ fontVariantNumeric: 'tabular-nums' }}>$582.34 (+1.08%)</p>
    </div>
  ),
};

export const InteractionStates: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
      {[
        ['Default', 'control-surface'],
        ['Hover', 'control-hover'],
        ['Selected', 'selected-surface'],
      ].map(([label, token]) => (
        <span
          key={token}
          style={{
            padding: '0.5rem',
            background: `var(--${token})`,
            color:
              label !== 'Default' ? 'var(--accent)' : 'var(--text-secondary)',
            boxShadow:
              label === 'Selected'
                ? 'inset 0 0 0 1px var(--selected-edge)'
                : undefined,
          }}
        >
          {label}
        </span>
      ))}
      <Button>Tab here for focus</Button>
    </div>
  ),
};

export const Surfaces: Story = {
  parameters: { dashboardSurface: true },
  render: () => (
    <div style={{ display: 'grid', gap: '1rem', maxWidth: '26rem' }}>
      <p>Page background</p>
      <p className="glass-panel" style={{ padding: '1rem' }}>
        Chart panel
      </p>
      <p className="glass-panel table-panel" style={{ padding: '1rem' }}>
        Table panel
      </p>
    </div>
  ),
};
