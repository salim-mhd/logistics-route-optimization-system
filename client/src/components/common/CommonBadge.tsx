import React from 'react';

export type CommonBadgeVariant = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

export interface CommonBadgeProps {
  variant?: CommonBadgeVariant;
  size?: 'sm' | 'md';
  className?: string;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<CommonBadgeVariant, string> = {
  neutral: 'bg-surface-muted text-text-secondary border-border',
  primary: 'bg-primary-soft text-primary border-primary-border',
  success: 'bg-success-soft text-success border-success-border',
  warning: 'bg-warning-soft text-warning border-warning-border',
  danger: 'bg-danger-soft text-danger border-danger-border',
  info: 'bg-info-soft text-info border-info-border',
};

export const CommonBadge: React.FC<CommonBadgeProps> = ({
  variant = 'neutral',
  size = 'sm',
  className = '',
  children,
}) => {
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-md border font-medium whitespace-nowrap',
        VARIANT_CLASSES[variant],
        sizeClass,
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
};
