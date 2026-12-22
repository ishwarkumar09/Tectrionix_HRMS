"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { organizationSettings } from "@/db/schema";
import { getOrganizationSettings } from "@/db/queries/organization";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import { organizationSettingsSchema } from "@/lib/validators/organization";

export async function updateOrganizationSettingsAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requirePermission("settings.manage");
    const current = await getOrganizationSettings();
    if (!current) {
      return fail("Organization settings have not been seeded yet.");
    }

    const parsed = organizationSettingsSchema.safeParse({
      organizationName: formData.get("organizationName"),
      timezone: formData.get("timezone"),
      dateFormat: formData.get("dateFormat"),
      weekStartsOn: formData.get("weekStartsOn"),
      auditRetentionDays: formData.get("auditRetentionDays") ?? current.auditRetentionDays,
      documentRetentionDays: formData.get("documentRetentionDays") ?? current.documentRetentionDays,
    });

    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid settings.");
    }

    const [updated] = await db
      .update(organizationSettings)
      .set({
        organizationName: parsed.data.organizationName,
        timezone: parsed.data.timezone,
        dateFormat: parsed.data.dateFormat,
        weekStartsOn: parsed.data.weekStartsOn,
        auditRetentionDays: parsed.data.auditRetentionDays,
        documentRetentionDays: parsed.data.documentRetentionDays,
        updatedAt: new Date(),
      })
      .where(eq(organizationSettings.id, current.id))
      .returning({ id: organizationSettings.id });

    await writeAuditLog({
      actorId: user.id,
      action: "organization_settings.updated",
      entityType: "organization_settings",
      entityId: current.id,
      beforeData: {
        organizationName: current.organizationName,
        timezone: current.timezone,
        dateFormat: current.dateFormat,
        weekStartsOn: current.weekStartsOn,
        auditRetentionDays: current.auditRetentionDays,
        documentRetentionDays: current.documentRetentionDays,
      },
      afterData: parsed.data,
    });

    revalidatePath("/", "layout");
    revalidatePath("/settings");

    return ok({ id: updated.id });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to update settings.";
    return fail(message);
  }
}
