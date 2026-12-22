"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  askAssistantAction,
  commitImportAction,
  createSavedReportAction,
  createWebhookAction,
  decideApprovalAction,
  previewImportAction,
  runSavedReportNowAction,
  saveNotificationPreferenceAction,
  scheduleReportAction,
  syncIntegrationAction,
} from "@/actions/automation/operations";
import {
  createWorkflowAction,
  retryWorkflowRunAction,
  setWorkflowStatusAction,
  testWorkflowAction,
} from "@/actions/automation/workflows";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import {
  NOTIFICATION_CATEGORIES,
  REPORT_FORMATS,
  REPORT_SOURCE_FIELDS,
  REPORT_SOURCES,
  SCHEDULE_CADENCES,
  WORKFLOW_ACTIONS,
  WORKFLOW_TRIGGERS,
  automationStatusLabel,
} from "@/lib/automation-constants";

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

export function WorkflowCreateForm({
  projectId,
  triggers = WORKFLOW_TRIGGERS,
  defaultTrigger = "leave.submitted",
}: {
  projectId?: string;
  triggers?: ReadonlyArray<{ key: string; label: string }>;
  defaultTrigger?: string;
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createWorkflowAction, () => setOpen(false));
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        New workflow
      </Button>
      <Dialog open={open} title="Create workflow" description="Actions run only from the validated registry. User-supplied code is never executed." onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-3">
          {projectId ? <input type="hidden" name="projectId" value={projectId} /> : null}
          <Field label="Name" htmlFor="workflow-name" required>
            <Input id="workflow-name" name="name" required />
          </Field>
          <Field label="Description" htmlFor="workflow-description">
            <Textarea id="workflow-description" name="description" />
          </Field>
          <Field label="Trigger" htmlFor="workflow-trigger" required>
            <Select id="workflow-trigger" name="trigger" required defaultValue={defaultTrigger}>
              {triggers.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Condition field" htmlFor="condition-field">
              <Input id="condition-field" name="conditionField" placeholder="status" />
            </Field>
            <Field label="Operator" htmlFor="condition-op">
              <Select id="condition-op" name="conditionOp" defaultValue="eq">
                <option value="eq">Equals</option>
                <option value="neq">Does not equal</option>
                <option value="contains">Contains</option>
              </Select>
            </Field>
            <Field label="Value" htmlFor="condition-value">
              <Input id="condition-value" name="conditionValue" />
            </Field>
          </div>
          <Field label="Action" htmlFor="action-key" required>
            <Select id="action-key" name="actionKey" required defaultValue="notify.send">
              {WORKFLOW_ACTIONS.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Action message" htmlFor="action-message" required>
            <Textarea id="action-message" name="actionMessage" required />
          </Field>
          <Field
            label="Action value"
            htmlFor="action-param"
            hint="Used by project actions: assignee user id, status name, priority, label, or subtask title."
          >
            <Input id="action-param" name="actionParam" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Approval levels" htmlFor="approval-levels">
              <Input id="approval-levels" name="approvalLevels" type="number" min={0} max={5} defaultValue={0} />
            </Field>
            <Field label="Delay hours" htmlFor="delay-hours">
              <Input id="delay-hours" name="delayHours" type="number" min={0} max={168} defaultValue={0} />
            </Field>
          </div>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : "Save workflow"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function WorkflowStatusButton({ workflowId, status }: { workflowId: string; status: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const formData = new FormData();
          formData.set("workflowId", workflowId);
          formData.set("status", status);
          await setWorkflowStatusAction(formData);
          router.refresh();
        })
      }
    >
      {status === "ACTIVE" ? "Activate" : status === "INACTIVE" ? "Deactivate" : "Mark draft"}
    </Button>
  );
}

export function WorkflowTestForm({ workflowId }: { workflowId: string }) {
  const { pending, error, onSubmit } = useActionForm(testWorkflowAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="workflowId" value={workflowId} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="dryRun" defaultChecked />
        Dry run
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Running..." : "Test workflow"}
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function RetryRunButton({ runId }: { runId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const formData = new FormData();
          formData.set("runId", runId);
          await retryWorkflowRunAction(formData);
          router.refresh();
        })
      }
    >
      Retry
    </Button>
  );
}

