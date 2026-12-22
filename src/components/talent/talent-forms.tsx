"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assessEmployeeSkillAction,
  addSuccessionCandidateAction,
  completeDevelopmentItemAction,
  createCareerPathAction,
  createCriticalRoleAction,
  createDevelopmentItemAction,
  createDevelopmentPlanAction,
  createSkillAction,
} from "@/actions/talent/development";
import {
  completeObjectiveAction,
  createGoalCheckinAction,
  createGoalCommentAction,
  createKeyResultAction,
  createObjectiveAction,
  reviewObjectiveAction,
  updateKeyResultProgressAction,
} from "@/actions/talent/goals";
import {
  createCourseAction,
  createLearningPathAction,
  createTrainingSessionAction,
  enrollCourseAction,
  updateEnrollmentProgressAction,
} from "@/actions/talent/learning";
import {
  assignReviewerAction,
  closePerformanceCycleAction,
  createPerformanceCycleAction,
  createReviewQuestionAction,
  createReviewTemplateAction,
  openPerformanceCycleAction,
  saveReviewResponsesAction,
  submitReviewStageAction,
} from "@/actions/talent/performance";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import {
  COURSE_DELIVERIES,
  CRITICAL_ROLE_RISKS,
  OBJECTIVE_LEVELS,
  OBJECTIVE_PERIODS,
  OBJECTIVE_VISIBILITIES,
  PERFORMANCE_CYCLE_KINDS,
  REVIEW_QUESTION_KINDS,
  REVIEWER_KINDS,
  SUCCESSION_READINESS,
  talentStatusLabel,
} from "@/lib/talent-constants";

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

function ActionButton({
  label,
  pendingLabel,
  action,
}: {
  label: string;
  pendingLabel: string;
  action: () => Promise<{ success: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await action();
            if (!result.success) {
              setError(result.error ?? "Unable to save.");
              return;
            }
            router.refresh();
          });
        }}
      >
        {pending ? pendingLabel : label}
      </Button>
      <FormError message={error} />
    </div>
  );
}

