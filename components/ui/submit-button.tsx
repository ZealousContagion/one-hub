"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/**
 * Submit button that reports its own pending state. Keeps every form in the app
 * from double-submitting on a slow Hub wifi connection.
 */
export function SubmitButton({
  children,
  pendingLabel = "Working…",
  variant = "primary",
  size = "md",
  className,
  formAction,
  disabled,
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "gold";
  size?: "sm" | "md" | "lg";
  className?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      className={cn(className)}
      disabled={pending || disabled}
      aria-busy={pending}
      formAction={formAction}
    >
      {pending ? pendingLabel : children}
    </Button>
  );
}
