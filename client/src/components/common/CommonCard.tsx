import React from 'react';

export interface CommonCardProps {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  padding?: 'none' | 'sm' | 'md';
  className?: string;
  children: React.ReactNode;
}

export const CommonCard: React.FC<CommonCardProps> = ({
  title,
  subtitle,
  actions,
  padding = 'md',
  className = '',
  children,
}) => {
  const padClass = padding === 'none' ? '' : padding === 'sm' ? 'p-3 sm:p-3.5' : 'p-3.5 sm:p-5';

  return (
    <section className={`rounded-md border border-border bg-surface ${className}`}>
      {(title || subtitle || actions) && (
        <header className="flex items-start justify-between gap-3 border-b border-border px-3.5 py-3 sm:px-5 sm:py-3.5">
          <div className="min-w-0 flex-1">
            {title && <h3 className="text-sm font-semibold text-text-primary">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-text-muted">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{actions}</div>}
        </header>
      )}
      <div className={padClass}>{children}</div>
    </section>
  );
};
