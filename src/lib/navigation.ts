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
      {
        href: "/people/onboarding",
        label: "Onboarding",
        anyOf: ["onboarding.manage"],
      },
      {
        href: "/people/my-onboarding",
        label: "My onboarding",
        anyOf: ["onboarding.read_self"],
      },
      {
        href: "/people/probation",
        label: "Probation",
        anyOf: ["lifecycle.manage", "lifecycle.approve"],
      },
      {
        href: "/people/exits",
        label: "Exits",
        anyOf: ["lifecycle.manage", "lifecycle.approve"],
      },
      {
        href: "/people/my-exit",
        label: "My exit",
        anyOf: ["lifecycle.read_self"],
      },
    ],
  },
  {
    href: "/hiring/requisitions",
    label: "Hiring",
    anyOf: ["hiring.read", "hiring.manage", "hiring.interview"],
    children: [
      {
        href: "/hiring/requisitions",
        label: "Requisitions",
        anyOf: ["hiring.read", "hiring.manage"],
      },
      {
        href: "/hiring/postings",
        label: "Postings",
        anyOf: ["hiring.read", "hiring.manage"],
      },
      {
        href: "/hiring/candidates",
        label: "Candidates",
        anyOf: ["hiring.read", "hiring.manage"],
      },
      {
        href: "/hiring/interviews",
        label: "Interviews",
        anyOf: ["hiring.read", "hiring.manage", "hiring.interview"],
      },
      {
        href: "/hiring/offers",
        label: "Offers",
        anyOf: ["hiring.read", "hiring.manage"],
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
    href: "/payroll/my-payslips",
    label: "Payroll",
    anyOf: [
      "compensation.read_self",
      "compensation.manage",
      "benefits.read_self",
      "benefits.manage",
      "payroll.read_self",
      "payroll.read",
      "payroll.manage",
      "expenses.read_self",
      "expenses.apply",
      "expenses.approve",
      "expenses.manage",
      "statutory.manage",
    ],
    children: [
      {
        href: "/payroll/my-compensation",
        label: "My compensation",
        anyOf: ["compensation.read_self"],
      },
      {
        href: "/payroll/compensation",
        label: "Compensation",
        anyOf: ["compensation.manage"],
      },
      {
        href: "/payroll/my-benefits",
        label: "My benefits",
        anyOf: ["benefits.read_self"],
      },
      {
        href: "/payroll/benefits",
        label: "Benefits",
        anyOf: ["benefits.manage"],
      },
      {
        href: "/payroll/my-payslips",
        label: "My payslips",
        anyOf: ["payroll.read_self"],
      },
      {
        href: "/payroll/periods",
        label: "Payroll periods",
        anyOf: ["payroll.read", "payroll.manage"],
      },
      {
        href: "/payroll/payslips",
        label: "Payslips",
        anyOf: ["payroll.read"],
      },
      {
        href: "/payroll/statutory",
        label: "Statutory rules",
        anyOf: ["statutory.manage"],
      },
      {
        href: "/payroll/my-expenses",
        label: "My expenses",
        anyOf: ["expenses.read_self", "expenses.apply"],
      },
      {
        href: "/payroll/expenses",
        label: "Expenses",
        anyOf: ["expenses.approve", "expenses.manage"],
      },
      {
        href: "/payroll/my-travel",
        label: "My travel",
        anyOf: ["expenses.read_self", "expenses.apply"],
      },
      {
        href: "/payroll/travel",
        label: "Travel",
        anyOf: ["expenses.approve", "expenses.manage"],
      },
      {
        href: "/payroll/reports",
        label: "Payroll reports",
        anyOf: ["payroll.read"],
      },
    ],
  },
  {
    href: "/talent/my-reviews",
    label: "Performance and Development",
    anyOf: [
      "performance.read_self",
      "performance.review",
      "performance.manage",
      "goals.read_self",
      "goals.manage",
      "learning.read_self",
      "learning.manage",
      "skills.read_self",
      "skills.manage",
      "career.read_self",
      "succession.manage",
    ],
    children: [
      {
        href: "/talent/my-reviews",
        label: "My reviews",
        anyOf: ["performance.read_self", "performance.review"],
      },
      {
        href: "/talent/reviews",
        label: "Reviews",
        anyOf: ["performance.review", "performance.manage"],
      },
      {
        href: "/talent/cycles",
        label: "Cycles",
        anyOf: ["performance.manage"],
      },
      {
        href: "/talent/templates",
        label: "Templates",
        anyOf: ["performance.manage"],
      },
      {
        href: "/talent/my-goals",
        label: "My goals",
        anyOf: ["goals.read_self"],
      },
      {
        href: "/talent/goals",
        label: "Goals",
        anyOf: ["goals.manage", "performance.review"],
      },
      {
        href: "/talent/my-learning",
        label: "My learning",
        anyOf: ["learning.read_self"],
      },
      {
        href: "/talent/courses",
        label: "Courses",
        anyOf: ["learning.read_self", "learning.manage"],
      },
      {
        href: "/talent/my-skills",
        label: "My skills",
        anyOf: ["skills.read_self"],
      },
      {
        href: "/talent/skills",
        label: "Skills",
        anyOf: ["skills.manage"],
      },
      {
        href: "/talent/career",
        label: "Career",
        anyOf: ["career.read_self", "skills.manage"],
      },
      {
        href: "/talent/succession",
        label: "Succession",
        anyOf: ["succession.manage"],
      },
      {
        href: "/talent/reports",
        label: "Talent reports",
        anyOf: ["performance.manage", "reports.read"],
      },
    ],
  },
  {
    href: "/experience/announcements",
    label: "Employee Experience",
    anyOf: [
      "engagement.read_self",
      "engagement.manage",
      "recognition.read_self",
      "announcements.read",
      "helpdesk.read_self",
      "helpdesk.manage",
      "knowledge.read",
      "documents.company_read",
      "documents.generate",
    ],
    children: [
      {
        href: "/experience/announcements",
        label: "Announcements",
        anyOf: ["announcements.read", "announcements.manage"],
      },
      {
        href: "/experience/my-surveys",
        label: "My surveys",
        anyOf: ["engagement.read_self", "engagement.respond"],
      },
      {
        href: "/experience/surveys",
        label: "Surveys",
        anyOf: ["engagement.manage"],
      },
      {
        href: "/experience/recognition",
        label: "Recognition",
        anyOf: ["recognition.read_self", "recognition.give"],
      },
      {
        href: "/experience/suggestions",
        label: "Suggestions",
        anyOf: ["engagement.respond", "engagement.manage"],
      },
      {
        href: "/experience/polls",
        label: "Polls",
        anyOf: ["engagement.read_self", "engagement.manage"],
      },
      {
        href: "/experience/celebrations",
        label: "Celebrations",
        anyOf: ["engagement.read_self", "announcements.read"],
      },
      {
        href: "/helpdesk/my-tickets",
        label: "My tickets",
        anyOf: ["helpdesk.read_self", "helpdesk.create"],
      },
      {
        href: "/helpdesk/tickets",
        label: "Helpdesk queue",
        anyOf: ["helpdesk.manage", "helpdesk.confidential"],
      },
      {
        href: "/helpdesk/knowledge",
        label: "Knowledge base",
        anyOf: ["knowledge.read", "knowledge.manage"],
      },
      {
        href: "/documents/company",
        label: "Company documents",
        anyOf: ["documents.company_read", "documents.company_manage"],
      },
      {
        href: "/documents/my-documents",
        label: "My documents",
        anyOf: ["documents.read_self", "documents.company_read"],
      },
      {
        href: "/documents/templates",
        label: "Document templates",
        anyOf: ["documents.generate"],
      },
      {
        href: "/documents/generated",
        label: "Generated documents",
        anyOf: ["documents.generate"],
      },
      {
        href: "/experience/reports",
        label: "Experience reports",
        anyOf: ["engagement.manage", "helpdesk.manage"],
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
        href: "/messages",
        label: "Messages",
        anyOf: ["projects.read", "issues.read"],
      },
      {
        href: "/calendars",
        label: "Calendars",
        anyOf: ["projects.read", "issues.read"],
      },
      {
        href: "/projects/roadmap",
        label: "Roadmap",
        anyOf: ["projects.read", "issues.read"],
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
    anyOf: ["reports.read", "analytics.read", "reports.manage"],
    children: [
      {
        href: "/analytics",
        label: "Executive dashboard",
        anyOf: ["analytics.read"],
      },
      {
        href: "/reports",
        label: "Reports",
        anyOf: ["reports.read"],
      },
      {
        href: "/analytics/builder",
        label: "Report builder",
        anyOf: ["reports.manage", "analytics.read"],
      },
      {
        href: "/analytics/scheduled",
        label: "Scheduled reports",
        anyOf: ["reports.schedule"],
      },
    ],
  },
  {
    href: "/assistant",
    label: "Automation",
    anyOf: [
      "workflows.manage",
      "workflows.run",
      "approvals.read_self",
      "approvals.act",
      "assistant.use",
      "integrations.manage",
      "imports.manage",
    ],
    children: [
      {
        href: "/automation/workflows",
        label: "Workflows",
        anyOf: ["workflows.manage", "workflows.run"],
      },
      {
        href: "/automation/approvals",
        label: "Approvals",
        anyOf: ["approvals.read_self", "approvals.act"],
      },
      {
        href: "/assistant",
        label: "Assistant",
        anyOf: ["assistant.use"],
      },
      {
        href: "/integrations",
        label: "Integrations",
        anyOf: ["integrations.manage"],
      },
      {
        href: "/automation/imports",
        label: "Imports",
        anyOf: ["imports.manage"],
      },
    ],
  },
  { href: "/notifications", label: "Notifications" },
  {
    href: "/settings/system",
    label: "Administration",
    anyOf: ["settings.manage", "audit.read", "users.read"],
    children: [
      {
        href: "/settings",
        label: "Settings",
        anyOf: ["settings.manage"],
      },
      {
        href: "/settings/audit",
        label: "Audit logs",
        anyOf: ["audit.read"],
      },
      {
        href: "/settings/sessions",
        label: "Sessions",
        anyOf: ["users.read", "settings.manage"],
      },
      {
        href: "/settings/system",
        label: "System status",
        anyOf: ["settings.manage", "audit.read"],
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
