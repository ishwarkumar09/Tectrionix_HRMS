"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOrganizationSettingsAction } from "@/actions/settings/organization";
import { Button } from "@/components/ui/button";
import { Field, FormError, FormSuccess, Input, Select } from "@/components/ui/field";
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
  const router = useRouter();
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
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="max-w-2xl space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <Field label="Organization name" htmlFor="organizationName" required>
        <Input
          id="organizationName"
          name="organizationName"
          defaultValue={organizationName}
          required
        />
      </Field>
      <Field label="Timezone" htmlFor="timezone" required>
        <Select id="timezone" name="timezone" defaultValue={timezone}>
          {timeZones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date format" htmlFor="dateFormat">
          <Select id="dateFormat" name="dateFormat" defaultValue={dateFormat}>
            {DATE_FORMAT_OPTIONS.map((format) => (
              <option key={format} value={format}>
                {format}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Week starts on" htmlFor="weekStartsOn">
          <Select id="weekStartsOn" name="weekStartsOn" defaultValue={String(weekStartsOn)}>
            {WEEK_START_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <FormError message={error} />
      <FormSuccess message={message} />
      <Button type="submit" loading={pending}>
        {pending ? "Saving..." : "Save settings"}
      </Button>
    </form>
  );
}
