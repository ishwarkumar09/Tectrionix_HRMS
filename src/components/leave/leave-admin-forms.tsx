"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createHolidayAction,
  createLeavePolicyAction,
  createLeaveTypeAction,
  deleteHolidayAction,
  updateLeavePolicyAction,
} from "@/actions/leave/policies";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { ACCRUAL_TYPES } from "@/lib/leave-constants";
import { accrualTypeLabel } from "@/lib/status-labels";

function useAdminForm(
  action: (formData: FormData) => Promise<{ success: boolean; error?: string }>,
  onSuccess?: () => void,
) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    startTransition(async () => {
      const result = await action(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to save.");
        return;
      }
      form.reset();
      onSuccess?.();
      router.refresh();
    });
  }

  return { pending, error, onSubmit };
}

export function LeaveTypeForm() {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useAdminForm(createLeaveTypeAction, () => setOpen(false));
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Create leave type
      </Button>
      <Dialog
        open={open}
        title="Create leave type"
        description="Add a leave type employees can request."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Name" htmlFor="leave-type-name" required>
            <Input id="leave-type-name" name="name" required />
          </Field>
          <Field label="Code" htmlFor="leave-type-code" required>
            <Input id="leave-type-code" name="code" required />
          </Field>
          <Field label="Description" htmlFor="leave-type-description">
            <Input id="leave-type-description" name="description" />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isPaid" defaultChecked />
            Paid
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="requiresApproval" defaultChecked />
            Requires approval
          </label>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Saving..." : "Create type"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function LeavePolicyForm({
  types,
}: {
  types: Array<{ id: string; name: string }>;
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useAdminForm(createLeavePolicyAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>Create leave policy</Button>
      <Dialog
        open={open}
        title="Create leave policy"
        description="Set allowance, accrual, and approval rules."
        onClose={() => setOpen(false)}
        size="lg"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Policy name" htmlFor="leave-policy-name" required>
            <Input id="leave-policy-name" name="name" required />
          </Field>
          <Field label="Leave type" htmlFor="leave-policy-type" required>
            <Select id="leave-policy-type" name="leaveTypeId" required defaultValue="">
              <option value="">Select leave type</option>
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Annual allowance" htmlFor="annualAllowance" required>
              <Input id="annualAllowance" name="annualAllowance" type="number" min={0} step="0.5" required />
            </Field>
            <Field label="Carry forward limit" htmlFor="carryForwardLimit">
              <Input id="carryForwardLimit" name="carryForwardLimit" type="number" min={0} step="0.5" defaultValue={0} />
            </Field>
          </div>
          <Field label="Accrual type" htmlFor="accrualType">
            <Select id="accrualType" name="accrualType" defaultValue="ANNUAL">
              {ACCRUAL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {accrualTypeLabel(type)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Effective from" htmlFor="effectiveFrom" required>
              <Input id="effectiveFrom" name="effectiveFrom" type="date" required />
            </Field>
            <Field label="Effective to" htmlFor="effectiveTo">
              <Input id="effectiveTo" name="effectiveTo" type="date" />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="halfDayAllowed" defaultChecked />
            Half-day allowed
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="requiresReason" defaultChecked />
            Requires reason
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="allowNegativeBalance" />
            Allow negative balance
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Minimum notice days" htmlFor="minNoticeDays">
              <Input id="minNoticeDays" name="minNoticeDays" type="number" min={0} defaultValue={0} />
            </Field>
            <Field label="Maximum duration days" htmlFor="maxDurationDays">
              <Input id="maxDurationDays" name="maxDurationDays" type="number" min={0.5} step="0.5" />
            </Field>
            <Field label="Approval levels" htmlFor="approvalLevels">
              <Select id="approvalLevels" name="approvalLevels" defaultValue="1">
                <option value="1">Manager only</option>
                <option value="2">Manager then HR</option>
              </Select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="sandwichPolicy" />
            Count intervening week offs and holidays
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="probationRestricted" />
            Restrict during probation
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="requiresAttachment" />
            Require a supporting attachment
          </label>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Saving..." : "Create policy"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function LeavePolicyEditButton({
  policy,
  types,
}: {
  policy: {
    id: string;
    name: string;
    leaveTypeId: string;
    annualAllowance: string | number;
    carryForwardLimit: string | number;
    allowNegativeBalance: boolean;
    halfDayAllowed: boolean;
    requiresReason: boolean;
    accrualType: string;
    effectiveFrom: string;
    effectiveTo: string | null;
    minNoticeDays: number;
    maxDurationDays: string | number | null;
    sandwichPolicy: boolean;
    probationRestricted: boolean;
    requiresAttachment: boolean;
    approvalLevels: number;
  };
  types: Array<{ id: string; name: string }>;
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useAdminForm(updateLeavePolicyAction, () => setOpen(false));
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <Dialog
        open={open}
        title="Edit leave policy"
        description="Update allowance, accrual, and approval rules. Existing employee balances stay unchanged until a new period is created."
        onClose={() => setOpen(false)}
        size="lg"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <input type="hidden" name="policyId" value={policy.id} />
          <Field label="Policy name" htmlFor={`leave-policy-name-${policy.id}`} required>
            <Input id={`leave-policy-name-${policy.id}`} name="name" required defaultValue={policy.name} />
          </Field>
          <Field label="Leave type" htmlFor={`leave-policy-type-${policy.id}`} required>
            <Select
              id={`leave-policy-type-${policy.id}`}
              name="leaveTypeId"
              required
              defaultValue={policy.leaveTypeId}
            >
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Annual allowance" htmlFor={`annualAllowance-${policy.id}`} required>
              <Input
                id={`annualAllowance-${policy.id}`}
                name="annualAllowance"
                type="number"
                min={0}
                step="0.5"
                required
                defaultValue={Number(policy.annualAllowance)}
              />
            </Field>
            <Field label="Carry forward limit" htmlFor={`carryForwardLimit-${policy.id}`}>
              <Input
                id={`carryForwardLimit-${policy.id}`}
                name="carryForwardLimit"
                type="number"
                min={0}
                step="0.5"
                defaultValue={Number(policy.carryForwardLimit)}
              />
            </Field>
          </div>
          <Field label="Accrual type" htmlFor={`accrualType-${policy.id}`}>
            <Select id={`accrualType-${policy.id}`} name="accrualType" defaultValue={policy.accrualType}>
              {ACCRUAL_TYPES.map((type) => (
                <option key={type} value={type}>
                  {accrualTypeLabel(type)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Effective from" htmlFor={`effectiveFrom-${policy.id}`} required>
              <Input
                id={`effectiveFrom-${policy.id}`}
                name="effectiveFrom"
                type="date"
                required
                defaultValue={policy.effectiveFrom}
              />
            </Field>
            <Field label="Effective to" htmlFor={`effectiveTo-${policy.id}`}>
              <Input
                id={`effectiveTo-${policy.id}`}
                name="effectiveTo"
                type="date"
                defaultValue={policy.effectiveTo ?? ""}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="halfDayAllowed" defaultChecked={policy.halfDayAllowed} />
            Half-day allowed
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="requiresReason" defaultChecked={policy.requiresReason} />
            Requires reason
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="allowNegativeBalance"
              defaultChecked={policy.allowNegativeBalance}
            />
            Allow negative balance
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Minimum notice days" htmlFor={`minNoticeDays-${policy.id}`}>
              <Input
                id={`minNoticeDays-${policy.id}`}
                name="minNoticeDays"
                type="number"
                min={0}
                defaultValue={policy.minNoticeDays}
              />
            </Field>
            <Field label="Maximum duration days" htmlFor={`maxDurationDays-${policy.id}`}>
              <Input
                id={`maxDurationDays-${policy.id}`}
                name="maxDurationDays"
                type="number"
                min={0.5}
                step="0.5"
                defaultValue={policy.maxDurationDays == null ? "" : Number(policy.maxDurationDays)}
              />
            </Field>
            <Field label="Approval levels" htmlFor={`approvalLevels-${policy.id}`}>
              <Select
                id={`approvalLevels-${policy.id}`}
                name="approvalLevels"
                defaultValue={String(policy.approvalLevels)}
              >
                <option value="1">Manager only</option>
                <option value="2">Manager then HR</option>
              </Select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="sandwichPolicy" defaultChecked={policy.sandwichPolicy} />
            Count intervening week offs and holidays
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="probationRestricted"
              defaultChecked={policy.probationRestricted}
            />
            Restrict during probation
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="requiresAttachment"
              defaultChecked={policy.requiresAttachment}
            />
            Require a supporting attachment
          </label>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Saving..." : "Save policy"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function HolidayForm({
  departments,
  offices = [],
}: {
  departments: Array<{ id: string; name: string }>;
  offices?: Array<{ id: string; name: string }>;
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useAdminForm(createHolidayAction, () => setOpen(false));
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Add holiday
      </Button>
      <Dialog
        open={open}
        title="Add holiday"
        description="Add an organization, department, or location holiday."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Holiday name" htmlFor="holiday-name" required>
            <Input id="holiday-name" name="name" required />
          </Field>
          <Field label="Date" htmlFor="holidayDate" required>
            <Input id="holidayDate" name="holidayDate" type="date" required />
          </Field>
          <Field label="Scope" htmlFor="holiday-scope">
            <Select id="holiday-scope" name="scope" defaultValue="ORGANIZATION">
              <option value="ORGANIZATION">Organization</option>
              <option value="DEPARTMENT">Department</option>
              <option value="LOCATION">Location</option>
            </Select>
          </Field>
          <Field label="Department" htmlFor="holiday-department">
            <Select id="holiday-department" name="departmentId" defaultValue="">
              <option value="">No department</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Office" htmlFor="holiday-office">
            <Select id="holiday-office" name="officeId" defaultValue="">
              <option value="">No office</option>
              {offices.map((office) => (
                <option key={office.id} value={office.id}>
                  {office.name}
                </option>
              ))}
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isOptional" />
            Optional holiday
          </label>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Saving..." : "Add holiday"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function HolidayDeleteButton({ holidayId }: { holidayId: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Delete"
      title="Delete this holiday?"
      description="Employees will no longer see this holiday on the leave calendar."
      confirmLabel="Delete holiday"
      destructive
      onConfirm={async () => {
        await deleteHolidayAction(holidayId);
        router.refresh();
      }}
    />
  );
}
