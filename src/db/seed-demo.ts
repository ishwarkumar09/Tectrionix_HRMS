import { randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { db } from "./index";
import {
  account,
  attendancePolicies,
  attendanceRecords,
  departments,
  designations,
  employees,
  issues,
  leaveRequests,
  leaveTypes,
  projectMembers,
  projects,
  roleDefinitions,
  sprints,
  user,
  userRoles,
  workflowStatuses,
} from "./schema";
import { DEFAULT_WORKFLOW_STATUSES, nextIssueRank } from "../lib/project-constants";
import { assignDefaultAttendancePolicy } from "../lib/assign-attendance-policy";
import { ensureLeaveBalancesForAllEmployees } from "../services/leave/balances";

type DemoPerson = {
  email: string;
  name: string;
  firstName: string;
  lastName: string;
  role: "HR" | "MANAGER" | "TEAM_LEAD" | "EMPLOYEE";
  employeeCode: string;
  department: "Engineering" | "People Operations";
  designation: string;
  managerCode?: string;
};

const DEMO_PEOPLE: DemoPerson[] = [
  {
    email: "hr@tectrionix.local",
    name: "Demo HR",
    firstName: "Demo",
    lastName: "HR",
    role: "HR",
    employeeCode: "EMP-0101",
    department: "People Operations",
    designation: "HR Executive",
  },
  {
    email: "manager@tectrionix.local",
    name: "Demo Manager",
    firstName: "Demo",
    lastName: "Manager",
    role: "MANAGER",
    employeeCode: "EMP-0102",
    department: "Engineering",
    designation: "Engineering Manager",
  },
  {
    email: "lead@tectrionix.local",
    name: "Demo Lead",
    firstName: "Demo",
    lastName: "Lead",
    role: "TEAM_LEAD",
    employeeCode: "EMP-0103",
    department: "Engineering",
    designation: "Team Lead",
    managerCode: "EMP-0102",
  },
  {
    email: "priya@tectrionix.local",
    name: "Priya Shah",
    firstName: "Priya",
    lastName: "Shah",
    role: "EMPLOYEE",
    employeeCode: "EMP-0104",
    department: "Engineering",
    designation: "Software Engineer",
    managerCode: "EMP-0103",
  },
  {
    email: "rahul@tectrionix.local",
    name: "Rahul Mehta",
    firstName: "Rahul",
    lastName: "Mehta",
    role: "EMPLOYEE",
    employeeCode: "EMP-0105",
    department: "Engineering",
    designation: "Software Engineer",
    managerCode: "EMP-0103",
  },
  {
    email: "meera@tectrionix.local",
    name: "Meera Iyer",
    firstName: "Meera",
    lastName: "Iyer",
    role: "EMPLOYEE",
    employeeCode: "EMP-0106",
    department: "People Operations",
    designation: "HR Executive",
    managerCode: "EMP-0101",
  },
  {
    email: "kabir@tectrionix.local",
    name: "Kabir Khan",
    firstName: "Kabir",
    lastName: "Khan",
    role: "EMPLOYEE",
    employeeCode: "EMP-0107",
    department: "Engineering",
    designation: "Software Engineer",
    managerCode: "EMP-0102",
  },
];

async function upsertDepartment(name: string, description: string) {
  const [existing] = await db.select().from(departments).where(eq(departments.name, name)).limit(1);
  if (existing) {
    return existing;
  }
  const [created] = await db.insert(departments).values({ name, description }).returning();
  return created;
}

async function upsertDesignation(name: string, departmentId: string) {
  const [existing] = await db.select().from(designations).where(eq(designations.name, name)).limit(1);
  if (existing) {
    return existing;
  }
  const [created] = await db
    .insert(designations)
    .values({ name, departmentId, description: "DEMO DATA" })
    .returning();
  return created;
}

export async function seedDemoData() {
  if (process.env.NODE_ENV === "production") {
    console.log("Demo seed skipped in production.");
    return;
  }

  const demoPassword =
    process.env.SEED_DEMO_PASSWORD && process.env.SEED_DEMO_PASSWORD.length >= 12
      ? process.env.SEED_DEMO_PASSWORD
      : randomBytes(12).toString("base64url");

  const engineering = await upsertDepartment("Engineering", "DEMO DATA department");
  const peopleOps = await upsertDepartment("People Operations", "DEMO DATA department");
  const departmentByName = {
    Engineering: engineering,
    "People Operations": peopleOps,
  };

  const designationRows = await Promise.all([
    upsertDesignation("Engineering Manager", engineering.id),
    upsertDesignation("Team Lead", engineering.id),
    upsertDesignation("Software Engineer", engineering.id),
    upsertDesignation("HR Executive", peopleOps.id),
  ]);
  const designationByName = new Map(designationRows.map((row) => [row.name, row]));

  const roleRows = await db.select().from(roleDefinitions);
  const roleByKey = new Map(roleRows.map((row) => [row.key, row.id]));
  const employeeByCode = new Map<string, { id: string; userId: string }>();

  for (const person of DEMO_PEOPLE) {
    const [existingUser] = await db.select().from(user).where(eq(user.email, person.email)).limit(1);
    let userId = existingUser?.id;
    if (!existingUser) {
      const [createdUser] = await db
        .insert(user)
        .values({
          name: person.name,
          email: person.email,
          emailVerified: true,
          status: "ACTIVE",
        })
        .returning();
      userId = createdUser.id;
      await db.insert(account).values({
        accountId: createdUser.id,
        providerId: "credential",
        userId: createdUser.id,
        password: await hashPassword(demoPassword),
      });
    }
    if (!userId) {
      throw new Error(`Unable to seed demo user ${person.email}`);
    }

    const roleId = roleByKey.get(person.role);
    if (!roleId) {
      throw new Error(`Missing role ${person.role}`);
    }
    await db.insert(userRoles).values({ userId, roleId }).onConflictDoNothing();

    const department = departmentByName[person.department];
    const designation = designationByName.get(person.designation);
    const [existingEmployee] = await db
      .select()
      .from(employees)
      .where(eq(employees.userId, userId))
      .limit(1);
    let employeeId = existingEmployee?.id;
    if (!existingEmployee) {
      const [createdEmployee] = await db
        .insert(employees)
        .values({
          userId,
          employeeCode: person.employeeCode,
          firstName: person.firstName,
          lastName: person.lastName,
          workEmail: person.email,
          departmentId: department.id,
          designationId: designation?.id,
          joiningDate: "2026-01-15",
          employmentType: "FULL_TIME",
          employmentStatus: "ACTIVE",
          workLocation: "OFFICE",
        })
        .returning();
      employeeId = createdEmployee.id;
    }
    if (!employeeId) {
      throw new Error(`Unable to seed demo employee ${person.employeeCode}`);
    }
    employeeByCode.set(person.employeeCode, { id: employeeId, userId });
    await assignDefaultAttendancePolicy(employeeId, "2026-01-15");
  }

  for (const person of DEMO_PEOPLE) {
    if (!person.managerCode) {
      continue;
    }
    const employee = employeeByCode.get(person.employeeCode);
    const manager = employeeByCode.get(person.managerCode);
    if (employee && manager) {
      await db
        .update(employees)
        .set({ managerId: manager.id, updatedAt: new Date() })
        .where(eq(employees.id, employee.id));
    }
  }

  await db
    .update(departments)
    .set({ headEmployeeId: employeeByCode.get("EMP-0102")?.id, updatedAt: new Date() })
    .where(eq(departments.id, engineering.id));
  await db
    .update(departments)
    .set({ headEmployeeId: employeeByCode.get("EMP-0101")?.id, updatedAt: new Date() })
    .where(eq(departments.id, peopleOps.id));

  const leadUserId = employeeByCode.get("EMP-0103")?.userId;
  const [existingProject] = await db.select().from(projects).where(eq(projects.key, "DEMO")).limit(1);
  let projectId = existingProject?.id;
  if (!existingProject) {
    const [createdProject] = await db
      .insert(projects)
      .values({
        name: "Demo Platform",
        key: "DEMO",
        description: "DEMO DATA project for local development.",
        leadId: leadUserId,
        issueCounter: 6,
      })
      .returning();
    projectId = createdProject.id;
    await db.insert(workflowStatuses).values(
      DEFAULT_WORKFLOW_STATUSES.map((status) => ({
        projectId: createdProject.id,
        ...status,
      })),
    );
  }
  if (!projectId) {
    throw new Error("Unable to seed DEMO project");
  }

  const memberCodes = ["EMP-0102", "EMP-0103", "EMP-0104", "EMP-0105", "EMP-0107"];
  for (const code of memberCodes) {
    const member = employeeByCode.get(code);
    if (!member) continue;
    await db
      .insert(projectMembers)
      .values({
        projectId,
        userId: member.userId,
        role: code === "EMP-0103" ? "LEAD" : "MEMBER",
      })
      .onConflictDoNothing();
  }

  const statuses = await db
    .select()
    .from(workflowStatuses)
    .where(eq(workflowStatuses.projectId, projectId));
  const statusByName = new Map(statuses.map((status) => [status.name, status]));

  let [activeSprint] = await db
    .select()
    .from(sprints)
    .where(and(eq(sprints.projectId, projectId), eq(sprints.name, "Demo Sprint 1")))
    .limit(1);
  if (!activeSprint) {
    [activeSprint] = await db
      .insert(sprints)
      .values({
        projectId,
        name: "Demo Sprint 1",
        goal: "DEMO DATA active sprint",
        startDate: "2026-12-15",
        endDate: "2026-12-26",
        status: "ACTIVE",
        committedPoints: 13,
      })
      .returning();
  }

  const [plannedSprint] = await db
    .select()
    .from(sprints)
    .where(and(eq(sprints.projectId, projectId), eq(sprints.name, "Demo Sprint 2")))
    .limit(1);
  if (!plannedSprint) {
    await db.insert(sprints).values({
      projectId,
      name: "Demo Sprint 2",
      goal: "DEMO DATA planned sprint",
      startDate: "2026-12-29",
      endDate: "2027-01-09",
      status: "PLANNED",
    });
  }

  const demoIssues: Array<{
    key: string;
    title: string;
    status: string;
    assignee: string | null;
    points: number;
    sprint: boolean;
    blocked?: boolean;
  }> = [
    { key: "DEMO-1", title: "Set up demo workspace", status: "Done", assignee: "EMP-0104", points: 3, sprint: true },
    { key: "DEMO-2", title: "Build attendance widget", status: "In Progress", assignee: "EMP-0105", points: 5, sprint: true },
    { key: "DEMO-3", title: "Review leave calendar", status: "To Do", assignee: "EMP-0103", points: 2, sprint: true },
    { key: "DEMO-4", title: "Fix blocked deploy notes", status: "In Progress", assignee: "EMP-0107", points: 3, sprint: true, blocked: true },
    { key: "DEMO-5", title: "Prepare sprint demo", status: "To Do", assignee: "EMP-0104", points: 2, sprint: false },
    { key: "DEMO-6", title: "Document onboarding", status: "To Do", assignee: null, points: 1, sprint: false },
  ];

  for (const item of demoIssues) {
    const [existingIssue] = await db.select({ id: issues.id }).from(issues).where(eq(issues.issueKey, item.key)).limit(1);
    if (existingIssue) {
      continue;
    }
    const status = statusByName.get(item.status);
    const reporterId = employeeByCode.get("EMP-0103")?.userId;
    if (!status || !reporterId) {
      throw new Error("Demo project workflow is incomplete.");
    }
    await db.insert(issues).values({
      projectId,
      issueKey: item.key,
      title: item.title,
      description: "DEMO DATA issue",
      type: "TASK",
      priority: item.blocked ? "HIGH" : "MEDIUM",
      statusId: status.id,
      sprintId: item.sprint ? activeSprint.id : null,
      assigneeId: item.assignee ? employeeByCode.get(item.assignee)?.userId : null,
      reporterId,
      storyPoints: item.points,
      estimateMinutes: item.points * 60,
      isBlocked: Boolean(item.blocked),
      blockerReason: item.blocked ? "DEMO DATA blocker" : null,
      rankOrder: nextIssueRank(),
      dueDate: item.key === "DEMO-3" ? "2026-12-20" : "2026-12-24",
    });
  }

  const [policy] = await db
    .select()
    .from(attendancePolicies)
    .where(eq(attendancePolicies.isDefault, true))
    .limit(1);
  if (policy) {
    const demoAttendance = [
      { code: "EMP-0104", date: "2026-12-18", status: "PRESENT", late: 0, early: 0, worked: 480 },
      { code: "EMP-0105", date: "2026-12-18", status: "LATE", late: 18, early: 0, worked: 455 },
      { code: "EMP-0104", date: "2026-12-19", status: "PRESENT", late: 0, early: 12, worked: 460 },
      { code: "EMP-0107", date: "2026-12-19", status: "ABSENT", late: 0, early: 0, worked: 0 },
    ] as const;
    for (const row of demoAttendance) {
      const employee = employeeByCode.get(row.code);
      if (!employee) continue;
      await db
        .insert(attendanceRecords)
        .values({
          employeeId: employee.id,
          workDate: row.date,
          policyId: policy.id,
          status: row.status,
          lateByMinutes: row.late,
          earlyLeaveByMinutes: row.early,
          totalWorkedMinutes: row.worked,
          notes: "DEMO DATA",
        })
        .onConflictDoNothing();
    }
  }

  const [casual] = await db.select().from(leaveTypes).where(eq(leaveTypes.code, "CL")).limit(1);
  const priya = employeeByCode.get("EMP-0104");
  const rahul = employeeByCode.get("EMP-0105");
  if (casual && priya) {
    const [existingLeave] = await db
      .select({ id: leaveRequests.id })
      .from(leaveRequests)
      .where(and(eq(leaveRequests.employeeId, priya.id), eq(leaveRequests.reason, "DEMO DATA approved leave")))
      .limit(1);
    if (!existingLeave) {
      await db.insert(leaveRequests).values({
        employeeId: priya.id,
        leaveTypeId: casual.id,
        startDate: "2026-12-22",
        endDate: "2026-12-22",
        duration: 1,
        reason: "DEMO DATA approved leave",
        status: "APPROVED",
      });
    }
  }
  if (casual && rahul) {
    const [existingLeave] = await db
      .select({ id: leaveRequests.id })
      .from(leaveRequests)
      .where(and(eq(leaveRequests.employeeId, rahul.id), eq(leaveRequests.reason, "DEMO DATA pending leave")))
      .limit(1);
    if (!existingLeave) {
      await db.insert(leaveRequests).values({
        employeeId: rahul.id,
        leaveTypeId: casual.id,
        startDate: "2026-12-23",
        endDate: "2026-12-23",
        duration: 1,
        reason: "DEMO DATA pending leave",
        status: "PENDING",
      });
    }
  }

  await ensureLeaveBalancesForAllEmployees();

  console.log("Demo seed complete. Demo users:");
  for (const person of DEMO_PEOPLE) {
    console.log(`- ${person.email}`);
  }
  if (!process.env.SEED_DEMO_PASSWORD) {
    console.log(`Generated SEED_DEMO_PASSWORD for this run: ${demoPassword}`);
  }
}
