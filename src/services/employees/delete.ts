import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import { writeAuditLog } from "@/lib/audit";

type SqlExecutor = {
  execute: typeof db.execute;
};

type ForeignKeyRef = {
  table_name: string;
  column_name: string;
  delete_rule: string;
  is_nullable: "YES" | "NO";
};

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

function ident(name: string) {
  if (!IDENTIFIER.test(name)) {
    throw new Error("Invalid SQL identifier.");
  }
  return sql.raw(`"${name}"`);
}

async function queryRows<T>(executor: SqlExecutor, query: ReturnType<typeof sql>) {
  return (await executor.execute(query)) as unknown as T[];
}

async function listForeignKeys(executor: SqlExecutor, referencedTable: string) {
  return queryRows<ForeignKeyRef>(
    executor,
    sql`
      SELECT
        tc.table_name,
        kcu.column_name,
        rc.delete_rule,
        cols.is_nullable
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
       AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
       AND ccu.table_schema = tc.table_schema
      JOIN information_schema.referential_constraints AS rc
        ON rc.constraint_name = tc.constraint_name
       AND rc.constraint_schema = tc.table_schema
      JOIN information_schema.columns AS cols
        ON cols.table_schema = tc.table_schema
       AND cols.table_name = tc.table_name
       AND cols.column_name = kcu.column_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
        AND ccu.table_name = ${referencedTable}
        AND ccu.column_name = 'id'
    `,
  );
}

async function primaryKeyColumns(executor: SqlExecutor, tableName: string) {
  ident(tableName);
  const rows = await queryRows<{ column_name: string }>(
    executor,
    sql`
      SELECT a.attname AS column_name
      FROM pg_index i
      JOIN pg_attribute a
        ON a.attrelid = i.indrelid
       AND a.attnum = ANY (i.indkey)
      WHERE i.indrelid = ${sql.raw(`'public.${tableName}'::regclass`)}
        AND i.indisprimary
      ORDER BY a.attnum
    `,
  );
  return rows.map((row) => row.column_name);
}

async function deleteRowsWhere(
  executor: SqlExecutor,
  tableName: string,
  columnName: string,
  value: string,
  visiting: Set<string>,
) {
  const pkColumns = await primaryKeyColumns(executor, tableName);
  if (pkColumns.length === 1 && pkColumns[0] === "id") {
    const rows = await queryRows<{ id: string }>(
      executor,
      sql`SELECT id FROM ${ident(tableName)} WHERE ${ident(columnName)} = ${value}`,
    );
    for (const row of rows) {
      await clearRestrictDependents(executor, tableName, row.id, visiting);
      await executor.execute(
        sql`DELETE FROM ${ident(tableName)} WHERE id = ${row.id}`,
      );
    }
    return;
  }

  await executor.execute(
    sql`DELETE FROM ${ident(tableName)} WHERE ${ident(columnName)} = ${value}`,
  );
}

async function clearRestrictDependents(
  executor: SqlExecutor,
  tableName: string,
  rowId: string,
  visiting: Set<string>,
) {
  const visitKey = `${tableName}:${rowId}`;
  if (visiting.has(visitKey)) {
    return;
  }
  visiting.add(visitKey);

  const foreignKeys = await listForeignKeys(executor, tableName);
  for (const foreignKey of foreignKeys) {
    if (foreignKey.delete_rule === "CASCADE") {
      continue;
    }
    if (foreignKey.delete_rule === "SET NULL" || foreignKey.is_nullable === "YES") {
      await executor.execute(
        sql`UPDATE ${ident(foreignKey.table_name)} SET ${ident(foreignKey.column_name)} = NULL WHERE ${ident(foreignKey.column_name)} = ${rowId}`,
      );
      continue;
    }
    await deleteRowsWhere(
      executor,
      foreignKey.table_name,
      foreignKey.column_name,
      rowId,
      visiting,
    );
  }
}

