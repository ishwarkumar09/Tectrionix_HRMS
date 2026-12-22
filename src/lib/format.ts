import { DEFAULT_DATE_FORMAT } from "@/lib/organization-format";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatDate(
  value: string | Date | null | undefined,
  dateFormat: string = DEFAULT_DATE_FORMAT,
) {
  if (!value) {
    return "Not available";
  }

  const iso =
    value instanceof Date
      ? value.toISOString().slice(0, 10)
      : value.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    return "Not available";
  }

  const [, year, month, day] = match;
  const monthLabel = MONTHS[Number(month) - 1] ?? month;

  switch (dateFormat) {
    case "yyyy-MM-dd":
      return `${year}-${month}-${day}`;
    case "dd/MM/yyyy":
      return `${day}/${month}/${year}`;
    case "MM/dd/yyyy":
      return `${month}/${day}/${year}`;
    default:
      return `${day} ${monthLabel} ${year}`;
  }
}

export function formatDateTime(
  value: Date | string | null | undefined,
  timezone: string,
  dateFormat: string = DEFAULT_DATE_FORMAT,
) {
  if (!value) {
    return "Not available";
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  const datePart = formatDate(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date),
    dateFormat,
  );
  const timePart = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${datePart} · ${timePart}`;
}

export function formatNumber(value: number | null | undefined, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "Not available";
  }
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value);
}

export function formatDays(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "Not available";
  }
  const amount = Number(value);
  return `${formatNumber(amount, amount % 1 === 0 ? 0 : 1)} ${amount === 1 ? "day" : "days"}`;
}

export function formatMonth(value: string | null | undefined) {
  if (!value) {
    return "Not available";
  }
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) {
    return value;
  }
  const monthLabel = MONTHS[Number(match[2]) - 1];
  return monthLabel ? `${monthLabel} ${match[1]}` : value;
}

export function formatDurationMinutes(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "Not available";
  }
  const total = Math.max(0, Math.round(value));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) {
    return `${minutes} min`;
  }
  if (minutes === 0) {
    return `${hours} hr`;
  }
  return `${hours} hr ${minutes} min`;
}

export function formatHours(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "Not available";
  }
  return `${formatNumber(value, value % 1 === 0 ? 0 : 1)} hr`;
}

export function formatDatesInText(
  value: string,
  dateFormat: string = DEFAULT_DATE_FORMAT,
) {
  return value.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (match) => formatDate(match, dateFormat));
}

export function missingLabel(value: string | null | undefined, fallback = "Not available") {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
