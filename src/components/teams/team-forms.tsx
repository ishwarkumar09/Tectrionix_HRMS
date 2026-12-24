"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  archiveTeamAction,
  createTeamAction,
  removeTeamMemberAction,
  updateMemberReportingAction,
  updateTeamAction,
  upsertTeamMemberAction,
} from "@/actions/teams/teams";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { FormDialog, FormDialogActions } from "@/components/ui/form-dialog";

type Option = { id: string; label: string };

export function TeamCreateForm({
  teams,
  people,
}: {
  teams: Option[];
  people: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await createTeamAction(new FormData(form));
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      close();
      router.push(`/teams/${result.data.id}`);
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Create team"
      title="Create team"
      description="Add a team, optional parent, and lead."
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
          <Field label="Team name" htmlFor="team-name" required>
            <Input id="team-name" name="name" required />
          </Field>
          <Field label="Parent team" htmlFor="team-parent">
            <Select id="team-parent" name="parentTeamId" defaultValue="">
              <option value="">No parent</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Team lead" htmlFor="team-lead">
            <Select id="team-lead" name="leadEmployeeId" defaultValue="">
              <option value="">No lead yet</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Description" htmlFor="team-description">
            <Textarea id="team-description" name="description" />
          </Field>
          <FormError message={error} />
          <FormDialogActions pending={pending} onCancel={close} submitLabel="Create team" />
        </form>
      )}
    </FormDialog>
  );
}

export function TeamSettingsForm({
  teamId,
  name,
  description,
  parentTeamId,
  leadEmployeeId,
  teams,
  people,
  defaultOpen = false,
}: {
  teamId: string;
  name: string;
  description: string | null;
  parentTeamId: string | null;
  leadEmployeeId: string | null;
  teams: Option[];
  people: Option[];
  defaultOpen?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await updateTeamAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Edit team"
      title="Team settings"
      description="Update the team name, parent, lead, and description."
      triggerVariant="secondary"
      defaultOpen={defaultOpen}
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
          <input type="hidden" name="teamId" value={teamId} />
          <Field label="Team name" htmlFor="edit-team-name" required>
            <Input id="edit-team-name" name="name" defaultValue={name} required />
          </Field>
          <Field label="Parent team" htmlFor="edit-team-parent">
            <Select id="edit-team-parent" name="parentTeamId" defaultValue={parentTeamId ?? ""}>
              <option value="">No parent</option>
              {teams
                .filter((team) => team.id !== teamId)
                .map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.label}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Team lead" htmlFor="edit-team-lead">
            <Select id="edit-team-lead" name="leadEmployeeId" defaultValue={leadEmployeeId ?? ""}>
              <option value="">No lead yet</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Description" htmlFor="edit-team-description">
            <Textarea id="edit-team-description" name="description" defaultValue={description ?? ""} />
          </Field>
          <FormError message={error} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ConfirmButton
              label="Archive team"
              title="Archive this team?"
              description="Archived teams leave the hierarchy. Child teams must be moved or archived first."
              confirmLabel="Archive team"
              destructive
              onConfirm={async () => {
                const result = await archiveTeamAction(teamId);
                if (!result.success) {
                  throw new Error(result.error);
                }
                router.push("/teams");
                router.refresh();
              }}
            />
            <FormDialogActions pending={pending} onCancel={close} submitLabel="Save team" />
          </div>
        </form>
      )}
    </FormDialog>
  );
}

export function TeamMemberForm({
  teamId,
  people,
}: {
  teamId: string;
  people: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await upsertTeamMemberAction(new FormData(form));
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
      triggerLabel="Add team member"
      title="Add team member"
      description="Add a person to this team and set their role."
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
          <input type="hidden" name="teamId" value={teamId} />
          <Field label="Person" htmlFor="team-member" required>
            <Select id="team-member" name="employeeId" required defaultValue="">
              <option value="">Select person</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Role" htmlFor="team-member-role">
            <Select id="team-member-role" name="role" defaultValue="MEMBER">
              <option value="MEMBER">Member</option>
              <option value="LEAD">Lead</option>
            </Select>
          </Field>
          <FormError message={error} />
          <FormDialogActions pending={pending} onCancel={close} submitLabel="Save member" />
        </form>
      )}
    </FormDialog>
  );
}

export function RemoveTeamMemberButton({
  teamId,
  employeeId,
}: {
  teamId: string;
  employeeId: string;
}) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Remove"
      title="Remove this team member?"
      description="They stay in the directory and can be added back later."
      confirmLabel="Remove"
      destructive
      onConfirm={async () => {
        const result = await removeTeamMemberAction(teamId, employeeId);
        if (!result.success) {
          throw new Error(result.error);
        }
        router.refresh();
      }}
    />
  );
}

export function MemberReportingForm({
  people,
}: {
  people: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await updateMemberReportingAction(new FormData(form));
      if (!result.success) {
        setError(result.error);
        return;
      }
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Update reporting line"
      title="Update reporting line"
      description="Choose who a person reports to."
      triggerVariant="secondary"
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
          <Field label="Person" htmlFor="reporting-person" required>
            <Select id="reporting-person" name="employeeId" required defaultValue="">
              <option value="">Select person</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Reports to" htmlFor="reporting-manager">
            <Select id="reporting-manager" name="managerId" defaultValue="">
              <option value="">No manager</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.label}
                </option>
              ))}
            </Select>
          </Field>
          <FormError message={error} />
          <FormDialogActions pending={pending} onCancel={close} submitLabel="Save reporting line" />
        </form>
      )}
    </FormDialog>
  );
}
