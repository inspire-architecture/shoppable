"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { StatusProject } from "@/agent/status";
import type { AttachResult } from "@/billing/source";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import type { Locale } from "@/i18n/locales";

type Failure = Exclude<AttachResult, "ok"> | "error";
const FAILURES: readonly string[] = [
  "used-up",
  "rooms",
  "unavailable",
  "no-design",
];

/**
 * The way to unlock a preview: one design of a paid project that has designs
 * left, for a room; or, without such a project, the packages. Only a project
 * the server accepts unlocks the design; this page then shows it again.
 */
export function Unlock({
  locale,
  designId,
  projects,
}: {
  locale: Locale;
  designId: string;
  projects: StatusProject[];
}) {
  const copy = getBillingCopy(locale);
  const id = useId();
  const router = useRouter();
  const usable = projects.filter((project) => project.designsLeft > 0);
  const [room, setRoom] = useState(usable[0]?.rooms[0] ?? copy.defaultRoom);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  const use = async (projectId: string) => {
    setBusy(true);
    setFailure(null);
    try {
      const response = await fetch(`/api/projects/${projectId}/attach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          designId,
          room: room.trim() || copy.defaultRoom,
        }),
      });
      const body: unknown = await response.json().catch(() => null);
      const result =
        typeof body === "object" && body !== null
          ? (body as Record<string, unknown>).result
          : undefined;
      if (response.ok && result === "ok") {
        router.refresh();
        return;
      }
      setFailure(
        typeof result === "string" && FAILURES.includes(result)
          ? (result as Failure)
          : "error",
      );
    } catch {
      setFailure("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="notice notice-plain flex-col gap-4"
      data-testid="unlock"
    >
      <h2 id={`${id}-title`} className="t-heading">
        {copy.unlock.title}
      </h2>
      <p>{copy.unlock.lead}</p>
      {usable.length === 0 ? (
        <Link
          href={`/${locale}/pricing?design=${designId}`}
          className="pill pill-sm self-start"
        >
          {copy.unlock.buy}
        </Link>
      ) : (
        <>
          <div className="field">
            <label htmlFor={`${id}-room`} className="field-label">
              {copy.unlock.room}
            </label>
            <input
              id={`${id}-room`}
              className="field-input"
              maxLength={60}
              list={`${id}-rooms`}
              value={room}
              onChange={(event) => setRoom(event.target.value)}
            />
            <datalist id={`${id}-rooms`}>
              {[...new Set(usable.flatMap((project) => project.rooms))].map(
                (name) => (
                  <option key={name} value={name} />
                ),
              )}
            </datalist>
          </div>
          <div className="flex flex-wrap gap-3">
            {usable.map((project) => (
              <button
                key={project.id}
                type="button"
                className="pill pill-sm"
                disabled={busy}
                onClick={() => void use(project.id)}
              >
                {copy.unlock.useProject(project.name)}
              </button>
            ))}
          </div>
          {failure !== null ? (
            <p role="alert" className="field-error">
              {copy.unlock.failed[failure]}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
