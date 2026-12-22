"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createPostingAction,
  createRequisitionAction,
  updatePostingStatusAction,
  updateRequisitionStatusAction,
} from "@/actions/hiring/requisitions";
import {
  advanceApplicationStageAction,
  applyCandidateToPostingAction,
  createCandidateAction,
} from "@/actions/hiring/candidates";
import {
  scheduleInterviewAction,
  submitInterviewFeedbackAction,
} from "@/actions/hiring/interviews";
import {
  createOfferAction,
  hireCandidateAction,
  updateOfferStatusAction,
} from "@/actions/hiring/offers";
import { updateOnboardingTaskAction } from "@/actions/hiring/onboarding";
import {
  decideProbationReviewAction,
  submitProbationReviewAction,
} from "@/actions/hiring/probation";
import {
  cancelExitRequestAction,
  completeExitAction,
  reviewExitRequestAction,
  saveExitInterviewAction,
  submitExitRequestAction,
  updateClearanceItemAction,
} from "@/actions/hiring/exits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, FormSuccess, Input, Select, Textarea } from "@/components/ui/field";
import {
  APPLICATION_STAGES,
  INTERVIEW_MODES,
  INTERVIEW_RECOMMENDATIONS,
  OFFER_STATUSES,
  PROBATION_RECOMMENDATIONS,
  hiringStatusLabel,
} from "@/lib/hiring-constants";
import { EMPLOYMENT_TYPES, WORK_LOCATIONS } from "@/lib/hrms-constants";
import { employmentTypeLabel, workLocationLabel } from "@/lib/status-labels";

type Option = { id: string; label: string };

function useActionForm(
  action: (formData: FormData) => Promise<{ success: boolean; error?: string }>,
  onSuccess?: () => void,
  options?: { resetOnSuccess?: boolean },
) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const resetOnSuccess = options?.resetOnSuccess ?? true;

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
      if (resetOnSuccess) {
        form.reset();
      }
      onSuccess?.();
      router.refresh();
    });
  }

  return { pending, error, onSubmit };
}

