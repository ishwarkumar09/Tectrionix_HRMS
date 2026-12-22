import {
  CALENDAR_MODES,
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  LIST_VIEW_COLUMNS,
  TIMELINE_SCALES,
  WORK_VIEW_TYPES,
  type CalendarMode,
  type ListViewColumn,
  type TimelineScale,
  type WorkViewType,
} from "@/lib/project-constants";

export type WorkViewFilters = {
  view: WorkViewType;
  q: string;
  assigneeId: string;
  priority: string;
  type: string;
  statusId: string;
  sprintId: string;
  blocked: string;
  scale: TimelineScale;
  calendar: CalendarMode;
  date: string;
  page: number;
  columns: ListViewColumn[];
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function parseWorkViewSearchParams(
  raw: Record<string, string | string[] | undefined>,
): WorkViewFilters {
  const viewValue = first(raw.view) ?? "list";
  const view = WORK_VIEW_TYPES.includes(viewValue as WorkViewType) ? (viewValue as WorkViewType) : "list";
  const scaleValue = first(raw.scale) ?? "week";
  const calendarValue = first(raw.calendar) ?? "month";
  const pageValue = Number(first(raw.page) ?? "1");
  const columnsValue = (first(raw.columns) ?? LIST_VIEW_COLUMNS.join(","))
    .split(",")
    .filter((column): column is ListViewColumn => LIST_VIEW_COLUMNS.includes(column as ListViewColumn));
  const priority = first(raw.priority) ?? "";
  const type = first(raw.type) ?? "";

  return {
    view,
    q: first(raw.q) ?? "",
    assigneeId: first(raw.assigneeId) ?? "",
    priority: ISSUE_PRIORITIES.includes(priority as (typeof ISSUE_PRIORITIES)[number]) ? priority : "",
    type: ISSUE_TYPES.includes(type as (typeof ISSUE_TYPES)[number]) ? type : "",
    statusId: first(raw.statusId) ?? "",
    sprintId: first(raw.sprintId) ?? "",
    blocked: first(raw.blocked) === "true" || first(raw.blocked) === "false" ? (first(raw.blocked) as string) : "",
    scale: TIMELINE_SCALES.includes(scaleValue as TimelineScale) ? (scaleValue as TimelineScale) : "week",
    calendar: CALENDAR_MODES.includes(calendarValue as CalendarMode) ? (calendarValue as CalendarMode) : "month",
    date: /^\d{4}-\d{2}-\d{2}$/.test(first(raw.date) ?? "") ? (first(raw.date) as string) : "",
    page: Number.isFinite(pageValue) && pageValue > 0 ? Math.floor(pageValue) : 1,
    columns: columnsValue.length > 0 ? columnsValue : [...LIST_VIEW_COLUMNS],
  };
}

export function workViewHref(projectId: string, filters: Partial<WorkViewFilters> & { view?: WorkViewType }) {
  const params = new URLSearchParams();
  const view = filters.view ?? "list";
  if (view === "board") {
    return `/projects/${projectId}/board`;
  }
  if (view === "backlog") {
    return `/projects/${projectId}/backlog`;
  }
  params.set("view", view);
  if (filters.q) params.set("q", filters.q);
  if (filters.assigneeId) params.set("assigneeId", filters.assigneeId);
  if (filters.priority) params.set("priority", filters.priority);
  if (filters.type) params.set("type", filters.type);
  if (filters.statusId) params.set("statusId", filters.statusId);
  if (filters.sprintId) params.set("sprintId", filters.sprintId);
  if (filters.blocked) params.set("blocked", filters.blocked);
  if (filters.scale && filters.scale !== "week") params.set("scale", filters.scale);
  if (filters.calendar && filters.calendar !== "month") params.set("calendar", filters.calendar);
  if (filters.date) params.set("date", filters.date);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  if (filters.columns && filters.columns.join(",") !== LIST_VIEW_COLUMNS.join(",")) {
    params.set("columns", filters.columns.join(","));
  }
  const query = params.toString();
  return `/projects/${projectId}/views${query ? `?${query}` : ""}`;
}

export function applyWorkViewFilters<
  T extends {
    issueKey: string;
    title: string;
    assigneeId?: string | null;
    priority: string;
    type: string;
    statusId: string;
    sprintId?: string | null;
    isBlocked: boolean;
  },
>(issues: T[], filters: WorkViewFilters) {
  const q = filters.q.trim().toLowerCase();
  return issues.filter((issue) => {
    if (q && !`${issue.issueKey} ${issue.title}`.toLowerCase().includes(q)) {
      return false;
    }
    if (filters.assigneeId && issue.assigneeId !== filters.assigneeId) {
      return false;
    }
    if (filters.priority && issue.priority !== filters.priority) {
      return false;
    }
    if (filters.type && issue.type !== filters.type) {
      return false;
    }
    if (filters.statusId && issue.statusId !== filters.statusId) {
      return false;
    }
    if (filters.sprintId === "none" && issue.sprintId) {
      return false;
    }
    if (filters.sprintId && filters.sprintId !== "none" && issue.sprintId !== filters.sprintId) {
      return false;
    }
    if (filters.blocked === "true" && !issue.isBlocked) {
      return false;
    }
    if (filters.blocked === "false" && issue.isBlocked) {
      return false;
    }
    return true;
  });
}

export function paginateRows<T>(rows: T[], page: number, pageSize: number) {
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * pageSize;
  return {
    rows: rows.slice(start, start + pageSize),
    page: current,
    totalPages,
    total,
    pageSize,
  };
}
