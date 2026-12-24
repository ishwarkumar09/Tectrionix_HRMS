"use client";

import { useState } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export function FormDialog({
  triggerLabel,
  title,
  description,
  size = "md",
  triggerVariant = "primary",
  triggerSize = "md",
  defaultOpen = false,
  children,
}: {
  triggerLabel: string;
  title: string;
  description?: string;
  size?: "md" | "lg" | "xl";
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  defaultOpen?: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <>
      <Button variant={triggerVariant} size={triggerSize} onClick={() => setOpen(true)}>
        {triggerLabel}
      </Button>
      <Dialog
        open={open}
        title={title}
        description={description}
        size={size}
        onClose={() => setOpen(false)}
      >
        {children(() => setOpen(false))}
      </Dialog>
    </>
  );
}

export function FormDialogActions({
  pending,
  onCancel,
  submitLabel,
}: {
  pending: boolean;
  onCancel: () => void;
  submitLabel: string;
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" disabled={pending} onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" loading={pending}>
        {submitLabel}
      </Button>
    </div>
  );
}
