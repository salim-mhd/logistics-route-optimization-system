import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { CommonButton } from './CommonButton';

export type CommonToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  variant: CommonToastVariant;
  message: string;
  durationMs?: number;
}

export interface CommonToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const VARIANT_CONFIG: Record<
  CommonToastVariant,
  { container: string; icon: React.ReactNode }
> = {
  success: {
    container: 'border-success-border bg-surface text-success shadow-lg',
    icon: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />,
  },
  error: {
    container: 'border-danger-border bg-surface text-danger shadow-lg',
    icon: <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />,
  },
  warning: {
    container: 'border-warning-border bg-surface text-warning shadow-lg',
    icon: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />,
  },
  info: {
    container: 'border-info-border bg-surface text-info shadow-lg',
    icon: <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />,
  },
};

const ToastCard: React.FC<{ item: ToastItem; onDismiss: (id: string) => void }> = ({
  item,
  onDismiss,
}) => {
  useEffect(() => {
    const ms = item.durationMs ?? 4500;
    if (ms <= 0) return;
    const timer = window.setTimeout(() => onDismiss(item.id), ms);
    return () => window.clearTimeout(timer);
  }, [item.id, item.durationMs, onDismiss]);

  const config = VARIANT_CONFIG[item.variant];

  return (
    <div
      role={item.variant === 'error' ? 'alert' : 'status'}
      className={[
        'pointer-events-auto flex w-full items-start gap-2.5 rounded-md border px-3.5 py-3 text-sm',
        config.container,
      ].join(' ')}
    >
      {config.icon}
      <p className="min-w-0 flex-1 text-xs font-medium leading-relaxed text-text-primary sm:text-sm">
        {item.message}
      </p>
      <CommonButton
        variant="unstyled"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(item.id)}
        className="-mt-0.5 -mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/20"
      >
        <X className="h-3.5 w-3.5" />
      </CommonButton>
    </div>
  );
};

export const CommonToastContainer: React.FC<CommonToastContainerProps> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0 || typeof document === 'undefined') return null;

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-4 right-4 z-[10000] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} item={toast} onDismiss={onDismiss} />
      ))}
    </div>,
    document.body
  );
};
