import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useRef, useState } from 'react';
import { expect, fn } from 'storybook/test';

import { DataStatus } from './DataStatus';

const meta = {
  title: 'Patterns/DataStatus',
  component: DataStatus,
  args: {
    loading: false,
    error: null,
    empty: false,
    emptyMessage: 'No daily observations returned.',
    errorLabel: 'Daily history unavailable',
    contentRef: { current: null },
    retry: fn(),
  },
  argTypes: { contentRef: { control: false } },
  render: function WithContent({ loading, retry, ...args }) {
    const contentRef = useRef<HTMLDivElement>(null);
    const [retrying, setRetrying] = useState(false);
    return (
      <div ref={contentRef} tabIndex={-1}>
        <DataStatus
          {...args}
          contentRef={contentRef}
          loading={loading || retrying}
          retry={() => {
            setRetrying(true);
            retry();
          }}
        />
      </div>
    );
  },
} satisfies Meta<typeof DataStatus>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  args: { loading: true },
};

export const Failed: Story = {
  args: {
    error: { code: 'NETWORK_ERROR', message: 'Network request failed' },
  },
  render: function LoadsAfterRetry({ error, retry, ...args }) {
    const contentRef = useRef<HTMLDivElement>(null);
    const [phase, setPhase] = useState<'failed' | 'loading' | 'loaded'>(
      'failed'
    );
    useEffect(() => {
      if (phase !== 'loading') return;
      const timer = setTimeout(() => setPhase('loaded'), 1500);
      return () => clearTimeout(timer);
    }, [phase]);
    return (
      <div ref={contentRef} tabIndex={-1} style={{ width: 'fit-content' }}>
        <DataStatus
          {...args}
          contentRef={contentRef}
          loading={phase === 'loading'}
          error={phase === 'loaded' ? null : error}
          retry={() => {
            setPhase('loading');
            retry();
          }}
        />
        {phase === 'loaded' && <p>Prices loaded.</p>}
      </div>
    );
  },
};

export const Pending: Story = {
  args: Failed.args,
  play: async ({ args, canvas, userEvent }) => {
    const retry = canvas.getByRole('button', { name: 'Retry' });
    await userEvent.click(retry);
    await expect(args.retry).toHaveBeenCalledOnce();
    await expect(canvas.getByRole('status')).toHaveTextContent('Loading...');
    await expect(retry).toHaveFocus();
    await expect(retry).toHaveAttribute('aria-disabled', 'true');
  },
};

export const NoData: Story = {
  args: { empty: true },
};
