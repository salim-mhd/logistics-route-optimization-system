import React from 'react';
import { CommonButton } from './CommonButton';

export interface CommonTabItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface CommonTabsProps {
  tabs: CommonTabItem[];
  activeTab: string;
  onChange: (key: string) => void;
  variant?: 'underline' | 'boxed';
  className?: string;
}

export const CommonTabs: React.FC<CommonTabsProps> = ({
  tabs,
  activeTab,
  onChange,
  variant = 'boxed',
  className = '',
}) => {
  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        className={`flex items-center gap-1 overflow-x-auto border-b border-border ${className}`}
      >
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <CommonButton
              key={tab.key}
              variant="unstyled"
              role="tab"
              aria-selected={isActive}
              disabled={tab.disabled}
              onClick={() => !tab.disabled && onChange(tab.key)}
              className={[
                'inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-secondary hover:border-border-strong hover:text-text-primary',
                tab.disabled ? 'opacity-50' : '',
              ].join(' ')}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={[
                    'rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                    isActive
                      ? 'bg-primary-soft text-primary'
                      : 'bg-surface-muted text-text-secondary',
                  ].join(' ')}
                >
                  {tab.badge}
                </span>
              )}
            </CommonButton>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1 rounded-md border border-border bg-surface-muted p-1 ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.key === activeTab;
        return (
          <CommonButton
            key={tab.key}
            variant="unstyled"
            role="tab"
            aria-selected={isActive}
            disabled={tab.disabled}
            onClick={() => !tab.disabled && onChange(tab.key)}
            className={[
              'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              isActive
                ? 'bg-surface text-primary shadow-xs border border-border'
                : 'text-text-secondary border border-transparent hover:text-text-primary',
              tab.disabled ? 'opacity-50' : '',
            ].join(' ')}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={[
                  'rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums',
                  isActive ? 'bg-primary-soft text-primary' : 'bg-border/70 text-text-secondary',
                ].join(' ')}
              >
                {tab.badge}
              </span>
            )}
          </CommonButton>
        );
      })}
    </div>
  );
};
