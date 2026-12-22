import { ProjectShortcuts } from "@/components/projects/project-shortcuts";
import { TabNav } from "@/components/ui/tabs";

export function ProjectSectionNav({
  projectId,
  current,
}: {
  projectId: string;
  current:
    | "issues"
    | "overview"
    | "members"
    | "settings"
    | "board"
    | "backlog"
    | "planning"
    | "reports"
    | "views"
    | "chat"
    | "documents"
    | "activity"
    | "meetings"
    | "releases"
    | "delivery"
    | "qa"
    | "capacity"
    | "automation"
    | "dashboard"
    | "filters"
    | "standup";
}) {
  return (
    <div className="space-y-2">
      <TabNav
        current={current}
        items={[
          { id: "issues", href: `/projects/${projectId}`, label: "Issues" },
          { id: "overview", href: `/projects/${projectId}?tab=overview`, label: "Overview" },
          { id: "members", href: `/projects/${projectId}?tab=members`, label: "Members" },
          { id: "settings", href: `/projects/${projectId}?tab=settings`, label: "Settings" },
          { id: "board", href: `/projects/${projectId}/board`, label: "Board" },
          { id: "backlog", href: `/projects/${projectId}/backlog`, label: "Backlog" },
          { id: "views", href: `/projects/${projectId}/views`, label: "Views" },
          { id: "planning", href: `/projects/${projectId}/planning`, label: "Planning" },
          { id: "reports", href: `/projects/${projectId}/reports`, label: "Reports" },
          { id: "dashboard", href: `/projects/${projectId}/dashboard`, label: "Dashboard" },
          { id: "filters", href: `/projects/${projectId}/filters`, label: "Filters" },
          { id: "automation", href: `/projects/${projectId}/automation`, label: "Automation" },
          { id: "meetings", href: `/projects/${projectId}/meetings`, label: "Meetings" },
          { id: "releases", href: `/projects/${projectId}/releases`, label: "Releases" },
          { id: "delivery", href: `/projects/${projectId}/delivery`, label: "Delivery" },
          { id: "qa", href: `/projects/${projectId}/qa`, label: "QA" },
          { id: "capacity", href: `/projects/${projectId}/capacity`, label: "Capacity" },
          { id: "chat", href: `/projects/${projectId}/chat`, label: "Chat" },
          { id: "documents", href: `/projects/${projectId}/documents`, label: "Documents" },
          { id: "activity", href: `/projects/${projectId}/activity`, label: "Activity" },
          { id: "standup", href: `/projects/${projectId}/standup`, label: "Standup" },
        ]}
      />
      <ProjectShortcuts projectId={projectId} />
    </div>
  );
}
