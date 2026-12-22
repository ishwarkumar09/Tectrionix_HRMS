"use server";

import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { statutoryRules, type StatutoryRuleConfig } from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import { statutoryRuleWriteSchema } from "@/lib/validators/payroll";

export async function createStatutoryRuleAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("statutory.manage");
    const parsed = statutoryRuleWriteSchema.safeParse({
      code: formData.get("code"),
      name: formData.get("name"),
      jurisdiction: formData.get("jurisdiction"),
      effectiveFrom: formData.get("effectiveFrom"),
      method: formData.get("method"),
      employeePercent: formData.get("employeePercent") ?? "",
      employerPercent: formData.get("employerPercent") ?? "",
      wageCeiling: formData.get("wageCeiling") ?? "",
      componentCode: formData.get("componentCode") ?? "",
      fixedAmount: formData.get("fixedAmount") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid statutory rule.");
    }

    const [latest] = await db
      .select({ version: statutoryRules.version })
      .from(statutoryRules)
      .where(eq(statutoryRules.code, parsed.data.code))
      .orderBy(desc(statutoryRules.version))
      .limit(1);

    const config: StatutoryRuleConfig = {
      method: parsed.data.method,
      employeePercent: parsed.data.employeePercent ?? undefined,
      employerPercent: parsed.data.employerPercent ?? undefined,
      wageCeiling: parsed.data.wageCeiling ?? undefined,
      componentCode: parsed.data.componentCode ?? undefined,
      fixedAmount: parsed.data.fixedAmount ?? undefined,
    };

    const [created] = await db
      .insert(statutoryRules)
      .values({
        code: parsed.data.code,
        name: parsed.data.name,
        jurisdiction: parsed.data.jurisdiction,
        version: (latest?.version ?? 0) + 1,
        effectiveFrom: parsed.data.effectiveFrom,
        config,
        isActive: true,
      })
      .returning({ id: statutoryRules.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "statutory.rule_created",
      entityType: "statutory_rule",
      entityId: created.id,
      afterData: { code: parsed.data.code, version: (latest?.version ?? 0) + 1 },
    });
    revalidatePath("/payroll/statutory");
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save statutory rule.");
  }
}
