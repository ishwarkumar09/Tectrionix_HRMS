"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  acknowledgeAnnouncementAction,
  addChannelMemberAction,
  createProjectAnnouncementAction,
  createProjectChannelAction,
  postChannelMessageAction,
  postDirectMessageAction,
  startDirectConversationAction,
  toggleProjectWatchAction,
  uploadProjectAttachmentAction,
} from "@/actions/collaboration/collaboration";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FormDialog, FormDialogActions } from "@/components/ui/form-dialog";

export function ChannelCreateForm({ projectId }: { projectId: string }) {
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
      const result = await createProjectChannelAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border p-4">
      <Field label="Channel name" htmlFor="channel-name" required>
        <Input id="channel-name" name="name" required />
      </Field>
      <Field label="Description" htmlFor="channel-description">
        <Input id="channel-description" name="description" />
      </Field>
      <Field label="Visibility" htmlFor="channel-visibility">
        <Select id="channel-visibility" name="visibility" defaultValue="PUBLIC">
          <option value="PUBLIC">Public to project members</option>
          <option value="PRIVATE">Private</option>
        </Select>
      </Field>
      <Button type="submit" loading={pending}>
        Create channel
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function ChannelMessageForm({ channelId }: { channelId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("channelId", channelId);
    setError(null);
    startTransition(async () => {
      const result = await postChannelMessageAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Field label="Message" htmlFor="channel-message" required>
        <Textarea id="channel-message" name="body" required />
      </Field>
      <Button type="submit" loading={pending}>
        Send
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function ChannelMemberForm({
  channelId,
  members,
}: {
  channelId: string;
  members: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("channelId", channelId);
    setError(null);
    startTransition(async () => {
      const result = await addChannelMemberAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <Field label="Add member" htmlFor="channel-member">
        <Select id="channel-member" name="userId" required>
          <option value="">Select member</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.label}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" variant="secondary" loading={pending}>
        Add
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function AnnouncementForm({ projectId }: { projectId: string }) {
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
      const result = await createProjectAnnouncementAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border p-4">
      <Field label="Title" htmlFor="announcement-title" required>
        <Input id="announcement-title" name="title" required />
      </Field>
      <Field label="Message" htmlFor="announcement-body" required>
        <Textarea id="announcement-body" name="body" required />
      </Field>
      <Field label="Priority" htmlFor="announcement-priority">
        <Select id="announcement-priority" name="priority" defaultValue="MEDIUM">
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="CRITICAL">Critical</option>
        </Select>
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="pinned" /> Pin announcement
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="requiresAck" /> Require acknowledgment
      </label>
      <Button type="submit" loading={pending}>
        Publish announcement
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function AcknowledgeAnnouncementButton({
  announcementId,
  projectId,
}: {
  announcementId: string;
  projectId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      loading={pending}
      onClick={() => {
        const formData = new FormData();
        formData.set("announcementId", announcementId);
        formData.set("projectId", projectId);
        startTransition(async () => {
          await acknowledgeAnnouncementAction(formData);
          router.refresh();
        });
      }}
    >
      Acknowledge
    </Button>
  );
}

export function AttachmentUploadForm({
  projectId,
  issueId,
}: {
  projectId: string;
  issueId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    if (issueId) {
      formData.set("issueId", issueId);
    }
    setError(null);
    startTransition(async () => {
      const result = await uploadProjectAttachmentAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Upload attachment"
      title="Upload attachment"
      description="Add a file to this issue."
      triggerVariant="secondary"
      triggerSize="sm"
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
          <Field label="File" htmlFor={issueId ? `issue-file-${issueId}` : "project-file"} required>
            <Input id={issueId ? `issue-file-${issueId}` : "project-file"} name="file" type="file" required />
          </Field>
          <Field label="Description" htmlFor={issueId ? `issue-file-desc-${issueId}` : "project-file-desc"}>
            <Input id={issueId ? `issue-file-desc-${issueId}` : "project-file-desc"} name="description" />
          </Field>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <FormDialogActions pending={pending} onCancel={close} submitLabel="Upload" />
        </form>
      )}
    </FormDialog>
  );
}

export function WatchProjectButton({ projectId, watching }: { projectId: string; watching: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      loading={pending}
      onClick={() => {
        const formData = new FormData();
        formData.set("projectId", projectId);
        startTransition(async () => {
          await toggleProjectWatchAction(formData);
          router.refresh();
        });
      }}
    >
      {watching ? "Unwatch project" : "Watch project"}
    </Button>
  );
}

export function StartConversationForm({
  users,
}: {
  users: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await startDirectConversationAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.push(`/messages?conversation=${result.data.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
      <Field label="Message a teammate" htmlFor="dm-user">
        <Select id="dm-user" name="userId" required>
          <option value="">Select person</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.label}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" loading={pending}>
        Start conversation
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function DirectMessageForm({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("conversationId", conversationId);
    setError(null);
    startTransition(async () => {
      const result = await postDirectMessageAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Field label="Message" htmlFor="dm-message" required>
        <Textarea id="dm-message" name="body" required />
      </Field>
      <Button type="submit" loading={pending}>
        Send
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}