async function reassignUserRestrictRefs(
  executor: SqlExecutor,
  userId: string,
  actorId: string,
) {
  const foreignKeys = await listForeignKeys(executor, "user");
  for (const foreignKey of foreignKeys) {
    if (foreignKey.delete_rule !== "RESTRICT") {
      continue;
    }
    if (foreignKey.table_name === "employees" && foreignKey.column_name === "user_id") {
      continue;
    }
    await executor.execute(
      sql`UPDATE ${ident(foreignKey.table_name)} SET ${ident(foreignKey.column_name)} = ${actorId} WHERE ${ident(foreignKey.column_name)} = ${userId}`,
    );
  }
}

async function countPrivilegedAdmins(executor: SqlExecutor) {
  const rows = await queryRows<{ total: number }>(
    executor,
    sql`
      SELECT count(DISTINCT user_roles.user_id)::int AS total
      FROM user_roles
      INNER JOIN role_definitions ON role_definitions.id = user_roles.role_id
      INNER JOIN "user" ON "user".id = user_roles.user_id
      WHERE role_definitions.key IN ('SUPER_ADMIN', 'ADMIN')
        AND "user".status = 'ACTIVE'
    `,
  );
  return rows[0]?.total ?? 0;
}

async function userHasAdminRole(executor: SqlExecutor, userId: string) {
  const rows = await queryRows<{ key: string }>(
    executor,
    sql`
      SELECT role_definitions.key
      FROM user_roles
      INNER JOIN role_definitions ON role_definitions.id = user_roles.role_id
      WHERE user_roles.user_id = ${userId}
        AND role_definitions.key IN ('SUPER_ADMIN', 'ADMIN')
      LIMIT 1
    `,
  );
  return rows.length > 0;
}

export async function deleteMemberAccount(input: {
  actorId: string;
  employeeId: string;
}) {
  const current = await getEmployeeRecord(input.employeeId);
  if (!current) {
    throw new Error("Member not found.");
  }
  if (current.userId === input.actorId) {
    throw new Error("You cannot delete your own account.");
  }

  const actorEmployee = await getEmployeeByUserId(input.actorId);

  await db.transaction(async (tx) => {
    const executor = tx as unknown as SqlExecutor;
    if (
      current.employmentStatus === "ACTIVE" &&
      (await userHasAdminRole(executor, current.userId))
    ) {
      const remaining = await countPrivilegedAdmins(executor);
      if (remaining <= 1) {
        throw new Error("The last administrator account cannot be deleted.");
      }
    }

    const employeeForeignKeys = await listForeignKeys(executor, "employees");
    for (const foreignKey of employeeForeignKeys) {
      if (foreignKey.delete_rule === "CASCADE") {
        continue;
      }
      if (foreignKey.delete_rule === "SET NULL" || foreignKey.is_nullable === "YES") {
        await executor.execute(
          sql`UPDATE ${ident(foreignKey.table_name)} SET ${ident(foreignKey.column_name)} = NULL WHERE ${ident(foreignKey.column_name)} = ${current.id}`,
        );
        continue;
      }
      if (foreignKey.column_name === "employee_id") {
        await deleteRowsWhere(
          executor,
          foreignKey.table_name,
          foreignKey.column_name,
          current.id,
          new Set(),
        );
        continue;
      }
      if (actorEmployee) {
        await executor.execute(
          sql`UPDATE ${ident(foreignKey.table_name)} SET ${ident(foreignKey.column_name)} = ${actorEmployee.id} WHERE ${ident(foreignKey.column_name)} = ${current.id}`,
        );
      } else {
        await deleteRowsWhere(
          executor,
          foreignKey.table_name,
          foreignKey.column_name,
          current.id,
          new Set(),
        );
      }
    }

    await executor.execute(sql`DELETE FROM employees WHERE id = ${current.id}`);
    await reassignUserRestrictRefs(executor, current.userId, input.actorId);
    await executor.execute(sql`DELETE FROM "user" WHERE id = ${current.userId}`);
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: "employee.deleted",
    entityType: "employee",
    entityId: current.id,
    beforeData: {
      userId: current.userId,
      workEmail: current.workEmail,
      employeeCode: current.employeeCode,
      name: `${current.firstName} ${current.lastName}`.trim(),
    },
  });

  return current;
}
