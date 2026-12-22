import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { config } from "dotenv";
import { eq } from "drizzle-orm";

config({ path: ".env.local" });
config({ path: ".env" });

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("issue hierarchy database integrity", () => {
  let db: typeof import("@/db").db;
  let schema: typeof import("@/db/schema");
  let projectId = "";
  let otherProjectId = "";
  let statusId = "";
  let otherStatusId = "";
  let reporterId = "";
  let sprintA = "";
  let sprintB = "";
  const createdIssueIds: string[] = [];

  beforeAll(async () => {
    db = (await import("@/db")).db;
    schema = await import("@/db/schema");
    const [reporter] = await db.select({ id: schema.user.id }).from(schema.user).limit(1);
    if (!reporter) {
      throw new Error("A user is required for hierarchy database tests.");
    }
    reporterId = reporter.id;

    const stamp = Date.now().toString().slice(-6);
    const [project] = await db
      .insert(schema.projects)
      .values({ name: `Hierarchy ${stamp}`, key: `H${stamp}`.slice(0, 6) })
      .returning({ id: schema.projects.id });
    const [other] = await db
      .insert(schema.projects)
      .values({ name: `Other ${stamp}`, key: `O${stamp}`.slice(0, 6) })
      .returning({ id: schema.projects.id });
    projectId = project.id;
    otherProjectId = other.id;

    const [status] = await db
      .insert(schema.workflowStatuses)
      .values({
        projectId,
        name: "To Do",
        category: "TODO",
        orderIndex: 0,
      })
      .returning({ id: schema.workflowStatuses.id });
    const [otherStatus] = await db
      .insert(schema.workflowStatuses)
      .values({
        projectId: otherProjectId,
        name: "To Do",
        category: "TODO",
        orderIndex: 0,
      })
      .returning({ id: schema.workflowStatuses.id });
    statusId = status.id;
    otherStatusId = otherStatus.id;

    const [firstSprint] = await db
      .insert(schema.sprints)
      .values({ projectId, name: "Sprint A", status: "PLANNED" })
      .returning({ id: schema.sprints.id });
    const [secondSprint] = await db
      .insert(schema.sprints)
      .values({ projectId, name: "Sprint B", status: "PLANNED" })
      .returning({ id: schema.sprints.id });
    sprintA = firstSprint.id;
    sprintB = secondSprint.id;
  });

  afterAll(async () => {
    if (!hasDatabase || !projectId) {
      return;
    }
    await db.delete(schema.projects).where(eq(schema.projects.id, projectId));
    await db.delete(schema.projects).where(eq(schema.projects.id, otherProjectId));
  });

  async function createIssue(input: {
    key: string;
    project?: string;
    status?: string;
    parentId?: string | null;
    sprintId?: string | null;
  }) {
    const [issue] = await db
      .insert(schema.issues)
      .values({
        projectId: input.project ?? projectId,
        issueKey: input.key,
        title: input.key,
        type: "TASK",
        statusId: input.status ?? statusId,
        parentId: input.parentId ?? null,
        sprintId: input.sprintId ?? null,
        reporterId,
        rankOrder: `${Date.now()}${createdIssueIds.length}`,
      })
      .returning();
    createdIssueIds.push(issue.id);
    return issue;
  }

  it("accepts a valid parent-child relationship and nested children", async () => {
    const parent = await createIssue({ key: `HIER-P-${Date.now()}` });
    const child = await createIssue({
      key: `HIER-C-${Date.now()}`,
      parentId: parent.id,
    });
    const grandchild = await createIssue({
      key: `HIER-G-${Date.now()}`,
      parentId: child.id,
    });
    expect(child.parentId).toBe(parent.id);
    expect(grandchild.parentId).toBe(child.id);
  });

  it("rejects a self-parent at the database layer", async () => {
    const issue = await createIssue({ key: `HIER-S-${Date.now()}` });
    await expect(
      db
        .update(schema.issues)
        .set({ parentId: issue.id })
        .where(eq(schema.issues.id, issue.id)),
    ).rejects.toThrow();
  });

  it("rejects a cross-project parent at the database layer", async () => {
    const parent = await createIssue({
      key: `HIER-X-${Date.now()}`,
      project: otherProjectId,
      status: otherStatusId,
    });
    await expect(
      createIssue({
        key: `HIER-Y-${Date.now()}`,
        parentId: parent.id,
      }),
    ).rejects.toThrow();
  });

  it("rejects a descendant parent that would create a cycle", async () => {
    const parent = await createIssue({ key: `HIER-A-${Date.now()}` });
    const child = await createIssue({
      key: `HIER-B-${Date.now()}`,
      parentId: parent.id,
    });
    await expect(
      db
        .update(schema.issues)
        .set({ parentId: child.id })
        .where(eq(schema.issues.id, parent.id)),
    ).rejects.toThrow();
  });

  it("blocks deleting a parent while children still exist", async () => {
    const parent = await createIssue({ key: `HIER-D-${Date.now()}` });
    await createIssue({
      key: `HIER-E-${Date.now()}`,
      parentId: parent.id,
    });
    await expect(
      db.delete(schema.issues).where(eq(schema.issues.id, parent.id)),
    ).rejects.toThrow();
  });

  it("keeps concurrent opposite reparents from creating a cycle", async () => {
    const { applyParentAndSprint, assertValidParentLink, withProjectIssueLock } =
      await import("@/services/issues/hierarchy");
    const first = await createIssue({ key: `HIER-R1-${Date.now()}` });
    const second = await createIssue({ key: `HIER-R2-${Date.now()}` });

    const results = await Promise.allSettled([
      withProjectIssueLock(projectId, async (tx, locked) => {
        assertValidParentLink({
          issueId: first.id,
          parentId: second.id,
          projectId,
          locked,
        });
        await applyParentAndSprint({
          tx,
          issueId: first.id,
          parentId: second.id,
          sprintId: null,
          locked,
        });
      }),
      withProjectIssueLock(projectId, async (tx, locked) => {
        assertValidParentLink({
          issueId: second.id,
          parentId: first.id,
          projectId,
          locked,
        });
        await applyParentAndSprint({
          tx,
          issueId: second.id,
          parentId: first.id,
          sprintId: null,
          locked,
        });
      }),
    ]);

    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const rows = await db
      .select({ id: schema.issues.id, parentId: schema.issues.parentId })
      .from(schema.issues)
      .where(eq(schema.issues.projectId, projectId));
    const firstRow = rows.find((row) => row.id === first.id);
    const secondRow = rows.find((row) => row.id === second.id);
    expect(
      !(firstRow?.parentId === second.id && secondRow?.parentId === first.id),
    ).toBe(true);
  });

  it("synchronizes descendant sprints from the parent", async () => {
    const { syncIssueTreeSprint, withProjectIssueLock } = await import(
      "@/services/issues/hierarchy"
    );
    const parent = await createIssue({
      key: `HIER-SP-${Date.now()}`,
      sprintId: sprintA,
    });
    const child = await createIssue({
      key: `HIER-SC-${Date.now()}`,
      parentId: parent.id,
      sprintId: sprintA,
    });
    await withProjectIssueLock(projectId, async (tx, locked) => {
      await syncIssueTreeSprint({
        tx,
        issueId: parent.id,
        sprintId: sprintB,
        locked,
      });
    });
    const [updatedChild] = await db
      .select({ sprintId: schema.issues.sprintId })
      .from(schema.issues)
      .where(eq(schema.issues.id, child.id));
    expect(updatedChild?.sprintId).toBe(sprintB);

    await withProjectIssueLock(projectId, async (tx, locked) => {
      await syncIssueTreeSprint({
        tx,
        issueId: parent.id,
        sprintId: null,
        locked,
      });
    });
    const [backlogChild] = await db
      .select({ sprintId: schema.issues.sprintId })
      .from(schema.issues)
      .where(eq(schema.issues.id, child.id));
    expect(backlogChild?.sprintId).toBeNull();
  });

  it("rejects parent completion until incomplete descendants are acknowledged", async () => {
    const { assertParentCompletionAllowed, IncompleteDescendantsError } =
      await import("@/services/issues/hierarchy");
    const rows = [
      { id: "parent", parentId: null, statusCategory: "IN_PROGRESS" },
      { id: "child", parentId: "parent", statusCategory: "TODO" },
    ];
    expect(() =>
      assertParentCompletionAllowed({
        issueId: "parent",
        nextCategory: "DONE",
        currentCategory: "IN_PROGRESS",
        acknowledged: false,
        rows,
      }),
    ).toThrow(IncompleteDescendantsError);
    expect(
      assertParentCompletionAllowed({
        issueId: "parent",
        nextCategory: "DONE",
        currentCategory: "IN_PROGRESS",
        acknowledged: true,
        rows,
      }).incompleteDescendants,
    ).toBe(1);
  });

  it("moves nested descendants when a parent changes sprint", async () => {
    const { syncIssueTreeSprint, withProjectIssueLock } = await import(
      "@/services/issues/hierarchy"
    );
    const parent = await createIssue({
      key: `HIER-NP-${Date.now()}`,
      sprintId: sprintA,
    });
    const child = await createIssue({
      key: `HIER-NC-${Date.now()}`,
      parentId: parent.id,
      sprintId: sprintA,
    });
    const grandchild = await createIssue({
      key: `HIER-NG-${Date.now()}`,
      parentId: child.id,
      sprintId: sprintA,
    });
    await withProjectIssueLock(projectId, async (tx, locked) => {
      await syncIssueTreeSprint({
        tx,
        issueId: parent.id,
        sprintId: sprintB,
        locked,
      });
    });
    const rows = await db
      .select({ id: schema.issues.id, sprintId: schema.issues.sprintId })
      .from(schema.issues)
      .where(eq(schema.issues.projectId, projectId));
    expect(rows.find((row) => row.id === child.id)?.sprintId).toBe(sprintB);
    expect(rows.find((row) => row.id === grandchild.id)?.sprintId).toBe(sprintB);
  });

  it("reparents an issue onto the new parent sprint and syncs descendants", async () => {
    const { applyParentAndSprint, assertValidParentLink, withProjectIssueLock } =
      await import("@/services/issues/hierarchy");
    const oldParent = await createIssue({
      key: `HIER-OP-${Date.now()}`,
      sprintId: sprintA,
    });
    const newParent = await createIssue({
      key: `HIER-NP2-${Date.now()}`,
      sprintId: sprintB,
    });
    const child = await createIssue({
      key: `HIER-RC-${Date.now()}`,
      parentId: oldParent.id,
      sprintId: sprintA,
    });
    const grandchild = await createIssue({
      key: `HIER-RG-${Date.now()}`,
      parentId: child.id,
      sprintId: sprintA,
    });
    await withProjectIssueLock(projectId, async (tx, locked) => {
      assertValidParentLink({
        issueId: child.id,
        parentId: newParent.id,
        projectId,
        locked,
      });
      const parentRow = locked.find((row) => row.id === newParent.id);
      await applyParentAndSprint({
        tx,
        issueId: child.id,
        parentId: newParent.id,
        sprintId: parentRow?.sprintId ?? null,
        locked,
      });
    });
    const [moved] = await db
      .select({
        parentId: schema.issues.parentId,
        sprintId: schema.issues.sprintId,
      })
      .from(schema.issues)
      .where(eq(schema.issues.id, child.id));
    const [movedGrandchild] = await db
      .select({ sprintId: schema.issues.sprintId })
      .from(schema.issues)
      .where(eq(schema.issues.id, grandchild.id));
    expect(moved?.parentId).toBe(newParent.id);
    expect(moved?.sprintId).toBe(sprintB);
    expect(movedGrandchild?.sprintId).toBe(sprintB);
  });

  it("unlinks a child without deleting it", async () => {
    const parent = await createIssue({ key: `HIER-UP-${Date.now()}` });
    const child = await createIssue({
      key: `HIER-UC-${Date.now()}`,
      parentId: parent.id,
    });
    await db
      .update(schema.issues)
      .set({ parentId: null })
      .where(eq(schema.issues.id, child.id));
    const [unlinked] = await db
      .select({ id: schema.issues.id, parentId: schema.issues.parentId })
      .from(schema.issues)
      .where(eq(schema.issues.id, child.id));
    expect(unlinked?.id).toBe(child.id);
    expect(unlinked?.parentId).toBeNull();
  });

  it("rolls back sprint synchronization when the transaction fails", async () => {
    const { syncIssueTreeSprint, withProjectIssueLock } = await import(
      "@/services/issues/hierarchy"
    );
    const parent = await createIssue({
      key: `HIER-RB-${Date.now()}`,
      sprintId: sprintA,
    });
    const child = await createIssue({
      key: `HIER-RBC-${Date.now()}`,
      parentId: parent.id,
      sprintId: sprintA,
    });
    await expect(
      withProjectIssueLock(projectId, async (tx, locked) => {
        await syncIssueTreeSprint({
          tx,
          issueId: parent.id,
          sprintId: sprintB,
          locked,
        });
        throw new Error("forced failure");
      }),
    ).rejects.toThrow("forced failure");
    const rows = await db
      .select({ id: schema.issues.id, sprintId: schema.issues.sprintId })
      .from(schema.issues)
      .where(eq(schema.issues.projectId, projectId));
    expect(rows.find((row) => row.id === parent.id)?.sprintId).toBe(sprintA);
    expect(rows.find((row) => row.id === child.id)?.sprintId).toBe(sprintA);
  });
});
