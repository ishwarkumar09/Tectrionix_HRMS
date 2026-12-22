"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assignCompensationAction,
  createCompensationComponentAction,
  createCompensationStructureAction,
} from "@/actions/payroll/compensation";
import {
  createBenefitPlanAction,
  endBenefitEnrollmentAction,
  enrollBenefitAction,
} from "@/actions/payroll/benefits";
import { createStatutoryRuleAction } from "@/actions/payroll/statutory";
import {
  approvePayrollPeriodAction,
  createPayrollPeriodAction,
  lockPayrollPeriodAction,
  previewPayrollPeriodAction,
  reversePayrollPeriodAction,
  submitPayrollPeriodAction,
} from "@/actions/payroll/periods";
import {
  reviewExpenseClaimAction,
  reviewTravelRequestAction,
  submitExpenseClaimAction,
  submitTravelRequestAction,
} from "@/actions/payroll/expenses";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import {
  COMPENSATION_CALC_TYPES,
  COMPENSATION_COMPONENT_KINDS,
  STATUTORY_METHODS,
  payrollStatusLabel,
} from "@/lib/payroll-constants";

type Option = { id: string; label: string };

function useActionForm(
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

export function StructureCreateForm() {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createCompensationStructureAction, () =>
    setOpen(false),
  );
  return (
    <>
      <Button onClick={() => setOpen(true)}>New structure</Button>
      <Dialog open={open} title="New compensation structure" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Name" htmlFor="structure-name" required>
            <Input id="structure-name" name="name" required />
          </Field>
          <Field label="Description" htmlFor="structure-desc">
            <Textarea id="structure-desc" name="description" />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            Save structure
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function ComponentCreateForm({ structureId }: { structureId: string }) {
  const { pending, error, onSubmit } = useActionForm(createCompensationComponentAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="structureId" value={structureId} />
      <p className="text-sm font-medium">Add component</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Code" htmlFor="comp-code" required>
          <Input id="comp-code" name="code" required />
        </Field>
        <Field label="Name" htmlFor="comp-name" required>
          <Input id="comp-name" name="name" required />
        </Field>
        <Field label="Kind" htmlFor="comp-kind" required>
          <Select id="comp-kind" name="kind" defaultValue="EARNING">
            {COMPENSATION_COMPONENT_KINDS.map((value) => (
              <option key={value} value={value}>
                {payrollStatusLabel(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Calculation" htmlFor="comp-calc" required>
          <Select id="comp-calc" name="calcType" defaultValue="FIXED">
            {COMPENSATION_CALC_TYPES.map((value) => (
              <option key={value} value={value}>
                {payrollStatusLabel(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Amount" htmlFor="comp-amount">
          <Input id="comp-amount" name="amount" inputMode="decimal" />
        </Field>
        <Field label="Percent" htmlFor="comp-percent">
          <Input id="comp-percent" name="percent" inputMode="decimal" />
        </Field>
        <Field label="Base component" htmlFor="comp-base">
          <Input id="comp-base" name="baseComponentCode" placeholder="BASIC or GROSS" />
        </Field>
        <Field label="Sort order" htmlFor="comp-sort">
          <Input id="comp-sort" name="sortOrder" type="number" defaultValue={1} />
        </Field>
      </div>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Add component
      </Button>
    </form>
  );
}

export function CompensationAssignForm({
  employees,
  structures,
  today,
}: {
  employees: Option[];
  structures: Option[];
  today: string;
}) {
  const { pending, error, onSubmit } = useActionForm(assignCompensationAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-medium">Assign compensation</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Employee" htmlFor="pay-emp" required>
          <Select id="pay-emp" name="employeeId" required defaultValue="">
            <option value="">Select employee</option>
            {employees.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Structure" htmlFor="pay-structure" required>
          <Select id="pay-structure" name="structureId" required defaultValue="">
            <option value="">Select structure</option>
            {structures.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Annual CTC" htmlFor="pay-ctc" required>
          <Input id="pay-ctc" name="annualCtc" inputMode="decimal" required />
        </Field>
        <Field label="Monthly gross" htmlFor="pay-gross" required>
          <Input id="pay-gross" name="monthlyGross" inputMode="decimal" required />
        </Field>
        <Field label="Effective from" htmlFor="pay-from" required>
          <Input id="pay-from" name="effectiveFrom" type="date" defaultValue={today} required />
        </Field>
      </div>
      <Field label="Notes" htmlFor="pay-notes">
        <Textarea id="pay-notes" name="notes" />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Save compensation
      </Button>
    </form>
  );
}

export function BenefitPlanCreateForm() {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createBenefitPlanAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>New plan</Button>
      <Dialog open={open} title="New benefit plan" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Name" htmlFor="benefit-name" required>
            <Input id="benefit-name" name="name" required />
          </Field>
          <Field label="Description" htmlFor="benefit-desc">
            <Textarea id="benefit-desc" name="description" />
          </Field>
          <Field label="Employee contribution" htmlFor="benefit-ee" required>
            <Input id="benefit-ee" name="employeeContribution" defaultValue="0.00" required />
          </Field>
          <Field label="Employer contribution" htmlFor="benefit-er" required>
            <Input id="benefit-er" name="employerContribution" defaultValue="0.00" required />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            Save plan
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function BenefitEnrollForm({
  employees,
  plans,
  today,
}: {
  employees: Option[];
  plans: Option[];
  today: string;
}) {
  const { pending, error, onSubmit } = useActionForm(enrollBenefitAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-medium">Enroll employee</p>
      <Field label="Employee" htmlFor="enroll-emp" required>
        <Select id="enroll-emp" name="employeeId" required defaultValue="">
          <option value="">Select employee</option>
          {employees.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Plan" htmlFor="enroll-plan" required>
        <Select id="enroll-plan" name="planId" required defaultValue="">
          <option value="">Select plan</option>
          {plans.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Start date" htmlFor="enroll-start" required>
        <Input id="enroll-start" name="startedOn" type="date" defaultValue={today} required />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Enroll
      </Button>
    </form>
  );
}

export function EndEnrollmentButton({ enrollmentId }: { enrollmentId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={pending}
      onClick={() => {
        const formData = new FormData();
        formData.set("enrollmentId", enrollmentId);
        startTransition(async () => {
          await endBenefitEnrollmentAction(formData);
          router.refresh();
        });
      }}
    >
      End
    </Button>
  );
}

export function StatutoryRuleForm({ today }: { today: string }) {
  const { pending, error, onSubmit } = useActionForm(createStatutoryRuleAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-medium">New statutory rule version</p>
      <p className="text-sm text-muted-foreground">
        Enter the rates and ceilings for this jurisdiction. Payroll uses the saved rule and does not
        apply built-in statutory percentages.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Code" htmlFor="stat-code" required>
          <Input id="stat-code" name="code" required />
        </Field>
        <Field label="Name" htmlFor="stat-name" required>
          <Input id="stat-name" name="name" required />
        </Field>
        <Field label="Jurisdiction" htmlFor="stat-jur" required>
          <Input id="stat-jur" name="jurisdiction" required />
        </Field>
        <Field label="Effective from" htmlFor="stat-from" required>
          <Input id="stat-from" name="effectiveFrom" type="date" defaultValue={today} required />
        </Field>
        <Field label="Method" htmlFor="stat-method" required>
          <Select id="stat-method" name="method" defaultValue="PERCENT_OF_COMPONENT">
            {STATUTORY_METHODS.map((value) => (
              <option key={value} value={value}>
                {payrollStatusLabel(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Component code" htmlFor="stat-comp">
          <Input id="stat-comp" name="componentCode" placeholder="BASIC" />
        </Field>
        <Field label="Employee percent" htmlFor="stat-ee">
          <Input id="stat-ee" name="employeePercent" inputMode="decimal" />
        </Field>
        <Field label="Employer percent" htmlFor="stat-er">
          <Input id="stat-er" name="employerPercent" inputMode="decimal" />
        </Field>
        <Field label="Wage ceiling" htmlFor="stat-ceil">
          <Input id="stat-ceil" name="wageCeiling" inputMode="decimal" />
        </Field>
        <Field label="Fixed amount" htmlFor="stat-fixed">
          <Input id="stat-fixed" name="fixedAmount" inputMode="decimal" />
        </Field>
      </div>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Save rule version
      </Button>
    </form>
  );
}

export function PayrollPeriodCreateForm({ year }: { year: number }) {
  const { pending, error, onSubmit } = useActionForm(createPayrollPeriodAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-medium">Open payroll period</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Year" htmlFor="period-year" required>
          <Input id="period-year" name="year" type="number" defaultValue={year} required />
        </Field>
        <Field label="Month" htmlFor="period-month" required>
          <Input id="period-month" name="month" type="number" min={1} max={12} required />
        </Field>
      </div>
      <Field label="Notes" htmlFor="period-notes">
        <Textarea id="period-notes" name="notes" />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Create period
      </Button>
    </form>
  );
}

export function PayrollPeriodActions({
  periodId,
  status,
}: {
  periodId: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: (formData: FormData) => Promise<{ success: boolean; error?: string }>) {
    const formData = new FormData();
    formData.set("periodId", periodId);
    setError(null);
    startTransition(async () => {
      const result = await action(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to update payroll.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {["DRAFT", "PREVIEW", "REVERSED"].includes(status) ? (
          <Button disabled={pending} onClick={() => run(previewPayrollPeriodAction)}>
            Preview
          </Button>
        ) : null}
        {status === "PREVIEW" ? (
          <Button disabled={pending} variant="secondary" onClick={() => run(submitPayrollPeriodAction)}>
            Submit for approval
          </Button>
        ) : null}
        {status === "PENDING_APPROVAL" ? (
          <Button disabled={pending} onClick={() => run(approvePayrollPeriodAction)}>
            Approve
          </Button>
        ) : null}
        {status === "APPROVED" ? (
          <Button disabled={pending} onClick={() => run(lockPayrollPeriodAction)}>
            Lock and issue payslips
          </Button>
        ) : null}
        {status === "LOCKED" ? (
          <Button disabled={pending} variant="danger" onClick={() => run(reversePayrollPeriodAction)}>
            Reverse
          </Button>
        ) : null}
      </div>
      <FormError message={error} />
    </div>
  );
}

export function ExpenseClaimForm({
  categories,
  today,
}: {
  categories: Option[];
  today: string;
}) {
  const { pending, error, onSubmit } = useActionForm(submitExpenseClaimAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-medium">Submit expense</p>
      <Field label="Title" htmlFor="exp-title" required>
        <Input id="exp-title" name="title" required />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" htmlFor="exp-date" required>
          <Input id="exp-date" name="incurredOn" type="date" defaultValue={today} required />
        </Field>
        <Field label="Category" htmlFor="exp-cat" required>
          <Select id="exp-cat" name="categoryId" required defaultValue="">
            <option value="">Select category</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Amount" htmlFor="exp-amount" required>
          <Input id="exp-amount" name="amount" inputMode="decimal" required />
        </Field>
      </div>
      <Field label="Description" htmlFor="exp-desc" required>
        <Textarea id="exp-desc" name="description" required />
      </Field>
      <Field label="Receipt" htmlFor="exp-receipt" hint="Optional PDF or image, up to 10 MB.">
        <Input id="exp-receipt" name="receipt" type="file" accept=".pdf,image/*" />
      </Field>
      <Field label="Notes" htmlFor="exp-notes">
        <Textarea id="exp-notes" name="notes" />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Submit claim
      </Button>
    </form>
  );
}

export function ExpenseReviewForm({ claimId }: { claimId: string }) {
  const { pending, error, onSubmit } = useActionForm(reviewExpenseClaimAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="claimId" value={claimId} />
      <Select name="decision" defaultValue="APPROVED" aria-label="Expense decision">
        <option value="APPROVED">Approve</option>
        <option value="REJECTED">Reject</option>
      </Select>
      <Input name="reviewNote" placeholder="Note" />
      <Button type="submit" size="sm" disabled={pending}>
        Save
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function TravelRequestForm() {
  const { pending, error, onSubmit } = useActionForm(submitTravelRequestAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-medium">Request travel</p>
      <Field label="Destination" htmlFor="tr-dest" required>
        <Input id="tr-dest" name="destination" required />
      </Field>
      <Field label="Purpose" htmlFor="tr-purpose" required>
        <Textarea id="tr-purpose" name="purpose" required />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Start date" htmlFor="tr-start" required>
          <Input id="tr-start" name="startDate" type="date" required />
        </Field>
        <Field label="End date" htmlFor="tr-end" required>
          <Input id="tr-end" name="endDate" type="date" required />
        </Field>
      </div>
      <Field label="Estimated amount" htmlFor="tr-amount" required>
        <Input id="tr-amount" name="estimatedAmount" inputMode="decimal" required />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Submit request
      </Button>
    </form>
  );
}

export function TravelReviewForm({ requestId }: { requestId: string }) {
  const { pending, error, onSubmit } = useActionForm(reviewTravelRequestAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="requestId" value={requestId} />
      <Select name="decision" defaultValue="APPROVED" aria-label="Travel decision">
        <option value="APPROVED">Approve</option>
        <option value="REJECTED">Reject</option>
      </Select>
      <Input name="reviewNote" placeholder="Note" />
      <Button type="submit" size="sm" disabled={pending}>
        Save
      </Button>
      <FormError message={error} />
    </form>
  );
}
