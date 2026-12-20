import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { CommonButton } from './CommonButton';

export interface CommonModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

export const CommonModal: React.FC<CommonModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  footer,
  size = 'md',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-text-primary/40 p-2.5 backdrop-blur-[1px] sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${SIZE_CLASSES[size]} overflow-hidden rounded-md border border-border-strong bg-surface shadow-xl`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-text-primary">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-text-muted">{subtitle}</p>}
          </div>
          <CommonButton
            variant="ghost"
            size="sm"
            aria-label="Close modal"
            onClick={onClose}
            className="shrink-0 px-1.5"
          >
            <X className="h-4 w-4" />
          </CommonButton>
        </div>

        <div className="max-h-[78vh] overflow-y-auto px-4 py-3.5 sm:max-h-[72vh] sm:px-5 sm:py-4">
          {children}
        </div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-canvas px-4 py-3 sm:px-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
