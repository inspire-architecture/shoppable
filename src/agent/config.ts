import "server-only";

/** The model the agents run on unless AGENT_MODEL names another. */
export const DEFAULT_AGENT_MODEL = "claude-sonnet-5-5";

export type AgentEnv = {
  anthropicApiKey: string | null;
  falKey: string | null;
  accessCode: string | null;
  model: string;
};

export type ConnectedAgentEnv = AgentEnv & {
  anthropicApiKey: string;
  falKey: string;
  accessCode: string;
};

function read(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

/**
 * The agent's secrets and model id. They are read here and nowhere else, at
 * request time and only on the server. Never log or return the result.
 */
export function readAgentEnv(): AgentEnv {
  return {
    anthropicApiKey: read(process.env.ANTHROPIC_API_KEY),
    falKey: read(process.env.FAL_KEY),
    accessCode: read(process.env.TOOLS_ACCESS_CODE),
    model: read(process.env.AGENT_MODEL) ?? DEFAULT_AGENT_MODEL,
  };
}

/**
 * Whether the agents can run: both keys are set, and so is the access code,
 * without which every request is refused.
 */
export function isConnected(env: AgentEnv): env is ConnectedAgentEnv {
  return env.anthropicApiKey !== null && env.falKey !== null && env.accessCode !== null;
}