export function RequisitionCreateForm({
  departments,
  designations,
  managers,
}: {
  departments: Option[];
  designations: Option[];
  managers: Option[];
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createRequisitionAction, () =>
    setOpen(false),
  );
  return (
    <>
      <Button onClick={() => setOpen(true)}>New requisition</Button>
      <Dialog
        open={open}
        title="New requisition"
        description="Request headcount before a posting is published."
        onClose={() => setOpen(false)}
        size="lg"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Title" htmlFor="req-title" required>
            <Input id="req-title" name="title" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department" htmlFor="req-dept">
              <Select id="req-dept" name="departmentId" defaultValue="">
                <option value="">Unassigned</option>
                {departments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Designation" htmlFor="req-desig">
              <Select id="req-desig" name="designationId" defaultValue="">
                <option value="">Unassigned</option>
                {designations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Openings" htmlFor="req-openings" required>
              <Input id="req-openings" name="openings" type="number" min={1} defaultValue={1} required />
            </Field>
            <Field label="Hiring manager" htmlFor="req-manager">
              <Select id="req-manager" name="hiringManagerId" defaultValue="">
                <option value="">Unassigned</option>
                {managers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Employment type" htmlFor="req-type" required>
              <Select id="req-type" name="employmentType" defaultValue="FULL_TIME">
                {EMPLOYMENT_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {employmentTypeLabel(value)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Work location" htmlFor="req-location" required>
              <Select id="req-location" name="workLocation" defaultValue="OFFICE">
                {WORK_LOCATIONS.map((value) => (
                  <option key={value} value={value}>
                    {workLocationLabel(value)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Reason" htmlFor="req-reason">
            <Textarea id="req-reason" name="reason" />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Submit requisition"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function RequisitionStatusForm({
  requisitionId,
  status,
}: {
  requisitionId: string;
  status: string;
}) {
  const { pending, error, onSubmit } = useActionForm(updateRequisitionStatusAction, undefined, {
    resetOnSuccess: false,
  });
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="requisitionId" value={requisitionId} />
      <Field label="Status" htmlFor={`req-status-${requisitionId}`}>
        <Select key={status} id={`req-status-${requisitionId}`} name="status" defaultValue={status}>
          {["PENDING", "APPROVED", "REJECTED", "CLOSED"].map((value) => (
            <option key={value} value={value}>
              {hiringStatusLabel(value)}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" disabled={pending} variant="secondary">
        Update
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function PostingCreateForm({
  requisitions,
}: {
  requisitions: Option[];
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createPostingAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>New posting</Button>
      <Dialog
        open={open}
        title="New posting"
        description="Publish an approved requisition as an opening."
        onClose={() => setOpen(false)}
        size="lg"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Requisition" htmlFor="post-req" required>
            <Select id="post-req" name="requisitionId" required defaultValue="">
              <option value="">Select requisition</option>
              {requisitions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Title" htmlFor="post-title" required>
            <Input id="post-title" name="title" required />
          </Field>
          <Field label="Description" htmlFor="post-desc" required>
            <Textarea id="post-desc" name="description" required />
          </Field>
          <Field label="Closes on" htmlFor="post-closes">
            <Input id="post-closes" name="closesOn" type="date" />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Create posting"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function PostingStatusButtons({ postingId, status }: { postingId: string; status: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function update(next: string) {
    const formData = new FormData();
    formData.set("postingId", postingId);
    formData.set("status", next);
    setError(null);
    startTransition(async () => {
      const result = await updatePostingStatusAction(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to update posting.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "OPEN" ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => update("OPEN")}>
          Open
        </Button>
      ) : (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => update("CLOSED")}>
          Close
        </Button>
      )}
      <FormError message={error} />
    </div>
  );
}

export function CandidateCreateForm({ postings }: { postings: Option[] }) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createCandidateAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>Add candidate</Button>
      <Dialog
        open={open}
        title="Add candidate"
        description="Create a candidate and optionally apply them to an open posting."
        onClose={() => setOpen(false)}
        size="lg"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="cand-first" required>
              <Input id="cand-first" name="firstName" required />
            </Field>
            <Field label="Last name" htmlFor="cand-last" required>
              <Input id="cand-last" name="lastName" required />
            </Field>
            <Field label="Email" htmlFor="cand-email" required>
              <Input id="cand-email" name="email" type="email" required />
            </Field>
            <Field label="Phone" htmlFor="cand-phone">
              <Input id="cand-phone" name="phone" />
            </Field>
          </div>
          <Field label="Source" htmlFor="cand-source">
            <Input id="cand-source" name="source" placeholder="Referral, careers page, agency" />
          </Field>
          <Field label="Posting" htmlFor="cand-posting">
            <Select id="cand-posting" name="postingId" defaultValue="">
              <option value="">No posting yet</option>
              {postings.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Resume" htmlFor="cand-resume" hint="PDF or image, up to 10 MB.">
            <Input id="cand-resume" name="resume" type="file" accept=".pdf,image/*" />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Save candidate"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function ApplyToPostingForm({
  candidateId,
  postings,
}: {
  candidateId: string;
  postings: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(applyCandidateToPostingAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="candidateId" value={candidateId} />
      <Field label="Open posting" htmlFor="apply-posting">
        <Select id="apply-posting" name="postingId" required defaultValue="">
          <option value="">Select posting</option>
          {postings.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" disabled={pending} variant="secondary">
        Apply
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function PipelineStageForm({
  applicationId,
  stage,
}: {
  applicationId: string;
  stage: string;
}) {
  const { pending, error, onSubmit } = useActionForm(advanceApplicationStageAction);
  const nextStages = APPLICATION_STAGES.filter((value) => value !== "HIRED" && value !== stage);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="applicationId" value={applicationId} />
      <Field label="Move to" htmlFor={`stage-${applicationId}`}>
        <Select id={`stage-${applicationId}`} name="stage" defaultValue={nextStages[0]}>
          {nextStages.map((value) => (
            <option key={value} value={value}>
              {hiringStatusLabel(value)}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" disabled={pending} variant="secondary">
        Update stage
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function InterviewScheduleForm({
  applications,
  interviewers,
}: {
  applications: Option[];
  interviewers: Option[];
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(scheduleInterviewAction, () =>
    setOpen(false),
  );
  return (
    <>
      <Button onClick={() => setOpen(true)}>Schedule interview</Button>
      <Dialog
        open={open}
        title="Schedule interview"
        description="Assign an interviewer and time. The candidate moves to Interview."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Application" htmlFor="int-app" required>
            <Select id="int-app" name="applicationId" required defaultValue="">
              <option value="">Select candidate</option>
              {applications.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Interviewer" htmlFor="int-person" required>
            <Select id="int-person" name="interviewerEmployeeId" required defaultValue="">
              <option value="">Select interviewer</option>
              {interviewers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="When" htmlFor="int-when" required>
            <Input id="int-when" name="scheduledAt" type="datetime-local" required />
          </Field>
          <Field label="Mode" htmlFor="int-mode" required>
            <Select id="int-mode" name="mode" defaultValue="VIDEO">
              {INTERVIEW_MODES.map((value) => (
                <option key={value} value={value}>
                  {hiringStatusLabel(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Location or link" htmlFor="int-location">
            <Input id="int-location" name="location" />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Schedule"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function InterviewFeedbackForm({ interviewId }: { interviewId: string }) {
  const { pending, error, onSubmit } = useActionForm(submitInterviewFeedbackAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-border p-3">
      <input type="hidden" name="interviewId" value={interviewId} />
      <Field label="Recommendation" htmlFor={`fb-rec-${interviewId}`} required>
        <Select id={`fb-rec-${interviewId}`} name="recommendation" defaultValue="YES">
          {INTERVIEW_RECOMMENDATIONS.map((value) => (
            <option key={value} value={value}>
              {hiringStatusLabel(value)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Rating" htmlFor={`fb-rating-${interviewId}`} required>
        <Input id={`fb-rating-${interviewId}`} name="rating" type="number" min={1} max={5} defaultValue={3} required />
      </Field>
      <Field label="Comments" htmlFor={`fb-comments-${interviewId}`}>
        <Textarea id={`fb-comments-${interviewId}`} name="comments" />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending} size="sm">
        Submit feedback
      </Button>
    </form>
  );
}

export function OfferCreateForm({ applications }: { applications: Option[] }) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createOfferAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>Create offer</Button>
      <Dialog
        open={open}
        title="Create offer"
        description="Record the offer. Email delivery is not enabled in this phase."
        onClose={() => setOpen(false)}
        size="lg"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Application" htmlFor="offer-app" required>
            <Select id="offer-app" name="applicationId" required defaultValue="">
              <option value="">Select candidate</option>
              {applications.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Job title" htmlFor="offer-title" required>
            <Input id="offer-title" name="jobTitle" required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Joining date" htmlFor="offer-join" required>
              <Input id="offer-join" name="joiningDate" type="date" required />
            </Field>
            <Field label="Probation months" htmlFor="offer-probation" required>
              <Input id="offer-probation" name="probationMonths" type="number" min={0} defaultValue={3} required />
            </Field>
          </div>
          <Field label="Employment type" htmlFor="offer-type" required>
            <Select id="offer-type" name="employmentType" defaultValue="FULL_TIME">
              {EMPLOYMENT_TYPES.map((value) => (
                <option key={value} value={value}>
                  {employmentTypeLabel(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Compensation note" htmlFor="offer-comp">
            <Textarea id="offer-comp" name="compensationNote" />
          </Field>
          <Field label="Offer letter" htmlFor="offer-letter">
            <Input id="offer-letter" name="letter" type="file" accept=".pdf,image/*" />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Save offer"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function OfferStatusForm({ offerId, status }: { offerId: string; status: string }) {
  const { pending, error, onSubmit } = useActionForm(updateOfferStatusAction, undefined, {
    resetOnSuccess: false,
  });
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="offerId" value={offerId} />
      <Select key={status} name="status" defaultValue={status} aria-label="Offer status">
        {OFFER_STATUSES.map((value) => (
          <option key={value} value={value}>
            {hiringStatusLabel(value)}
          </option>
        ))}
      </Select>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        Update
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function HireCandidateForm({
  offerId,
  defaults,
  departments,
  designations,
  managers,
}: {
  offerId: string;
  defaults: {
    workEmail: string;
    joiningDate: string;
    departmentId: string;
    designationId: string;
    managerId: string;
    employmentType: string;
    workLocation: string;
    probationEndDate: string;
  };
  departments: Option[];
  designations: Option[];
  managers: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await hireCandidateAction(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to hire candidate.");
        return;
      }
      setSuccess(
        `Employee ${result.data.employeeCode} created. Temporary password: ${result.data.temporaryPassword}`,
      );
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-border p-4">
      <input type="hidden" name="offerId" value={offerId} />
      <p className="text-sm font-medium">Hire and start onboarding</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Work email" htmlFor={`hire-email-${offerId}`} required>
          <Input id={`hire-email-${offerId}`} name="workEmail" type="email" defaultValue={defaults.workEmail} required />
        </Field>
        <Field label="Joining date" htmlFor={`hire-join-${offerId}`} required>
          <Input id={`hire-join-${offerId}`} name="joiningDate" type="date" defaultValue={defaults.joiningDate} required />
        </Field>
        <Field label="Department" htmlFor={`hire-dept-${offerId}`}>
          <Select id={`hire-dept-${offerId}`} name="departmentId" defaultValue={defaults.departmentId}>
            <option value="">Unassigned</option>
            {departments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Designation" htmlFor={`hire-desig-${offerId}`}>
          <Select id={`hire-desig-${offerId}`} name="designationId" defaultValue={defaults.designationId}>
            <option value="">Unassigned</option>
            {designations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Manager" htmlFor={`hire-mgr-${offerId}`}>
          <Select id={`hire-mgr-${offerId}`} name="managerId" defaultValue={defaults.managerId}>
            <option value="">Unassigned</option>
            {managers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Probation end" htmlFor={`hire-prob-${offerId}`}>
          <Input id={`hire-prob-${offerId}`} name="probationEndDate" type="date" defaultValue={defaults.probationEndDate} />
        </Field>
      </div>
      <input type="hidden" name="employmentType" value={defaults.employmentType} />
      <input type="hidden" name="workLocation" value={defaults.workLocation} />
      <FormError message={error} />
      <FormSuccess message={success} />
      <Button type="submit" disabled={pending}>
        {pending ? "Hiring..." : "Create employee"}
      </Button>
    </form>
  );
}

export function OnboardingTaskButtons({
  taskId,
  status,
}: {
  taskId: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function update(next: string) {
    const formData = new FormData();
    formData.set("taskId", taskId);
    formData.set("status", next);
    setError(null);
    startTransition(async () => {
      const result = await updateOnboardingTaskAction(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to update task.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "PENDING" ? (
        <>
          <Button size="sm" disabled={pending} onClick={() => update("DONE")}>
            Mark done
          </Button>
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => update("SKIPPED")}>
            Skip
          </Button>
        </>
      ) : (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => update("PENDING")}>
          Reopen
        </Button>
      )}
      <FormError message={error} />
    </div>
  );
}

export function ProbationReviewForm({
  employees,
  today,
}: {
  employees: Option[];
  today: string;
}) {
  const { pending, error, onSubmit } = useActionForm(submitProbationReviewAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-medium">Submit probation review</p>
      <Field label="Employee" htmlFor="prob-emp" required>
        <Select id="prob-emp" name="employeeId" required defaultValue="">
          <option value="">Select employee</option>
          {employees.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Review date" htmlFor="prob-date" required>
        <Input id="prob-date" name="reviewDate" type="date" defaultValue={today} required />
      </Field>
      <Field label="Recommendation" htmlFor="prob-rec" required>
        <Select id="prob-rec" name="recommendation" defaultValue="CONFIRM">
          {PROBATION_RECOMMENDATIONS.map((value) => (
            <option key={value} value={value}>
              {hiringStatusLabel(value)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Extend to" htmlFor="prob-extend">
        <Input id="prob-extend" name="extendTo" type="date" />
      </Field>
      <Field label="Notes" htmlFor="prob-notes">
        <Textarea id="prob-notes" name="notes" />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Submit review
      </Button>
    </form>
  );
}

export function ProbationDecisionForm({ reviewId }: { reviewId: string }) {
  const { pending, error, onSubmit } = useActionForm(decideProbationReviewAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="reviewId" value={reviewId} />
      <Select name="decision" defaultValue="APPROVED" aria-label="Decision">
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

export function ExitRequestForm({
  kind,
  employees,
}: {
  kind: "RESIGNATION" | "TERMINATION";
  employees?: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(submitExitRequestAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="kind" value={kind} />
      <p className="text-sm font-medium">
        {kind === "RESIGNATION" ? "Submit resignation" : "Start termination"}
      </p>
      {kind === "TERMINATION" ? (
        <Field label="Employee" htmlFor="exit-emp" required>
          <Select id="exit-emp" name="employeeId" required defaultValue="">
            <option value="">Select employee</option>
            {(employees ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <Field label="Last working day" htmlFor="exit-lwd" required>
        <Input id="exit-lwd" name="lastWorkingDay" type="date" required />
      </Field>
      <Field label="Reason" htmlFor="exit-reason" required>
        <Textarea id="exit-reason" name="reason" required />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Submit
      </Button>
    </form>
  );
}

export function ExitReviewForm({ exitRequestId }: { exitRequestId: string }) {
  const { pending, error, onSubmit } = useActionForm(reviewExitRequestAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="exitRequestId" value={exitRequestId} />
      <Select name="decision" defaultValue="APPROVED" aria-label="Exit decision">
        <option value="APPROVED">Approve</option>
        <option value="REJECTED">Reject</option>
      </Select>
      <Input name="note" placeholder="Note" />
      <Button type="submit" size="sm" disabled={pending}>
        Save review
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function ClearanceItemForm({ itemId, status }: { itemId: string; status: string }) {
  const { pending, error, onSubmit } = useActionForm(updateClearanceItemAction, undefined, {
    resetOnSuccess: false,
  });
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="itemId" value={itemId} />
      <Select name="status" defaultValue={status} aria-label="Clearance status">
        <option value="PENDING">Pending</option>
        <option value="CLEARED">Cleared</option>
        <option value="WAIVED">Waived</option>
      </Select>
      <Input name="notes" placeholder="Note" />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        Update
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function ExitInterviewForm({
  exitRequestId,
  today,
  interview,
}: {
  exitRequestId: string;
  today: string;
  interview?: {
    conductedOn: string;
    wouldRecommend: boolean | null;
    reasonForLeaving: string | null;
    feedback: string | null;
  } | null;
}) {
  const { pending, error, onSubmit } = useActionForm(saveExitInterviewAction, undefined, {
    resetOnSuccess: false,
  });
  const recommendValue =
    interview?.wouldRecommend === true ? "yes" : interview?.wouldRecommend === false ? "no" : "";
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="exitRequestId" value={exitRequestId} />
      <p className="text-sm font-medium">Exit interview</p>
      <Field label="Conducted on" htmlFor="xi-date" required>
        <Input
          id="xi-date"
          name="conductedOn"
          type="date"
          defaultValue={interview?.conductedOn ?? today}
          required
        />
      </Field>
      <Field label="Would recommend" htmlFor="xi-rec">
        <Select id="xi-rec" name="wouldRecommend" defaultValue={recommendValue}>
          <option value="">Not recorded</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </Select>
      </Field>
      <Field label="Reason for leaving" htmlFor="xi-reason">
        <Textarea id="xi-reason" name="reasonForLeaving" defaultValue={interview?.reasonForLeaving ?? ""} />
      </Field>
      <Field label="Feedback" htmlFor="xi-feedback">
        <Textarea id="xi-feedback" name="feedback" defaultValue={interview?.feedback ?? ""} />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Save interview
      </Button>
    </form>
  );
}

export function CompleteExitButton({ exitRequestId }: { exitRequestId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button
        disabled={pending}
        onClick={() => {
          const formData = new FormData();
          formData.set("exitRequestId", exitRequestId);
          setError(null);
          startTransition(async () => {
            const result = await completeExitAction(formData);
            if (!result.success) {
              setError(result.error ?? "Unable to complete exit.");
              return;
            }
            router.refresh();
          });
        }}
      >
        Complete exit
      </Button>
      <FormError message={error} />
    </div>
  );
}

export function CancelExitButton({ exitRequestId }: { exitRequestId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() => {
          const formData = new FormData();
          formData.set("exitRequestId", exitRequestId);
          setError(null);
          startTransition(async () => {
            const result = await cancelExitRequestAction(formData);
            if (!result.success) {
              setError(result.error ?? "Unable to cancel.");
              return;
            }
            router.refresh();
          });
        }}
      >
        Cancel request
      </Button>
      <FormError message={error} />
    </div>
  );
}
