"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addReleaseChecklistAction,
  attachMilestoneIssueAction,
  attachReleaseIssueAction,
  createBugFromFailedTestAction,
  createDecisionAction,
  createInitiativeAction,
  createMilestoneAction,
  createReleaseAction,
  createRiskAction,
  createTestCaseAction,
  createTestRunAction,
  createTestSuiteAction,
  generateReleaseNotesAction,
  linkInitiativeEpicAction,
  toggleReleaseChecklistAction,
  updateReleaseAction,
  updateRiskStatusAction,
  updateTestExecutionAction,
} from "@/actions/delivery/delivery";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import {
  DEPLOYMENT_STATUSES,
  INITIATIVE_STATUSES,
  ISSUE_PRIORITIES,
  MILESTONE_STATUSES,
  RELEASE_STATUSES,
  RISK_STATUSES,
  TEST_EXECUTION_STATUSES,
} from "@/lib/project-constants";

type Option = { id: string; label: string };

function useActionForm(action: (formData: FormData) => Promise<{ success: boolean; error?: string }>) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const result = await action(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to save.");
        return;
      }
      setError(null);
      form.reset();
      router.refresh();
    });
  }

  return { pending, error, onSubmit };
}

export function ReleaseCreateForm({
  projectId,
  members,
}: {
  projectId: string;
  members: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(createReleaseAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-2">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Release name" htmlFor="release-name" required>
        <Input id="release-name" name="name" required />
      </Field>
      <Field label="Version" htmlFor="release-version" required>
        <Input id="release-version" name="version" required placeholder="1.0.0" />
      </Field>
      <Field label="Owner" htmlFor="release-owner">
        <Select id="release-owner" name="ownerId" defaultValue="">
          <option value="">Current user</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Release date" htmlFor="release-date">
        <Input id="release-date" name="releaseDate" type="date" />
      </Field>
      <Field label="Start date" htmlFor="release-start">
        <Input id="release-start" name="startDate" type="date" />
      </Field>
      <Field label="Description" htmlFor="release-description">
        <Textarea id="release-description" name="description" />
      </Field>
      {error ? <p className="text-sm text-danger md:col-span-2">{error}</p> : null}
      <Button type="submit" loading={pending}>
        Create release
      </Button>
    </form>
  );
}

export function ReleaseUpdateForm({
  release,
  members,
}: {
  release: {
    id: string;
    name: string;
    version: string;
    description: string | null;
    ownerId: string | null;
    startDate: string | null;
    releaseDate: string | null;
    status: string;
    notes: string | null;
    deploymentStatus: string;
  };
  members: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await updateReleaseAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setError(null);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-2">
      <input type="hidden" name="releaseId" value={release.id} />
      <Field label="Release name" htmlFor="edit-release-name" required>
        <Input id="edit-release-name" name="name" defaultValue={release.name} required />
      </Field>
      <Field label="Version" htmlFor="edit-release-version" required>
        <Input id="edit-release-version" name="version" defaultValue={release.version} required />
      </Field>
      <Field label="Status" htmlFor="edit-release-status">
        <Select id="edit-release-status" name="status" defaultValue={release.status}>
          {RELEASE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.replaceAll("_", " ")}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Deployment" htmlFor="edit-release-deploy">
        <Select id="edit-release-deploy" name="deploymentStatus" defaultValue={release.deploymentStatus}>
          {DEPLOYMENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.replaceAll("_", " ")}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Owner" htmlFor="edit-release-owner">
        <Select id="edit-release-owner" name="ownerId" defaultValue={release.ownerId ?? ""}>
          <option value="">Unassigned</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Release date" htmlFor="edit-release-date">
        <Input id="edit-release-date" name="releaseDate" type="date" defaultValue={release.releaseDate ?? ""} />
      </Field>
      <Field label="Start date" htmlFor="edit-release-start">
        <Input id="edit-release-start" name="startDate" type="date" defaultValue={release.startDate ?? ""} />
      </Field>
      <Field label="Description" htmlFor="edit-release-description">
        <Textarea id="edit-release-description" name="description" defaultValue={release.description ?? ""} />
      </Field>
      <Field label="Release notes" htmlFor="edit-release-notes">
        <Textarea id="edit-release-notes" name="notes" defaultValue={release.notes ?? ""} />
      </Field>
      {error ? <p className="text-sm text-danger md:col-span-2">{error}</p> : null}
      <Button type="submit" loading={pending}>
        Save release
      </Button>
    </form>
  );
}

export function ReleaseIssueForm({ releaseId, issues }: { releaseId: string; issues: Option[] }) {
  const { pending, error, onSubmit } = useActionForm(attachReleaseIssueAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="releaseId" value={releaseId} />
      <Field label="Work item" htmlFor="release-issue">
        <Select id="release-issue" name="issueId" required defaultValue="">
          <option value="">Select issue</option>
          {issues.map((issue) => (
            <option key={issue.id} value={issue.id}>
              {issue.label}
            </option>
          ))}
        </Select>
      </Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="sm" loading={pending}>
        Add to release
      </Button>
    </form>
  );
}

export function ReleaseChecklistForm({ releaseId }: { releaseId: string }) {
  const { pending, error, onSubmit } = useActionForm(addReleaseChecklistAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="releaseId" value={releaseId} />
      <Field label="Checklist item" htmlFor="release-check">
        <Input id="release-check" name="label" required />
      </Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="sm" loading={pending}>
        Add item
      </Button>
    </form>
  );
}

export function ReleaseChecklistToggle({ itemId, done, label }: { itemId: string; done: boolean; label: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={done}
        disabled={pending}
        onChange={() => {
          startTransition(async () => {
            await toggleReleaseChecklistAction(itemId);
            router.refresh();
          });
        }}
      />
      {label}
    </label>
  );
}

export function GenerateReleaseNotesButton({ releaseId }: { releaseId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      loading={pending}
      onClick={() => {
        startTransition(async () => {
          await generateReleaseNotesAction(releaseId);
          router.refresh();
        });
      }}
    >
      Generate notes from linked work
    </Button>
  );
}

export function MilestoneCreateForm({
  projectId,
  members,
  sprints,
  releases,
}: {
  projectId: string;
  members: Option[];
  sprints: Option[];
  releases: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(createMilestoneAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-2">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Milestone" htmlFor="milestone-name" required>
        <Input id="milestone-name" name="name" required />
      </Field>
      <Field label="Due date" htmlFor="milestone-due">
        <Input id="milestone-due" name="dueDate" type="date" />
      </Field>
      <Field label="Owner" htmlFor="milestone-owner">
        <Select id="milestone-owner" name="ownerId" defaultValue="">
          <option value="">Current user</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Status" htmlFor="milestone-status">
        <Select id="milestone-status" name="status" defaultValue="PLANNED">
          {MILESTONE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.replaceAll("_", " ")}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Sprint" htmlFor="milestone-sprint">
        <Select id="milestone-sprint" name="sprintId" defaultValue="">
          <option value="">None</option>
          {sprints.map((sprint) => (
            <option key={sprint.id} value={sprint.id}>
              {sprint.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Release" htmlFor="milestone-release">
        <Select id="milestone-release" name="releaseId" defaultValue="">
          <option value="">None</option>
          {releases.map((release) => (
            <option key={release.id} value={release.id}>
              {release.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Completion criteria" htmlFor="milestone-criteria">
        <Textarea id="milestone-criteria" name="completionCriteria" />
      </Field>
      {error ? <p className="text-sm text-danger md:col-span-2">{error}</p> : null}
      <Button type="submit" loading={pending}>
        Create milestone
      </Button>
    </form>
  );
}

export function MilestoneIssueForm({ milestoneId, issues }: { milestoneId: string; issues: Option[] }) {
  const { pending, error, onSubmit } = useActionForm(attachMilestoneIssueAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="milestoneId" value={milestoneId} />
      <Field label="Linked work" htmlFor={`milestone-issue-${milestoneId}`}>
        <Select id={`milestone-issue-${milestoneId}`} name="issueId" required defaultValue="">
          <option value="">Select issue</option>
          {issues.map((issue) => (
            <option key={issue.id} value={issue.id}>
              {issue.label}
            </option>
          ))}
        </Select>
      </Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="sm" loading={pending}>
        Link issue
      </Button>
    </form>
  );
}

export function RiskCreateForm({
  projectId,
  members,
  issues,
}: {
  projectId: string;
  members: Option[];
  issues: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(createRiskAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-2">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Risk title" htmlFor="risk-title" required>
        <Input id="risk-title" name="title" required />
      </Field>
      <Field label="Owner" htmlFor="risk-owner">
        <Select id="risk-owner" name="ownerId" defaultValue="">
          <option value="">Current user</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Probability (1-5)" htmlFor="risk-probability">
        <Input id="risk-probability" name="probability" type="number" min={1} max={5} defaultValue={3} />
      </Field>
      <Field label="Impact (1-5)" htmlFor="risk-impact">
        <Input id="risk-impact" name="impact" type="number" min={1} max={5} defaultValue={3} />
      </Field>
      <Field label="Linked issue" htmlFor="risk-issue">
        <Select id="risk-issue" name="linkedIssueId" defaultValue="">
          <option value="">None</option>
          {issues.map((issue) => (
            <option key={issue.id} value={issue.id}>
              {issue.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Due date" htmlFor="risk-due">
        <Input id="risk-due" name="dueDate" type="date" />
      </Field>
      <Field label="Mitigation plan" htmlFor="risk-mitigation">
        <Textarea id="risk-mitigation" name="mitigationPlan" />
      </Field>
      <Field label="Description" htmlFor="risk-description">
        <Textarea id="risk-description" name="description" />
      </Field>
      {error ? <p className="text-sm text-danger md:col-span-2">{error}</p> : null}
      <Button type="submit" loading={pending}>
        Add risk
      </Button>
    </form>
  );
}

export function RiskStatusForm({ riskId, status }: { riskId: string; status: string }) {
  const { pending, error, onSubmit } = useActionForm(updateRiskStatusAction);
  return (
    <form onSubmit={onSubmit} className="flex items-end gap-2">
      <input type="hidden" name="riskId" value={riskId} />
      <Select name="status" defaultValue={status} aria-label="Risk status">
        {RISK_STATUSES.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </Select>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="sm" variant="secondary" loading={pending}>
        Update
      </Button>
    </form>
  );
}

export function DecisionCreateForm({
  projectId,
  members,
  issues,
}: {
  projectId: string;
  members: Option[];
  issues: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(createDecisionAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-2">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Decision" htmlFor="decision-title" required>
        <Input id="decision-title" name="title" required />
      </Field>
      <Field label="Owner" htmlFor="decision-owner">
        <Select id="decision-owner" name="ownerId" defaultValue="">
          <option value="">Current user</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Decision date" htmlFor="decision-date">
        <Input id="decision-date" name="decisionDate" type="date" />
      </Field>
      <Field label="Related issue" htmlFor="decision-issue">
        <Select id="decision-issue" name="relatedIssueId" defaultValue="">
          <option value="">None</option>
          {issues.map((issue) => (
            <option key={issue.id} value={issue.id}>
              {issue.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Context" htmlFor="decision-context">
        <Textarea id="decision-context" name="context" />
      </Field>
      <Field label="Options considered" htmlFor="decision-options">
        <Textarea id="decision-options" name="optionsConsidered" />
      </Field>
      <Field label="Selected decision" htmlFor="decision-selected">
        <Textarea id="decision-selected" name="selectedDecision" />
      </Field>
      {error ? <p className="text-sm text-danger md:col-span-2">{error}</p> : null}
      <Button type="submit" loading={pending}>
        Record decision
      </Button>
    </form>
  );
}

export function TestSuiteForm({ projectId }: { projectId: string }) {
  const { pending, error, onSubmit } = useActionForm(createTestSuiteAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Suite name" htmlFor="suite-name" required>
        <Input id="suite-name" name="name" required />
      </Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="sm" loading={pending}>
        Create suite
      </Button>
    </form>
  );
}

export function TestCaseForm({
  projectId,
  suites,
  issues,
}: {
  projectId: string;
  suites: Option[];
  issues: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(createTestCaseAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-2">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Title" htmlFor="case-title" required>
        <Input id="case-title" name="title" required />
      </Field>
      <Field label="Suite" htmlFor="case-suite">
        <Select id="case-suite" name="suiteId" defaultValue="">
          <option value="">None</option>
          {suites.map((suite) => (
            <option key={suite.id} value={suite.id}>
              {suite.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Priority" htmlFor="case-priority">
        <Select id="case-priority" name="priority" defaultValue="MEDIUM">
          {ISSUE_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Linked requirement" htmlFor="case-issue">
        <Select id="case-issue" name="linkedIssueId" defaultValue="">
          <option value="">None</option>
          {issues.map((issue) => (
            <option key={issue.id} value={issue.id}>
              {issue.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Preconditions" htmlFor="case-pre">
        <Textarea id="case-pre" name="preconditions" />
      </Field>
      <Field label="Steps" htmlFor="case-steps">
        <Textarea id="case-steps" name="steps" />
      </Field>
      <Field label="Expected results" htmlFor="case-expected">
        <Textarea id="case-expected" name="expectedResults" />
      </Field>
      <Field label="Environment" htmlFor="case-env">
        <Input id="case-env" name="environment" />
      </Field>
      {error ? <p className="text-sm text-danger md:col-span-2">{error}</p> : null}
      <Button type="submit" loading={pending}>
        Create test case
      </Button>
    </form>
  );
}

export function TestRunForm({ projectId, releases }: { projectId: string; releases: Option[] }) {
  const { pending, error, onSubmit } = useActionForm(createTestRunAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Run name" htmlFor="run-name" required>
        <Input id="run-name" name="name" required />
      </Field>
      <Field label="Release" htmlFor="run-release">
        <Select id="run-release" name="releaseId" defaultValue="">
          <option value="">None</option>
          {releases.map((release) => (
            <option key={release.id} value={release.id}>
              {release.label}
            </option>
          ))}
        </Select>
      </Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="sm" loading={pending}>
        Start test run
      </Button>
    </form>
  );
}

export function TestExecutionForm({
  executionId,
  status,
  actualResults,
}: {
  executionId: string;
  status: string;
  actualResults: string | null;
}) {
  const { pending, error, onSubmit } = useActionForm(updateTestExecutionAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-2 md:grid-cols-[10rem_1fr_auto]">
      <input type="hidden" name="executionId" value={executionId} />
      <Select name="status" defaultValue={status} aria-label="Execution status">
        {TEST_EXECUTION_STATUSES.map((value) => (
          <option key={value} value={value}>
            {value.replaceAll("_", " ")}
          </option>
        ))}
      </Select>
      <Input name="actualResults" defaultValue={actualResults ?? ""} placeholder="Actual results" />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="sm" loading={pending}>
        Save
      </Button>
    </form>
  );
}

export function CreateBugFromTestButton({ executionId }: { executionId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-1">
      <Button
        type="button"
        size="sm"
        variant="secondary"
        loading={pending}
        onClick={() => {
          startTransition(async () => {
            const result = await createBugFromFailedTestAction(executionId);
            if (!result.success) {
              setError(result.error);
              return;
            }
            setError(null);
            router.refresh();
          });
        }}
      >
        Create bug
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function InitiativeCreateForm({ projectId }: { projectId: string }) {
  const { pending, error, onSubmit } = useActionForm(createInitiativeAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border p-4 md:grid-cols-2">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Initiative" htmlFor="initiative-name" required>
        <Input id="initiative-name" name="name" required />
      </Field>
      <Field label="Status" htmlFor="initiative-status">
        <Select id="initiative-status" name="status" defaultValue="PLANNED">
          {INITIATIVE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.replaceAll("_", " ")}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Start date" htmlFor="initiative-start">
        <Input id="initiative-start" name="startDate" type="date" />
      </Field>
      <Field label="Target date" htmlFor="initiative-target">
        <Input id="initiative-target" name="targetDate" type="date" />
      </Field>
      <Field label="Business value" htmlFor="initiative-value">
        <Input id="initiative-value" name="businessValue" type="number" min={0} />
      </Field>
      <Field label="Description" htmlFor="initiative-description">
        <Textarea id="initiative-description" name="description" />
      </Field>
      {error ? <p className="text-sm text-danger md:col-span-2">{error}</p> : null}
      <Button type="submit" loading={pending}>
        Create initiative
      </Button>
    </form>
  );
}

export function InitiativeEpicForm({
  initiativeId,
  epics,
}: {
  initiativeId: string;
  epics: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(linkInitiativeEpicAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="initiativeId" value={initiativeId} />
      <Field label="Epic" htmlFor={`initiative-epic-${initiativeId}`}>
        <Select id={`initiative-epic-${initiativeId}`} name="issueId" required defaultValue="">
          <option value="">Select epic</option>
          {epics.map((epic) => (
            <option key={epic.id} value={epic.id}>
              {epic.label}
            </option>
          ))}
        </Select>
      </Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" size="sm" loading={pending}>
        Link epic
      </Button>
    </form>
  );
}
