"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  archiveEmployeeDocumentAction,
  uploadEmployeeDocumentAction,
} from "@/actions/employees/documents";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, FormError, FormSuccess, Input, Select } from "@/components/ui/field";
import { DOCUMENT_CATEGORIES } from "@/lib/hrms-constants";
import { documentCategoryLabel } from "@/lib/status-labels";

export function DocumentUploadForm({ employeeId }: { employeeId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("employeeId", employeeId);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await uploadEmployeeDocumentAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setMessage("Document uploaded.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Upload document</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" htmlFor="document-title" required>
          <Input id="document-title" name="title" required />
        </Field>
        <Field label="Category" htmlFor="document-category" required>
          <Select id="document-category" name="category" defaultValue="OTHER" required>
            {DOCUMENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {documentCategoryLabel(category)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Expiry date" htmlFor="expiresOn">
          <Input id="expiresOn" name="expiresOn" type="date" />
        </Field>
        <Field
          label="File"
          htmlFor="document-file"
          required
          hint="PDF, JPEG, PNG, or WebP up to 10 MB. Files stay private."
        >
          <Input id="document-file" name="file" type="file" required />
        </Field>
      </div>
      <FormError message={error} />
      <FormSuccess message={message} />
      <Button type="submit" loading={pending}>
        {pending ? "Uploading..." : "Upload document"}
      </Button>
    </form>
  );
}

export function ArchiveDocumentButton({ documentId }: { documentId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <ConfirmButton
      label="Archive"
      title="Archive this document?"
      description="The file remains stored, but it will no longer appear in the employee document list."
      confirmLabel="Archive"
      disabled={pending}
      onConfirm={() =>
        startTransition(async () => {
          await archiveEmployeeDocumentAction(documentId);
          router.refresh();
        })
      }
    />
  );
}
