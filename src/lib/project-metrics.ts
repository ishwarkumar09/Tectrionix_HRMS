export const PROJECT_METRIC_DEFINITIONS = {
  totalWork: "Count of issues in the project.",
  completedWork: "Issues whose workflow category is Done.",
  openWork: "Issues whose workflow category is not Done.",
  inProgressWork: "Issues whose workflow category is In progress.",
  blockedWork: "Issues currently marked blocked.",
  overdueWork: "Open issues whose due date is before today in the organization timezone.",
  progress: "Completed issues divided by total issues. This is a count ratio, not story points.",
  loggedHours: "Completed time-entry minutes on project issues, converted to hours.",
  plannedEffort: "Project planned effort in hours, when a planned effort is stored.",
  sprintProgress: "Active sprint issues in Done divided by active sprint issues.",
} as const;

export function ratioPercent(part: number, total: number) {
  if (total <= 0) {
    return 0;
  }
  return Math.round((part / total) * 100);
}

export function projectHealth(input: {
  overdueWork: number;
  blockedWork: number;
  status: string;
}) {
  if (input.status === "AT_RISK" || input.overdueWork > 0 || input.blockedWork > 2) {
    return "At risk";
  }
  if (input.status === "ON_HOLD") {
    return "On hold";
  }
  if (input.status === "COMPLETED") {
    return "Completed";
  }
  return "On track";
}
