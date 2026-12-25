import { useEffect, useRef, useState, type RefObject } from 'react';

import { RetryIcon } from '@/components/icons/RetryIcon';
import { Button } from '@/components/ui/Button/Button';
import type { ApiError } from '@/types/error';

interface DataStatusProps {
  loading: boolean;
  error: ApiError | null;
  empty: boolean;
  emptyMessage: string;
  errorLabel: string;
  contentRef: RefObject<HTMLElement | SVGElement>;
  retry: () => void;
  retryLabel?: string;
}

export function DataStatus({
  loading,
  error,
  empty,
  emptyMessage,
  errorLabel,
  contentRef,
  retry,
  retryLabel,
}: DataStatusProps) {
  const [pressedRetry, setPressedRetry] = useState<HTMLButtonElement | null>(
    null
  );
  const retryHasFocus = useRef(false);
  if (pressedRetry && !loading) setPressedRetry(null);

  useEffect(() => {
    if (!pressedRetry) return;
    const content = contentRef.current;
    return () => {
      if (pressedRetry.isConnected) return;
      if (retryHasFocus.current) content?.focus();
      retryHasFocus.current = false;
    };
  }, [contentRef, pressedRetry]);

  if (!loading && !error && !empty) return null;

  const role = error && !loading ? 'alert' : 'status';

  return (
    <div className="data-status">
      <p
        key={role}
        className={loading ? 'data-status-loading' : undefined}
        role={role}
      >
        {loading
          ? 'Loading...'
          : error
            ? `${errorLabel}. ${error.message}`
            : emptyMessage}
      </p>
      {(!loading || pressedRetry) && (
        <Button
          variant="outline"
          icon={<RetryIcon />}
          aria-label={retryLabel}
          pending={loading}
          onFocus={() => {
            retryHasFocus.current = true;
          }}
          onBlur={({ currentTarget }) => {
            retryHasFocus.current = document.activeElement === currentTarget;
          }}
          onClick={({ currentTarget }) => {
            setPressedRetry(currentTarget);
            retry();
          }}
        >
          Retry
        </Button>
      )}
    </div>
  );
}
