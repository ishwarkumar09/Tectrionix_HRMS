export const KEYBOARD_SHORTCUTS = [
  { keys: "C", action: "Create issue" },
  { keys: "Q", action: "Quick search" },
  { keys: "W", action: "Watch or unwatch the current issue" },
  { keys: "A", action: "Assign the current issue" },
  { keys: "E", action: "Edit the current issue" },
  { keys: "M", action: "Open the current issue menu" },
  { keys: "G then B", action: "Open backlog" },
  { keys: "G then S", action: "Open active sprint" },
  { keys: "G then P", action: "Open projects" },
  { keys: "?", action: "Show keyboard shortcuts" },
  { keys: "⌘K / Ctrl+K", action: "Open search" },
] as const;

export function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function projectIdFromPath(pathname: string) {
  const match = pathname.match(/^\/projects\/([0-9a-f-]{36})(?:\/|$)/i);
  return match?.[1] ?? null;
}

export function shortcutHref(chord: string, pathname: string) {
  const projectId = projectIdFromPath(pathname);
  if (chord === "p") {
    return "/projects";
  }
  if (!projectId) {
    return chord === "b" || chord === "s" ? "/projects" : null;
  }
  if (chord === "b") {
    return `/projects/${projectId}/backlog`;
  }
  if (chord === "s") {
    return `/projects/${projectId}/board`;
  }
  return null;
}
