import { db } from "@/db";
import { organizationSettings } from "@/db/schema";

export async function getOrganizationSettings() {
  const [settings] = await db.select().from(organizationSettings).limit(1);
  return settings ?? null;
}
