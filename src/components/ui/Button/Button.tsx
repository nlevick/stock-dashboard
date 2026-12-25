import type { ComponentPropsWithoutRef } from 'react';

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: 'control' | 'outline' | 'bare';
}

export function Button({
  className,
  type = 'button',
  variant = 'bare',
  ...props
}: ButtonProps) {
  const classes = `ui-button ui-button-${variant}`;

  return (
    <button
      {...props}
      className={className ? `${classes} ${className}` : classes}
      type={type}
    />
  );
}
