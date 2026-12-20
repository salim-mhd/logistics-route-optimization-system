import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';
import { CommonButton } from './CommonButton';
import { CommonDropdown } from './CommonDropdown';
import { CommonTextInput } from './CommonTextInput';

export type SortDirection = 'asc' | 'desc';
export type SortableValue = string | number | boolean | null | undefined;

export interface CommonTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  className?: string;
  render: (row: T, index: number) => React.ReactNode;
  /** Optional text accessor used when enableFilter is true */
  filterValue?: (row: T) => string;
  /** Enables/disables sorting for this column (default: true unless key === 'actions') */
  sortable?: boolean;
  /** Optional value accessor used when sorting this column */
  sortValue?: (row: T) => SortableValue;
}

export interface ServerPaginationConfig {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
}

export interface CommonTableProps<T> {
  columns: CommonTableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  /** Enables pagination controls (supports client-side or serverPagination) */
  enablePagination?: boolean;
  pageSize?: number;
  pageSizeOptions?: number[];
  /** Enables search/filter bar above the table */
  enableFilter?: boolean;
  filterPlaceholder?: string;
  /** Enables clickable sort icons in column headings (default: true) */
  enableSorting?: boolean;
  /** Optional extra filter controls (e.g., CommonDropdown) */
  filterSlot?: React.ReactNode;
  loading?: boolean;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  serverPagination?: ServerPaginationConfig;
  className?: string;
}

const ALIGN_CLASSES = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

const HEADER_JUSTIFY_CLASSES = {
  left: 'justify-start',
  center: 'justify-center',
  right: 'justify-end',
};

function compareValues(a: SortableValue, b: SortableValue): number {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return Number(a) - Number(b);
  }
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

