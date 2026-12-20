import React, { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

export type CommonButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'danger-ghost'
  | 'unstyled';
export type CommonButtonSize = 'sm' | 'md' | 'lg';

export interface CommonButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: CommonButtonVariant;
  size?: CommonButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<CommonButtonVariant, string> = {
  primary:
    'bg-primary text-white border border-primary hover:bg-primary-hover focus-visible:ring-primary/30',
  secondary:
    'bg-surface-muted text-text-primary border border-border hover:bg-border/70 focus-visible:ring-primary/20',
  outline:
    'bg-surface text-text-primary border border-border-strong hover:bg-surface-muted focus-visible:ring-primary/20',
  ghost:
    'bg-transparent text-text-secondary border border-transparent hover:bg-surface-muted hover:text-text-primary focus-visible:ring-primary/20',
  danger:
    'bg-danger text-white border border-danger hover:opacity-90 focus-visible:ring-danger/30',
  'danger-ghost':
    'bg-transparent text-text-secondary border border-transparent hover:bg-danger-soft hover:border-danger-border hover:text-danger focus-visible:ring-danger/20',
  unstyled: '',
};

const SIZE_CLASSES: Record<CommonButtonSize, string> = {
  sm: 'h-8 px-2.5 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-10 px-4 text-sm gap-2',
};

export const CommonButton = forwardRef<HTMLButtonElement, CommonButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled,
      className = '',
      children,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const isUnstyled = variant === 'unstyled';

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={
          isUnstyled
            ? [
                'cursor-pointer outline-none disabled:cursor-not-allowed',
                fullWidth ? 'w-full' : '',
                className,
              ].join(' ')
            : [
                'inline-flex items-center justify-center rounded-md font-medium transition-colors',
                'cursor-pointer select-none outline-none focus-visible:ring-2',
                'disabled:cursor-not-allowed disabled:opacity-55',
                VARIANT_CLASSES[variant],
                SIZE_CLASSES[size],
                fullWidth ? 'w-full' : '',
                className,
              ].join(' ')
        }
        {...rest}
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : leftIcon}
        {children}
        {!loading && rightIcon}
      </button>
    );
  }
);

CommonButton.displayName = 'CommonButton';
