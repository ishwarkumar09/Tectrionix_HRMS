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
    href: "/people/profile",
    label: "People",
    anyOf: [
      "employees.read_self",
      "employees.read_all",
      "employees.read_team",
      "employees.manage",
    ],
    children: [
      {
        href: "/people/profile",
        label: "My Profile",
        anyOf: ["employees.read_self"],
      },
      {
        href: "/team",
        label: "My Team",
        anyOf: ["employees.read_team", "employees.read_all"],
      },
      {
        href: "/people/employees",
        label: "Employees",
        anyOf: ["employees.read_all", "employees.read_team", "employees.manage"],
      },
      {
        href: "/people/departments",
        label: "Departments",
        anyOf: ["employees.manage", "employees.read_all"],
      },
      {
        href: "/people/designations",
        label: "Designations",
        anyOf: ["employees.manage", "employees.read_all"],
      },
      {
        href: "/people/org-chart",
        label: "Organization chart",
        anyOf: ["employees.read_all", "employees.read_team"],
      },
      {
        href: "/people/organization",
        label: "Organization structure",
        anyOf: ["organization.manage", "employees.read_all"],
      },
      {
        href: "/people/corrections",
        label: "Profile corrections",
        anyOf: ["employees.manage"],
      },
    ],
  },
  {
    href: "/attendance/my-attendance",
    label: "Time and Attendance",
    anyOf: [
      "attendance.read_self",
      "attendance.read_team",
      "attendance.read_all",
    ],
    children: [
      {
        href: "/attendance/my-attendance",
        label: "My Attendance",
        anyOf: ["attendance.read_self"],
      },
      {
        href: "/attendance/team",
        label: "Team Attendance",
        anyOf: ["attendance.read_team", "attendance.read_all"],
      },
      {
        href: "/attendance/reports",
        label: "Attendance Reports",
        anyOf: ["attendance.read_all", "reports.read"],
      },
      {
        href: "/attendance/corrections",
        label: "Correction Requests",
        anyOf: ["attendance.correct", "attendance.manage", "attendance.read_self"],
      },
      {
        href: "/attendance/policies",
        label: "Attendance Policies",
        anyOf: ["attendance.manage"],
      },
      {
        href: "/attendance/shifts",
        label: "Shifts",
        anyOf: ["shifts.read_self", "shifts.read_team", "shifts.manage"],
      },
      {
        href: "/attendance/roster",
        label: "Roster",
        anyOf: ["shifts.read_self", "shifts.read_team", "shifts.manage"],
      },
      {
        href: "/attendance/shift-requests",
        label: "Shift Requests",
        anyOf: ["shifts.read_self", "shifts.approve", "shifts.manage"],
      },
      {
        href: "/attendance/overtime",
        label: "Overtime",
        anyOf: ["attendance.read_self", "overtime.approve", "attendance.manage"],
      },
    ],
  },
  {
    href: "/leave/my-requests",
    label: "Leave",
    anyOf: ["leave.read_self", "leave.read_team", "leave.read_all", "leave.apply"],
    children: [
      {
        href: "/leave/my-requests",
        label: "My Leave",
        anyOf: ["leave.read_self", "leave.apply"],
      },
      {
        href: "/leave/team-requests",
        label: "Team Approvals",
        anyOf: ["leave.approve", "leave.read_team", "leave.read_all"],
      },
      {
        href: "/leave/calendar",
        label: "Leave Calendar",
        anyOf: ["leave.read_self", "leave.read_team", "leave.read_all"],
      },
      {
        href: "/leave/policies",
        label: "Leave Policies",
        anyOf: ["leave.manage_policy"],
      },
      {
        href: "/leave/holidays",
        label: "Holidays",
        anyOf: ["leave.read_self", "leave.read_team", "leave.read_all"],
      },
    ],
  },
  {
    href: "/my-work",
    label: "Work Management",
    anyOf: ["issues.read", "projects.read", "employees.read_self"],
    children: [
      {
        href: "/my-work",
        label: "My Work",
        anyOf: ["issues.read", "employees.read_self"],
      },
      {
        href: "/projects",
        label: "Projects",
        anyOf: ["projects.read"],
      },
      {
        href: "/time-tracking",
        label: "Time Tracking",
        anyOf: ["issues.read", "employees.read_self"],
      },
      {
        href: "/timesheets",
        label: "Timesheets",
        anyOf: ["issues.update", "timesheets.approve", "employees.manage"],
      },
    ],
  },
  {
    href: "/reports",
    label: "Analytics",
    anyOf: ["reports.read"],
    children: [
      {
        href: "/reports",
        label: "Reports",
        anyOf: ["reports.read"],
      },
    ],
  },
  { href: "/notifications", label: "Notifications" },
  {
    href: "/settings",
    label: "Administration",
    anyOf: ["settings.manage"],
    children: [
      {
        href: "/settings",
        label: "Settings",
        anyOf: ["settings.manage"],
      },
    ],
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
