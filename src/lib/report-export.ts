import { toReportCsv } from "@/lib/reports-csv";
import { buildSimplePdf } from "@/lib/simple-pdf";

export function toSpreadsheetMl(headers: string[], rows: Array<Array<string | number | null>>) {
  const escape = (value: string | number | null) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const header = `<Row>${headers.map((cell) => `<Cell><Data ss:Type="String">${escape(cell)}</Data></Cell>`).join("")}</Row>`;
  const body = rows
    .map(
      (row) =>
        `<Row>${row.map((cell) => `<Cell><Data ss:Type="String">${escape(cell)}</Data></Cell>`).join("")}</Row>`,
    )
    .join("");
  return `<?xml version="1.0"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="Report"><Table>${header}${body}</Table></Worksheet>
</Workbook>`;
}

export function exportReportFile(
  format: string,
  title: string,
  headers: string[],
  rows: Array<Array<string | number | null>>,
) {
  if (format === "XLS") {
    return {
      body: toSpreadsheetMl(headers, rows),
      contentType: "application/vnd.ms-excel",
      extension: "xls",
    };
  }
  if (format === "PDF") {
    const text = [headers.join(" | "), ...rows.map((row) => row.map((cell) => String(cell ?? "")).join(" | "))].join(
      "\n",
    );
    return {
      body: buildSimplePdf(title, text),
      contentType: "application/pdf",
      extension: "pdf",
    };
  }
  return {
    body: toReportCsv(headers, rows),
    contentType: "text/csv; charset=utf-8",
    extension: "csv",
  };
}

export function applyReportFilters(
  rows: Array<Record<string, string>>,
  filters: { field?: string | null; value?: string | null },
  sortBy?: string | null,
  sortDir?: string | null,
) {
  let next = rows;
  if (filters.field && filters.value) {
    next = next.filter((row) =>
      String(row[filters.field!] ?? "")
        .toLowerCase()
        .includes(filters.value!.toLowerCase()),
    );
  }
  if (sortBy) {
    next = [...next].sort((a, b) => {
      const left = String(a[sortBy] ?? "");
      const right = String(b[sortBy] ?? "");
      return sortDir === "desc" ? right.localeCompare(left) : left.localeCompare(right);
    });
  }
  return next;
}
