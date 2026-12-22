import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  issues,
  sprintCommitmentSnapshots,
  sprintDailySnapshots,
  sprintScopeChanges,
  workflowStatuses,
} from "@/db/schema";
import { aggregateStoryPoints, remainingStoryPoints } from "@/lib/capacity";
import type { CapacityAggregation } from "@/lib/project-constants";

type SnapshotIssue = {
  id: string;
  issueKey: string;
  title: string;
  storyPoints: number | null;
  statusCategory: string;
  assigneeId: string | null;
  parentId: string | null;
};

export async function writeCommitmentSnapshot(sprintId: string, sprintIssues: SnapshotIssue[]) {
  if (sprintIssues.length === 0) {
    return;
  }
  await db
    .insert(sprintCommitmentSnapshots)
    .values(
      sprintIssues.map((issue) => ({
        sprintId,
        issueId: issue.id,
        issueKey: issue.issueKey,
        title: issue.title,
        storyPoints: issue.storyPoints,
        statusCategory: issue.statusCategory,
        assigneeId: issue.assigneeId,
        parentId: issue.parentId,
      })),
    )
    .onConflictDoNothing({
      target: [sprintCommitmentSnapshots.sprintId, sprintCommitmentSnapshots.issueKey],
    });
}

export async function writeDailySprintSnapshot(input: {
  sprintId: string;
  snapshotDate: string;
  aggregation: CapacityAggregation | string;
}) {
  const sprintIssues = await db
    .select({
      id: issues.id,
      parentId: issues.parentId,
      storyPoints: issues.storyPoints,
      statusCategory: workflowStatuses.category,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .where(eq(issues.sprintId, input.sprintId));

  const scopePoints = aggregateStoryPoints(sprintIssues, input.aggregation);
  const remainingPoints = remainingStoryPoints(sprintIssues, input.aggregation);
  const completedPoints = scopePoints - remainingPoints;

  await db
    .insert(sprintDailySnapshots)
    .values({
      sprintId: input.sprintId,
      snapshotDate: input.snapshotDate,
      remainingPoints,
      completedPoints,
      scopePoints,
    })
    .onConflictDoUpdate({
      target: [sprintDailySnapshots.sprintId, sprintDailySnapshots.snapshotDate],
      set: {
        remainingPoints,
        completedPoints,
        scopePoints,
      },
    });
}

export async function recordSprintScopeChange(input: {
  sprintId: string;
  issueId: string;
  issueKey: string;
  changeType: string;
  actorId: string;
  reason?: string | null;
  beforePoints?: number | null;
  afterPoints?: number | null;
}) {
  await db.insert(sprintScopeChanges).values({
    sprintId: input.sprintId,
    issueId: input.issueId,
    issueKey: input.issueKey,
    changeType: input.changeType,
    actorId: input.actorId,
    reason: input.reason ?? null,
    beforePoints: input.beforePoints ?? null,
    afterPoints: input.afterPoints ?? null,
  });
}

export async function getSprintScopeChangeCount(sprintId: string) {
  const rows = await db
    .select({ id: sprintScopeChanges.id })
    .from(sprintScopeChanges)
    .where(and(eq(sprintScopeChanges.sprintId, sprintId)));
  return rows.length;
}
