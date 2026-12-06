'use client';

import React, { useState } from 'react';
import { Calendar, X } from 'lucide-react';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  searchKey?: keyof T;
  searchKeys?: (keyof T | string)[];
  searchPlaceholder?: string;
  emptyMessage?: string;
  dateKey?: keyof T;
  enableDateFilter?: boolean;
  stickyFirstColumn?: boolean;
  disablePagination?: boolean;
  maxHeight?: string;
  rowClassName?: (row: T) => string;
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  searchKey,
  searchKeys,
  searchPlaceholder = 'Search records...',
  emptyMessage = 'No records found',
  dateKey,
  enableDateFilter = true,
  stickyFirstColumn = true,
  disablePagination = false,
  maxHeight,
  rowClassName,
}: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = disablePagination ? data.length || 1 : 12;

  // Auto-detect dateKey if not explicitly provided
  const effectiveDateKey = React.useMemo(() => {
    if (dateKey) return dateKey;
    if (data.length > 0) {
      const sample = data[0];
      const candidates = ['date', 'unloadingDate', 'unloading_date', 'createdAt', 'created_at', 'slipDate'];
      for (const k of candidates) {
        if (k in sample && sample[k]) return k as keyof T;
      }
    }
    return undefined;
  }, [data, dateKey]);

  const filteredData = React.useMemo(() => {
    return data.filter((item) => {
      // 1. Text search filter
      if (search) {
        const q = search.toLowerCase();
        if (searchKeys && searchKeys.length > 0) {
          const matched = searchKeys.some((k) => String(item[k] ?? '').toLowerCase().includes(q));
          if (!matched) return false;
        } else {
          const matched = Object.entries(item).some(([k, v]) => {
            if (k === 'slip_image' || k === 'slipImage') return false;
            if (v === null || v === undefined) return false;
            if (typeof v === 'object') {
              return JSON.stringify(v).toLowerCase().includes(q);
            }
            return String(v).toLowerCase().includes(q);
          });
          if (!matched) return false;
        }
      }

      // 2. Date range filter
      if (effectiveDateKey && (startDate || endDate)) {
        const rawDate = item[effectiveDateKey] || (item as any)[String(effectiveDateKey).replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`)];
        if (!rawDate) return false;
        const dateObj = new Date(rawDate);
        if (isNaN(dateObj.getTime())) return false;
        const itemDateStr = dateObj.toISOString().split('T')[0];
        if (startDate && itemDateStr < startDate) return false;
        if (endDate && itemDateStr > endDate) return false;
      }
      return true;
    });
  }, [data, search, searchKey, searchKeys, startDate, endDate, effectiveDateKey]);

  const totalPages = Math.ceil(filteredData.length / pageSize) || 1;
  const paginatedData = disablePagination ? filteredData : filteredData.slice((page - 1) * pageSize, page * pageSize);

  React.useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [totalPages, page]);

  const hasActiveFilters = Boolean(search || startDate || endDate);

  const clearFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs w-full">
      {(searchKey || (searchKeys && searchKeys.length > 0) || (enableDateFilter && effectiveDateKey)) && (
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {(searchKey || (searchKeys && searchKeys.length > 0)) && (
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full sm:w-72 px-4 py-2 text-sm border border-slate-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500 bg-white shadow-xs"
              />
            )}

            {enableDateFilter && effectiveDateKey && (
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 bg-white px-2.5 sm:px-3 py-1.5 border border-slate-300 rounded-xl shadow-xs text-xs">
                <Calendar size={14} className="text-slate-400 shrink-0" />
                <span className="text-slate-500 font-medium">From:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent border-0 text-xs font-semibold text-slate-800 focus:ring-0 p-0"
                />
                <span className="text-slate-400">|</span>
                <span className="text-slate-500 font-medium">To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  className="bg-transparent border-0 text-xs font-semibold text-slate-800 focus:ring-0 p-0"
                />
              </div>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors"
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>

          <span className="text-xs font-semibold text-slate-500">
            Showing {filteredData.length} of {data.length} records
          </span>
        </div>
      )}

      <div
        style={maxHeight ? { maxHeight } : undefined}
        className={`overflow-x-auto w-full [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar-track]:bg-slate-100/60 [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-400 ${
          maxHeight ? 'overflow-y-auto' : ''
        }`}
      >
        <table className="w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-100/95 text-xs uppercase font-bold text-slate-700 border-b border-slate-200 sticky top-0 z-20 shadow-xs">
            <tr>
              {columns.map((col, idx) => {
                const isSticky = stickyFirstColumn && idx === 0;
                return (
                  <th
                    key={col.key}
                    className={`px-4 py-3.5 whitespace-nowrap ${
                      isSticky ? 'sticky left-0 z-20 bg-slate-100 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.12)]' : ''
                    }`}
                  >
                    {col.header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-16 text-center text-slate-500 font-medium">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <p className="text-base font-bold text-slate-800">{emptyMessage}</p>
                    <p className="text-sm text-slate-500">
                      {hasActiveFilters ? 'No records match the active date or search filters.' : 'New records will automatically appear in this register.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedData.map((row, rowIdx) => (
                <tr key={rowIdx} className={`group transition-colors ${rowClassName ? rowClassName(row) : 'hover:bg-slate-50/90'}`}>
                  {columns.map((col, colIdx) => {
                    const isSticky = stickyFirstColumn && colIdx === 0;
                    return (
                      <td
                        key={col.key}
                        className={`px-4 py-3.5 whitespace-nowrap ${
                          isSticky ? 'sticky left-0 z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]' : ''
                        }`}
                      >
                        {col.render ? col.render(row) : row[col.key] ?? '-'}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!disablePagination && totalPages > 1 && (
        <div className="p-4 border-t border-slate-200 flex items-center justify-between text-sm text-slate-600 bg-slate-50/60">
          <span className="font-medium">
            Page {page} of {totalPages} ({filteredData.length} total)
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-slate-100 text-xs font-bold"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page === totalPages}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-slate-100 text-xs font-bold"
            >
              Next
            </button>
          </div>
        </div>
      )}
      {disablePagination && (
        <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50/60">
          <span className="font-medium">
            Showing all {filteredData.length} records (scrollable)
          </span>
        </div>
      )}
    </div>
  );
}
