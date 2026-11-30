"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { PillButton } from "@/components/ui/pill-button";

/**
 * The button that sends the form it is in. While the form is on its way the
 * button cannot be pressed again and says so to a screen reader.
 */
export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  size = "md",
  disabled = false,
  className = "w-full",
}: {
  children: ReactNode;
  /** Read out while the form is being sent. */
  pendingLabel: string;
  variant?: "primary" | "ghost";
  size?: "md" | "sm";
  disabled?: boolean;
  className?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <PillButton
      type="submit"
      variant={variant}
      size={size}
      className={className}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
    >
      {children}
      {pending ? <span className="sr-only">: {pendingLabel}</span> : null}
    </PillButton>
  );
}
