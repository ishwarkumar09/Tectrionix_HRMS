"use client";

import { FormEvent, useState, useTransition } from "react";
import { updateOrganizationSettingsAction } from "@/actions/settings/organization";
import {
  DATE_FORMAT_OPTIONS,
  WEEK_START_OPTIONS,
} from "@/lib/organization-format";

type OrganizationSettingsFormProps = {
  organizationName: string;
  timezone: string;
  dateFormat: string;
  weekStartsOn: number;
  timeZones: string[];
};

export function OrganizationSettingsForm({
  organizationName,
  timezone,
  dateFormat,
  weekStartsOn,
  timeZones,
}: OrganizationSettingsFormProps) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setMessage(null);
    setError(null);

    startTransition(async () => {
      const result = await updateOrganizationSettingsAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage("Organization settings saved.");
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <div className="space-y-2">
        <label htmlFor="organizationName" className="block text-sm font-medium">
          Organization name
        </label>
        <input
          id="organizationName"
          name="organizationName"
          defaultValue={organizationName}
          required
          className="w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2"
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="timezone" className="block text-sm font-medium">
          Timezone
        </label>
        <select
          id="timezone"
          name="timezone"
          defaultValue={timezone}
          className="w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2"
        >
          {timeZones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="dateFormat" className="block text-sm font-medium">
            Date format
          </label>
          <select
            id="dateFormat"
            name="dateFormat"
            defaultValue={dateFormat}
            className="w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2"
          >
            {DATE_FORMAT_OPTIONS.map((format) => (
              <option key={format} value={format}>
                {format}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="weekStartsOn" className="block text-sm font-medium">
            Week starts on
          </label>
          <select
            id="weekStartsOn"
            name="weekStartsOn"
            defaultValue={String(weekStartsOn)}
            className="w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2"
          >
            {WEEK_START_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error ? (
        <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="rounded-lg border border-border px-3 py-2 text-sm text-foreground">
          {message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Saving..." : "Save settings"}
      </button>
    </form>
  );
}
