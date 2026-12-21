"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitCorrectionAction } from "@/actions/attendance/corrections";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

export function CorrectionRequestForm({ defaultDate }: { defaultDate: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await submitCorrectionAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setMessage("Correction request submitted.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Request a correction</h2>
      <label className="block text-sm">
        Work date
        <input
          type="date"
          name="workDate"
          required
          defaultValue={defaultDate}
          className={`${fieldClass} mt-1`}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Requested check-in
          <input type="time" name="checkInTime" className={`${fieldClass} mt-1`} />
        </label>
        <label className="block text-sm">
          Requested check-out
          <input type="time" name="checkOutTime" className={`${fieldClass} mt-1`} />
        </label>
      </div>
      <label className="block text-sm">
        Reason
        <textarea name="reason" required minLength={5} className={`${fieldClass} mt-1`} />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Submitting..." : "Submit correction"}
      </button>
      {error ? (
        <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </form>
  );
}
