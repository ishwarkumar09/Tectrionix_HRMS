"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  archiveProjectAction,
  createProjectAction,
  createWorkflowStatusAction,
  removeProjectMemberAction,
  updateProjectAction,
  upsertProjectMemberAction,
} from "@/actions/projects/projects";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, FormSuccess, Input, Select, Textarea } from "@/components/ui/field";
import { PROJECT_ROLES, WORKFLOW_CATEGORIES } from "@/lib/project-constants";
import { projectRoleLabel, workflowCategoryLabel } from "@/lib/status-labels";

type UserOption = { userId: string; label: string };

export function ProjectCreateForm({ users }: { users: UserOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await createProjectAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.push(`/projects/${result.data.id}`);
      router.refresh();
    });
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Create project</Button>
      <Dialog
        open={open}
        title="Create project"
        description="Add a project key, lead, and description."
        onClose={() => {
          if (!pending) {
            setOpen(false);
          }
        }}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Project name" htmlFor="project-name" required>
            <Input id="project-name" name="name" required />
          </Field>
          <Field label="Key" htmlFor="project-key" required hint="Short identifier, for example CORE.">
            <Input id="project-key" name="key" required />
          </Field>
          <Field label="Description" htmlFor="project-description">
            <Textarea id="project-description" name="description" />
          </Field>
          <Field label="Lead" htmlFor="project-lead">
            <Select id="project-lead" name="leadId" defaultValue="">
              <option value="">Lead: you</option>
              {users.map((user) => (
                <option key={user.userId} value={user.userId}>
                  {user.label}
                </option>
              ))}
            </Select>
          </Field>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Creating..." : "Create project"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function ProjectSettingsForm({
  project,
  users,
}: {
  project: { id: string; name: string; key: string; description: string | null; leadId: string | null };
  users: UserOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("projectId", project.id);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await updateProjectAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage("Project saved.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-foreground">Project settings</h2>
      <Field label="Project name" htmlFor="settings-name" required>
        <Input id="settings-name" name="name" required defaultValue={project.name} />
      </Field>
      <Field label="Key" htmlFor="settings-key" required>
        <Input id="settings-key" name="key" required defaultValue={project.key} />
      </Field>
      <Field label="Description" htmlFor="settings-description">
        <Textarea id="settings-description" name="description" defaultValue={project.description ?? ""} />
      </Field>
      <Field label="Lead" htmlFor="settings-lead">
        <Select id="settings-lead" name="leadId" defaultValue={project.leadId ?? ""}>
          <option value="">No lead</option>
          {users.map((user) => (
            <option key={user.userId} value={user.userId}>
              {user.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          Save project
        </Button>
        <ConfirmButton
          label="Archive project"
          title="Archive this project?"
          description="Archived projects leave the active list. Issue history is retained."
          confirmLabel="Archive project"
          destructive
          disabled={pending}
          onConfirm={async () => {
            const result = await archiveProjectAction(project.id);
            if (!result.success) {
              setError(result.error);
              return;
            }
            router.push("/projects");
            router.refresh();
          }}
        />
      </div>
      <FormError message={error} />
      <FormSuccess message={message} />
    </form>
  );
}

export function ProjectMemberForm({
  projectId,
  users,
}: {
  projectId: string;
  users: UserOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await upsertProjectMemberAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setMessage("Member saved.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-foreground">Add or update member</h2>
      <Field label="Person" htmlFor="member-user" required>
        <Select id="member-user" name="userId" required defaultValue="">
          <option value="">Select person</option>
          {users.map((user) => (
            <option key={user.userId} value={user.userId}>
              {user.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Role" htmlFor="member-role">
        <Select id="member-role" name="role" defaultValue="MEMBER">
          {PROJECT_ROLES.map((role) => (
            <option key={role} value={role}>
              {projectRoleLabel(role)}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" loading={pending}>
        Save member
      </Button>
      <FormError message={error} />
      <FormSuccess message={message} />
    </form>
  );
}

export function RemoveMemberButton({
  projectId,
  userId,
}: {
  projectId: string;
  userId: string;
}) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Remove"
      title="Remove this project member?"
      description="They will lose access to this project's issues and board."
      confirmLabel="Remove member"
      destructive
      onConfirm={async () => {
        await removeProjectMemberAction(projectId, userId);
        router.refresh();
      }}
    />
  );
}

export function WorkflowStatusForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await createWorkflowStatusAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setMessage("Status added.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-foreground">Add workflow status</h2>
      <Field label="Status name" htmlFor="status-name" required>
        <Input id="status-name" name="name" required />
      </Field>
      <Field label="Category" htmlFor="status-category">
        <Select id="status-category" name="category" defaultValue="TODO">
          {WORKFLOW_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {workflowCategoryLabel(category)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Color" htmlFor="status-color" hint="Optional display color for this status.">
        <Input id="status-color" name="color" />
      </Field>
      <Button type="submit" loading={pending}>
        Add status
      </Button>
      <FormError message={error} />
      <FormSuccess message={message} />
    </form>
  );
}
