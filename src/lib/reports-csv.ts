import { csvEscape } from "@/lib/attendance-csv";

export function toReportCsv(headers: string[], rows: Array<Array<string | number | null>>) {
  return `${[headers.join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join("\n")}\n`;
}
