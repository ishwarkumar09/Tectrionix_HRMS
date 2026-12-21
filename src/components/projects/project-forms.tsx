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
import { PROJECT_ROLES, WORKFLOW_CATEGORIES } from "@/lib/project-constants";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

type UserOption = { userId: string; label: string };

export function ProjectCreateForm({ users }: { users: UserOption[] }) {
  const router = useRouter();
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
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Create project</h2>
      <input name="name" required placeholder="Project name" className={fieldClass} />
      <input name="key" required placeholder="Key, e.g. CORE" className={fieldClass} />
      <textarea name="description" placeholder="Description" className={fieldClass} />
      <select name="leadId" className={fieldClass} defaultValue="">
        <option value="">Lead: you</option>
        {users.map((user) => (
          <option key={user.userId} value={user.userId}>
            {user.label}
          </option>
        ))}
      </select>
      <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
        {pending ? "Creating..." : "Create project"}
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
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

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("projectId", project.id);
    setError(null);
    startTransition(async () => {
      const result = await updateProjectAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Project settings</h2>
      <input name="name" required defaultValue={project.name} className={fieldClass} />
      <input name="key" required defaultValue={project.key} className={fieldClass} />
      <textarea name="description" defaultValue={project.description ?? ""} className={fieldClass} />
      <select name="leadId" className={fieldClass} defaultValue={project.leadId ?? ""}>
        <option value="">No lead</option>
        {users.map((user) => (
          <option key={user.userId} value={user.userId}>
            {user.label}
          </option>
        ))}
      </select>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
          Save project
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              const result = await archiveProjectAction(project.id);
              if (!result.success) {
                setError(result.error);
                return;
              }
              router.push("/projects");
              router.refresh();
            });
          }}
          className="rounded-lg border border-border px-4 py-2 text-sm"
        >
          Archive project
        </button>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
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

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    startTransition(async () => {
      const result = await upsertProjectMemberAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Add or update member</h2>
      <select name="userId" required className={fieldClass} defaultValue="">
        <option value="">Select person</option>
        {users.map((user) => (
          <option key={user.userId} value={user.userId}>
            {user.label}
          </option>
        ))}
      </select>
      <select name="role" className={fieldClass} defaultValue="MEMBER">
        {PROJECT_ROLES.map((role) => (
          <option key={role} value={role}>
            {role}
          </option>
        ))}
      </select>
      <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
        Save member
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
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
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          await removeProjectMemberAction(projectId, userId);
          router.refresh();
        });
      }}
      className="text-sm underline"
    >
      Remove
    </button>
  );
}

export function WorkflowStatusForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    startTransition(async () => {
      const result = await createWorkflowStatusAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Add workflow status</h2>
      <input name="name" required placeholder="Status name" className={fieldClass} />
      <select name="category" className={fieldClass} defaultValue="TODO">
        {WORKFLOW_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>
      <input name="color" placeholder="Color" className={fieldClass} />
      <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
        Add status
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}
