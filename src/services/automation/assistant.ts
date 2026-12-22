import { desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import {
  assistantActionLogs,
  assistantMessages,
  assistantThreads,
  employees,
  knowledgeArticles,
  leaveRequests,
} from "@/db/schema";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { assistantProviderStatus } from "@/lib/automation-constants";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import type { PermissionKey } from "@/lib/permission-catalog";

type AssistantUser = {
  id: string;
  permissions: readonly string[];
};

function can(user: AssistantUser, permission: PermissionKey) {
  return hasPermission(user, permission);
}

export async function answerAssistantQuestion(input: {
  user: AssistantUser;
  threadId?: string;
  question: string;
}) {
  const provider = assistantProviderStatus();
  let threadId = input.threadId;
  if (!threadId) {
    const [thread] = await db
      .insert(assistantThreads)
      .values({
        userId: input.user.id,
        title: input.question.slice(0, 80),
      })
      .returning({ id: assistantThreads.id });
    threadId = thread.id;
  } else {
    const [thread] = await db
      .select()
      .from(assistantThreads)
      .where(eq(assistantThreads.id, threadId))
      .limit(1);
    if (!thread || thread.userId !== input.user.id) {
      throw new Error("Conversation not found.");
    }
  }

  await db.insert(assistantMessages).values({
    threadId,
    role: "user",
    content: input.question,
    generated: false,
  });

  const citations: Array<{ label: string; href: string }> = [];
  const parts: string[] = [provider.message];
  const q = input.question.toLowerCase();
  const employee = await getEmployeeByUserId(input.user.id);

  if (q.includes("leave") && employee && can(input.user, "leave.read_self")) {
    const rows = await db
      .select({
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        status: leaveRequests.status,
      })
      .from(leaveRequests)
      .where(eq(leaveRequests.employeeId, employee.id))
      .orderBy(desc(leaveRequests.createdAt))
      .limit(5);
    parts.push(
      rows.length
        ? `Your recent leave requests: ${rows
            .map((row) => `${row.startDate} to ${row.endDate} (${row.status})`)
            .join("; ")}.`
        : "You have no leave requests on file.",
    );
    citations.push({ label: "My leave", href: "/leave/my-requests" });
    if (q.includes("apply") || q.includes("request")) {
      await db.insert(assistantActionLogs).values({
        userId: input.user.id,
        threadId,
        action: "leave.draft",
        payload: { note: "Draft only. Leave is not submitted until you confirm on the leave form." },
        status: "PROPOSED",
      });
      parts.push(
        "I can help you prepare a leave request, but I will not submit it. Open My Leave to review and submit it yourself.",
      );
    }
  }

  if ((q.includes("who") || q.includes("employee") || q.includes("directory")) && can(input.user, "employees.read_all")) {
    const pattern = `%${input.question.replace(/[^a-zA-Z0-9 ]/g, " ").trim()}%`;
    const rows = await db
      .select({
        id: employees.id,
        firstName: employees.firstName,
        lastName: employees.lastName,
        employeeCode: employees.employeeCode,
      })
      .from(employees)
      .where(or(ilike(employees.firstName, pattern), ilike(employees.lastName, pattern), ilike(employees.employeeCode, pattern)))
      .limit(5);
    if (rows.length) {
      parts.push(
        `Matching employees you are allowed to see: ${rows
          .map((row) => `${employeeDisplayName(row)} (${row.employeeCode})`)
          .join("; ")}.`,
      );
      citations.push({ label: "Employees", href: "/people/employees" });
    }
  }

  if (q.includes("policy") || q.includes("handbook") || q.includes("knowledge")) {
    if (can(input.user, "knowledge.read")) {
      const articles = await db
        .select({ id: knowledgeArticles.id, title: knowledgeArticles.title })
        .from(knowledgeArticles)
        .where(eq(knowledgeArticles.status, "PUBLISHED"))
        .limit(5);
      if (articles.length) {
        parts.push(`Published knowledge articles: ${articles.map((row) => row.title).join("; ")}.`);
        citations.push({ label: "Knowledge base", href: "/helpdesk/knowledge" });
      }
    }
  }

  if (q.includes("salary") || q.includes("payslip") || q.includes("payroll")) {
    if (can(input.user, "payroll.read_self")) {
      parts.push("I can point you to your own payslips. I will not show another employee's compensation.");
      citations.push({ label: "My payslips", href: "/payroll/my-payslips" });
    } else {
      parts.push("Payroll details are not available for this account.");
    }
  }

  if (parts.length === 1) {
    parts.push(
      "I can answer from authorized HR records such as your leave, published knowledge articles, and pages you can already open. I will not make salary, leave, hiring, or termination decisions.",
    );
  }

  const content = parts.join("\n\n");
  await db.insert(assistantMessages).values({
    threadId,
    role: "assistant",
    content,
    generated: true,
    citations,
  });
  await db
    .update(assistantThreads)
    .set({ updatedAt: new Date() })
    .where(eq(assistantThreads.id, threadId));
  await db.insert(assistantActionLogs).values({
    userId: input.user.id,
    threadId,
    action: "assistant.answer",
    payload: { provider: provider.configured ? "external" : "local", citations },
    status: "COMPLETED",
  });
  return { threadId, content, citations, generated: true, provider };
}
