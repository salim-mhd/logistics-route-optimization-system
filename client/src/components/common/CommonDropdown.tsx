import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { CommonButton } from './CommonButton';
import { CommonTextInput } from './CommonTextInput';

export interface DropdownOption {
  value: string;
  label: string;
  subLabel?: string;
  disabled?: boolean;
}

export interface CommonDropdownProps {
  label?: string;
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Enables inline search input to filter dropdown options */
  searchable?: boolean;
  searchPlaceholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  size?: 'sm' | 'md';
  containerClassName?: string;
  emptyMessage?: string;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxHeight: number;
}

export const CommonDropdown: React.FC<CommonDropdownProps> = ({
  label,
  options,
  value,
  onChange,
  placeholder = 'Select an option',
  searchable = false,
  searchPlaceholder = 'Search options...',
  clearable = false,
  disabled = false,
  required = false,
  error,
  size = 'md',
  containerClassName = '',
  emptyMessage = 'No matching options',
}) => {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [menuCoords, setMenuCoords] = useState<MenuCoords | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    if (!searchable || !searchTerm.trim()) return options;
    const query = searchTerm.toLowerCase().trim();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) ||
        (opt.subLabel?.toLowerCase().includes(query) ?? false) ||
        opt.value.toLowerCase().includes(query)
    );
  }, [options, searchable, searchTerm]);

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const gap = 4;
    const viewportMargin = 8;
    const spaceBelow = window.innerHeight - rect.bottom - gap - viewportMargin;
    const spaceAbove = rect.top - gap - viewportMargin;
    const estimatedHeight = Math.min(searchable ? 290 : 240, options.length * 36 + (searchable ? 52 : 12));

    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const desiredMinWidth = searchable ? Math.max(rect.width, 200) : Math.max(rect.width, 84);
    const maxLeft = Math.max(viewportMargin, window.innerWidth - desiredMinWidth - viewportMargin);

    setMenuCoords({
      top: openUpward ? undefined : rect.bottom + gap,
      bottom: openUpward ? window.innerHeight - rect.top + gap : undefined,
      left: Math.min(rect.left, maxLeft),
      minWidth: desiredMinWidth,
      maxHeight: Math.max(120, Math.min(240, (openUpward ? spaceAbove : spaceBelow) - (searchable ? 52 : 0))),
    });
  }, [options.length, searchable]);

  useLayoutEffect(() => {
    if (!open) {
      setMenuCoords(null);
      return;
    }
    updateMenuPosition();
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
        setSearchTerm('');
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setSearchTerm('');
      }
    };
    const handleScrollOrResize = (event: Event) => {
      if (event.type === 'scroll' && menuRef.current?.contains(event.target as Node)) {
        return;
      }
      updateMenuPosition();
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open, updateMenuPosition]);

  const handleSelect = (opt: DropdownOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    setSearchTerm('');
  };

  const triggerHeight = size === 'sm' ? 'h-8 text-xs px-2.5' : 'h-9 text-sm px-3';

  return (
    <div ref={wrapperRef} className={`relative flex flex-col gap-1 ${containerClassName}`}>
      {label && (
        <span className="text-xs font-medium text-text-secondary select-none">
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </span>
      )}

      <CommonButton
        ref={triggerRef}
        variant="unstyled"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={[
          'flex w-full items-center justify-between gap-2 rounded-md border bg-surface text-left transition-colors',
          'focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary',
          'disabled:bg-surface-muted disabled:text-text-muted',
          error ? 'border-danger' : open ? 'border-primary ring-2 ring-primary/15' : 'border-border-strong',
          triggerHeight,
        ].join(' ')}
      >
        <span className={`truncate ${selectedOption ? 'text-text-primary' : 'text-text-muted'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {clearable && value && !disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  onChange('');
                }
              }}
              className="rounded-md p-0.5 text-text-muted hover:bg-surface-muted hover:text-text-primary"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </CommonButton>

      {open &&
        menuCoords &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: menuCoords.top,
              bottom: menuCoords.bottom,
              left: menuCoords.left,
              minWidth: menuCoords.minWidth,
            }}
            className="z-[9999] overflow-hidden rounded-md border border-border-strong bg-surface shadow-lg"
          >
            {searchable && (
              <div className="border-b border-border bg-canvas p-2">
                <CommonTextInput
                  inputSize="sm"
                  autoFocus
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={searchPlaceholder}
                  leftIcon={<Search className="h-3.5 w-3.5" />}
                />
              </div>
            )}

            <ul
              style={{ maxHeight: menuCoords.maxHeight }}
              className="overflow-y-auto py-1"
            >
              {filteredOptions.length === 0 ? (
                <li className="px-3 py-2 text-center text-xs text-text-muted">{emptyMessage}</li>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <li key={opt.value}>
                      <CommonButton
                        variant="unstyled"
                        disabled={opt.disabled}
                        onClick={() => handleSelect(opt)}
                        className={[
                          'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors',
                          opt.disabled
                            ? 'text-text-muted opacity-50'
                            : isSelected
                            ? 'bg-primary-soft text-primary font-medium'
                            : 'text-text-primary hover:bg-surface-muted',
                        ].join(' ')}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate">{opt.label}</div>
                          {opt.subLabel && (
                            <div className="truncate text-xs text-text-muted">{opt.subLabel}</div>
                          )}
                        </div>
                        {isSelected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                      </CommonButton>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body
        )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
};
