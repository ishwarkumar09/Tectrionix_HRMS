import { eq } from "drizzle-orm";
import { db } from "@/db";
import { onboardingCases, onboardingTasks } from "@/db/schema";
import {
  getDefaultOnboardingTemplate,
  getOnboardingCaseByEmployee,
  listOnboardingTemplateTasks,
} from "@/db/queries/hiring";
import { getEmployeeRecord } from "@/db/queries/employees";
import { addDays, DEFAULT_ONBOARDING_TASKS } from "@/lib/hiring-constants";

export async function startOnboardingCase(input: {
  employeeId: string;
  candidateId?: string | null;
  startedOn: string;
}) {
  const existing = await getOnboardingCaseByEmployee(input.employeeId);
  if (existing) {
    return existing;
  }

  const employee = await getEmployeeRecord(input.employeeId);
  if (!employee) {
    throw new Error("Employee not found.");
  }

  const template = await getDefaultOnboardingTemplate();
  const templateTasks = template
    ? await listOnboardingTemplateTasks(template.id)
    : DEFAULT_ONBOARDING_TASKS.map((task, index) => ({
        title: task.title,
        ownerRole: task.ownerRole,
        sortOrder: index + 1,
        dueOffsetDays: task.dueOffsetDays,
      }));

  const [created] = await db
    .insert(onboardingCases)
    .values({
      employeeId: input.employeeId,
      candidateId: input.candidateId ?? null,
      templateId: template?.id ?? null,
      status: "IN_PROGRESS",
      startedOn: input.startedOn,
    })
    .returning();

  if (templateTasks.length > 0) {
    await db.insert(onboardingTasks).values(
      templateTasks.map((task) => ({
        caseId: created.id,
        title: task.title,
        ownerRole: task.ownerRole,
        ownerEmployeeId:
          task.ownerRole === "EMPLOYEE"
            ? employee.id
            : task.ownerRole === "MANAGER"
              ? employee.managerId
              : null,
        dueDate: addDays(input.startedOn, task.dueOffsetDays),
        status: "PENDING",
        sortOrder: task.sortOrder,
      })),
    );
  }

  return created;
}

export async function completeOnboardingIfReady(caseId: string, completedOn: string) {
  const tasks = await db
    .select({ status: onboardingTasks.status })
    .from(onboardingTasks)
    .where(eq(onboardingTasks.caseId, caseId));
  if (tasks.length === 0 || tasks.some((task) => task.status === "PENDING")) {
    return false;
  }

  await db
    .update(onboardingCases)
    .set({
      status: "COMPLETED",
      completedOn,
      updatedAt: new Date(),
    })
    .where(eq(onboardingCases.id, caseId));
  return true;
}
