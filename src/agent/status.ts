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

/** A paid project the workspace can make pictures with. */
export type StatusProject = {
  id: string;
  name: string;
  packageCode: "basic" | "smart" | "complete";
  designsLeft: number;
  rooms: string[];
  roomsLeft: number;
};

export type AgentStatus = {
  /** The model key and the image key are set, and sign-in is configured. */
  connected: boolean;
  account: ToolAccount;
  /** The month's free designs of a signed-in user. Null when none applies or it is unknown. */
  designs: { used: number; limit: number } | null;
  /** The user's active projects. Present only while payments are on. */
  projects?: StatusProject[];
};

function parseProject(value: unknown): StatusProject | null {
  if (typeof value !== "object" || value === null) return null;
  const p = value as Record<string, unknown>;
  if (
    typeof p.id !== "string" ||
    typeof p.name !== "string" ||
    (p.packageCode !== "basic" && p.packageCode !== "smart" && p.packageCode !== "complete") ||
    !isCount(p.designsLeft) ||
    !isCount(p.roomsLeft) ||
    !Array.isArray(p.rooms) ||
    !p.rooms.every((r) => typeof r === "string")
  ) {
    return null;
  }
  return {
    id: p.id,
    name: p.name,
    packageCode: p.packageCode,
    designsLeft: p.designsLeft,
    rooms: p.rooms as string[],
    roomsLeft: p.roomsLeft,
  };
}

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
  const { connected, account, designs, projects } = value as Record<string, unknown>;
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
    ...(Array.isArray(projects)
      ? { projects: projects.map(parseProject).filter((p): p is StatusProject => p !== null) }
      : {}),
  };
}
