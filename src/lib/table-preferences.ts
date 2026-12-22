export const TABLE_PREFERENCE_PREFIX = "tectrionix-table:";
const listeners = new Set<() => void>();

export type TablePreference = {
  hidden: string[];
  order: string[];
  pageSize: number;
};

export function tablePreferenceKey(tableId: string) {
  return `${TABLE_PREFERENCE_PREFIX}${tableId}`;
}

export function readTablePreferenceRaw(tableId: string) {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem(tablePreferenceKey(tableId));
}

export function parseTablePreference(raw: string | null): TablePreference | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<TablePreference>;
    return {
      hidden: Array.isArray(parsed.hidden) ? parsed.hidden.filter((item) => typeof item === "string") : [],
      order: Array.isArray(parsed.order) ? parsed.order.filter((item) => typeof item === "string") : [],
      pageSize: typeof parsed.pageSize === "number" ? parsed.pageSize : 20,
    };
  } catch {
    return null;
  }
}

export function readTablePreference(tableId: string): TablePreference | null {
  return parseTablePreference(readTablePreferenceRaw(tableId));
}

export function writeTablePreference(tableId: string, preference: TablePreference) {
  window.localStorage.setItem(tablePreferenceKey(tableId), JSON.stringify(preference));
  listeners.forEach((listener) => listener());
}

export function subscribeTablePreferences(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
