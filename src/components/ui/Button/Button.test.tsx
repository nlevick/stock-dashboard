// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Button } from './Button';

afterEach(cleanup);

it('keeps focus and does not run its action again while pending', () => {
  const onClick = vi.fn();
  const { rerender } = render(<Button onClick={onClick}>Retry</Button>);
  const button = screen.getByRole('button', { name: 'Retry' });
  button.focus();
  fireEvent.click(button);

  rerender(
    <Button pending onClick={onClick}>
      Retry
    </Button>
  );
  fireEvent.click(button);

  expect(onClick).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(button);
  expect(button.getAttribute('aria-disabled')).toBe('true');
  expect(button).toHaveProperty('disabled', false);
});
