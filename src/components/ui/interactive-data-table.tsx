"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowDown, ArrowUp, Columns3, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Pagination } from "@/components/ui/pagination";
import {
  parseTablePreference,
  readTablePreferenceRaw,
  subscribeTablePreferences,
  writeTablePreference,
} from "@/lib/table-preferences";

export type InteractiveColumn = {
  key: string;
  header: string;
  hideable?: boolean;
  sortable?: boolean;
  align?: "left" | "right";
};

export type InteractiveRow = {
  id: string;
  cells: Record<string, React.ReactNode>;
  searchText?: string;
  sortValues?: Record<string, string | number | null>;
};

export function InteractiveDataTable({
  tableId,
  columns,
  rows,
  emptyTitle,
  emptyDescription,
  emptyAction,
  searchPlaceholder = "Search",
  enableSearch = true,
  enableColumnManager = true,
  enableRowSelection = false,
  clientPagination = true,
  defaultPageSize = 20,
  toolbar,
  serverPagination,
}: {
  tableId: string;
  columns: InteractiveColumn[];
  rows: InteractiveRow[];
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: React.ReactNode;
  searchPlaceholder?: string;
  enableSearch?: boolean;
  enableColumnManager?: boolean;
  enableRowSelection?: boolean;
  clientPagination?: boolean;
  defaultPageSize?: number;
  toolbar?: React.ReactNode;
  serverPagination?: {
    page: number;
    totalPages: number;
    total: number;
    pageSize: number;
    previousHref?: string;
    nextHref?: string;
  };
}) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const preference = parseTablePreference(
    useSyncExternalStore(
      subscribeTablePreferences,
      () => readTablePreferenceRaw(tableId),
      () => null,
    ),
  );
  const hidden = preference?.hidden ?? [];
  const order = preference?.order.length ? preference.order : columns.map((column) => column.key);
  const pageSize = preference?.pageSize ?? defaultPageSize;
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    const handle = window.setTimeout(() => setDebounced(query.trim().toLowerCase()), 200);
    return () => window.clearTimeout(handle);
  }, [query]);

  function persist(next: { hidden?: string[]; order?: string[]; pageSize?: number }) {
    writeTablePreference(tableId, {
      hidden: next.hidden ?? hidden,
      order: next.order ?? order,
      pageSize: next.pageSize ?? pageSize,
    });
  }

  const known = new Map(columns.map((column) => [column.key, column]));
  const ordered = [
    ...order.map((key) => known.get(key)).filter((column): column is InteractiveColumn => Boolean(column)),
    ...columns.filter((column) => !order.includes(column.key)),
  ];
  const visibleColumns = ordered.filter((column) => !hidden.includes(column.key) || column.hideable === false);

  const searched =
    enableSearch && debounced
      ? rows.filter((row) => (row.searchText ?? "").toLowerCase().includes(debounced))
      : rows;
  const filtered = sortKey
    ? [...searched].sort((left, right) => {
        const a = left.sortValues?.[sortKey] ?? "";
        const b = right.sortValues?.[sortKey] ?? "";
        if (a === b) return 0;
        const result = a > b ? 1 : -1;
        return sortDir === "asc" ? result : -result;
      })
    : searched;

  const total = serverPagination?.total ?? filtered.length;
  const totalPages = serverPagination?.totalPages ?? Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = serverPagination?.page ?? Math.min(page, totalPages);
  const pageRows = clientPagination && !serverPagination
    ? filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : filtered;

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir("asc");
  }

  function moveColumn(key: string, direction: -1 | 1) {
    const next = order.length > 0 ? [...order] : columns.map((column) => column.key);
    const index = next.indexOf(key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= next.length) {
      return;
    }
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    persist({ order: next });
  }

  if (rows.length === 0 && !debounced) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {enableSearch || toolbar ? (
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            {enableSearch ? (
              <label className="relative min-w-0 flex-1 sm:max-w-xs">
                <span className="sr-only">{searchPlaceholder}</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder={searchPlaceholder}
                  className="h-9 w-full rounded-lg border border-input-border bg-input pl-9 pr-9 text-sm"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted"
                    onClick={() => setQuery("")}
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </label>
            ) : null}
            {toolbar}
          </div>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          {enableRowSelection && selected.length > 0 ? (
            <p className="text-sm text-muted-foreground">{selected.length} selected</p>
          ) : (
            <p className="text-sm text-muted-foreground">{total} records</p>
          )}
          {enableColumnManager ? (
            <div className="relative">
              <IconButton
                label="Manage columns"
                onClick={() => setColumnsOpen((value) => !value)}
              >
                <Columns3 className="h-4 w-4" />
              </IconButton>
              {columnsOpen ? (
                <div className="menu-panel absolute right-0 z-20 mt-2 w-64 rounded-xl border border-border bg-card p-3 shadow-lg">
                  <p className="text-sm font-medium">Columns</p>
                  <ul className="mt-2 space-y-2">
                    {columns.map((column) => (
                      <li key={column.key} className="flex items-center justify-between gap-2 text-sm">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={!hidden.includes(column.key) || column.hideable === false}
                            disabled={column.hideable === false}
                            onChange={() => {
                              persist({
                                hidden: hidden.includes(column.key)
                                  ? hidden.filter((item) => item !== column.key)
                                  : [...hidden, column.key],
                              });
                            }}
                          />
                          {column.header}
                        </label>
                        <span className="flex gap-1">
                          <button type="button" className="text-xs underline" onClick={() => moveColumn(column.key, -1)}>
                            Up
                          </button>
                          <button type="button" className="text-xs underline" onClick={() => moveColumn(column.key, 1)}>
                            Down
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() => {
                      persist({
                        hidden: [],
                        order: columns.map((column) => column.key),
                      });
                    }}
                  >
                    Restore defaults
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {pageRows.length === 0 ? (
        <EmptyState
          title="No matching records"
          description="Try a different search or clear the current filters."
        />
      ) : (
        <>
        <ul className="space-y-3 md:hidden">
          {pageRows.map((row) => (
            <li key={row.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
              {enableRowSelection ? (
                <label className="mb-3 flex items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label={`Select row ${row.id}`}
                    checked={selected.includes(row.id)}
                    onChange={(event) => {
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, row.id]
                          : current.filter((id) => id !== row.id),
                      );
                    }}
                  />
                  Select
                </label>
              ) : null}
              <dl className="space-y-2">
                {visibleColumns.map((column) => (
                  <div key={column.key} className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">{column.header}</dt>
                    <dd className="text-right text-foreground">{row.cells[column.key]}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card md:block">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border bg-background text-muted">
              <tr>
                {enableRowSelection ? (
                  <th className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all rows on this page"
                      checked={pageRows.length > 0 && pageRows.every((row) => selected.includes(row.id))}
                      onChange={(event) => {
                        setSelected((current) =>
                          event.target.checked
                            ? [...new Set([...current, ...pageRows.map((row) => row.id)])]
                            : current.filter((id) => !pageRows.some((row) => row.id === id)),
                        );
                      }}
                    />
                  </th>
                ) : null}
                {visibleColumns.map((column) => {
                  const sortable = column.sortable !== false;
                  const ariaSort = !sortable
                    ? undefined
                    : sortKey === column.key
                      ? sortDir === "asc"
                        ? "ascending"
                        : "descending"
                      : "none";
                  return (
                    <th
                      key={column.key}
                      aria-sort={ariaSort}
                      className={`px-4 py-3 font-medium ${column.align === "right" ? "text-right" : ""}`}
                    >
                      {sortable ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          aria-label={`Sort by ${column.header}`}
                          onClick={() => toggleSort(column.key)}
                        >
                          {column.header}
                          {sortKey === column.key ? (
                            sortDir === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5" />
                            )
                          ) : null}
                        </button>
                      ) : (
                        column.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr key={row.id} className="border-b border-border last:border-0 hover:bg-hover">
                  {enableRowSelection ? (
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select row ${row.id}`}
                        checked={selected.includes(row.id)}
                        onChange={(event) => {
                          setSelected((current) =>
                            event.target.checked
                              ? [...current, row.id]
                              : current.filter((id) => id !== row.id),
                          );
                        }}
                      />
                    </td>
                  ) : null}
                  {visibleColumns.map((column) => (
                    <td
                      key={column.key}
                      className={`px-4 py-3 text-foreground ${column.align === "right" ? "text-right tabular-nums" : ""}`}
                    >
                      {row.cells[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {clientPagination && !serverPagination ? (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Rows
            <select
              value={pageSize}
              onChange={(event) => {
                persist({ pageSize: Number(event.target.value) });
                setPage(1);
              }}
              className="h-8 rounded-lg border border-input-border bg-input px-2 text-sm"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span />
        )}
        {serverPagination ? (
          <div className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              {total === 0
                ? "No records"
                : `Showing ${(serverPagination.page - 1) * serverPagination.pageSize + 1}–${Math.min(total, serverPagination.page * serverPagination.pageSize)} of ${total}`}
            </p>
            <div className="flex items-center gap-2">
              {serverPagination.previousHref ? (
                <a href={serverPagination.previousHref} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm text-foreground">
                  Previous
                </a>
              ) : (
                <span className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm opacity-50">
                  Previous
                </span>
              )}
              <span>
                Page {serverPagination.page} of {Math.max(1, serverPagination.totalPages)}
              </span>
              {serverPagination.nextHref ? (
                <a href={serverPagination.nextHref} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm text-foreground">
                  Next
                </a>
              ) : (
                <span className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm opacity-50">
                  Next
                </span>
              )}
            </div>
          </div>
        ) : (
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            total={total}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  );
}
