import type { Meta, StoryObj } from '@storybook/react-vite';

import { Button } from '@/components/ui/Button/Button';

const meta = {
  title: 'Foundations',
  parameters: { controls: { disable: true } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function readDeclarations(selector: string) {
  return [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .filter(
      (rule): rule is CSSStyleRule =>
        rule instanceof CSSStyleRule && rule.selectorText === selector
    )
    .flatMap(({ style }) =>
      [...style]
        .filter((name) => name.startsWith('--'))
        .map((name) => ({ name, value: style.getPropertyValue(name).trim() }))
    );
}

function readNarrowSteps(name: string) {
  return [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .filter((rule) => rule instanceof CSSMediaRule)
    .flatMap(({ conditionText, cssRules }) =>
      [...cssRules]
        .filter(
          (rule): rule is CSSStyleRule =>
            rule instanceof CSSStyleRule && rule.selectorText === ':root'
        )
        .map(({ style }) => ({
          condition: conditionText,
          value: style.getPropertyValue(name).trim(),
        }))
    )
    .filter(({ value }) => value);
}

function readSteps(prefix: string) {
  return readDeclarations(':root').filter(({ name }) =>
    name.startsWith(prefix)
  );
}

const swatchStyle = {
  display: 'block',
  width: '3rem',
  height: '2rem',
  border: '1px solid var(--panel-edge)',
} as const;

export const Colors: Story = {
  render: () => {
    const dark = new Map(
      readDeclarations(':root').map(({ name, value }) => [name, value])
    );
    return (
      <dl style={{ display: 'grid', gap: 'var(--space-16)' }}>
        {readDeclarations('[data-theme="light"]')
          .filter(({ name }) => dark.get(name)?.includes('var('))
          .map(({ name, value }) => (
            <div
              key={name}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 'var(--space-8) var(--space-16)',
              }}
            >
              <dt
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-12)',
                  width: '15rem',
                }}
              >
                <span style={{ ...swatchStyle, background: `var(${name})` }} />
                <code>{name}</code>
              </dt>
              <dd>
                Dark <code>{dark.get(name)}</code>
                <br />
                Light <code>{value}</code>
              </dd>
            </div>
          ))}
      </dl>
    );
  },
};

export const Palette: Story = {
  render: () => (
    <ul
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(8rem, 1fr))',
        gap: 'var(--space-16)',
        margin: 0,
        padding: 0,
        listStyle: 'none',
      }}
    >
      {readDeclarations(':root')
        .filter(({ value }) => value.startsWith('#'))
        .map(({ name, value }) => (
          <li key={name}>
            <span
              style={{ ...swatchStyle, width: '100%', background: value }}
            />
            <code>{name}</code>
            <br />
            <code>{value}</code>
          </li>
        ))}
    </ul>
  ),
};

export const Typography: Story = {
  render: () => (
    <dl style={{ display: 'grid', gap: 'var(--space-16)' }}>
      {readSteps('--type-').map(({ name, value }) => (
        <div key={name}>
          <dt>
            <code>{name}</code> <code>{value}</code>
            {readNarrowSteps(name).map((step) => (
              <div key={step.condition}>
                <code>{step.condition}</code> <code>{step.value}</code>
              </div>
            ))}
          </dt>
          <dd
            style={{ font: `var(${name})`, fontVariantNumeric: 'tabular-nums' }}
          >
            Latest close $582.34
          </dd>
        </div>
      ))}
    </dl>
  ),
};

export const Spacing: Story = {
  render: () => (
    <dl style={{ display: 'grid', gap: 'var(--space-12)' }}>
      {readSteps('--space-').map(({ name, value }) => (
        <div key={name}>
          <dt>
            <code>{name}</code> <code>{value}</code>
          </dt>
          <dd
            style={{
              width: `var(${name})`,
              height: '1rem',
              background: 'var(--accent)',
            }}
          />
        </div>
      ))}
    </dl>
  ),
};

export const Corners: Story = {
  render: () => (
    <dl style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-24)' }}>
      {readSteps('--corner-').map(({ name, value }) => (
        <div key={name}>
          <dt>
            <code>{name}</code> <code>{value}</code>
          </dt>
          <dd
            style={{
              width: '5rem',
              height: '5rem',
              marginTop: 'var(--space-8)',
              borderRadius: `var(${name})`,
              background: 'var(--selected-surface)',
              boxShadow: 'inset 0 0 0 1px var(--selected-edge)',
            }}
          />
        </div>
      ))}
    </dl>
  ),
};

export const Motion: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 'var(--space-16)' }}>
      <dl style={{ display: 'grid', gap: 'var(--space-8)' }}>
        {readSteps('--motion-').map(({ name, value }) => (
          <div key={name} style={{ display: 'flex', gap: 'var(--space-16)' }}>
            <dt>
              <code>{name}</code>
            </dt>
            <dd>
              <code>{value}</code>
            </dd>
          </div>
        ))}
      </dl>
      <div style={{ display: 'flex', gap: 'var(--space-16)' }}>
        <Button>Hover or press</Button>
        <Button pending>Pending</Button>
      </div>
      <p>With reduced motion on, buttons change at once and nothing spins.</p>
    </div>
  ),
};

export const InteractionStates: Story = {
  render: () => (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-16)',
        flexWrap: 'wrap',
      }}
    >
      {[
        ['Enabled', '--control-surface', '--text-secondary', '--control-edge'],
        ['Hover', '--control-hover', '--text-primary', '--control-edge'],
        ['Pressed', '--control-pressed', '--text-primary', '--control-edge'],
        ['Selected', '--selected-surface', '--accent', '--selected-edge'],
      ].map(([label, surface, text, edge]) => (
        <span
          key={label}
          style={{
            padding: 'var(--space-8) var(--space-12)',
            borderRadius: 'var(--corner-control)',
            background: `var(${surface})`,
            color: `var(${text})`,
            boxShadow: `inset 0 0 0 1px var(${edge})`,
            font: 'var(--type-label)',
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
