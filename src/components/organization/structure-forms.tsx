"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createBusinessUnitAction,
  createCostCenterAction,
  createJobGradeAction,
  createJobLevelAction,
  createLegalEntityAction,
  createOfficeAction,
  createOrgTeamAction,
  setOrgRecordActiveAction,
} from "@/actions/organization/structure";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/field";

type Option = { id: string; label: string };

export function OrgCreateForm({
  kind,
  legalEntities = [],
  departments = [],
  employees = [],
}: {
  kind:
    | "legal_entity"
    | "office"
    | "business_unit"
    | "cost_center"
    | "job_grade"
    | "job_level"
    | "org_team";
  legalEntities?: Option[];
  departments?: Option[];
  employees?: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    startTransition(async () => {
      const action =
        kind === "legal_entity"
          ? createLegalEntityAction
          : kind === "office"
            ? createOfficeAction
            : kind === "business_unit"
              ? createBusinessUnitAction
              : kind === "cost_center"
                ? createCostCenterAction
                : kind === "job_grade"
                  ? createJobGradeAction
                  : kind === "job_level"
                    ? createJobLevelAction
                    : createOrgTeamAction;
      const result = await action(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
      <Field label="Name" htmlFor={`${kind}-name`} required>
        <Input id={`${kind}-name`} name="name" required />
      </Field>
      {kind !== "org_team" ? (
        <Field label="Code" htmlFor={`${kind}-code`} required>
          <Input id={`${kind}-code`} name="code" required />
        </Field>
      ) : null}
      {kind === "legal_entity" ? (
        <Field label="Country" htmlFor="country">
          <Input id="country" name="country" defaultValue="IN" />
        </Field>
      ) : null}
      {kind === "office" ? (
        <>
          <Field label="Legal entity" htmlFor="legalEntityId">
            <Select id="legalEntityId" name="legalEntityId" defaultValue="">
              <option value="">None</option>
              {legalEntities.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="City" htmlFor="city">
            <Input id="city" name="city" />
          </Field>
          <Field label="Country" htmlFor="office-country">
            <Input id="office-country" name="country" />
          </Field>
        </>
      ) : null}
      {kind === "job_grade" || kind === "job_level" ? (
        <Field label="Rank" htmlFor={`${kind}-rank`}>
          <Input id={`${kind}-rank`} name="rank" type="number" min={1} defaultValue={1} />
        </Field>
      ) : null}
      {kind === "org_team" ? (
        <>
          <Field label="Department" htmlFor="departmentId">
            <Select id="departmentId" name="departmentId" defaultValue="">
              <option value="">None</option>
              {departments.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Team lead" htmlFor="leadEmployeeId">
            <Select id="leadEmployeeId" name="leadEmployeeId" defaultValue="">
              <option value="">None</option>
              {employees.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        </>
      ) : null}
      <div className="sm:col-span-2">
        <FormError message={error} />
        <Button type="submit" loading={pending}>
          {pending ? "Saving..." : "Add"}
        </Button>
      </div>
    </form>
  );
}

export function OrgActiveToggle({
  kind,
  id,
  isActive,
}: {
  kind:
    | "legal_entity"
    | "office"
    | "business_unit"
    | "cost_center"
    | "job_grade"
    | "job_level"
    | "org_team";
  id: string;
  isActive: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          await setOrgRecordActiveAction(kind, id, !isActive);
          router.refresh();
        })
      }
    >
      {isActive ? "Deactivate" : "Activate"}
    </Button>
  );
}
