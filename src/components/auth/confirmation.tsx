"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { CheckIcon, MailIcon } from "@/components/ui/icons";

/**
 * What replaces a form once it has been sent: "Check your email", or "Your
 * password has been changed". It takes focus when it appears, so the change is
 * read out and the next Tab goes to its links.
 */
export function Confirmation({
  title,
  icon = "mail",
  children,
}: {
  title: string;
  icon?: "mail" | "check";
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <div role="status">
      <span className="flex size-11 items-center justify-center rounded-full border border-line-strong bg-raised">
        {icon === "mail" ? <MailIcon /> : <CheckIcon />}
      </span>
      <h2 ref={heading} tabIndex={-1} className="t-h3 mt-5 outline-none">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-muted">{children}</div>
    </div>
  );
}
