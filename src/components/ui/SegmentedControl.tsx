import type { ReactElement } from 'react';

import './SegmentedControl.css';
import { Button } from './Button/Button';

interface SegmentedOption<Value extends string> {
  value: Value;
  label: string;
  icon?: ReactElement;
  title?: string;
}

interface SegmentedControlProps<Value extends string> {
  className?: string;
  label: string;
  options: readonly SegmentedOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}

export function SegmentedControl<Value extends string>({
  className,
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<Value>) {
  return (
    <div
      className={
        className ? `segmented-control ${className}` : 'segmented-control'
      }
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <Button
          key={option.value}
          variant="plain"
          aria-pressed={value === option.value}
          icon={option.icon}
          aria-label={option.icon ? option.label : undefined}
          title={option.title}
          onClick={() => onChange(option.value)}
        >
          {option.icon ? null : option.label}
        </Button>
      ))}
    </div>
  );
}
