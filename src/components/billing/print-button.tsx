"use client";

/** Prints the page; the print styles leave out everything but the list. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="pill pill-ghost pill-sm print:hidden" onClick={() => window.print()}>
      {label}
    </button>
  );
}
