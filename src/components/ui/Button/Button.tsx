import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from 'react';

import { SpinnerIcon } from '@/components/icons/SpinnerIcon';

type ButtonContent =
  | { children: ReactNode; icon?: ReactElement }
  | { children?: never; icon: ReactElement; 'aria-label': string };

type ButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'children'> &
  ButtonContent & {
    variant?: 'default' | 'plain' | 'outline';
    pending?: boolean;
  };

export function Button({
  'aria-disabled': ariaDisabled,
  children,
  className,
  icon,
  onClick,
  pending = false,
  type = 'button',
  variant = 'default',
  ...props
}: ButtonProps) {
  const blocked = pending || ariaDisabled === true || ariaDisabled === 'true';
  const classes = [
    'ui-button',
    `ui-button-${variant}`,
    !children && 'ui-button-icon-only',
    pending && 'ui-button-pending',
    className,
  ];

  return (
    <button
      {...props}
      aria-disabled={blocked || undefined}
      className={classes.filter(Boolean).join(' ')}
      type={type}
      onClick={blocked ? (event) => event.preventDefault() : onClick}
    >
      {pending ? <SpinnerIcon className="ui-button-spinner" /> : icon}
      {pending && !icon ? (
        <span className="ui-button-hidden-label">{children}</span>
      ) : (
        children
      )}
    </button>
  );
}
