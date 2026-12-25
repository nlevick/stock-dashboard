import type { ComponentPropsWithoutRef } from 'react';

import { SpinnerIcon } from '@/components/icons/SpinnerIcon';

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: 'control' | 'outline' | 'bare';
  pending?: boolean;
}

export function Button({
  children,
  className,
  onClick,
  pending = false,
  type = 'button',
  variant = 'bare',
  ...props
}: ButtonProps) {
  const classes = `ui-button ui-button-${variant}`;

  return (
    <button
      {...props}
      aria-disabled={pending || props['aria-disabled']}
      className={className ? `${classes} ${className}` : classes}
      type={type}
      onClick={pending ? (event) => event.preventDefault() : onClick}
    >
      {pending && <SpinnerIcon className="ui-button-spinner" />}
      {children}
    </button>
  );
}
