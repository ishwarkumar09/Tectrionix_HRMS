import { config } from "dotenv";
import { eq, sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";

config({ path: ".env.local" });
config({ path: ".env" });

async function seed() {
  const { db } = await import("./index");
  const {
    account,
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
  const adminName = process.env.SEED_ADMIN_NAME ?? "Ishwar";

  if (!adminEmail || !adminPassword) {
    throw new Error(
      "SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required to seed the admin.",
    );
  }

  if (adminPassword.length < 8) {
    throw new Error("SEED_ADMIN_PASSWORD must be at least 8 characters.");
  }

  const schemaReady = (await db.execute(
    sql`select to_regclass('public.permissions') as permissions`,
  )) as unknown as { permissions: string | null }[];
  if (!schemaReady[0]?.permissions) {
    throw new Error(
      "Database tables are missing. Run npm run db:migrate before npm run db:seed.",
    );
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

    const existingSettings = await tx.select().from(organizationSettings).limit(1);
    if (existingSettings.length === 0) {
      await tx.insert(organizationSettings).values({
        organizationName: "Tectrionix",
        timezone: "Asia/Kolkata",
        dateFormat: "dd MMM yyyy",
        weekStartsOn: 1,
      });
    }

    const passwordHash = await hashPassword(adminPassword);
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
        password: passwordHash,
      });
    } else {
      await tx
        .update(user)
        .set({
          name: adminName,
          emailVerified: true,
          status: "ACTIVE",
        })
        .where(eq(user.id, existingAdmin.id));

      const [existingAccount] = await tx
        .select({ id: account.id })
        .from(account)
        .where(eq(account.userId, existingAdmin.id))
        .limit(1);

      if (existingAccount) {
        await tx
          .update(account)
          .set({ password: passwordHash })
          .where(eq(account.id, existingAccount.id));
      } else {
        await tx.insert(account).values({
          accountId: existingAdmin.id,
          providerId: "credential",
          userId: existingAdmin.id,
          password: passwordHash,
        });
      }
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
      const firstName = nameParts[0] ?? "Ishwar";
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
  });

  console.log(`Seed complete. Admin login: ${adminEmail}`);
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
