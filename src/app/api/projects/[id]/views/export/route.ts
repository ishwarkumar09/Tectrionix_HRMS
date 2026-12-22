import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { listWorkViewIssues } from "@/db/queries/views";
import { canViewProject } from "@/lib/project-access";
import { applyWorkViewFilters, parseWorkViewSearchParams } from "@/lib/work-views";
import { getCurrentUser } from "@/lib/session";

function csvEscape(value: string) {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) {
    return new Response("Not found", { status: 404 });
  }
  const membership = await getProjectMembership(project.id, user.id);
  if (!canViewProject(user, membership?.role ?? null)) {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const filters = parseWorkViewSearchParams(Object.fromEntries(url.searchParams.entries()));
  const issues = applyWorkViewFilters(await listWorkViewIssues(project.id), filters);
  const header = ["Key", "Summary", "Type", "Status", "Priority", "Assignee", "Sprint", "Start", "Due", "Points"];
  const lines = [
    header.join(","),
    ...issues.map((issue) =>
      [
        issue.issueKey,
        issue.title,
        issue.type,
        issue.statusName,
        issue.priority,
        issue.assigneeName ?? "",
        issue.sprintName ?? "",
        issue.startDate ?? "",
        issue.dueDate ?? "",
        issue.storyPoints?.toString() ?? "",
      ]
        .map(csvEscape)
        .join(","),
    ),
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${project.key}-views.csv"`,
    },
  });
}
