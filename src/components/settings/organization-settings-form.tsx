"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOrganizationSettingsAction } from "@/actions/settings/organization";
import { Field, FormError, FormSuccess, Input, Select } from "@/components/ui/field";
import { FormDialog, FormDialogActions } from "@/components/ui/form-dialog";
import {
  DATE_FORMAT_OPTIONS,
  WEEK_START_OPTIONS,
} from "@/lib/organization-format";

type OrganizationSettingsFormProps = {
  organizationName: string;
  timezone: string;
  dateFormat: string;
  weekStartsOn: number;
  auditRetentionDays: number;
  documentRetentionDays: number;
  timeZones: string[];
};

export function OrganizationSettingsForm({
  organizationName,
  timezone,
  dateFormat,
  weekStartsOn,
  auditRetentionDays,
  documentRetentionDays,
  timeZones,
}: OrganizationSettingsFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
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
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Edit settings"
      title="Organization settings"
      description="Update the organization name, timezone, date format, and retention policy."
      size="lg"
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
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
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Audit retention (days)"
              htmlFor="auditRetentionDays"
              hint="Expired audit rows older than this are removed by the reminders job."
            >
              <Input
                id="auditRetentionDays"
                name="auditRetentionDays"
                type="number"
                min={30}
                max={3650}
                defaultValue={auditRetentionDays}
                required
              />
            </Field>
            <Field
              label="Document retention (days)"
              htmlFor="documentRetentionDays"
              hint="Archived documents stay stored until an administrator archives or replaces them. This value records the retention policy."
            >
              <Input
                id="documentRetentionDays"
                name="documentRetentionDays"
                type="number"
                min={30}
                max={3650}
                defaultValue={documentRetentionDays}
                required
              />
            </Field>
          </div>
          <FormError message={error} />
          <FormSuccess message={message} />
          <FormDialogActions pending={pending} onCancel={close} submitLabel="Save settings" />
        </form>
      )}
    </FormDialog>
  );
}
