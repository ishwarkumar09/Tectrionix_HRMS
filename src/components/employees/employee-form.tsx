"use client";

import { FormEvent, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createEmployeeAction,
  updateEmployeeAction,
} from "@/actions/employees/employees";
import { Button, buttonClassName } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  WORK_LOCATIONS,
} from "@/lib/hrms-constants";
import {
  employmentStatusLabel,
  employmentTypeLabel,
  workLocationLabel,
} from "@/lib/status-labels";

type Option = { id: string; label: string };

type EmployeeFormProps = {
  mode: "create" | "edit";
  employeeId?: string;
  departments: Option[];
  designations: Option[];
  managers: Option[];
  legalEntities?: Option[];
  offices?: Option[];
  businessUnits?: Option[];
  costCenters?: Option[];
  jobGrades?: Option[];
  jobLevels?: Option[];
  defaults?: {
    firstName: string;
    lastName: string;
    workEmail: string;
    phone: string;
    employeeCode: string;
    departmentId: string;
    designationId: string;
    managerId: string;
    secondaryManagerId: string;
    joiningDate: string;
    confirmationDate: string;
    probationEndDate: string;
    employmentType: string;
    employmentStatus: string;
    workLocation: string;
    legalEntityId: string;
    officeId: string;
    businessUnitId: string;
    costCenterId: string;
    jobGradeId: string;
    jobLevelId: string;
  };
};

