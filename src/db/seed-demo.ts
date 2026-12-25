import { hashPassword } from "better-auth/crypto";
import { and, eq, inArray, like } from "drizzle-orm";
import { loadAppEnv } from "../../scripts/load-env";

loadAppEnv();

const DEMO_MARKER = "DEMO DATA";
const DEMO_PROJECT_KEY = "DEMO";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

type DemoPerson = {
  code: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "HR" | "MANAGER" | "TEAM_LEAD" | "EMPLOYEE";
  department: "Engineering" | "People Operations";
  designation: string;
  managerCode?: string;
};

const HR = "EMP-0101";
const MANAGER = "EMP-0102";
const LEAD = "EMP-0103";
const PRIYA = "EMP-0104";
const RAHUL = "EMP-0105";
const MEERA = "EMP-0106";
const KABIR = "EMP-0107";

// Managers are listed before their reports so managerId can be set on insert.
const DEMO_PEOPLE: DemoPerson[] = [
  { code: HR, email: "hr@tectrionix.local", firstName: "Demo", lastName: "HR", role: "HR", department: "People Operations", designation: "HR Executive" },
  { code: MANAGER, email: "manager@tectrionix.local", firstName: "Demo", lastName: "Manager", role: "MANAGER", department: "Engineering", designation: "Engineering Manager" },
  { code: LEAD, email: "lead@tectrionix.local", firstName: "Demo", lastName: "Lead", role: "TEAM_LEAD", department: "Engineering", designation: "Team Lead", managerCode: MANAGER },
  { code: PRIYA, email: "priya@tectrionix.local", firstName: "Priya", lastName: "Shah", role: "EMPLOYEE", department: "Engineering", designation: "Software Engineer", managerCode: LEAD },
  { code: RAHUL, email: "rahul@tectrionix.local", firstName: "Rahul", lastName: "Mehta", role: "EMPLOYEE", department: "Engineering", designation: "Software Engineer", managerCode: LEAD },
  { code: MEERA, email: "meera@tectrionix.local", firstName: "Meera", lastName: "Iyer", role: "EMPLOYEE", department: "People Operations", designation: "HR Executive", managerCode: HR },
  { code: KABIR, email: "kabir@tectrionix.local", firstName: "Kabir", lastName: "Khan", role: "EMPLOYEE", department: "Engineering", designation: "Software Engineer", managerCode: MANAGER },
];

const PROJECT_MEMBER_ROLES: Record<string, "LEAD" | "PROJECT_MANAGER" | "DEVELOPER"> = {
  [MANAGER]: "PROJECT_MANAGER",
  [LEAD]: "LEAD",
  [PRIYA]: "DEVELOPER",
  [RAHUL]: "DEVELOPER",
  [KABIR]: "DEVELOPER",
};

const DEMO_ISSUES = [
  { title: "Set up demo workspace", type: "TASK", status: "Done", assignee: PRIYA, points: 3, inSprint: true, dueOffset: -4 },
  { title: "Build attendance widget", type: "STORY", status: "In Progress", assignee: RAHUL, points: 5, inSprint: true, dueOffset: 3 },
  { title: "Review leave calendar", type: "TASK", status: "To Do", assignee: LEAD, points: 2, inSprint: true, dueOffset: -1 },
  { title: "Fix blocked deploy notes", type: "BUG", status: "In Progress", assignee: KABIR, points: 3, inSprint: true, dueOffset: 2, blocked: true },
  { title: "Prepare sprint demo", type: "TASK", status: "To Do", assignee: PRIYA, points: 2, inSprint: false, dueOffset: 12 },
  { title: "Document onboarding", type: "TASK", status: "To Do", assignee: null, points: 1, inSprint: false, dueOffset: null },
] as const;

function assertDevelopmentTarget() {
  // Seeds run from a plain shell, where NODE_ENV is often unset even on a
  // deployed host, so the public app URL is checked as well.
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo data must not be seeded in production.");
  }
  const appUrl = process.env.BETTER_AUTH_URL;
  if (!appUrl || !LOCAL_HOSTS.has(new URL(appUrl).hostname)) {
    throw new Error(
      "Demo data can only be seeded when BETTER_AUTH_URL points to localhost.",
    );
  }
}

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Converts a local date and HH:mm in the given timezone to an instant. */
function instantAt(date: string, time: string, timezone: string) {
  const guess = new Date(`${date}T${time}:00Z`);
  const local = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    dateStyle: "short",
    timeStyle: "medium",
  }).format(guess);
  const offset = Date.parse(`${local.replace(" ", "T")}Z`) - guess.getTime();
  return new Date(guess.getTime() - offset);
}

