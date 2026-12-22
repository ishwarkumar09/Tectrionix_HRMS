"use client";

import { useState, useTransition } from "react";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

type ConfirmButtonProps = {
  label: string;
  title: string;
  description: string;
  confirmLabel?: string;
  className?: string;
  disabled?: boolean;
  destructive?: boolean;
  variant?: ButtonVariant;
  onConfirm: () => Promise<void> | void;
};

export function ConfirmButton({
  label,
  title,
  description,
  confirmLabel = "Confirm",
  className,
  disabled,
  destructive = false,
  variant,
  onConfirm,
}: ConfirmButtonProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <Button
        variant={variant ?? (destructive ? "danger" : "secondary")}
        size="sm"
        disabled={disabled || pending}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className={className}
      >
        {label}
      </Button>
      <Dialog
        open={open}
        title={title}
        description={description}
        onClose={() => {
          if (!pending) {
            setOpen(false);
          }
        }}
      >
        {error ? (
          <p className="mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            loading={pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                try {
                  await onConfirm();
                  setOpen(false);
                } catch (caught) {
                  setError(
                    caught instanceof Error
                      ? caught.message
                      : "The action could not be completed.",
                  );
                }
              });
            }}
          >
            {pending ? "Working..." : confirmLabel}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
