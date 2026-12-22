import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";

config({ path: ".env.local" });
config({ path: ".env" });

async function seed() {
  const { db } = await import("./index");
  const {
    account,
    attendancePolicies,
    employees,
    organizationSettings,
    permissions,
    roleDefinitions,
    rolePermissions,
    user,
    userRoles,
  } = await import("./schema");
  const { PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS, SYSTEM_ROLES } =
    await import("../lib/permission-catalog");

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const adminName = process.env.SEED_ADMIN_NAME ?? "Super Admin";

  if (!adminEmail || !adminPassword) {
    throw new Error(
      "SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required to seed the initial admin.",
    );
  }

  if (adminPassword.length < 12) {
    throw new Error("SEED_ADMIN_PASSWORD must be at least 12 characters.");
  }

  await db.transaction(async (tx) => {
    for (const key of PERMISSIONS) {
      await tx
        .insert(permissions)
        .values({
          key,
          description: key,
        })
        .onConflictDoNothing({ target: permissions.key });
    }

    for (const roleKey of SYSTEM_ROLES) {
      await tx
        .insert(roleDefinitions)
        .values({
          key: roleKey,
          name: ROLE_LABELS[roleKey],
          description: `${ROLE_LABELS[roleKey]} system role`,
        })
        .onConflictDoNothing({ target: roleDefinitions.key });
    }

    const permissionRows = await tx.select().from(permissions);
    const roleRows = await tx.select().from(roleDefinitions);
    const permissionByKey = new Map(permissionRows.map((row) => [row.key, row.id]));
    const roleByKey = new Map(roleRows.map((row) => [row.key, row.id]));

    for (const roleKey of SYSTEM_ROLES) {
      const roleId = roleByKey.get(roleKey);
      if (!roleId) {
        throw new Error(`Missing seeded role: ${roleKey}`);
      }

      for (const permissionKey of ROLE_PERMISSIONS[roleKey]) {
        const permissionId = permissionByKey.get(permissionKey);
        if (!permissionId) {
          throw new Error(`Missing seeded permission: ${permissionKey}`);
        }

        await tx
          .insert(rolePermissions)
          .values({ roleId, permissionId })
          .onConflictDoNothing();
      }
    }

    const { legalEntities, offices } = await import("./schema");
    const existingEntity = await tx.select({ id: legalEntities.id }).from(legalEntities).limit(1);
    if (existingEntity.length === 0) {
      const [entity] = await tx
        .insert(legalEntities)
        .values({
          name: "Tectrionix",
          code: "TEC",
          country: "IN",
        })
        .returning({ id: legalEntities.id });
      await tx.insert(offices).values({
        name: "Head Office",
        code: "HQ",
        legalEntityId: entity.id,
        city: "Ahmedabad",
        country: "IN",
        timezone: "Asia/Kolkata",
      });
    }

    const existingSettings = await tx.select().from(organizationSettings).limit(1);
    if (existingSettings.length === 0) {
      await tx.insert(organizationSettings).values({
        organizationName: "Tectrionix",
        timezone: "Asia/Kolkata",
        dateFormat: "dd MMM yyyy",
        weekStartsOn: 1,
      });
    }

    const { projectTemplates, workItemTypes } = await import("./schema");
    const { DEFAULT_PROJECT_TEMPLATES, DEFAULT_WORK_ITEM_TYPES } = await import(
      "../lib/project-constants"
    );
    for (const type of DEFAULT_WORK_ITEM_TYPES) {
      await tx
        .insert(workItemTypes)
        .values({
          key: type.key,
          name: type.name,
          category: type.category,
          defaultPriority: type.defaultPriority,
        })
        .onConflictDoNothing({ target: workItemTypes.key });
    }
    for (const template of DEFAULT_PROJECT_TEMPLATES) {
      await tx
        .insert(projectTemplates)
        .values(template)
        .onConflictDoNothing({ target: projectTemplates.key });
    }

    const { skills, courseCategories } = await import("./schema");
    const { DEFAULT_COURSE_CATEGORIES, DEFAULT_SKILLS } = await import("../lib/talent-constants");
    for (const skill of DEFAULT_SKILLS) {
      await tx
        .insert(skills)
        .values({ name: skill.name, category: skill.category, isActive: true })
        .onConflictDoNothing({ target: skills.name });
    }
    const { integrationConnections } = await import("./schema");
    const { DEFAULT_INTEGRATIONS } = await import("../lib/automation-constants");
    for (const item of DEFAULT_INTEGRATIONS) {
      await tx
        .insert(integrationConnections)
        .values({
          provider: item.provider,
          name: item.name,
          status: "NOT_CONFIGURED",
        })
        .onConflictDoNothing({ target: integrationConnections.provider });
    }

    for (const name of DEFAULT_COURSE_CATEGORIES) {
      await tx
        .insert(courseCategories)
        .values({ name, isActive: true })
        .onConflictDoNothing({ target: courseCategories.name });
    }

    const {
      recognitionBadges,
      helpdeskCategories,
      helpdeskSlaPolicies,
      companyDocumentCategories,
    } = await import("./schema");
    const {
      DEFAULT_RECOGNITION_BADGES,
      DEFAULT_HELPDESK_CATEGORIES,
      DEFAULT_SLA_POLICIES,
      DEFAULT_DOCUMENT_CATEGORIES,
    } = await import("../lib/experience-constants");
    for (const badge of DEFAULT_RECOGNITION_BADGES) {
      await tx
        .insert(recognitionBadges)
        .values({ name: badge.name, description: badge.description, isActive: true })
        .onConflictDoNothing({ target: recognitionBadges.name });
    }
    for (const category of DEFAULT_HELPDESK_CATEGORIES) {
      await tx
        .insert(helpdeskCategories)
        .values({ name: category.name, queue: category.queue, isActive: true })
        .onConflictDoNothing({ target: helpdeskCategories.name });
    }
    for (const policy of DEFAULT_SLA_POLICIES) {
      await tx
        .insert(helpdeskSlaPolicies)
        .values({
          name: policy.name,
          priority: policy.priority,
          responseHours: policy.responseHours,
          resolutionHours: policy.resolutionHours,
          isActive: true,
        })
        .onConflictDoNothing({ target: helpdeskSlaPolicies.priority });
    }
    for (const name of DEFAULT_DOCUMENT_CATEGORIES) {
      await tx
        .insert(companyDocumentCategories)
        .values({ name, isActive: true })
        .onConflictDoNothing({ target: companyDocumentCategories.name });
    }

    const [existingAdmin] = await tx
      .select()
      .from(user)
      .where(eq(user.email, adminEmail))
      .limit(1);

    let adminId = existingAdmin?.id;

    if (!existingAdmin) {
      const [createdAdmin] = await tx
        .insert(user)
        .values({
          name: adminName,
          email: adminEmail,
          emailVerified: true,
          status: "ACTIVE",
        })
        .returning();

      adminId = createdAdmin.id;

      await tx.insert(account).values({
        accountId: createdAdmin.id,
        providerId: "credential",
        userId: createdAdmin.id,
        password: await hashPassword(adminPassword),
      });
    }

    const superAdminRoleId = roleByKey.get("SUPER_ADMIN");
    if (!adminId || !superAdminRoleId) {
      throw new Error("Unable to assign the Super Admin role.");
    }

    await tx
      .insert(userRoles)
      .values({
        userId: adminId,
        roleId: superAdminRoleId,
      })
      .onConflictDoNothing();

    const [existingEmployee] = await tx
      .select({ id: employees.id })
      .from(employees)
      .where(eq(employees.userId, adminId))
      .limit(1);

    if (!existingEmployee) {
      const nameParts = adminName.trim().split(/\s+/);
      const firstName = nameParts[0] ?? "Super";
      const lastName = nameParts.slice(1).join(" ") || "Admin";

      await tx.insert(employees).values({
        userId: adminId,
        employeeCode: "EMP-0001",
        firstName,
        lastName,
        workEmail: adminEmail,
        joiningDate: new Date().toISOString().slice(0, 10),
        employmentType: "FULL_TIME",
        employmentStatus: "ACTIVE",
        workLocation: "OFFICE",
      });
    }

    const [existingPolicy] = await tx
      .select({ id: attendancePolicies.id })
      .from(attendancePolicies)
      .where(eq(attendancePolicies.isDefault, true))
      .limit(1);

    if (!existingPolicy) {
      await tx.insert(attendancePolicies).values({
        name: "Standard Day",
        timezone: "Asia/Kolkata",
        workStartTime: "09:30:00",
        workEndTime: "18:30:00",
        gracePeriodMinutes: 15,
        requiredWorkMinutes: 480,
        halfDayThresholdMinutes: 240,
        weekOffDays: [0, 6],
        breakPolicy: {
          requireEndBreakBeforeCheckout: true,
          unpaidBreakTypes: ["LUNCH", "SHORT", "OTHER"],
          maxBreakMinutes: null,
        },
        allowRemoteAttendance: true,
        isDefault: true,
      });
    } else {
      await tx
        .update(attendancePolicies)
        .set({
          halfDayThresholdMinutes: 240,
          weekOffDays: [0, 6],
          breakPolicy: {
            requireEndBreakBeforeCheckout: true,
            unpaidBreakTypes: ["LUNCH", "SHORT", "OTHER"],
            maxBreakMinutes: null,
          },
          updatedAt: new Date(),
        })
        .where(eq(attendancePolicies.id, existingPolicy.id));
    }
  });

  const { assignDefaultPolicyToUnassignedEmployees } = await import(
    "../lib/assign-attendance-policy"
  );
  await assignDefaultPolicyToUnassignedEmployees();

  const { holidays, leavePolicies, leaveTypes } = await import("./schema");
  const existingTypes = await db.select({ id: leaveTypes.id }).from(leaveTypes).limit(1);
  if (existingTypes.length === 0) {
    const seededTypes = await db
      .insert(leaveTypes)
      .values([
        {
          name: "Casual Leave",
          code: "CL",
          description: "Short personal leave",
          isPaid: true,
          requiresApproval: true,
        },
        {
          name: "Sick Leave",
          code: "SL",
          description: "Leave for illness",
          isPaid: true,
          requiresApproval: true,
        },
        {
          name: "Paid Leave",
          code: "PL",
          description: "Planned paid leave",
          isPaid: true,
          requiresApproval: true,
        },
        {
          name: "Unpaid Leave",
          code: "UL",
          description: "Leave without pay",
          isPaid: false,
          requiresApproval: true,
        },
      ])
      .returning();

    const allowanceByCode: Record<string, number> = {
      CL: 12,
      SL: 12,
      PL: 18,
      UL: 0,
    };

    await db.insert(leavePolicies).values(
      seededTypes.map((type) => ({
        name: `${type.name} Policy`,
        leaveTypeId: type.id,
        annualAllowance: allowanceByCode[type.code] ?? 0,
        carryForwardLimit: 0,
        allowNegativeBalance: type.code === "UL",
        halfDayAllowed: true,
        requiresReason: true,
        accrualType: type.code === "UL" ? "NONE" : "ANNUAL",
        effectiveFrom: "2026-01-01",
      })),
    );
  }

  const existingHoliday = await db.select({ id: holidays.id }).from(holidays).limit(1);
  if (existingHoliday.length === 0) {
    await db.insert(holidays).values({
      name: "Demo Holiday",
      holidayDate: "2026-12-25",
      scope: "ORGANIZATION",
      isOptional: false,
    });
  }

  const { ensureLeaveBalancesForAllEmployees } = await import(
    "../services/leave/balances"
  );
  await ensureLeaveBalancesForAllEmployees();

  const { seedDemoData } = await import("./seed-demo");
  await seedDemoData();

  console.log(`Seed complete. Admin login: ${adminEmail}`);
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
