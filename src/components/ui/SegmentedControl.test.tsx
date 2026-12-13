// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { SegmentedControl } from './SegmentedControl';

afterEach(cleanup);

it('requests a change and keeps the pressed option until the parent updates it', () => {
  const options = [
    { value: 'daily', label: '1D' },
    { value: 'weekly', label: '1W' },
  ] as const;
  const onChange = vi.fn();
  const props = { label: 'Bar interval', options, onChange };
  const { rerender } = render(<SegmentedControl {...props} value="daily" />);

  fireEvent.click(screen.getByRole('button', { name: '1W' }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith('weekly');
  expect(screen.getByRole('button', { pressed: true }).textContent).toBe('1D');

  rerender(<SegmentedControl {...props} value="weekly" />);
  expect(screen.getByRole('button', { pressed: true }).textContent).toBe('1W');
});
