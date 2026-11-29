import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowRightIcon } from "./icons";

type Props = {
  children: ReactNode;
  /** "primary": ink fill, one per view. "ghost": outlined. */
  variant?: "primary" | "ghost";
  size?: "md" | "sm";
  /** Appends an arrow that nudges forward on hover. */
  arrow?: boolean;
  className?: string;
  /** With `href` the pill is a link and the button attributes are ignored. */
  href?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

/** The site's button: a full-radius pill, as a link or as a button. */
export function PillButton({
  children,
  variant = "primary",
  size = "md",
  arrow = false,
  className,
  href,
  type = "button",
  ...buttonProps
}: Props) {
  const classes = [
    "pill",
    variant === "primary" ? "pill-primary" : "pill-ghost",
    size === "sm" ? "pill-sm" : null,
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const content = (
    <>
      {children}
      {arrow ? <ArrowRightIcon className="pill-arrow" width={18} height={18} /> : null}
    </>
  );

  if (href !== undefined) {
    return (
      <Link href={href} className={classes}>
        {content}
      </Link>
    );
  }
  return (
    <button type={type} className={classes} {...buttonProps}>
      {content}
    </button>
  );
}