export function TemplateCreateForm() {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createReviewTemplateAction, () =>
    setOpen(false),
  );
  return (
    <>
      <Button onClick={() => setOpen(true)}>New template</Button>
      <Dialog open={open} title="New review template" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Name" htmlFor="template-name" required>
            <Input id="template-name" name="name" required />
          </Field>
          <Field label="Description" htmlFor="template-description">
            <Textarea id="template-description" name="description" />
          </Field>
          <Field label="Rating scale" htmlFor="template-scale">
            <Input id="template-scale" name="ratingScaleMax" type="number" defaultValue={5} min={3} max={10} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="includeSelf" defaultChecked /> Self review
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="includeManager" defaultChecked /> Manager review
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="includePeer" defaultChecked /> Peer review
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="includeUpward" /> Upward review
          </label>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Create template"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function QuestionCreateForm({ templateId }: { templateId: string }) {
  const { pending, error, onSubmit } = useActionForm(createReviewQuestionAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-4">
      <input type="hidden" name="templateId" value={templateId} />
      <Field label="Question" htmlFor={`prompt-${templateId}`} required>
        <Input id={`prompt-${templateId}`} name="prompt" required />
      </Field>
      <Field label="Type" htmlFor={`kind-${templateId}`}>
        <Select id={`kind-${templateId}`} name="kind" defaultValue="RATING">
          {REVIEW_QUESTION_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {talentStatusLabel(kind)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Order" htmlFor={`order-${templateId}`}>
        <Input id={`order-${templateId}`} name="sortOrder" type="number" defaultValue={1} />
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add question"}
        </Button>
      </div>
      <div className="sm:col-span-4">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function CycleCreateForm({ templates }: { templates: Option[] }) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createPerformanceCycleAction, () =>
    setOpen(false),
  );
  return (
    <>
      <Button onClick={() => setOpen(true)}>New cycle</Button>
      <Dialog open={open} title="New performance cycle" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Name" htmlFor="cycle-name" required>
            <Input id="cycle-name" name="name" required />
          </Field>
          <Field label="Cadence" htmlFor="cycle-kind">
            <Select id="cycle-kind" name="kind" defaultValue="ANNUAL">
              {PERFORMANCE_CYCLE_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {talentStatusLabel(kind)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Template" htmlFor="cycle-template" required>
            <Select id="cycle-template" name="templateId" required>
              <option value="">Select template</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Start date" htmlFor="cycle-start" required>
            <Input id="cycle-start" name="startDate" type="date" required />
          </Field>
          <Field label="End date" htmlFor="cycle-end" required>
            <Input id="cycle-end" name="endDate" type="date" required />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Create cycle"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function CycleStatusActions({
  cycleId,
  status,
}: {
  cycleId: string;
  status: string;
}) {
  if (status === "DRAFT") {
    return (
      <ActionButton
        label="Open cycle"
        pendingLabel="Opening…"
        action={() => openPerformanceCycleAction(cycleId)}
      />
    );
  }
  if (status === "OPEN") {
    return (
      <ActionButton
        label="Close cycle"
        pendingLabel="Closing…"
        action={() => closePerformanceCycleAction(cycleId)}
      />
    );
  }
  return null;
}

export function ReviewerAssignForm({
  reviewId,
  employees,
}: {
  reviewId: string;
  employees: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(assignReviewerAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
      <input type="hidden" name="reviewId" value={reviewId} />
      <Field label="Reviewer" htmlFor="reviewer-id" required>
        <Select id="reviewer-id" name="reviewerEmployeeId" required>
          <option value="">Select employee</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Kind" htmlFor="reviewer-kind">
        <Select id="reviewer-kind" name="kind" defaultValue="PEER">
          {REVIEWER_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {talentStatusLabel(kind)}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Assign reviewer"}
        </Button>
      </div>
      <div className="sm:col-span-3">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function ReviewStageForm({
  reviewId,
  status,
  questions,
  canFinalize,
}: {
  reviewId: string;
  status: string;
  questions: { id: string; prompt: string; kind: string }[];
  canFinalize: boolean;
}) {
  const answers = useActionForm(saveReviewResponsesAction);
  const submit = useActionForm(submitReviewStageAction);
  return (
    <div className="space-y-6">
      <form onSubmit={answers.onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <input type="hidden" name="reviewId" value={reviewId} />
        {questions.map((question) => (
          <div key={question.id} className="space-y-2">
            <p className="text-sm font-medium">{question.prompt}</p>
            {question.kind !== "TEXT" ? (
              <Field label="Rating" htmlFor={`rating-${question.id}`}>
                <Input id={`rating-${question.id}`} name={`rating-${question.id}`} type="number" min={1} max={10} />
              </Field>
            ) : null}
            <Field label="Comment" htmlFor={`comment-${question.id}`}>
              <Textarea id={`comment-${question.id}`} name={`comment-${question.id}`} />
            </Field>
          </div>
        ))}
        <FormError message={answers.error} />
        <Button type="submit" disabled={answers.pending}>
          {answers.pending ? "Saving…" : "Save answers"}
        </Button>
      </form>
      <form onSubmit={submit.onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <input type="hidden" name="reviewId" value={reviewId} />
        {status === "SELF_REVIEW" ? (
          <>
            <Field label="Achievements" htmlFor="achievements">
              <Textarea id="achievements" name="achievements" />
            </Field>
            <Field label="Employee comments" htmlFor="employeeComments">
              <Textarea id="employeeComments" name="employeeComments" />
            </Field>
          </>
        ) : null}
        {status === "MANAGER_REVIEW" || status === "HR_REVIEW" ? (
          <>
            <Field label="Strengths" htmlFor="strengths">
              <Textarea id="strengths" name="strengths" />
            </Field>
            <Field label="Improvements" htmlFor="improvements">
              <Textarea id="improvements" name="improvements" />
            </Field>
            <Field label="Development" htmlFor="developmentNotes">
              <Textarea id="developmentNotes" name="developmentNotes" />
            </Field>
            <Field label="Manager feedback" htmlFor="managerFeedback">
              <Textarea id="managerFeedback" name="managerFeedback" />
            </Field>
            <Field label="Overall rating" htmlFor="overallRating">
              <Input id="overallRating" name="overallRating" type="number" min={1} max={10} />
            </Field>
          </>
        ) : null}
        {status === "HR_REVIEW" && canFinalize ? (
          <Field label="HR notes" htmlFor="hrNotes">
            <Textarea id="hrNotes" name="hrNotes" />
          </Field>
        ) : null}
        <FormError message={submit.error} />
        <Button type="submit" disabled={submit.pending}>
          {submit.pending ? "Submitting…" : status === "HR_REVIEW" ? "Finalize review" : "Submit stage"}
        </Button>
      </form>
    </div>
  );
}

export function ObjectiveCreateForm({
  employees,
  departments,
  parents,
  allowOrgLevels,
  defaultOwnerId,
}: {
  employees: Option[];
  departments: Option[];
  parents: Option[];
  allowOrgLevels: boolean;
  defaultOwnerId?: string;
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createObjectiveAction, () => setOpen(false));
  const year = new Date().getFullYear();
  return (
    <>
      <Button onClick={() => setOpen(true)}>New goal</Button>
      <Dialog open={open} title="New objective" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Title" htmlFor="goal-title" required>
            <Input id="goal-title" name="title" required />
          </Field>
          <Field label="Description" htmlFor="goal-description">
            <Textarea id="goal-description" name="description" />
          </Field>
          <Field label="Level" htmlFor="goal-level">
            <Select id="goal-level" name="level" defaultValue={allowOrgLevels ? "COMPANY" : "INDIVIDUAL"}>
              {(allowOrgLevels ? OBJECTIVE_LEVELS : (["INDIVIDUAL"] as const)).map((level) => (
                <option key={level} value={level}>
                  {talentStatusLabel(level)}
                </option>
              ))}
            </Select>
          </Field>
          {allowOrgLevels ? (
            <>
              <Field label="Owner" htmlFor="goal-owner">
                <Select id="goal-owner" name="ownerEmployeeId" defaultValue={defaultOwnerId ?? ""}>
                  <option value="">Unassigned</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Department" htmlFor="goal-department">
                <Select id="goal-department" name="departmentId">
                  <option value="">None</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </>
          ) : (
            <input type="hidden" name="ownerEmployeeId" value={defaultOwnerId ?? ""} />
          )}
          <Field label="Aligns to" htmlFor="goal-parent">
            <Select id="goal-parent" name="parentId">
              <option value="">None</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {parent.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Period" htmlFor="goal-period">
            <Select id="goal-period" name="periodKind" defaultValue="QUARTERLY">
              {OBJECTIVE_PERIODS.map((period) => (
                <option key={period} value={period}>
                  {talentStatusLabel(period)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Year" htmlFor="goal-year">
            <Input id="goal-year" name="year" type="number" defaultValue={year} />
          </Field>
          <Field label="Quarter" htmlFor="goal-quarter">
            <Input id="goal-quarter" name="quarter" type="number" min={1} max={4} />
          </Field>
          <Field label="Visibility" htmlFor="goal-visibility">
            <Select id="goal-visibility" name="visibility" defaultValue="ORGANIZATION">
              {OBJECTIVE_VISIBILITIES.map((visibility) => (
                <option key={visibility} value={visibility}>
                  {talentStatusLabel(visibility)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Due date" htmlFor="goal-due">
            <Input id="goal-due" name="dueDate" type="date" />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Create goal"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function GoalReviewActions({ objectiveId }: { objectiveId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton
        label="Approve"
        pendingLabel="Approving…"
        action={() => reviewObjectiveAction(objectiveId, "ACTIVE")}
      />
      <ActionButton
        label="Reject"
        pendingLabel="Rejecting…"
        action={() => reviewObjectiveAction(objectiveId, "CANCELLED")}
      />
    </div>
  );
}

export function GoalCompleteButton({ objectiveId }: { objectiveId: string }) {
  return (
    <ActionButton
      label="Mark complete"
      pendingLabel="Saving…"
      action={() => completeObjectiveAction(objectiveId)}
    />
  );
}

export function KeyResultCreateForm({ objectiveId }: { objectiveId: string }) {
  const { pending, error, onSubmit } = useActionForm(createKeyResultAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-4">
      <input type="hidden" name="objectiveId" value={objectiveId} />
      <Field label="Key result" htmlFor="kr-title" required>
        <Input id="kr-title" name="title" required />
      </Field>
      <Field label="Target" htmlFor="kr-target" required>
        <Input id="kr-target" name="targetValue" required />
      </Field>
      <Field label="Unit" htmlFor="kr-unit">
        <Input id="kr-unit" name="unit" defaultValue="%" />
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add key result"}
        </Button>
      </div>
      <div className="sm:col-span-4">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function KeyResultProgressForm({ keyResultId }: { keyResultId: string }) {
  const { pending, error, onSubmit } = useActionForm(updateKeyResultProgressAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="keyResultId" value={keyResultId} />
      <Field label="Current" htmlFor={`kr-current-${keyResultId}`}>
        <Input id={`kr-current-${keyResultId}`} name="currentValue" required />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Update"}
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function GoalCheckinForm({ objectiveId }: { objectiveId: string }) {
  const { pending, error, onSubmit } = useActionForm(createGoalCheckinAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
      <input type="hidden" name="objectiveId" value={objectiveId} />
      <Field label="Progress %" htmlFor="checkin-progress">
        <Input id="checkin-progress" name="progress" type="number" min={0} max={100} required />
      </Field>
      <Field label="Confidence" htmlFor="checkin-confidence">
        <Input id="checkin-confidence" name="confidence" type="number" min={0} max={100} defaultValue={50} />
      </Field>
      <Field label="Note" htmlFor="checkin-comment">
        <Input id="checkin-comment" name="comment" />
      </Field>
      <div className="sm:col-span-3">
        <FormError message={error} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save check-in"}
        </Button>
      </div>
    </form>
  );
}

export function GoalCommentForm({ objectiveId }: { objectiveId: string }) {
  const { pending, error, onSubmit } = useActionForm(createGoalCommentAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="objectiveId" value={objectiveId} />
      <Field label="Comment" htmlFor="goal-comment" required>
        <Textarea id="goal-comment" name="body" required />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add comment"}
      </Button>
    </form>
  );
}

export function CourseCreateForm({ categories }: { categories: Option[] }) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createCourseAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>New course</Button>
      <Dialog open={open} title="New course" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Title" htmlFor="course-title" required>
            <Input id="course-title" name="title" required />
          </Field>
          <Field label="Description" htmlFor="course-description">
            <Textarea id="course-description" name="description" />
          </Field>
          <Field label="Category" htmlFor="course-category">
            <Select id="course-category" name="categoryId">
              <option value="">None</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Instructor" htmlFor="course-instructor">
            <Input id="course-instructor" name="instructorName" />
          </Field>
          <Field label="Delivery" htmlFor="course-delivery">
            <Select id="course-delivery" name="delivery" defaultValue="ONLINE">
              {COURSE_DELIVERIES.map((delivery) => (
                <option key={delivery} value={delivery}>
                  {talentStatusLabel(delivery)}
                </option>
              ))}
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="mandatory" /> Mandatory
          </label>
          <Field label="External link" htmlFor="course-url">
            <Input id="course-url" name="externalUrl" />
          </Field>
          <Field label="Duration hours" htmlFor="course-hours">
            <Input id="course-hours" name="durationHours" />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Create course"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function EnrollCourseForm({
  courseId,
  employees,
  canAssign,
}: {
  courseId: string;
  employees: Option[];
  canAssign: boolean;
}) {
  const { pending, error, onSubmit } = useActionForm(enrollCourseAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="courseId" value={courseId} />
      {canAssign ? (
        <Field label="Employee" htmlFor="enroll-employee">
          <Select id="enroll-employee" name="employeeId">
            <option value="">Myself</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.label}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : canAssign ? "Enroll" : "Enroll myself"}
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function EnrollmentProgressForm({ enrollmentId }: { enrollmentId: string }) {
  const { pending, error, onSubmit } = useActionForm(updateEnrollmentProgressAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <Field label="Progress %" htmlFor={`enroll-progress-${enrollmentId}`}>
        <Input id={`enroll-progress-${enrollmentId}`} name="progress" type="number" min={0} max={100} required />
      </Field>
      <Field label="Score" htmlFor={`enroll-score-${enrollmentId}`}>
        <Input id={`enroll-score-${enrollmentId}`} name="score" type="number" min={0} max={100} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Update"}
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function LearningPathCreateForm({ courses }: { courses: Option[] }) {
  const { pending, error, onSubmit } = useActionForm(createLearningPathAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
      <Field label="Path name" htmlFor="path-name" required>
        <Input id="path-name" name="name" required />
      </Field>
      <Field label="First course" htmlFor="path-course">
        <Select id="path-course" name="courseId">
          <option value="">None</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Create path"}
        </Button>
      </div>
      <div className="sm:col-span-3">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function TrainingSessionForm({ courseId }: { courseId: string }) {
  const { pending, error, onSubmit } = useActionForm(createTrainingSessionAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
      <input type="hidden" name="courseId" value={courseId} />
      <Field label="Session title" htmlFor="session-title" required>
        <Input id="session-title" name="title" required />
      </Field>
      <Field label="Location" htmlFor="session-location">
        <Input id="session-location" name="location" />
      </Field>
      <Field label="Starts" htmlFor="session-start" required>
        <Input id="session-start" name="startsAt" type="datetime-local" required />
      </Field>
      <Field label="Ends" htmlFor="session-end" required>
        <Input id="session-end" name="endsAt" type="datetime-local" required />
      </Field>
      <div className="sm:col-span-2">
        <FormError message={error} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Schedule session"}
        </Button>
      </div>
    </form>
  );
}

export function SkillCreateForm() {
  const { pending, error, onSubmit } = useActionForm(createSkillAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
      <Field label="Skill" htmlFor="skill-name" required>
        <Input id="skill-name" name="name" required />
      </Field>
      <Field label="Category" htmlFor="skill-category" required>
        <Input id="skill-category" name="category" required />
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add skill"}
        </Button>
      </div>
      <div className="sm:col-span-3">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function SkillAssessForm({
  skills,
  employeeId,
  employees,
}: {
  skills: Option[];
  employeeId?: string;
  employees?: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(assessEmployeeSkillAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
      {employeeId ? <input type="hidden" name="employeeId" value={employeeId} /> : null}
      {employees ? (
        <Field label="Employee" htmlFor="assess-employee" required>
          <Select id="assess-employee" name="employeeId" required>
            <option value="">Select employee</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.label}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <Field label="Skill" htmlFor="assess-skill" required>
        <Select id="assess-skill" name="skillId" required>
          <option value="">Select skill</option>
          {skills.map((skill) => (
            <option key={skill.id} value={skill.id}>
              {skill.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Level" htmlFor="assess-level">
        <Select id="assess-level" name="level" defaultValue="3">
          {[1, 2, 3, 4, 5].map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save assessment"}
        </Button>
      </div>
      <div className="sm:col-span-3">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function CareerPathCreateForm({ designations }: { designations: Option[] }) {
  const { pending, error, onSubmit } = useActionForm(createCareerPathAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
      <Field label="Path name" htmlFor="career-name" required>
        <Input id="career-name" name="name" required />
      </Field>
      <Field label="From designation" htmlFor="career-from">
        <Select id="career-from" name="fromDesignationId">
          <option value="">None</option>
          {designations.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="To designation" htmlFor="career-to">
        <Select id="career-to" name="toDesignationId">
          <option value="">None</option>
          {designations.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Description" htmlFor="career-description">
        <Input id="career-description" name="description" />
      </Field>
      <div className="sm:col-span-2">
        <FormError message={error} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Create path"}
        </Button>
      </div>
    </form>
  );
}

export function DevelopmentPlanCreateForm({
  employees,
  defaultEmployeeId,
}: {
  employees: Option[];
  defaultEmployeeId?: string;
}) {
  const { pending, error, onSubmit } = useActionForm(createDevelopmentPlanAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
      <Field label="Employee" htmlFor="plan-employee" required>
        <Select id="plan-employee" name="employeeId" defaultValue={defaultEmployeeId} required>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Plan title" htmlFor="plan-title" required>
        <Input id="plan-title" name="title" required />
      </Field>
      <Field label="Target date" htmlFor="plan-date">
        <Input id="plan-date" name="targetDate" type="date" />
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Create plan"}
        </Button>
      </div>
      <div className="sm:col-span-2">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function DevelopmentItemCreateForm({
  planId,
  skills,
  courses,
}: {
  planId: string;
  skills: Option[];
  courses: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(createDevelopmentItemAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
      <input type="hidden" name="planId" value={planId} />
      <Field label="Item" htmlFor={`item-title-${planId}`} required>
        <Input id={`item-title-${planId}`} name="title" required />
      </Field>
      <Field label="Skill" htmlFor={`item-skill-${planId}`}>
        <Select id={`item-skill-${planId}`} name="skillId">
          <option value="">None</option>
          {skills.map((skill) => (
            <option key={skill.id} value={skill.id}>
              {skill.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Course" htmlFor={`item-course-${planId}`}>
        <Select id={`item-course-${planId}`} name="courseId">
          <option value="">None</option>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="sm:col-span-3">
        <FormError message={error} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add item"}
        </Button>
      </div>
    </form>
  );
}

export function DevelopmentItemDoneButton({ itemId }: { itemId: string }) {
  return (
    <ActionButton
      label="Mark done"
      pendingLabel="Saving…"
      action={() => completeDevelopmentItemAction(itemId)}
    />
  );
}

export function CriticalRoleCreateForm({
  departments,
  designations,
  employees,
}: {
  departments: Option[];
  designations: Option[];
  employees: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(createCriticalRoleAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
      <Field label="Role title" htmlFor="role-title" required>
        <Input id="role-title" name="title" required />
      </Field>
      <Field label="Risk" htmlFor="role-risk">
        <Select id="role-risk" name="riskLevel" defaultValue="MEDIUM">
          {CRITICAL_ROLE_RISKS.map((risk) => (
            <option key={risk} value={risk}>
              {talentStatusLabel(risk)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Department" htmlFor="role-department">
        <Select id="role-department" name="departmentId">
          <option value="">None</option>
          {departments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Designation" htmlFor="role-designation">
        <Select id="role-designation" name="designationId">
          <option value="">None</option>
          {designations.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Incumbent" htmlFor="role-incumbent">
        <Select id="role-incumbent" name="incumbentEmployeeId">
          <option value="">None</option>
          {employees.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Notes" htmlFor="role-notes">
        <Input id="role-notes" name="notes" />
      </Field>
      <div className="sm:col-span-2">
        <FormError message={error} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add critical role"}
        </Button>
      </div>
    </form>
  );
}

export function SuccessionCandidateForm({
  roleId,
  employees,
}: {
  roleId: string;
  employees: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(addSuccessionCandidateAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="roleId" value={roleId} />
      <Field label="Successor" htmlFor={`successor-${roleId}`} required>
        <Select id={`successor-${roleId}`} name="employeeId" required>
          <option value="">Select employee</option>
          {employees.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Readiness" htmlFor={`readiness-${roleId}`}>
        <Select id={`readiness-${roleId}`} name="readiness" defaultValue="READY_1_YEAR">
          {SUCCESSION_READINESS.map((item) => (
            <option key={item} value={item}>
              {talentStatusLabel(item)}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add successor"}
        </Button>
      </div>
      <div className="sm:col-span-3">
        <FormError message={error} />
      </div>
    </form>
  );
}
