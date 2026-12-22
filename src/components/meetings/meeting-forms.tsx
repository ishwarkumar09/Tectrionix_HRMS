"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addMeetingActionItemAction,
  convertMeetingActionItemAction,
  createMeetingAction,
  disconnectCalendarAction,
  linkMeetingIssueAction,
  previewMeetingAvailabilityAction,
  retryMeetingSyncAction,
  rsvpMeetingAction,
  saveMeetingNotesAction,
  updateMeetingAction,
  updateMeetingStatusAction,
} from "@/actions/meetings/meetings";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { MEETING_TYPES } from "@/lib/project-constants";

export function MeetingCreateForm({
  projectId,
  timezone,
  members,
  sprints,
  defaults,
}: {
  projectId: string;
  timezone: string;
  members: Array<{ id: string; label: string }>;
  sprints: Array<{ id: string; name: string }>;
  defaults?: { meetingType?: string; sprintId?: string; title?: string; agenda?: string };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [availability, setAvailability] = useState<Array<{ name: string; status: string }>>([]);

  function collect(form: HTMLFormElement) {
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    const selected = members
      .filter((member) => formData.get(`attendee-${member.id}`) === "on")
      .map((member) => member.id);
    formData.set("attendeeIds", selected.join(","));
    return formData;
  }

  function onPreview(form: HTMLFormElement) {
    startTransition(async () => {
      const result = await previewMeetingAvailabilityAction(collect(form));
      if (!result.success) {
        setError(result.error);
        return;
      }
      setError(null);
      setAvailability(result.data);
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await createMeetingAction(collect(form));
      if (!result.success) {
        setError(result.error);
        return;
      }
      if (result.data.syncWarning) {
        setError(result.data.syncWarning);
      }
      router.push(`/projects/${projectId}/meetings/${result.data.id}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border p-5">
      <Field label="Title" htmlFor="meeting-title" required>
        <Input id="meeting-title" name="title" required defaultValue={defaults?.title} />
      </Field>
      <Field label="Type" htmlFor="meeting-type">
        <Select id="meeting-type" name="meetingType" defaultValue={defaults?.meetingType ?? "GENERAL"}>
          {MEETING_TYPES.map((type) => (
            <option key={type} value={type}>
              {type.replaceAll("_", " ")}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Sprint" htmlFor="meeting-sprint">
        <Select id="meeting-sprint" name="sprintId" defaultValue={defaults?.sprintId ?? ""}>
          <option value="">No sprint</option>
          {sprints.map((sprint) => (
            <option key={sprint.id} value={sprint.id}>
              {sprint.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Starts" htmlFor="meeting-starts" required>
          <Input id="meeting-starts" name="startsAt" type="datetime-local" required />
        </Field>
        <Field label="Ends" htmlFor="meeting-ends" required>
          <Input id="meeting-ends" name="endsAt" type="datetime-local" required />
        </Field>
      </div>
      <Field label="Timezone" htmlFor="meeting-timezone" hint="IANA timezone identifier">
        <Input id="meeting-timezone" name="timezone" defaultValue={timezone} />
      </Field>
      <Field label="Calendar" htmlFor="meeting-provider">
        <Select id="meeting-provider" name="provider" defaultValue="INTERNAL">
          <option value="INTERNAL">Internal calendar</option>
          <option value="GOOGLE">Google Calendar</option>
          <option value="MICROSOFT">Microsoft Outlook</option>
        </Select>
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="createConference" />
        Create Google Meet or Teams conference after organizer confirmation
      </label>
      <Field label="Location" htmlFor="meeting-location">
        <Input id="meeting-location" name="location" />
      </Field>
      <Field label="Meeting URL" htmlFor="meeting-url">
        <Input id="meeting-url" name="meetingUrl" />
      </Field>
      <Field label="Agenda" htmlFor="meeting-agenda">
        <Textarea id="meeting-agenda" name="agenda" defaultValue={defaults?.agenda} />
      </Field>
      <Field label="Description" htmlFor="meeting-description">
        <Textarea id="meeting-description" name="description" />
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Attendees</legend>
        {members.map((member) => (
          <label key={member.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={`attendee-${member.id}`} defaultChecked />
            {member.label}
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="confirmBusy" />
        Schedule even if someone is busy
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="confirmUnknown" />
        Schedule even if availability is unknown
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          loading={pending}
          onClick={(event) => onPreview(event.currentTarget.form!)}
        >
          Check availability
        </Button>
        <Button type="submit" loading={pending}>
          Create meeting
        </Button>
      </div>
      {availability.length > 0 ? (
        <ul className="space-y-1 text-sm">
          {availability.map((slot) => (
            <li key={slot.name}>
              {slot.name}: {slot.status === "UNKNOWN" ? "Unknown" : slot.status === "BUSY" ? "Busy" : "Available"}
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function MeetingEditForm({
  meetingId,
  projectId,
  timezone,
  title,
  startsAt,
  endsAt,
  location,
  agenda,
  meetingUrl,
  meetingType,
  sprintId,
  provider,
  description,
}: {
  meetingId: string;
  projectId: string;
  timezone: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location?: string | null;
  agenda?: string | null;
  meetingUrl?: string | null;
  meetingType: string;
  sprintId?: string | null;
  provider: string;
  description?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("meetingId", meetingId);
    formData.set("projectId", projectId);
    startTransition(async () => {
      const result = await updateMeetingAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setError(null);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border p-4">
      <input type="hidden" name="meetingType" value={meetingType} />
      <input type="hidden" name="sprintId" value={sprintId ?? ""} />
      <input type="hidden" name="provider" value={provider} />
      <input type="hidden" name="description" value={description ?? ""} />
      <Field label="Title" htmlFor="edit-meeting-title" required>
        <Input id="edit-meeting-title" name="title" required defaultValue={title} />
      </Field>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Starts" htmlFor="edit-meeting-starts" required>
          <Input id="edit-meeting-starts" name="startsAt" type="datetime-local" required defaultValue={startsAt} />
        </Field>
        <Field label="Ends" htmlFor="edit-meeting-ends" required>
          <Input id="edit-meeting-ends" name="endsAt" type="datetime-local" required defaultValue={endsAt} />
        </Field>
      </div>
      <Field label="Timezone" htmlFor="edit-meeting-timezone">
        <Input id="edit-meeting-timezone" name="timezone" defaultValue={timezone} />
      </Field>
      <Field label="Location" htmlFor="edit-meeting-location">
        <Input id="edit-meeting-location" name="location" defaultValue={location ?? ""} />
      </Field>
      <Field label="Meeting URL" htmlFor="edit-meeting-url">
        <Input id="edit-meeting-url" name="meetingUrl" defaultValue={meetingUrl ?? ""} />
      </Field>
      <Field label="Agenda" htmlFor="edit-meeting-agenda">
        <Textarea id="edit-meeting-agenda" name="agenda" defaultValue={agenda ?? ""} />
      </Field>
      <Button type="submit" loading={pending}>
        Save meeting
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function MeetingNotesForm({
  meetingId,
  discussion,
  decisions,
  blockers,
}: {
  meetingId: string;
  discussion?: string | null;
  decisions?: string | null;
  blockers?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("meetingId", meetingId);
    startTransition(async () => {
      const result = await saveMeetingNotesAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setError(null);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Field label="Discussion" htmlFor="meeting-discussion">
        <Textarea id="meeting-discussion" name="discussion" defaultValue={discussion ?? ""} />
      </Field>
      <Field label="Decisions" htmlFor="meeting-decisions">
        <Textarea id="meeting-decisions" name="decisions" defaultValue={decisions ?? ""} />
      </Field>
      <Field label="Blockers" htmlFor="meeting-blockers">
        <Textarea id="meeting-blockers" name="blockers" defaultValue={blockers ?? ""} />
      </Field>
      <Button type="submit" loading={pending}>
        Save notes
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function MeetingActionItemForm({
  meetingId,
  members,
}: {
  meetingId: string;
  members: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("meetingId", meetingId);
    startTransition(async () => {
      const result = await addMeetingActionItemAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setError(null);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Field label="Action item" htmlFor="action-title" required>
        <Input id="action-title" name="title" required />
      </Field>
      <Field label="Owner" htmlFor="action-owner">
        <Select id="action-owner" name="ownerId" defaultValue="">
          <option value="">Unassigned</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Due date" htmlFor="action-due">
        <Input id="action-due" name="dueDate" type="date" />
      </Field>
      <Button type="submit" loading={pending}>
        Add action item
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function ConvertActionItemButton({ actionItemId }: { actionItemId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() => {
        const formData = new FormData();
        formData.set("actionItemId", actionItemId);
        startTransition(async () => {
          await convertMeetingActionItemAction(formData);
          router.refresh();
        });
      }}
    >
      Convert to issue
    </Button>
  );
}

export function MeetingRsvpForm({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function respond(rsvp: string) {
    const formData = new FormData();
    formData.set("meetingId", meetingId);
    formData.set("rsvp", rsvp);
    startTransition(async () => {
      await rsvpMeetingAction(formData);
      router.refresh();
    });
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" loading={pending} onClick={() => respond("ACCEPTED")}>
        Accept
      </Button>
      <Button type="button" size="sm" variant="secondary" loading={pending} onClick={() => respond("TENTATIVE")}>
        Tentative
      </Button>
      <Button type="button" size="sm" variant="secondary" loading={pending} onClick={() => respond("DECLINED")}>
        Decline
      </Button>
    </div>
  );
}

export function MeetingStatusButtons({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function update(status: "COMPLETED" | "CANCELLED") {
    const formData = new FormData();
    formData.set("meetingId", meetingId);
    formData.set("status", status);
    startTransition(async () => {
      await updateMeetingStatusAction(formData);
      router.refresh();
    });
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="secondary" loading={pending} onClick={() => update("COMPLETED")}>
        Mark completed
      </Button>
      <Button type="button" variant="danger" loading={pending} onClick={() => update("CANCELLED")}>
        Cancel meeting
      </Button>
    </div>
  );
}

export function RetrySyncButton({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        loading={pending}
        onClick={() => {
          const formData = new FormData();
          formData.set("meetingId", meetingId);
          startTransition(async () => {
            const result = await retryMeetingSyncAction(formData);
            if (!result.success) {
              setError(result.error);
              return;
            }
            setError(null);
            router.refresh();
          });
        }}
      >
        Retry calendar sync
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function LinkMeetingIssueForm({
  meetingId,
  issues,
}: {
  meetingId: string;
  issues: Array<{ id: string; label: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("meetingId", meetingId);
    startTransition(async () => {
      await linkMeetingIssueAction(formData);
      router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
      <Select name="issueId" aria-label="Issue" defaultValue={issues[0]?.id}>
        {issues.map((issue) => (
          <option key={issue.id} value={issue.id}>
            {issue.label}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="secondary" loading={pending}>
        Link issue
      </Button>
    </form>
  );
}

export function DisconnectCalendarButton({ provider }: { provider: "GOOGLE" | "MICROSOFT" }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="secondary"
      loading={pending}
      onClick={() => {
        const formData = new FormData();
        formData.set("provider", provider);
        startTransition(async () => {
          await disconnectCalendarAction(formData);
          router.refresh();
        });
      }}
    >
      Disconnect
    </Button>
  );
}
