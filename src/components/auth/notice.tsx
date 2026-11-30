import type { ReactNode } from "react";
import { AlertIcon } from "@/components/ui/icons";

/**
 * An outlined box with a message: a problem with a form (`role="alert"`, so it
 * is read out when it appears) or a calm note about the page (`role="status"`
 * or `"note"`).
 */
export function Notice({
  title,
  children,
  role = "note",
  plain = false,
  id,
}: {
  title?: string;
  children?: ReactNode;
  role?: "alert" | "status" | "note";
  /** For a notice that lies on the page instead of on a card. */
  plain?: boolean;
  id?: string;
}) {
  return (
    <div id={id} role={role} tabIndex={-1} className={plain ? "notice notice-plain" : "notice"}>
      <AlertIcon />
      <div className="min-w-0">
        {title ? <p className="notice-title">{title}</p> : null}
        {children ? <p className={title ? "notice-body mt-0.5" : undefined}>{children}</p> : null}
      </div>
    </div>
  );
}
