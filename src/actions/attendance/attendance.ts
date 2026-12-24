"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { requireAuth } from "@/lib/permissions";
import { checkInEmployee, checkOutEmployee } from "@/services/attendance";

function revalidateAttendance() {
  revalidatePath("/");
  revalidatePath("/attendance");
  revalidatePath("/teams");
}

export async function checkInAction(): Promise<ActionResult<{ workDate: string }>> {
  try {
    const actor = await requireAuth();
    const result = await checkInEmployee(actor.id);
    revalidateAttendance();
    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to check in.");
  }
}

export async function checkOutAction(): Promise<
  ActionResult<{ workDate: string; totalWorkedMinutes: number }>
> {
  try {
    const actor = await requireAuth();
    const result = await checkOutEmployee(actor.id);
    revalidateAttendance();
    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to check out.");
  }
}
