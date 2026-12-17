import { z } from "zod";
import { getStyle } from "@/tools/styles";

// The body of POST /api/agent/[tool]. This file has no server code in it, so
// the workspace may import the type.

export const MAX_TURNS = 40;
export const MAX_TURN_LENGTH = 4000;
export const MAX_REQUIREMENTS_LENGTH = 1000;
const MAX_ROOM_TYPE_LENGTH = 60;
const MAX_BUDGET = 10_000_000;
const MAX_IMAGE_SIDE = 50_000;

const httpsUrl = z
  .string()
  .max(2000, "must be at most 2000 characters")
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "must be an https:// URL");

const side = z
  .number()
  .int("must be a whole number")
  .min(1, "must be at least 1")
  .max(MAX_IMAGE_SIDE, `must be at most ${MAX_IMAGE_SIDE}`);

const settingsSchema = z.strictObject({
  market: z.enum(["GB", "DE"], "must be GB or DE"),
  // A short label such as "Living room", not free text: it goes into the
  // agent's instructions as it is.
  roomType: z
    .string()
    .trim()
    .max(MAX_ROOM_TYPE_LENGTH, `must be at most ${MAX_ROOM_TYPE_LENGTH} characters`)
    .regex(/^[\p{L}\p{N} '&/-]*$/u, "must be a plain name, such as Living room")
    .nullable(),
  style: z
    .string()
    .refine((slug) => getStyle(slug) !== undefined, "must be a known style")
    .nullable(),
  budget: z.strictObject({
    max: z
      .number()
      .int("must be a whole number")
      .min(0, "must be 0 or more")
      .max(MAX_BUDGET, `must be at most ${MAX_BUDGET}`)
      .nullable(),
  }),
  requirements: z
    .string()
    .max(MAX_REQUIREMENTS_LENGTH, `must be at most ${MAX_REQUIREMENTS_LENGTH} characters`),
});

const turnSchema = z.strictObject({
  role: z.enum(["user", "assistant"], "must be user or assistant"),
  text: z
    .string()
    .trim()
    .min(1, "must not be empty")
    .max(MAX_TURN_LENGTH, `must be at most ${MAX_TURN_LENGTH} characters`),
});

const attachmentsSchema = z
  .strictObject({
    photoUrl: httpsUrl.nullable(),
    photoSize: z.strictObject({ width: side, height: side }).nullable(),
    referenceUrl: httpsUrl.nullable(),
  })
  .refine((value) => (value.photoUrl === null) === (value.photoSize === null), {
    path: ["photoSize"],
    message: "must be set when photoUrl is set, and null when it is null",
  });

export const agentRequestSchema = z.strictObject({
  // The language of the page: the agent replies in it, and the server's own
  // messages are written in it. A request without it is English.
  locale: z.enum(["en", "de"], "must be en or de").default("en"),
  settings: settingsSchema,
  turns: z
    .array(turnSchema)
    .min(1, "must contain at least one message")
    .max(MAX_TURNS, `must contain at most ${MAX_TURNS} messages`)
    .refine((turns) => turns.length === 0 || turns[turns.length - 1].role === "user", {
      message: "must end with a message from the user",
    }),
  attachments: attachmentsSchema,
  // A paid project to make the picture with, and the room it is for. Only
  // sent while payments are on; the server checks the user's rights itself.
  project: z.strictObject({ id: z.uuid(), room: z.string().trim().min(1).max(60) }).optional(),
});

export type AgentRequestBody = z.infer<typeof agentRequestSchema>;

/** One line per problem, each as "<field path>: <reason>". */
export function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.length > 0 ? issue.path.join(".") : "body"}: ${issue.message}`)
    .join("; ");
}
