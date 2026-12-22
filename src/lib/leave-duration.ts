import { getDefaultAttendancePolicy } from "@/db/queries/attendance";
import { getEmployeeRecord } from "@/db/queries/employees";
import { listHolidays } from "@/db/queries/leave";
import { normalizeWeekOffDays } from "@/lib/attendance-break-policy";
import { calculateLeaveDuration } from "@/lib/leave-calculations";
import { getOrganizationTimezone } from "@/lib/organization";

export async function estimateLeaveDuration(input: {
  employeeId: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  sandwichPolicy?: boolean;
}) {
  const employee = await getEmployeeRecord(input.employeeId);
  const timezone = await getOrganizationTimezone();
  const policy = await getDefaultAttendancePolicy();
  const holidays = await listHolidays(input.startDate, input.endDate);
  const holidayDates = holidays
    .filter((holiday) => {
      if (holiday.isOptional) {
        return false;
      }
      if (holiday.scope === "DEPARTMENT") {
        return holiday.departmentId === employee?.departmentId;
      }
      if (holiday.scope === "LOCATION") {
        return holiday.officeId === employee?.officeId;
      }
      return true;
    })
    .map((holiday) => holiday.holidayDate);

  return calculateLeaveDuration({
    startDate: input.startDate,
    endDate: input.endDate,
    isHalfDay: input.isHalfDay,
    weekOffDays: normalizeWeekOffDays(policy?.weekOffDays),
    holidayDates,
    timezone: policy?.timezone ?? timezone,
    sandwichPolicy: input.sandwichPolicy,
  });
}
