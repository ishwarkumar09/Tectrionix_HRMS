"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { issues } from "@/db/schema";
import { listColumnIssues, listProjectColumnIssues } from "@/db/queries/board";
import {
  getIssueById,
  getProjectById,
  getProjectMembership,
  getWorkflowStatusById,
  writeActivityLog,
} from "@/db/queries/projects";
import { getSprintById } from "@/db/queries/sprints";
import { getLocalWorkDate } from "@/lib/dates";
import { getOrganizationTimezone } from "@/lib/organization";
import { writeDailySprintSnapshot } from "@/services/sprints/snapshots";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requireAuth } from "@/lib/permissions";
import { canMoveBoardIssue } from "@/lib/project-access";
import { canUseKanbanBoard } from "@/lib/sprint-planning";
import { notifyIssueStatusChanged } from "@/services/notifications/events";
import { getProjectHierarchySnapshot } from "@/db/queries/issue-hierarchy";
import {
  IncompleteDescendantsError,
  assertParentCompletionAllowed,
} from "@/services/issues/hierarchy";
import {
  evenRanks,
  rankBetween,
  rankNeedsRebalance,
  sortByRank,
} from "@/lib/rank";
import { moveBoardIssueSchema } from "@/lib/validators/projects";
import { assertIssueWorkflowTransition } from "@/actions/work/foundation";

function revalidateBoard(projectId: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/board`);
  revalidatePath(`/projects/${projectId}/standup`);
  revalidatePath(`/projects/${projectId}/backlog`);
  revalidatePath("/my-work");
  revalidatePath("/");
}

export async function moveBoardIssueAction(input: {
  issueId: string;
  statusId: string;
  previousIssueId?: string;
  nextIssueId?: string;
  acknowledgeIncompleteDescendants?: boolean;
}): Promise<ActionResult<{ id: string; rankOrder: string; statusId: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = moveBoardIssueSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid board move.");
    }

    const issue = await getIssueById(parsed.data.issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const project = await getProjectById(issue.projectId);
    if (!project || project.archivedAt) {
      return fail("Project not found.");
    }
    const kanbanBoard = canUseKanbanBoard(project.methodology);
    let sprintId = issue.sprintId;
    if (!kanbanBoard) {
      if (!issue.sprintId) {
        return fail("Only active sprint issues can move on the board.");
      }
      const sprint = await getSprintById(issue.sprintId);
      if (!sprint || sprint.status !== "ACTIVE") {
        return fail("The board only shows the active sprint.");
      }
      sprintId = sprint.id;
    }

    const membership = await getProjectMembership(issue.projectId, actor.id);
    if (!canMoveBoardIssue(actor, membership?.role ?? null, issue)) {
      return fail("You do not have permission to move this issue.");
    }

    const status = await getWorkflowStatusById(parsed.data.statusId);
    if (!status || status.projectId !== issue.projectId) {
      return fail("Choose a workflow status from this project.");
    }
    try {
      await assertIssueWorkflowTransition(issue.projectId, issue.statusId, status.id);
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Invalid workflow transition.");
    }
    const currentStatus = await getWorkflowStatusById(issue.statusId);
    if (!currentStatus) {
      return fail("Current workflow status was not found.");
    }
    try {
      const snapshot = await getProjectHierarchySnapshot(issue.projectId);
      assertParentCompletionAllowed({
        issueId: issue.id,
        nextCategory: status.category,
        currentCategory: currentStatus.category,
        acknowledged: parsed.data.acknowledgeIncompleteDescendants,
        rows: snapshot.rows,
      });
    } catch (error) {
      if (error instanceof IncompleteDescendantsError) {
        return fail(error.message, {
          code: "INCOMPLETE_DESCENDANTS",
          incompleteDescendants: error.incompleteDescendants,
        });
      }
      throw error;
    }

    const column = sortByRank(
      (
        kanbanBoard
          ? await listProjectColumnIssues(issue.projectId, status.id)
          : await listColumnIssues(sprintId!, status.id)
      ).filter((row) => row.id !== issue.id),
    );

    const previous = parsed.data.previousIssueId
      ? column.find((row) => row.id === parsed.data.previousIssueId)
      : null;
    const next = parsed.data.nextIssueId
      ? column.find((row) => row.id === parsed.data.nextIssueId)
      : null;

    if (parsed.data.previousIssueId && !previous) {
      return fail("The previous board neighbor is no longer in this column.");
    }
    if (parsed.data.nextIssueId && !next) {
      return fail("The next board neighbor is no longer in this column.");
    }

    let rankOrder = rankBetween(previous?.rankOrder ?? null, next?.rankOrder ?? null);

    await db.transaction(async (tx) => {
      if (rankNeedsRebalance(rankOrder) || column.some((row) => rankNeedsRebalance(row.rankOrder))) {
        const orderedIds = [
          ...column
            .filter((row) => !next || row.rankOrder < next.rankOrder)
            .map((row) => row.id),
          issue.id,
          ...column
            .filter((row) => next && row.rankOrder >= next.rankOrder)
            .map((row) => row.id),
        ];
        const ranks = evenRanks(orderedIds.length);
        for (const [index, id] of orderedIds.entries()) {
          await tx
            .update(issues)
            .set({
              rankOrder: ranks[index]!,
              ...(id === issue.id
                ? { statusId: status.id, updatedAt: new Date() }
                : { updatedAt: new Date() }),
            })
            .where(
              kanbanBoard
                ? and(eq(issues.id, id), eq(issues.projectId, issue.projectId))
                : and(eq(issues.id, id), eq(issues.sprintId, sprintId!)),
            );
        }
        rankOrder = ranks[orderedIds.indexOf(issue.id)]!;
        return;
      }

      await tx
        .update(issues)
        .set({
          statusId: status.id,
          rankOrder,
          updatedAt: new Date(),
        })
        .where(eq(issues.id, issue.id));
    });

    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: issue.statusId === status.id ? "issue.reordered" : "issue.status_changed",
      meta: {
        fromStatusId: issue.statusId,
        toStatusId: status.id,
        rankOrder,
      },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.board_moved",
      entityType: "issue",
      entityId: issue.id,
      beforeData: { statusId: issue.statusId, rankOrder: issue.rankOrder },
      afterData: { statusId: status.id, rankOrder },
    });
    await notifyIssueStatusChanged({
      actorId: actor.id,
      actorName: actor.name,
      issueId: issue.id,
      projectId: issue.projectId,
      issueKey: issue.issueKey,
      title: issue.title,
      assigneeId: issue.assigneeId,
      reporterId: issue.reporterId,
      fromStatusId: issue.statusId,
      toStatusId: status.id,
      fromStatusName: currentStatus.name,
      toStatusName: status.name,
    });
    if (
      status.category === "DONE" &&
      currentStatus.category !== "DONE" &&
      parsed.data.acknowledgeIncompleteDescendants
    ) {
      await writeActivityLog({
        issueId: issue.id,
        actorId: actor.id,
        entityType: "issue",
        entityId: issue.id,
        action: "issue.completed_with_open_descendants",
        meta: { acknowledged: true },
      });
    }
    if (issue.sprintId) {
      const sprint = await getSprintById(issue.sprintId);
      if (sprint?.status === "ACTIVE") {
        const timezone = await getOrganizationTimezone();
        await writeDailySprintSnapshot({
          sprintId: sprint.id,
          snapshotDate: getLocalWorkDate(new Date(), timezone),
          aggregation: project.capacityAggregation,
        });
      }
    }
    revalidateBoard(issue.projectId);
    return ok({ id: issue.id, rankOrder, statusId: status.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to move the issue.");
  }
}