async function seedDemo() {
  assertDevelopmentTarget();

  const { db } = await import("./index");
  const schema = await import("./schema");
  const { eachDateInclusive, isWeekend } = await import("../lib/capacity");
  const { lateByMinutes, minutesBetween } = await import("../lib/attendance");
  const { getLocalWorkDate } = await import("../lib/dates");
  const { availableLeaveBalance } = await import("../lib/leave");
  const { getOrganizationTimezone } = await import("../lib/organization");
  const { DEFAULT_WORKFLOW_STATUSES, formatIssueKey, nextIssueRank } = await import(
    "../lib/project-constants"
  );
  const { generateTemporaryPassword } = await import("../lib/temporary-password");
  const { listHolidayDates } = await import("./queries/leave");
  const { ensureDefaultAttendancePolicy } = await import("../services/attendance");
  const { ensureLeaveCatalog } = await import("../services/leave");

  const configuredPassword = process.env.SEED_DEMO_PASSWORD || null;
  if (configuredPassword && configuredPassword.length < 8) {
    throw new Error("SEED_DEMO_PASSWORD must be at least 8 characters.");
  }
  const demoPassword = configuredPassword ?? generateTemporaryPassword();

  const roleRows = await db.select().from(schema.roleDefinitions);
  const roleByKey = new Map(roleRows.map((row) => [row.key, row.id]));
  if (DEMO_PEOPLE.some((person) => !roleByKey.has(person.role))) {
    throw new Error("Roles are missing. Run npm run db:seed before npm run db:seed:demo.");
  }

  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const joiningDate = addDays(today, -180);
  const summary: string[] = [];
  const createdEmails: string[] = [];

  const people = await db.transaction(async (tx) => {
    const departmentIds = new Map<string, string>();
    for (const name of ["Engineering", "People Operations"]) {
      await tx
        .insert(schema.departments)
        .values({ name, description: DEMO_MARKER })
        .onConflictDoNothing({ target: schema.departments.name });
      const [row] = await tx
        .select({ id: schema.departments.id })
        .from(schema.departments)
        .where(eq(schema.departments.name, name));
      departmentIds.set(name, row.id);
    }

    const designationIds = new Map<string, string>();
    for (const person of DEMO_PEOPLE) {
      if (designationIds.has(person.designation)) {
        continue;
      }
      await tx
        .insert(schema.designations)
        .values({
          name: person.designation,
          departmentId: departmentIds.get(person.department),
          description: DEMO_MARKER,
        })
        .onConflictDoNothing({ target: schema.designations.name });
      const [row] = await tx
        .select({ id: schema.designations.id })
        .from(schema.designations)
        .where(eq(schema.designations.name, person.designation));
      designationIds.set(person.designation, row.id);
    }

    const byCode = new Map<string, { employeeId: string; userId: string }>();
    for (const person of DEMO_PEOPLE) {
      const [existing] = await tx
        .select({ employeeId: schema.employees.id, userId: schema.employees.userId })
        .from(schema.employees)
        .where(eq(schema.employees.workEmail, person.email))
        .limit(1);
      if (existing) {
        byCode.set(person.code, existing);
        continue;
      }

      const [createdUser] = await tx
        .insert(schema.user)
        .values({
          name: `${person.firstName} ${person.lastName}`,
          email: person.email,
          emailVerified: true,
          status: "ACTIVE",
        })
        .returning({ id: schema.user.id });
      await tx.insert(schema.account).values({
        accountId: createdUser.id,
        providerId: "credential",
        userId: createdUser.id,
        password: await hashPassword(demoPassword),
      });
      await tx.insert(schema.userRoles).values({
        userId: createdUser.id,
        roleId: roleByKey.get(person.role)!,
      });
      const [createdEmployee] = await tx
        .insert(schema.employees)
        .values({
          userId: createdUser.id,
          employeeCode: person.code,
          firstName: person.firstName,
          lastName: person.lastName,
          workEmail: person.email,
          departmentId: departmentIds.get(person.department),
          designationId: designationIds.get(person.designation),
          managerId: person.managerCode
            ? byCode.get(person.managerCode)?.employeeId
            : null,
          joiningDate,
          employmentType: "FULL_TIME",
          employmentStatus: "ACTIVE",
          workLocation: "OFFICE",
        })
        .returning({ id: schema.employees.id });
      await tx.insert(schema.employmentHistory).values({
        employeeId: createdEmployee.id,
        eventType: "JOINING",
        effectiveDate: joiningDate,
        toValue: "ACTIVE",
        notes: DEMO_MARKER,
      });
      byCode.set(person.code, { employeeId: createdEmployee.id, userId: createdUser.id });
      createdEmails.push(person.email);
    }
    return byCode;
  });
  summary.push(`People: ${createdEmails.length} created`);

  const person = (code: string) => {
    const match = people.get(code);
    if (!match) {
      throw new Error(`Demo employee ${code} is missing.`);
    }
    return match;
  };

  const projectCreated = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(eq(schema.projects.key, DEMO_PROJECT_KEY))
      .limit(1);
    if (existing) {
      return false;
    }

    const lead = person(LEAD).userId;
    const manager = person(MANAGER).userId;
    const sprintStart = addDays(today, -7);
    const sprintEnd = addDays(today, 6);
    const [project] = await tx
      .insert(schema.projects)
      .values({
        name: "Demo Platform",
        key: DEMO_PROJECT_KEY,
        description: `${DEMO_MARKER} project for local development.`,
        issueCounter: DEMO_ISSUES.length,
        leadId: lead,
        ownerId: manager,
        managerId: manager,
        startDate: sprintStart,
      })
      .returning({ id: schema.projects.id });

    const members = Object.entries(PROJECT_MEMBER_ROLES).map(([code, role]) => ({
      projectId: project.id,
      userId: person(code).userId,
      role,
    }));
    await tx.insert(schema.projectMembers).values(members);
    await tx
      .insert(schema.projectMemberHistory)
      .values(members.map((member) => ({ ...member, action: "ADDED", actorId: manager })));

    const statuses = await tx
      .insert(schema.workflowStatuses)
      .values(DEFAULT_WORKFLOW_STATUSES.map((status) => ({ projectId: project.id, ...status })))
      .returning({ id: schema.workflowStatuses.id, name: schema.workflowStatuses.name });
    const statusIds = new Map(statuses.map((status) => [status.name, status.id]));
    await tx.insert(schema.workflowTransitions).values(
      statuses.flatMap((from) =>
        statuses
          .filter((to) => to.id !== from.id)
          .map((to) => ({ projectId: project.id, fromStatusId: from.id, toStatusId: to.id })),
      ),
    );

    const committedPoints = DEMO_ISSUES.filter((issue) => issue.inSprint).reduce(
      (total, issue) => total + issue.points,
      0,
    );
    const [activeSprint] = await tx
      .insert(schema.sprints)
      .values({
        projectId: project.id,
        name: "Demo Sprint 1",
        goal: `${DEMO_MARKER} active sprint`,
        ownerId: lead,
        startDate: sprintStart,
        endDate: sprintEnd,
        durationDays: 14,
        status: "ACTIVE",
        committedPoints,
        startedAt: instantAt(sprintStart, "10:00", timezone),
      })
      .returning({ id: schema.sprints.id });
    await tx.insert(schema.sprints).values({
      projectId: project.id,
      name: "Demo Sprint 2",
      goal: `${DEMO_MARKER} planned sprint`,
      ownerId: lead,
      startDate: addDays(sprintEnd, 1),
      endDate: addDays(sprintEnd, 14),
      durationDays: 14,
      status: "PLANNED",
    });

    const rankBase = Date.now();
    const createdIssues = await tx
      .insert(schema.issues)
      .values(
        DEMO_ISSUES.map((issue, index) => {
          const blocked = "blocked" in issue;
          return {
            projectId: project.id,
            issueKey: formatIssueKey(DEMO_PROJECT_KEY, index + 1),
            title: issue.title,
            description: `${DEMO_MARKER} issue`,
            type: issue.type,
            priority: blocked ? "HIGH" : "MEDIUM",
            statusId: statusIds.get(issue.status)!,
            sprintId: issue.inSprint ? activeSprint.id : null,
            assigneeId: issue.assignee ? person(issue.assignee).userId : null,
            reporterId: lead,
            storyPoints: issue.points,
            isBlocked: blocked,
            blockerReason: blocked ? `${DEMO_MARKER} blocker` : null,
            rankOrder: nextIssueRank(rankBase + index),
            dueDate: issue.dueOffset === null ? null : addDays(today, issue.dueOffset),
          };
        }),
      )
      .returning();

    await tx.insert(schema.sprintCommitmentSnapshots).values(
      createdIssues
        .filter((issue) => issue.sprintId === activeSprint.id)
        .map((issue) => ({
          sprintId: activeSprint.id,
          issueId: issue.id,
          issueKey: issue.issueKey,
          title: issue.title,
          storyPoints: issue.storyPoints,
          statusCategory: "TODO",
          assigneeId: issue.assigneeId,
        })),
    );

    // Burndown history: the finished issue closes three days into the sprint.
    const donePoints = DEMO_ISSUES.filter(
      (issue) => issue.inSprint && issue.status === "Done",
    ).reduce((total, issue) => total + issue.points, 0);
    const doneDate = addDays(sprintStart, 3);
    await tx.insert(schema.sprintDailySnapshots).values(
      eachDateInclusive(sprintStart, today).map((snapshotDate) => {
        const completedPoints = snapshotDate >= doneDate ? donePoints : 0;
        return {
          sprintId: activeSprint.id,
          snapshotDate,
          scopePoints: committedPoints,
          completedPoints,
          remainingPoints: committedPoints - completedPoints,
        };
      }),
    );
    return true;
  });
  summary.push(
    projectCreated
      ? `Project: ${DEMO_PROJECT_KEY} created with ${DEMO_ISSUES.length} issues and 2 sprints`
      : `Project: ${DEMO_PROJECT_KEY} already exists, skipped`,
  );

  const [anyHoliday] = await db
    .select({ id: schema.holidays.id })
    .from(schema.holidays)
    .limit(1);
  if (!anyHoliday) {
    const year = Number(today.slice(0, 4));
    const thisYear = `${year}-12-25`;
    await db.insert(schema.holidays).values({
      name: "Demo Holiday",
      holidayDate: thisYear >= today ? thisYear : `${year + 1}-12-25`,
    });
  }
  summary.push(anyHoliday ? "Holiday: already exists, skipped" : "Holiday: created");

  // Sample attendance and leave use real working days around today.
  const holidayDates = new Set(await listHolidayDates());
  const workingDays = (step: 1 | -1, count: number) => {
    const days: string[] = [];
    for (let day = addDays(today, step); days.length < count; day = addDays(day, step)) {
      if (!isWeekend(day) && !holidayDates.has(day)) {
        days.push(day);
      }
    }
    return days;
  };
  const [lastDay, dayBefore, approvedLeaveDay] = workingDays(-1, 3);
  const [pendingLeaveDay] = workingDays(1, 1);

  const policy = await ensureDefaultAttendancePolicy();
  for (const year of new Set(
    [today, approvedLeaveDay, pendingLeaveDay].map((date) => Number(date.slice(0, 4))),
  )) {
    await ensureLeaveCatalog(year);
  }

  const demoEmployeeIds = [...people.values()].map((row) => row.employeeId);
  const attendanceCreated = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: schema.attendanceRecords.id })
      .from(schema.attendanceRecords)
      .where(
        and(
          inArray(schema.attendanceRecords.employeeId, demoEmployeeIds),
          eq(schema.attendanceRecords.notes, DEMO_MARKER),
        ),
      )
      .limit(1);
    if (existing) {
      return false;
    }

    const days = [
      { code: PRIYA, workDate: dayBefore, in: "09:28", out: "18:32" },
      { code: PRIYA, workDate: lastDay, in: "09:35", out: "18:20" },
      { code: RAHUL, workDate: dayBefore, in: "09:40", out: "18:35" },
      { code: RAHUL, workDate: lastDay, in: "10:05", out: "18:40" },
      { code: KABIR, workDate: lastDay, in: null, out: null },
    ];
    for (const day of days) {
      const employeeId = person(day.code).employeeId;
      const checkInAt = day.in ? instantAt(day.workDate, day.in, policy.timezone) : null;
      const checkOutAt = day.out ? instantAt(day.workDate, day.out, policy.timezone) : null;
      const [record] = await tx
        .insert(schema.attendanceRecords)
        .values({
          employeeId,
          workDate: day.workDate,
          policyId: policy.id,
          status: checkInAt ? "PRESENT" : "ABSENT",
          firstCheckInAt: checkInAt,
          lastCheckOutAt: checkOutAt,
          totalWorkedMinutes:
            checkInAt && checkOutAt ? minutesBetween(checkInAt, checkOutAt) : 0,
          lateByMinutes: checkInAt
            ? lateByMinutes({
                checkInAt,
                timezone: policy.timezone,
                workStartTime: String(policy.workStartTime),
                gracePeriodMinutes: policy.gracePeriodMinutes,
              })
            : 0,
          notes: DEMO_MARKER,
        })
        .onConflictDoNothing()
        .returning({ id: schema.attendanceRecords.id });
      if (record && checkInAt && checkOutAt) {
        await tx.insert(schema.attendanceSessions).values({
          attendanceRecordId: record.id,
          employeeId,
          checkInAt,
          checkOutAt,
          checkOutSource: "WEB",
        });
      }
    }
    return true;
  });
  summary.push(attendanceCreated ? "Attendance: created" : "Attendance: already exists, skipped");

  const leaveCreated = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: schema.leaveRequests.id })
      .from(schema.leaveRequests)
      .where(
        and(
          inArray(schema.leaveRequests.employeeId, demoEmployeeIds),
          like(schema.leaveRequests.reason, `${DEMO_MARKER}%`),
        ),
      )
      .limit(1);
    if (existing) {
      return false;
    }

    const [casual] = await tx
      .select({ typeId: schema.leaveTypes.id, policyId: schema.leavePolicies.id })
      .from(schema.leaveTypes)
      .innerJoin(schema.leavePolicies, eq(schema.leavePolicies.leaveTypeId, schema.leaveTypes.id))
      .where(eq(schema.leaveTypes.code, "CL"))
      .limit(1);
    if (!casual) {
      throw new Error("Casual Leave is missing from the leave catalog.");
    }

    const priya = person(PRIYA).employeeId;
    const reviewerId = person(LEAD).userId;
    const [approved] = await tx
      .insert(schema.leaveRequests)
      .values({
        employeeId: priya,
        leaveTypeId: casual.typeId,
        startDate: approvedLeaveDay,
        endDate: approvedLeaveDay,
        duration: 1,
        reason: `${DEMO_MARKER} approved leave`,
        status: "APPROVED",
        approvalStage: "COMPLETE",
        reviewerId,
        reviewedAt: new Date(),
      })
      .returning({ id: schema.leaveRequests.id });
    await tx.insert(schema.leaveRequests).values({
      employeeId: person(RAHUL).employeeId,
      leaveTypeId: casual.typeId,
      startDate: pendingLeaveDay,
      endDate: pendingLeaveDay,
      duration: 1,
      reason: `${DEMO_MARKER} pending leave`,
    });

    // Approved leave deducts balance, the same as approving it in the app.
    const [balance] = await tx
      .select()
      .from(schema.employeeLeaveBalances)
      .where(
        and(
          eq(schema.employeeLeaveBalances.employeeId, priya),
          eq(schema.employeeLeaveBalances.leavePolicyId, casual.policyId),
          eq(schema.employeeLeaveBalances.periodYear, Number(approvedLeaveDay.slice(0, 4))),
        ),
      )
      .limit(1);
    if (!balance) {
      throw new Error("The demo employee has no Casual Leave balance.");
    }
    const used = balance.used + 1;
    await tx
      .update(schema.employeeLeaveBalances)
      .set({ used, available: availableLeaveBalance({ ...balance, used }), updatedAt: new Date() })
      .where(eq(schema.employeeLeaveBalances.id, balance.id));
    await tx.insert(schema.leaveBalanceTransactions).values({
      employeeId: priya,
      leaveRequestId: approved.id,
      leavePolicyId: casual.policyId,
      transactionType: "USAGE",
      amount: 1,
      description: "Casual Leave approved",
      createdBy: reviewerId,
    });
    return true;
  });
  summary.push(leaveCreated ? "Leave: created" : "Leave: already exists, skipped");

  console.log("Demo seed complete.");
  for (const line of summary) {
    console.log(`- ${line}`);
  }
  if (createdEmails.length > 0) {
    console.log(`Demo logins: ${createdEmails.join(", ")}`);
    console.log(
      configuredPassword
        ? "Password: the SEED_DEMO_PASSWORD value"
        : `Generated password (shown only once): ${demoPassword}`,
    );
  }
}

seedDemo()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