export function ApprovalDecisionForm({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState("");

  function decide(decision: "APPROVED" | "REJECTED") {
    setError(null);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("requestId", requestId);
      formData.set("decision", decision);
      formData.set("comment", comment);
      const result = await decideApprovalAction(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to save.");
        return;
      }
      setComment("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <Field label="Comment" htmlFor={`comment-${requestId}`}>
        <Textarea
          id={`comment-${requestId}`}
          name="comment"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={pending} onClick={() => decide("APPROVED")}>
          Approve
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => decide("REJECTED")}>
          Reject
        </Button>
      </div>
      <FormError message={error} />
    </div>
  );
}

export function NotificationPreferenceForm({
  category,
  inApp,
  email,
  push,
}: {
  category: (typeof NOTIFICATION_CATEGORIES)[number];
  inApp: boolean;
  email: boolean;
  push: boolean;
}) {
  const { pending, error, onSubmit } = useActionForm(saveNotificationPreferenceAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="category" value={category} />
      <p className="min-w-28 text-sm font-medium">{automationStatusLabel(category)}</p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="inApp" defaultChecked={inApp} />
        In-app
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="email" defaultChecked={email} />
        Email
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="push" defaultChecked={push} />
        Push
      </label>
      <Button type="submit" variant="secondary" disabled={pending}>
        Save
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function SavedReportForm() {
  const [source, setSource] = useState<(typeof REPORT_SOURCES)[number]>("employees");
  const { pending, error, onSubmit } = useActionForm(createSavedReportAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <Field label="Name" htmlFor="report-name" required>
        <Input id="report-name" name="name" required />
      </Field>
      <Field label="Source" htmlFor="report-source" required>
        <Select
          id="report-source"
          name="source"
          value={source}
          onChange={(event) => setSource(event.target.value as (typeof REPORT_SOURCES)[number])}
        >
          {REPORT_SOURCES.map((item) => (
            <option key={item} value={item}>
              {automationStatusLabel(item)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Fields" htmlFor="report-fields" hint="Comma-separated field names from the selected source." required>
        <Input id="report-fields" name="fields" defaultValue={REPORT_SOURCE_FIELDS[source].join(",")} required />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Filter field" htmlFor="filter-field">
          <Input id="filter-field" name="filterField" />
        </Field>
        <Field label="Filter value" htmlFor="filter-value">
          <Input id="filter-value" name="filterValue" />
        </Field>
        <Field label="Sort by" htmlFor="sort-by">
          <Input id="sort-by" name="sortBy" />
        </Field>
        <Field label="Sort direction" htmlFor="sort-dir">
          <Select id="sort-dir" name="sortDir" defaultValue="asc">
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </Select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="shared" />
        Share with authorized users
      </label>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save report"}
      </Button>
    </form>
  );
}

export function RunReportButtons({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function run(format: string) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("savedReportId", reportId);
      formData.set("format", format);
      await runSavedReportNowAction(formData);
      router.refresh();
    });
  }
  return (
    <div className="flex flex-wrap gap-2">
      {REPORT_FORMATS.map((format) => (
        <a
          key={format}
          href={`/api/analytics/reports/${reportId}/export?format=${format}`}
          className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm hover:bg-hover"
        >
          Export {format}
        </a>
      ))}
      <Button type="button" variant="secondary" disabled={pending} onClick={() => run("CSV")}>
        Run now
      </Button>
    </div>
  );
}

export function ScheduleReportForm({ reports }: { reports: Array<{ id: string; name: string }> }) {
  const { pending, error, onSubmit } = useActionForm(scheduleReportAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <Field label="Saved report" htmlFor="saved-report" required>
        <Select id="saved-report" name="savedReportId" required>
          {reports.map((report) => (
            <option key={report.id} value={report.id}>
              {report.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cadence" htmlFor="cadence">
          <Select id="cadence" name="cadence" defaultValue="WEEKLY">
            {SCHEDULE_CADENCES.map((item) => (
              <option key={item} value={item}>
                {automationStatusLabel(item)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Format" htmlFor="format">
          <Select id="format" name="format" defaultValue="CSV">
            {REPORT_FORMATS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <FormError message={error} />
      <Button type="submit" disabled={pending || reports.length === 0}>
        Schedule
      </Button>
    </form>
  );
}

export function AssistantAskForm({ threadId }: { threadId?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    startTransition(async () => {
      const result = await askAssistantAction(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to ask.");
        return;
      }
      form.reset();
      router.push(`/assistant?thread=${result.data.threadId}`);
      router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {threadId ? <input type="hidden" name="threadId" value={threadId} /> : null}
      <Field label="Question" htmlFor="assistant-question" required>
        <Textarea id="assistant-question" name="question" required placeholder="Ask about your leave, published policies, or records you can already open." />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Asking..." : "Ask"}
      </Button>
    </form>
  );
}

export function IntegrationSyncButton({ connectionId }: { connectionId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const formData = new FormData();
          formData.set("connectionId", connectionId);
          await syncIntegrationAction(formData);
          router.refresh();
        })
      }
    >
      Check status
    </Button>
  );
}

export function WebhookCreateForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    startTransition(async () => {
      const result = await createWebhookAction(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to save webhook.");
        return;
      }
      setSecret(result.data.secret);
      form.reset();
      router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <Field label="Name" htmlFor="webhook-name" required>
        <Input id="webhook-name" name="name" required />
      </Field>
      <Field label="URL" htmlFor="webhook-url" required>
        <Input id="webhook-url" name="url" type="url" required />
      </Field>
      <Field label="Events" htmlFor="webhook-events" hint="Comma-separated event names." required>
        <Input id="webhook-events" name="events" required defaultValue="leave.submitted" />
      </Field>
      {secret ? (
        <p className="text-sm">
          Copy this signing secret now. It is stored hashed and will not be shown again: <span className="font-mono">{secret}</span>
        </p>
      ) : null}
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Save webhook
      </Button>
    </form>
  );
}

export function ImportPreviewForm() {
  const { pending, error, onSubmit } = useActionForm(previewImportAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="kind" value="departments" />
      <Field label="Departments CSV" htmlFor="import-file" hint="Required column: name. Optional: description." required>
        <Input id="import-file" name="file" type="file" accept=".csv,text/csv" required />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        Preview import
      </Button>
    </form>
  );
}

export function ImportCommitButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const formData = new FormData();
          formData.set("jobId", jobId);
          await commitImportAction(formData);
          router.refresh();
        })
      }
    >
      Import valid rows
    </Button>
  );
}
