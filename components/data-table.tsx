"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import SearchableSelect from "@/components/ui/searchable-select";
import EmptyState from "@/components/ui/empty-state";
import Icon from "@/components/ui/icon";
import MainButton from "@/components/button";
import { useI18n } from "@/context/language-context";

export interface Column<T> {
  key: string;
  label: string;
  align?: "right" | "center" | "left";
  render?: (value: unknown, row: T) => ReactNode;
  isFormattedNumber?: boolean;
  /** R2.1: wide employee table — hidden by default (shown from the Columns menu) */
  hiddenByDefault?: boolean;
}

export interface TableFilter {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  searchable?: boolean;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  getRowId: (row: T) => string;
  searchKeys?: string[];
  searchPlaceholder?: string;
  filters?: TableFilter[];
  selectable?: boolean;
  bulkBar?: (selectedRows: T[], clear: () => void) => ReactNode;
  rowActions?: (row: T) => ReactNode;
  rowClassName?: (row: T) => string;
  emptyText?: string;
  pageSize?: number;
}

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

function alignClass(align?: "right" | "center" | "left"): string {
  if (align === "center") return "text-center";
  if (align === "left") return "text-left";
  return "text-right";
}

function fieldOf<T>(row: T, key: string): unknown {
  return (row as unknown as Record<string, unknown>)[key];
}

const pagerButton =
  "ui-button inline-flex h-9 items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 text-xs font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white";