export function CommonTable<T>({
  columns,
  data,
  rowKey,
  enablePagination = false,
  pageSize = 8,
  pageSizeOptions = [5, 8, 15, 25],
  enableFilter = false,
  filterPlaceholder = 'Filter records...',
  enableSorting = true,
  filterSlot,
  loading = false,
  emptyMessage = 'No records found.',
  onRowClick,
  serverPagination,
  className = '',
}: CommonTableProps<T>) {
  const [filterText, setFilterText] = useState('');
  const [clientPage, setClientPage] = useState(1);
  const [clientPageSize, setClientPageSize] = useState(pageSize);
  const [sortState, setSortState] = useState<{ key: string; direction: SortDirection } | null>(null);

  const filteredData = useMemo(() => {
    if (!enableFilter || !filterText.trim()) return data;
    const query = filterText.toLowerCase().trim();
    return data.filter((row) =>
      columns.some((col) => {
        if (col.filterValue) {
          return col.filterValue(row).toLowerCase().includes(query);
        }
        const raw = (row as Record<string, unknown>)[col.key];
        return raw !== undefined && raw !== null && String(raw).toLowerCase().includes(query);
      })
    );
  }, [data, columns, enableFilter, filterText]);

  const sortedData = useMemo(() => {
    if (!enableSorting || !sortState) return filteredData;
    const col = columns.find((c) => c.key === sortState.key);
    if (!col) return filteredData;

    const directionFactor = sortState.direction === 'asc' ? 1 : -1;
    return [...filteredData].sort((rowA, rowB) => {
      const valA = col.sortValue
        ? col.sortValue(rowA)
        : col.filterValue
        ? col.filterValue(rowA)
        : ((rowA as Record<string, unknown>)[col.key] as SortableValue);
      const valB = col.sortValue
        ? col.sortValue(rowB)
        : col.filterValue
        ? col.filterValue(rowB)
        : ((rowB as Record<string, unknown>)[col.key] as SortableValue);
      return compareValues(valA, valB) * directionFactor;
    });
  }, [filteredData, columns, enableSorting, sortState]);

  const activePage = serverPagination ? serverPagination.page : clientPage;
  const activeLimit = serverPagination ? serverPagination.limit : clientPageSize;
  const totalItems = serverPagination ? serverPagination.total : sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / activeLimit));
  const safePage = Math.min(activePage, totalPages);

  const displayedRows = useMemo(() => {
    if (!enablePagination || serverPagination) return sortedData;
    const start = (safePage - 1) * activeLimit;
    return sortedData.slice(start, start + activeLimit);
  }, [sortedData, enablePagination, serverPagination, safePage, activeLimit]);

  const handleSortToggle = (colKey: string) => {
    setClientPage(1);
    setSortState((prev) => {
      if (!prev || prev.key !== colKey) return { key: colKey, direction: 'asc' };
      if (prev.direction === 'asc') return { key: colKey, direction: 'desc' };
      return null;
    });
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    if (serverPagination) {
      serverPagination.onPageChange(clamped);
    } else {
      setClientPage(clamped);
    }
  };

  const handleLimitChange = (newLimitStr: string) => {
    const nextLimit = Number(newLimitStr);
    if (!Number.isFinite(nextLimit) || nextLimit <= 0) return;
    if (serverPagination?.onLimitChange) {
      serverPagination.onLimitChange(nextLimit);
    } else {
      setClientPageSize(nextLimit);
      setClientPage(1);
    }
  };

  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * activeLimit + 1;
  const endIdx = Math.min(safePage * activeLimit, totalItems);

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {(enableFilter || filterSlot) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          {enableFilter ? (
            <CommonTextInput
              inputSize="sm"
              value={filterText}
              onChange={(e) => {
                setFilterText(e.target.value);
                setClientPage(1);
              }}
              placeholder={filterPlaceholder}
              leftIcon={<Search className="h-3.5 w-3.5" />}
              containerClassName="w-full sm:w-64"
            />
          ) : (
            <div className="hidden sm:block" />
          )}
          {filterSlot && (
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{filterSlot}</div>
          )}
        </div>
      )}

      <div className="overflow-visible rounded-md border border-border bg-surface">
        <div className="overflow-x-auto rounded-t-md">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-muted">
                {columns.map((col) => {
                  const isSortable = enableSorting && (col.sortable ?? col.key !== 'actions');
                  const activeDir = sortState?.key === col.key ? sortState.direction : null;
                  const align = col.align ?? 'left';

                  return (
                    <th
                      key={col.key}
                      aria-sort={
                        activeDir === 'asc'
                          ? 'ascending'
                          : activeDir === 'desc'
                          ? 'descending'
                          : isSortable
                          ? 'none'
                          : undefined
                      }
                      className={[
                        'whitespace-nowrap px-3.5 py-2.5 text-xs font-semibold tracking-wide text-text-secondary uppercase',
                        ALIGN_CLASSES[align],
                        col.className ?? '',
                      ].join(' ')}
                    >
                      {isSortable ? (
                        <CommonButton
                          variant="unstyled"
                          onClick={() => handleSortToggle(col.key)}
                          className={[
                            'inline-flex w-full items-center gap-1.5 rounded-md uppercase tracking-wide transition-colors hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/20',
                            HEADER_JUSTIFY_CLASSES[align],
                            activeDir ? 'text-primary' : 'text-text-secondary',
                          ].join(' ')}
                        >
                          <span>{col.header}</span>
                          <span className="ml-auto shrink-0 sm:ml-0">
                            {activeDir === 'asc' ? (
                              <ArrowUp className="h-3.5 w-3.5 text-primary" />
                            ) : activeDir === 'desc' ? (
                              <ArrowDown className="h-3.5 w-3.5 text-primary" />
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 text-text-muted/70" />
                            )}
                          </span>
                        </CommonButton>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-text-muted">
                    <div className="flex items-center justify-center gap-2 text-sm">
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      Loading records...
                    </div>
                  </td>
                </tr>
              ) : displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-text-muted">
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                displayedRows.map((row, idx) => (
                  <tr
                    key={rowKey(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={[
                      'transition-colors odd:bg-surface even:bg-surface-muted/50 hover:bg-primary-soft/50',
                      onRowClick ? 'cursor-pointer' : '',
                    ].join(' ')}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={[
                          'px-3.5 py-2.5 text-text-primary',
                          ALIGN_CLASSES[col.align ?? 'left'],
                          col.className ?? '',
                        ].join(' ')}
                      >
                        {col.render(row, idx)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {enablePagination && (
          <div className="flex flex-col gap-2.5 rounded-b-md border-t border-border bg-canvas px-3 py-2.5 text-xs text-text-secondary sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-3.5 sm:py-2">
            <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
              <span className="tabular-nums">
                Showing <strong className="text-text-primary">{startIdx}</strong>–
                <strong className="text-text-primary">{endIdx}</strong> of{' '}
                <strong className="text-text-primary">{totalItems}</strong>
              </span>
              <div className="flex items-center justify-between gap-1.5 sm:justify-end">
                <span>Rows:</span>
                <CommonDropdown
                  size="sm"
                  value={String(activeLimit)}
                  onChange={handleLimitChange}
                  options={pageSizeOptions.map((n) => ({ value: String(n), label: String(n) }))}
                  containerClassName="w-16"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-1.5 sm:justify-end">
              <CommonButton
                size="sm"
                variant="outline"
                disabled={safePage <= 1 || loading}
                onClick={() => handlePageChange(safePage - 1)}
                leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Prev
              </CommonButton>
              <span className="px-2 tabular-nums text-text-primary font-medium">
                {safePage} / {totalPages}
              </span>
              <CommonButton
                size="sm"
                variant="outline"
                disabled={safePage >= totalPages || loading}
                onClick={() => handlePageChange(safePage + 1)}
                rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
              >
                Next
              </CommonButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
