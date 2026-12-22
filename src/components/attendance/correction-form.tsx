"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitCorrectionAction } from "@/actions/attendance/corrections";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";

export function CorrectionRequestForm({ defaultDate }: { defaultDate: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    startTransition(async () => {
      const result = await submitCorrectionAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Request correction</Button>
      <Dialog
        open={open}
        title="Request a correction"
        description="Submit corrected check-in or check-out times for review."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Work date" htmlFor="workDate" required>
            <Input id="workDate" type="date" name="workDate" required defaultValue={defaultDate} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Requested check-in" htmlFor="checkInTime">
              <Input id="checkInTime" type="time" name="checkInTime" />
            </Field>
            <Field label="Requested check-out" htmlFor="checkOutTime">
              <Input id="checkOutTime" type="time" name="checkOutTime" />
            </Field>
          </div>
          <Field label="Reason" htmlFor="reason" required>
            <Textarea id="reason" name="reason" required minLength={5} />
          </Field>
          <Field
            label="Supporting attachment"
            htmlFor="correction-attachment"
            hint="Required when the attendance policy asks for evidence. PDF, JPEG, PNG, or WebP."
          >
            <Input
              id="correction-attachment"
              name="attachment"
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
            />
          </Field>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Submitting..." : "Submit correction"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
