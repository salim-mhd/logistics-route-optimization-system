import React from 'react';
import { X } from 'lucide-react';
import { CommonBadge } from './CommonBadge';
import { CommonButton } from './CommonButton';

export interface CommonSidebarItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface CommonSidebarProps {
  items: CommonSidebarItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  title?: string;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  /** Mobile drawer visibility */
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  className?: string;
}

export const CommonSidebar: React.FC<CommonSidebarProps> = ({
  items,
  activeKey,
  onSelect,
  title = 'Navigation',
  header,
  footer,
  mobileOpen = false,
  onMobileClose,
  className = '',
}) => {
  const handleItemClick = (item: CommonSidebarItem) => {
    if (item.disabled) return;
    onSelect(item.key);
    onMobileClose?.();
  };

  const renderNavContent = (showSectionTitle: boolean) => (
    <div className="flex h-full flex-col">
      {header && <div className="border-b border-border px-4 py-3.5">{header}</div>}

      <div className="flex-1 overflow-y-auto px-3 py-4">
        {showSectionTitle && title && (
          <div className="mb-2 px-2.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
            {title}
          </div>
        )}
        <nav aria-label={title} className="flex flex-col gap-1">
          {items.map((item) => {
            const isActive = item.key === activeKey;
            return (
              <CommonButton
                key={item.key}
                variant="unstyled"
                disabled={item.disabled}
                onClick={() => handleItemClick(item)}
                aria-current={isActive ? 'page' : undefined}
                className={[
                  'flex w-full items-center justify-between gap-2.5 rounded-md border px-2.5 py-2 text-left text-sm font-medium transition-colors',
                  isActive
                    ? 'border-primary-border bg-primary-soft text-primary'
                    : 'border-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary',
                  item.disabled ? 'opacity-50' : '',
                ].join(' ')}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {item.icon && (
                    <span className={`shrink-0 ${isActive ? 'text-primary' : 'text-text-muted'}`}>
                      {item.icon}
                    </span>
                  )}
                  <span className="truncate">{item.label}</span>
                </span>

                {item.badge !== undefined && (
                  <CommonBadge
                    variant={isActive ? 'primary' : 'neutral'}
                    size="sm"
                    className="font-mono tabular-nums"
                  >
                    {item.badge}
                  </CommonBadge>
                )}
              </CommonButton>
            );
          })}
        </nav>
      </div>

      {footer && <div className="border-t border-border px-4 py-3">{footer}</div>}
    </div>
  );

  return (
    <>
      {/* Desktop persistent left sidebar */}
      <aside
        className={[
          'hidden w-60 shrink-0 border-r border-border bg-surface lg:sticky lg:top-[61px] lg:flex lg:h-[calc(100vh-61px)] lg:flex-col',
          className,
        ].join(' ')}
      >
        {renderNavContent(true)}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-text-primary/40 backdrop-blur-[1px] lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onMobileClose?.();
          }}
        >
          <aside className="relative flex h-full w-64 max-w-[85vw] flex-col border-r border-border bg-surface shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-semibold text-text-primary">{title}</span>
              <CommonButton
                size="sm"
                variant="ghost"
                aria-label="Close navigation menu"
                onClick={onMobileClose}
                className="px-1.5"
              >
                <X className="h-4 w-4" />
              </CommonButton>
            </div>
            <div className="min-h-0 flex-1">{renderNavContent(false)}</div>
          </aside>
        </div>
      )}
    </>
  );
};
