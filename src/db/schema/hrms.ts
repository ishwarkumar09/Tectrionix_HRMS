import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import {
  businessUnits,
  costCenters,
  jobGrades,
  jobLevels,
  legalEntities,
  offices,
} from "./organization";

export const departments = pgTable(
  "departments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    parentDepartmentId: uuid("parent_department_id").references(
      (): AnyPgColumn => departments.id,
      { onDelete: "set null" },
    ),
    headEmployeeId: uuid("head_employee_id").references(
      (): AnyPgColumn => employees.id,
      { onDelete: "set null" },
    ),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("departments_name_uidx").on(table.name),
    index("departments_parent_department_id_idx").on(table.parentDepartmentId),
  ],
);

export const designations = pgTable(
  "designations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("designations_name_uidx").on(table.name),
    index("designations_department_id_idx").on(table.departmentId),
  ],
);

export const employees = pgTable(
  "employees",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    employeeCode: text("employee_code").notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    workEmail: text("work_email").notNull(),
    phone: text("phone"),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    designationId: uuid("designation_id").references(() => designations.id, {
      onDelete: "set null",
    }),
    managerId: uuid("manager_id").references((): AnyPgColumn => employees.id, {
      onDelete: "set null",
    }),
    secondaryManagerId: uuid("secondary_manager_id").references(
      (): AnyPgColumn => employees.id,
      { onDelete: "set null" },
    ),
    joiningDate: date("joining_date", { mode: "string" }).notNull(),
    confirmationDate: date("confirmation_date", { mode: "string" }),
    probationEndDate: date("probation_end_date", { mode: "string" }),
    employmentType: text("employment_type").notNull(),
    employmentStatus: text("employment_status").default("ACTIVE").notNull(),
    workLocation: text("work_location").default("OFFICE").notNull(),
    legalEntityId: uuid("legal_entity_id").references(() => legalEntities.id, {
      onDelete: "set null",
    }),
    officeId: uuid("office_id").references(() => offices.id, {
      onDelete: "set null",
    }),
    businessUnitId: uuid("business_unit_id").references(() => businessUnits.id, {
      onDelete: "set null",
    }),
    costCenterId: uuid("cost_center_id").references(() => costCenters.id, {
      onDelete: "set null",
    }),
    jobGradeId: uuid("job_grade_id").references(() => jobGrades.id, {
      onDelete: "set null",
    }),
    jobLevelId: uuid("job_level_id").references(() => jobLevels.id, {
      onDelete: "set null",
    }),
    avatarUrl: text("avatar_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("employees_user_id_uidx").on(table.userId),
    uniqueIndex("employees_employee_code_uidx").on(table.employeeCode),
    uniqueIndex("employees_work_email_uidx").on(table.workEmail),
    index("employees_department_id_idx").on(table.departmentId),
    index("employees_designation_id_idx").on(table.designationId),
    index("employees_manager_id_idx").on(table.managerId),
    index("employees_employment_status_idx").on(table.employmentStatus),
    index("employees_office_id_idx").on(table.officeId),
    index("employees_legal_entity_id_idx").on(table.legalEntityId),
    index("employees_joining_date_idx").on(table.joiningDate),
  ],
);

export const orgTeams = pgTable(
  "org_teams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    parentTeamId: uuid("parent_team_id").references(
      (): AnyPgColumn => orgTeams.id,
      { onDelete: "set null" },
    ),
    leadEmployeeId: uuid("lead_employee_id").references(
      (): AnyPgColumn => employees.id,
      { onDelete: "set null" },
    ),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("org_teams_name_uidx").on(table.name),
    index("org_teams_department_id_idx").on(table.departmentId),
    index("org_teams_parent_team_id_idx").on(table.parentTeamId),
  ],
);

export const orgTeamMembers = pgTable(
  "org_team_members",
  {
    teamId: uuid("team_id")
      .notNull()
      .references(() => orgTeams.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.teamId, table.employeeId] }),
    index("org_team_members_employee_idx").on(table.employeeId),
  ],
);

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  parentDepartment: one(departments, {
    fields: [departments.parentDepartmentId],
    references: [departments.id],
    relationName: "department_parent",
  }),
  childDepartments: many(departments, { relationName: "department_parent" }),
  headEmployee: one(employees, {
    fields: [departments.headEmployeeId],
    references: [employees.id],
  }),
  employees: many(employees),
  designations: many(designations),
  teams: many(orgTeams),
}));

export const designationsRelations = relations(designations, ({ one, many }) => ({
  department: one(departments, {
    fields: [designations.departmentId],
    references: [departments.id],
  }),
  employees: many(employees),
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  user: one(user, {
    fields: [employees.userId],
    references: [user.id],
  }),
  department: one(departments, {
    fields: [employees.departmentId],
    references: [departments.id],
  }),
  designation: one(designations, {
    fields: [employees.designationId],
    references: [designations.id],
  }),
  manager: one(employees, {
    fields: [employees.managerId],
    references: [employees.id],
    relationName: "employee_manager",
  }),
  secondaryManager: one(employees, {
    fields: [employees.secondaryManagerId],
    references: [employees.id],
    relationName: "employee_secondary_manager",
  }),
  reports: many(employees, { relationName: "employee_manager" }),
}));

export const orgTeamsRelations = relations(orgTeams, ({ one, many }) => ({
  department: one(departments, {
    fields: [orgTeams.departmentId],
    references: [departments.id],
  }),
  parentTeam: one(orgTeams, {
    fields: [orgTeams.parentTeamId],
    references: [orgTeams.id],
    relationName: "team_parent",
  }),
  childTeams: many(orgTeams, { relationName: "team_parent" }),
  leadEmployee: one(employees, {
    fields: [orgTeams.leadEmployeeId],
    references: [employees.id],
  }),
  members: many(orgTeamMembers),
}));

export const orgTeamMembersRelations = relations(orgTeamMembers, ({ one }) => ({
  team: one(orgTeams, {
    fields: [orgTeamMembers.teamId],
    references: [orgTeams.id],
  }),
  employee: one(employees, {
    fields: [orgTeamMembers.employeeId],
    references: [employees.id],
  }),
}));
