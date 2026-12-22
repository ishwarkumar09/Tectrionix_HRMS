import { listProjectsForUser } from "@/db/queries/projects";
import { isProjectAdmin } from "@/lib/project-access";
import type { CurrentUser } from "@/lib/session";

export async function filterIssuesByVisibleProjects<T extends { projectId: string }>(
  issues: T[],
  viewer: CurrentUser,
) {
  const projects = await listProjectsForUser(viewer.id, isProjectAdmin(viewer));
  const visible = new Set(projects.map((project) => project.id));
  return issues.filter((issue) => visible.has(issue.projectId));
}
