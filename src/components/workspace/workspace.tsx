"use client";

import { useEffect, useState } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import type { ToolDefinition } from "@/tools/types";

export type WorkspaceLabels = Dictionary["tools"]["workspace"];

type Connection = "checking" | "connected" | "not-connected";

/**
 * A tool's workspace. It asks the server whether the agent is connected and
 * shows the tool's opening message; without a connection it says so.
 */
export function Workspace({
  tool,
  labels,
}: {
  tool: ToolDefinition;
  locale: Locale;
  labels: WorkspaceLabels;
}) {
  const [connection, setConnection] = useState<Connection>("checking");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/agent/status", { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        const connected =
          typeof body === "object" && body !== null && "connected" in body && body.connected === true;
        setConnection(connected ? "connected" : "not-connected");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setConnection("not-connected");
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <section
      aria-label={labels.region.replace("{name}", tool.name)}
      className="ws"
      data-connection={connection}
    >
      <div className="ws-log">
        <p className="ws-author">{labels.agent}</p>
        <p className="ws-bubble">{tool.brief.firstMessage}</p>
      </div>
      {connection === "checking" ? (
        <p role="status" className="ws-notice t-small text-muted">
          {labels.checking}
        </p>
      ) : null}
      {connection === "not-connected" ? (
        <div role="status" className="ws-notice">
          <p className="font-semibold">{labels.notConnectedTitle}</p>
          <p className="t-small mt-1.5 text-muted">{labels.notConnectedBody}</p>
        </div>
      ) : null}
    </section>
  );
}
