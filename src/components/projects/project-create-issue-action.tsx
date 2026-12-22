import { IssueCreateModal } from "@/components/issues/issue-create-modal";
import { listEligibleParentIssues } from "@/db/queries/issue-hierarchy";
import { listAssignableUsers, listWorkflowStatuses } from "@/db/queries/projects";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { canAssignIssue, canCreateIssue } from "@/lib/project-access";
import type { ProjectRole } from "@/lib/project-constants";
import type { CurrentUser } from "@/lib/session";

export async function ProjectCreateIssueAction({
  projectId,
  user,
  memberRole,
}: {
  projectId: string;
  user: CurrentUser;
  memberRole: ProjectRole | null;
}) {
  if (!canCreateIssue(user, memberRole)) {
    return null;
  }

  const [statuses, parents, users] = await Promise.all([
    listWorkflowStatuses(projectId),
    listEligibleParentIssues(projectId, null),
    listAssignableUsers(),
  ]);

  return (
    <IssueCreateModal
      projectId={projectId}
      statuses={statuses.map((status) => ({ id: status.id, label: status.name }))}
      parents={parents.map((parent) => ({
        id: parent.id,
        label: `${parent.issueKey} · ${parent.title}`,
      }))}
      assignees={users.map((userOption) => ({
        id: userOption.userId,
        label: `${employeeDisplayName(userOption)} · ${userOption.employeeCode}`,
      }))}
      canAssign={canAssignIssue(user, memberRole)}
    />
  );
}
