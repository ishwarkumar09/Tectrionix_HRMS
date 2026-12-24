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
    | "capacity"
    | "standup";
}) {
  return (
    <div className="space-y-2">
      <TabNav
        current={current}
        items={[
          { id: "issues", href: `/projects/${projectId}`, label: "Issues" },
          { id: "overview", href: `/projects/${projectId}?tab=overview`, label: "Overview" },
          { id: "backlog", href: `/projects/${projectId}/backlog`, label: "Backlog" },
          { id: "planning", href: `/projects/${projectId}/planning`, label: "Planning" },
          { id: "board", href: `/projects/${projectId}/board`, label: "Board" },
          { id: "standup", href: `/projects/${projectId}/standup`, label: "Standup" },
          { id: "capacity", href: `/projects/${projectId}/capacity`, label: "Capacity" },
          { id: "members", href: `/projects/${projectId}?tab=members`, label: "Members" },
          { id: "settings", href: `/projects/${projectId}?tab=settings`, label: "Settings" },
        ]}
      />
      <ProjectShortcuts projectId={projectId} />
    </div>
  );
}
