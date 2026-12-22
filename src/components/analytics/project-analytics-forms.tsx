"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteProjectDashboardAction,
  saveProjectDashboardAction,
} from "@/actions/analytics/project-analytics";
import { testWorkflowAction } from "@/actions/automation/workflows";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { DASHBOARD_WIDGETS } from "@/lib/project-constants";
import { DASHBOARD_WIDGET_LABELS } from "@/lib/project-analytics";

export function DashboardSaveForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const widgets = DASHBOARD_WIDGETS.filter((widget) => formData.get(`widget-${widget}`) === "on");
    formData.set("widgets", widgets.join(","));
    setError(null);
    startTransition(async () => {
      const result = await saveProjectDashboardAction(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to save.");
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Dashboard name" htmlFor="dashboard-name" required>
        <Input id="dashboard-name" name="name" required />
      </Field>
      <Field label="Visibility" htmlFor="dashboard-visibility">
        <Select id="dashboard-visibility" name="visibility" defaultValue="PRIVATE">
          <option value="PRIVATE">Private</option>
          <option value="SHARED">Shared with project members</option>
        </Select>
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Widgets</legend>
        {DASHBOARD_WIDGETS.map((widget) => (
          <label key={widget} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={`widget-${widget}`} defaultChecked />
            {DASHBOARD_WIDGET_LABELS[widget]}
          </label>
        ))}
      </fieldset>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save dashboard"}
      </Button>
    </form>
  );
}

export function DeleteDashboardButton({
  projectId,
  dashboardId,
}: {
  projectId: string;
  dashboardId: string;
}) {
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={async () => {
        const formData = new FormData();
        formData.set("projectId", projectId);
        formData.set("dashboardId", dashboardId);
        await deleteProjectDashboardAction(formData);
        router.refresh();
      }}
    >
      Delete
    </Button>
  );
}

export function TestProjectWorkflowButton({ workflowId }: { workflowId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          const formData = new FormData();
          formData.set("workflowId", workflowId);
          formData.set("dryRun", "true");
          await testWorkflowAction(formData);
          router.refresh();
        });
      }}
    >
      Dry run
    </Button>
  );
}
