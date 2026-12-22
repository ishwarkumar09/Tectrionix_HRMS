import { InteractiveDataTable } from "@/components/ui/interactive-data-table";

type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  hideable?: boolean;
  sortable?: boolean;
  align?: "left" | "right";
  searchValue?: (row: T) => string;
  sortValue?: (row: T) => string | number | null;
};

type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: React.ReactNode;
  getRowKey: (row: T) => string;
  tableId?: string;
  searchPlaceholder?: string;
  enableSearch?: boolean;
  serverPagination?: {
    page: number;
    totalPages: number;
    total: number;
    pageSize: number;
    previousHref?: string;
    nextHref?: string;
  };
};

export function DataTable<T>({
  columns,
  rows,
  emptyTitle,
  emptyDescription,
  emptyAction,
  getRowKey,
  tableId = "default-table",
  searchPlaceholder,
  enableSearch = true,
  serverPagination,
}: DataTableProps<T>) {
  return (
    <InteractiveDataTable
      tableId={tableId}
      columns={columns.map((column) => ({
        key: column.key,
        header: column.header,
        hideable: column.hideable,
        sortable: column.sortable,
        align: column.align,
      }))}
      rows={rows.map((row) => ({
        id: getRowKey(row),
        cells: Object.fromEntries(columns.map((column) => [column.key, column.render(row)])),
        searchText: columns
          .map((column) => column.searchValue?.(row) ?? "")
          .join(" "),
        sortValues: Object.fromEntries(
          columns.map((column) => [column.key, column.sortValue?.(row) ?? column.searchValue?.(row) ?? ""]),
        ),
      }))}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      emptyAction={emptyAction}
      searchPlaceholder={searchPlaceholder}
      enableSearch={enableSearch}
      clientPagination={!serverPagination}
      serverPagination={serverPagination}
    />
  );
}
