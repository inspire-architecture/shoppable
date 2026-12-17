"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Makes a design the chosen one of its room in a project, then shows the page again. */
export function ChooseDesign({
  projectId,
  room,
  designId,
  label,
  failed,
}: {
  projectId: string;
  room: string;
  designId: string;
  label: string;
  failed: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const choose = async () => {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch(`/api/projects/${projectId}/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ room, designId }),
      });
      if (response.ok) {
        router.refresh();
        return;
      }
      setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-2">
      <button type="button" className="pill pill-ghost pill-sm self-start" disabled={busy} onClick={() => void choose()}>
        {label}
      </button>
      {error ? (
        <p role="alert" className="field-error">
          {failed}
        </p>
      ) : null}
    </div>
  );
}
