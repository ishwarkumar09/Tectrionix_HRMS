import type { PermissionKey } from "@/lib/permission-catalog";

export type NavItem = {
  href: string;
  label: string;
  anyOf?: PermissionKey[];
  children?: NavItem[];
};

export const APP_NAVIGATION: NavItem[] = [
  { href: "/", label: "Overview" },
  {
    href: "/my-work",
    label: "My Work",
    anyOf: ["issues.read", "projects.read"],
  },
  {
    href: "/plan",
    label: "Plan",
    anyOf: ["issues.read", "projects.read"],
  },
  {
    href: "/projects",
    label: "Projects",
    anyOf: ["projects.read"],
  },
  {
    href: "/teams",
    label: "Teams",
    anyOf: ["projects.read", "employees.read_all", "users.read"],
  },
  { href: "/attendance", label: "Attendance" },
  { href: "/leave", label: "Leave" },
  {
    href: "/members",
    label: "Members",
    anyOf: ["employees.read_all", "employees.manage", "users.read"],
  },
  { href: "/notifications", label: "Notifications" },
  {
    href: "/settings",
    label: "Settings",
    anyOf: ["settings.manage"],
  },
];

function canSee(item: NavItem, permissions: readonly string[]) {
  if (!item.anyOf || item.anyOf.length === 0) {
    return true;
  }
  return item.anyOf.some((permission) => permissions.includes(permission));
}

export function getVisibleNavigation(
  permissions: readonly string[],
  items: NavItem[] = APP_NAVIGATION,
): NavItem[] {
  return items.flatMap((item) => {
    const children = item.children
      ? getVisibleNavigation(permissions, item.children)
      : undefined;
    const visible = canSee(item, permissions) || Boolean(children?.length);

    if (!visible) {
      return [];
    }

    return [
      {
        ...item,
        children: children && children.length > 0 ? children : undefined,
      },
    ];
  });
}

export function flattenNavigation(items: NavItem[]): NavItem[] {
  return items.flatMap((item) => [
    item,
    ...(item.children ? flattenNavigation(item.children) : []),
  ]);
}