export default function DataTable<T>({
  columns,
  data,
  getRowId,
  searchKeys,
  searchPlaceholder,
  filters,
  selectable,
  bulkBar,
  rowActions,
  rowClassName,
  emptyText = "Nothing to show",
  pageSize = 20,
}: DataTableProps<T>) {
  const { tx } = useI18n();
  const [search, setSearch] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [hiddenKeys, setHiddenKeys] = useState<Set<string>>(
    () => new Set(columns.filter((column) => column.hiddenByDefault).map((column) => column.key))
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(pageSize);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const headerCheckbox = useRef<HTMLInputElement>(null);

  const normalizedSearch = search.trim().toLowerCase();

  const filtered = data.filter((row) => {
    for (const [key, value] of Object.entries(filterValues)) {
      if (value && String(fieldOf(row, key) ?? "") !== value) return false;
    }
    if (!normalizedSearch || !searchKeys?.length) return true;
    return searchKeys.some((key) =>
      String(fieldOf(row, key) ?? "").toLowerCase().includes(normalizedSearch)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const from = filtered.length === 0 ? 0 : (safePage - 1) * rowsPerPage + 1;
  const to = Math.min(filtered.length, safePage * rowsPerPage);
  const pageRows = filtered.slice((safePage - 1) * rowsPerPage, safePage * rowsPerPage);

  const visibleColumns = columns.filter((column) => !hiddenKeys.has(column.key));

  const selectedRows = data.filter((row) => selectedIds.has(getRowId(row)));
  const clearSelection = () => setSelectedIds(new Set());

  const toggleRow = (id: string) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const pageIds = pageRows.map(getRowId);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => selectedIds.has(id));

  useEffect(() => {
    if (headerCheckbox.current) {
      headerCheckbox.current.indeterminate = somePageSelected && !allPageSelected;
    }
  }, [somePageSelected, allPageSelected]);

  useEffect(() => {
    if (!columnsOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setColumnsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [columnsOpen]);

  const toggleAllPage = () => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (allPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const toggleColumn = (key: string) => {
    setHiddenKeys((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const hasActiveFilters = Boolean(normalizedSearch) || Object.values(filterValues).some(Boolean);
  const resetFilters = () => {
    setSearch("");
    setFilterValues({});
    setPage(1);
  };

  const hasToolbar = Boolean(searchKeys?.length || filters?.length || columns.length >= 3);
  const columnCount = (selectable ? 1 : 0) + visibleColumns.length + (rowActions ? 1 : 0);

  return (
    <div className="ui-table overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
      {selectable && bulkBar && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-primary-200 bg-primary-50 px-4 py-2.5">
          <span className="text-sm font-semibold text-primary-800">
            {tx(`${selectedRows.length.toLocaleString("en-GB")} selected`)}
          </span>
          {bulkBar(selectedRows, clearSelection)}
        </div>
      )}

      {hasToolbar && (
        <div className="ui-table-toolbar flex flex-wrap items-end gap-3 border-b border-gray-200 p-4">
          {searchKeys && searchKeys.length > 0 && (
            <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
              <Icon
                name="search"
                className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                aria-label={tx(searchPlaceholder ?? "Search")}
                placeholder={tx(searchPlaceholder ?? "Search...")}
                className="ui-control h-10 w-full rounded-xl border border-gray-300 bg-white ps-10 pe-3 text-sm shadow-xs transition-[border-color,box-shadow] hover:border-gray-400 focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/20"
              />
            </div>
          )}

          {filters?.map((filter) => filter.searchable ? (
            <div key={filter.key} className="w-56">
              <SearchableSelect label={filter.label} compact options={filter.options} placeholder="All"
                value={filterValues[filter.key] ?? ""} onChange={value => {
                  setFilterValues(previous => ({ ...previous, [filter.key]: value })); setPage(1);
                }} />
            </div>
          ) : (
            <label key={filter.key} className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
              {tx(filter.label)}
              <select
                value={filterValues[filter.key] ?? ""}
                onChange={(event) => {
                  setFilterValues((previous) => ({
                    ...previous,
                    [filter.key]: event.target.value,
                  }));
                  setPage(1);
                }}
                className="h-10 min-w-36 rounded-lg border border-gray-300 bg-white px-3 text-sm font-normal text-gray-900 shadow-xs transition-[border-color,box-shadow] hover:border-gray-400 focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/20"
              >
                <option value="">{tx("All")}</option>
                {filter.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {tx(option.label)}
                  </option>
                ))}
              </select>
            </label>
          ))}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <Icon name="close" className="h-3.5 w-3.5" />
              {tx("Clear filters")}
            </button>
          )}

          {columns.length >= 3 && (
            <div className="relative ms-auto">
              <button
                type="button"
                onClick={() => setColumnsOpen((value) => !value)}
                aria-expanded={columnsOpen}
                aria-haspopup="true"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold text-gray-700 shadow-xs transition-colors hover:border-gray-400 hover:bg-gray-50"
              >
                <Icon name="columns" className="h-4 w-4 text-gray-500" />
                {tx("Columns")}
                <Icon name="chevron-down" className="h-3.5 w-3.5 text-gray-400" />
              </button>
              {columnsOpen && (
                <>
                  <button
                    type="button"
                    aria-label={tx("Close the columns menu")}
                    tabIndex={-1}
                    className="fixed inset-0 z-10 cursor-default"
                    onClick={() => setColumnsOpen(false)}
                  />
                  <div className="absolute end-0 top-full z-20 mt-1.5 max-h-72 w-56 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl motion-safe:animate-fade-in">
                    {columns.map((column) => (
                      <label
                        key={column.key}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        <span>{tx(column.label)}</span>
                        <input
                          type="checkbox"
                          checked={!hiddenKeys.has(column.key)}
                          onChange={() => toggleColumn(column.key)}
                        />
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-[13px] text-gray-600">
              {selectable && (
                <th scope="col" className="w-10 px-3 py-3 text-center">
                  <input
                    ref={headerCheckbox}
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleAllPage}
                    aria-label={tx("Select every row on this page")}
                  />
                </th>
              )}
              {visibleColumns.map((column) => (
                <th key={column.key} scope="col" className={`px-4 py-3 font-semibold ${alignClass(column.align)}`}>
                  {tx(column.label)}
                </th>
              ))}
              {rowActions && <th scope="col" className="px-4 py-3 text-center font-semibold">{tx("Actions")}</th>}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columnCount}>
                  {data.length > 0 && hasActiveFilters ? (
                    <EmptyState
                      icon="search"
                      title={tx("No results")}
                      description={tx("Try a different search, or change the filters.")}
                      action={<MainButton size="sm" variant="outline" text="Clear filters" onClick={resetFilters} />}
                    />
                  ) : (
                    <EmptyState title={emptyText} />
                  )}
                </td>
              </tr>
            ) : (
              pageRows.map((row) => {
                const id = getRowId(row);
                const selected = selectedIds.has(id);
                return (
                  <tr
                    key={id}
                    aria-selected={selectable ? selected : undefined}
                    className={`border-b border-gray-100 transition-colors last:border-0 ${
                      selected ? "bg-primary-50/60" : "hover:bg-gray-50"
                    } ${rowClassName?.(row) ?? ""}`}
                  >
                    {selectable && (
                      <td className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleRow(id)}
                          aria-label={tx("Select this row")}
                        />
                      </td>
                    )}
                    {visibleColumns.map((column) => {
                      const value = fieldOf(row, column.key);
                      return (
                        <td
                          key={column.key}
                          className={`px-4 py-3 align-middle text-gray-700 ${alignClass(column.align)} ${
                            column.isFormattedNumber ? "tabular-nums" : ""
                          }`}
                        >
                          {column.render ? (
                            column.render(value, row)
                          ) : column.key === "personalCode" ? (
                            <bdi dir="ltr">{value == null ? "—" : String(value)}</bdi>
                          ) : column.isFormattedNumber && typeof value === "number" ? (
                            value.toLocaleString("en-GB")
                          ) : value === null || value === undefined || value === "" ? (
                            <span className="text-gray-400">-</span>
                          ) : (
                            String(value)
                          )}
                        </td>
                      );
                    })}
                    {rowActions && (
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-center gap-1">{rowActions(row)}</div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > 0 && (
        <div className="ui-table-pagination flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
          <span className="tabular-nums">
            {tx(`Showing ${from.toLocaleString("en-GB")}–${to.toLocaleString("en-GB")} of ${filtered.length.toLocaleString("en-GB")}`)}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={rowsPerPage}
              onChange={(event) => {
                setRowsPerPage(Number(event.target.value));
                setPage(1);
              }}
              aria-label={tx("Rows per page")}
              className="h-8 rounded-lg border border-gray-300 bg-white px-2 text-xs shadow-xs focus:border-primary focus:outline-none"
            >
              {PAGE_SIZE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {tx(`${option.toLocaleString("en-GB")} per page`)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={safePage <= 1}
              className={pagerButton}
            >
              <Icon name="chevron-right" className="h-3.5 w-3.5" />
              {tx("Previous")}
            </button>
            <span className="min-w-24 text-center font-semibold tabular-nums text-gray-700">
              {tx(`Page ${safePage.toLocaleString("en-GB")} of ${totalPages.toLocaleString("en-GB")}`)}
            </span>
            <button
              type="button"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={safePage >= totalPages}
              className={pagerButton}
            >
              {tx("Next")}
              <Icon name="chevron-left" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
