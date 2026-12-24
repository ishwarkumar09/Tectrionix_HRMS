import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  businessUnits,
  costCenters,
  departments,
  employees,
  jobGrades,
  jobLevels,
  legalEntities,
  offices,
  orgTeams,
} from "@/db/schema";

export async function listLegalEntities() {
  return db.select().from(legalEntities).orderBy(asc(legalEntities.name));
}

export async function listOffices() {
  return db
    .select({
      id: offices.id,
      name: offices.name,
      code: offices.code,
      city: offices.city,
      country: offices.country,
      timezone: offices.timezone,
      isActive: offices.isActive,
      legalEntityId: offices.legalEntityId,
      legalEntityName: legalEntities.name,
    })
    .from(offices)
    .leftJoin(legalEntities, eq(offices.legalEntityId, legalEntities.id))
    .orderBy(asc(offices.name));
}

export async function listBusinessUnits() {
  return db.select().from(businessUnits).orderBy(asc(businessUnits.name));
}

export async function listCostCenters() {
  return db.select().from(costCenters).orderBy(asc(costCenters.name));
}

export async function listJobGrades() {
  return db.select().from(jobGrades).orderBy(asc(jobGrades.rank), asc(jobGrades.name));
}

export async function listJobLevels() {
  return db.select().from(jobLevels).orderBy(asc(jobLevels.rank), asc(jobLevels.name));
}

export async function listOrgTeams() {
  return db
    .select({
      id: orgTeams.id,
      name: orgTeams.name,
      isActive: orgTeams.isActive,
      departmentId: orgTeams.departmentId,
      parentTeamId: orgTeams.parentTeamId,
      departmentName: departments.name,
      leadEmployeeId: orgTeams.leadEmployeeId,
      leadFirstName: employees.firstName,
      leadLastName: employees.lastName,
    })
    .from(orgTeams)
    .leftJoin(departments, eq(orgTeams.departmentId, departments.id))
    .leftJoin(employees, eq(orgTeams.leadEmployeeId, employees.id))
    .orderBy(asc(orgTeams.name));
}

export async function listActiveOrgOptions() {
  const [
    entities,
    officeRows,
    units,
    centers,
    grades,
    levels,
  ] = await Promise.all([
    db
      .select({ id: legalEntities.id, name: legalEntities.name })
      .from(legalEntities)
      .where(eq(legalEntities.isActive, true))
      .orderBy(asc(legalEntities.name)),
    db
      .select({ id: offices.id, name: offices.name })
      .from(offices)
      .where(eq(offices.isActive, true))
      .orderBy(asc(offices.name)),
    db
      .select({ id: businessUnits.id, name: businessUnits.name })
      .from(businessUnits)
      .where(eq(businessUnits.isActive, true))
      .orderBy(asc(businessUnits.name)),
    db
      .select({ id: costCenters.id, name: costCenters.name })
      .from(costCenters)
      .where(eq(costCenters.isActive, true))
      .orderBy(asc(costCenters.name)),
    db
      .select({ id: jobGrades.id, name: jobGrades.name })
      .from(jobGrades)
      .where(eq(jobGrades.isActive, true))
      .orderBy(asc(jobGrades.rank)),
    db
      .select({ id: jobLevels.id, name: jobLevels.name })
      .from(jobLevels)
      .where(eq(jobLevels.isActive, true))
      .orderBy(asc(jobLevels.rank)),
  ]);

  return { entities, offices: officeRows, units, centers, grades, levels };
}

export async function getOrgLabels(employee: {
  legalEntityId: string | null;
  officeId: string | null;
  businessUnitId: string | null;
  costCenterId: string | null;
  jobGradeId: string | null;
  jobLevelId: string | null;
  secondaryManagerId: string | null;
}) {
  const [entity] = employee.legalEntityId
    ? await db
        .select({ name: legalEntities.name })
        .from(legalEntities)
        .where(eq(legalEntities.id, employee.legalEntityId))
        .limit(1)
    : [null];
  const [office] = employee.officeId
    ? await db
        .select({ name: offices.name })
        .from(offices)
        .where(eq(offices.id, employee.officeId))
        .limit(1)
    : [null];
  const [unit] = employee.businessUnitId
    ? await db
        .select({ name: businessUnits.name })
        .from(businessUnits)
        .where(eq(businessUnits.id, employee.businessUnitId))
        .limit(1)
    : [null];
  const [center] = employee.costCenterId
    ? await db
        .select({ name: costCenters.name })
        .from(costCenters)
        .where(eq(costCenters.id, employee.costCenterId))
        .limit(1)
    : [null];
  const [grade] = employee.jobGradeId
    ? await db
        .select({ name: jobGrades.name })
        .from(jobGrades)
        .where(eq(jobGrades.id, employee.jobGradeId))
        .limit(1)
    : [null];
  const [level] = employee.jobLevelId
    ? await db
        .select({ name: jobLevels.name })
        .from(jobLevels)
        .where(eq(jobLevels.id, employee.jobLevelId))
        .limit(1)
    : [null];
  const [secondary] = employee.secondaryManagerId
    ? await db
        .select({
          firstName: employees.firstName,
          lastName: employees.lastName,
        })
        .from(employees)
        .where(eq(employees.id, employee.secondaryManagerId))
        .limit(1)
    : [null];

  return {
    legalEntityName: entity?.name ?? null,
    officeName: office?.name ?? null,
    businessUnitName: unit?.name ?? null,
    costCenterName: center?.name ?? null,
    jobGradeName: grade?.name ?? null,
    jobLevelName: level?.name ?? null,
    secondaryManagerName: secondary
      ? `${secondary.firstName} ${secondary.lastName}`.trim()
      : null,
  };
}
