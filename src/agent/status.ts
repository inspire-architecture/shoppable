import type { LimitReason } from "./events";

// What GET /api/agent/status answers. This file has no server code in it, so
// the workspace may import the type.

/**
 * Where the visitor stands with the tools:
 * - "not-configured": this copy of the site has no sign-in, so nobody can use them;
 * - "signed-out", "unconfirmed": sign in, or confirm the email address, first;
 * - "ok": the tools can be used;
 * - "quota", "paused", "unavailable": a limit stops new pictures for now.
 */
export type ToolAccount = "not-configured" | "signed-out" | "unconfirmed" | "ok" | LimitReason;

export type AgentStatus = {
  /** The model key and the image key are set, and sign-in is configured. */
  connected: boolean;
  account: ToolAccount;
  /** The month's free designs of a signed-in user. Null when none applies or it is unknown. */
  designs: { used: number; limit: number } | null;
};

const ACCOUNTS: readonly string[] = [
  "not-configured",
  "signed-out",
  "unconfirmed",
  "ok",
  "quota",
  "paused",
  "unavailable",
];

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** The status in an answer of the endpoint, or null when it is not one. */
export function parseAgentStatus(value: unknown): AgentStatus | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const { connected, account, designs } = value as Record<string, unknown>;
  if (typeof connected !== "boolean" || typeof account !== "string" || !ACCOUNTS.includes(account)) {
    return null;
  }
  const allowance =
    typeof designs === "object" && designs !== null
      ? (designs as Record<string, unknown>)
      : null;
  return {
    connected,
    account: account as ToolAccount,
    designs:
      allowance !== null && isCount(allowance.used) && isCount(allowance.limit)
        ? { used: allowance.used, limit: allowance.limit }
        : null,
  };
}