export function EmployeeForm({
  mode,
  employeeId,
  departments,
  designations,
  managers,
  legalEntities = [],
  offices = [],
  businessUnits = [],
  costCenters = [],
  jobGrades = [],
  jobLevels = [],
  defaults,
}: EmployeeFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    id: string;
    temporaryPassword: string;
  } | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);

    startTransition(async () => {
      if (mode === "create") {
        const result = await createEmployeeAction(formData);
        if (!result.success) {
          setError(result.error);
          return;
        }
        setCreated(result.data);
        return;
      }

      if (!employeeId) {
        setError("Employee not found.");
        return;
      }

      const result = await updateEmployeeAction(employeeId, formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.push(`/people/employees/${employeeId}`);
      router.refresh();
    });
  }

  if (created) {
    return (
      <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Employee created</h2>
        <p className="text-sm text-muted-foreground">
          Share this temporary password once. It will not be shown again.
        </p>
        <p className="rounded-lg border border-border px-3 py-2 font-mono text-sm">
          {created.temporaryPassword}
        </p>
        <Button onClick={() => router.push(`/people/employees/${created.id}`)}>
          Open employee profile
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-6 rounded-2xl border border-border bg-card p-5"
    >
      <section className="space-y-4">
        <h2 className="text-sm font-medium text-muted">Identity</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" htmlFor="firstName" required>
            <Input id="firstName" name="firstName" defaultValue={defaults?.firstName} required />
          </Field>
          <Field label="Last name" htmlFor="lastName" required>
            <Input id="lastName" name="lastName" defaultValue={defaults?.lastName} required />
          </Field>
          <Field label="Work email" htmlFor="workEmail" required>
            <Input
              id="workEmail"
              name="workEmail"
              type="email"
              defaultValue={defaults?.workEmail}
              required
            />
          </Field>
          <Field label="Phone" htmlFor="phone">
            <Input id="phone" name="phone" defaultValue={defaults?.phone} />
          </Field>
          <Field
            label="Employee code"
            htmlFor="employeeCode"
            hint={mode === "create" ? "Leave blank to auto-generate." : undefined}
          >
            <Input
              id="employeeCode"
              name="employeeCode"
              defaultValue={defaults?.employeeCode}
            />
          </Field>
          <Field label="Joining date" htmlFor="joiningDate" required>
            <Input
              id="joiningDate"
              name="joiningDate"
              type="date"
              defaultValue={defaults?.joiningDate}
              required
            />
          </Field>
        </div>
      </section>
      <section className="space-y-4">
        <h2 className="text-sm font-medium text-muted">Employment</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Department" htmlFor="departmentId">
            <Select id="departmentId" name="departmentId" defaultValue={defaults?.departmentId ?? ""}>
              <option value="">None</option>
              {departments.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Designation" htmlFor="designationId">
            <Select id="designationId" name="designationId" defaultValue={defaults?.designationId ?? ""}>
              <option value="">None</option>
              {designations.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Manager" htmlFor="managerId">
            <Select id="managerId" name="managerId" defaultValue={defaults?.managerId ?? ""}>
              <option value="">None</option>
              {managers.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Secondary manager" htmlFor="secondaryManagerId">
            <Select
              id="secondaryManagerId"
              name="secondaryManagerId"
              defaultValue={defaults?.secondaryManagerId ?? ""}
            >
              <option value="">None</option>
              {managers.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Confirmation date" htmlFor="confirmationDate">
            <Input
              id="confirmationDate"
              name="confirmationDate"
              type="date"
              defaultValue={defaults?.confirmationDate}
            />
          </Field>
          <Field label="Probation end date" htmlFor="probationEndDate">
            <Input
              id="probationEndDate"
              name="probationEndDate"
              type="date"
              defaultValue={defaults?.probationEndDate}
            />
          </Field>
          <Field label="Employment type" htmlFor="employmentType" required>
            <Select
              id="employmentType"
              name="employmentType"
              defaultValue={defaults?.employmentType ?? "FULL_TIME"}
              required
            >
              {EMPLOYMENT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {employmentTypeLabel(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Employment status" htmlFor="employmentStatus" required>
            <Select
              id="employmentStatus"
              name="employmentStatus"
              defaultValue={defaults?.employmentStatus ?? "ACTIVE"}
              required
            >
              {EMPLOYMENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {employmentStatusLabel(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Work arrangement" htmlFor="workLocation" required>
            <Select
              id="workLocation"
              name="workLocation"
              defaultValue={defaults?.workLocation ?? "OFFICE"}
              required
            >
              {WORK_LOCATIONS.map((value) => (
                <option key={value} value={value}>
                  {workLocationLabel(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Legal entity" htmlFor="legalEntityId">
            <Select id="legalEntityId" name="legalEntityId" defaultValue={defaults?.legalEntityId ?? ""}>
              <option value="">None</option>
              {legalEntities.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Office" htmlFor="officeId">
            <Select id="officeId" name="officeId" defaultValue={defaults?.officeId ?? ""}>
              <option value="">None</option>
              {offices.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Business unit" htmlFor="businessUnitId">
            <Select
              id="businessUnitId"
              name="businessUnitId"
              defaultValue={defaults?.businessUnitId ?? ""}
            >
              <option value="">None</option>
              {businessUnits.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Cost center" htmlFor="costCenterId">
            <Select id="costCenterId" name="costCenterId" defaultValue={defaults?.costCenterId ?? ""}>
              <option value="">None</option>
              {costCenters.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Job grade" htmlFor="jobGradeId">
            <Select id="jobGradeId" name="jobGradeId" defaultValue={defaults?.jobGradeId ?? ""}>
              <option value="">None</option>
              {jobGrades.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Job level" htmlFor="jobLevelId">
            <Select id="jobLevelId" name="jobLevelId" defaultValue={defaults?.jobLevelId ?? ""}>
              <option value="">None</option>
              {jobLevels.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </section>
      <FormError message={error} />
      <div className="flex flex-wrap justify-end gap-2">
        <Link
          href={mode === "edit" && employeeId ? `/people/employees/${employeeId}` : "/people/employees"}
          className={buttonClassName({ variant: "secondary" })}
        >
          Cancel
        </Link>
        <Button type="submit" loading={pending}>
          {pending ? "Saving..." : mode === "create" ? "Create employee" : "Save employee"}
        </Button>
      </div>
    </form>
  );
}
