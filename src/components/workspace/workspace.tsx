"use client";

import Link from "next/link";
import {
  type DragEvent,
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
} from "react";
import type { AgentEvent, Attachments, ChatTurn, LimitReason } from "@/agent/events";
import { type AgentStatus, parseAgentStatus, type ToolAccount } from "@/agent/status";
import { signInPath } from "@/auth/return-path";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { BrandMark, PlusIcon } from "@/components/ui/icons";
import type { Locale } from "@/i18n/locales";
import { readMarketChoice, rememberMarketChoice } from "@/lib/market-choice";
import { formatPrice } from "@/lib/format";
import { mediaSrc } from "@/lib/media";
import { roomTypeLabel } from "@/tools/room-types";
import { getLocalizedStyle } from "@/tools/styles";
import type { ToolDefinition, ToolSettings } from "@/tools/types";
import type { Region } from "@/markets/region";
import { currencyOf } from "./budget-control";
import { AttachmentTray, ChatLog, Composer, FileButton } from "./chat";
import { ControlsPanel } from "./controls-panel";
import { prepareImage } from "./prepare-image";
import { type ProjectChoice, ProjectPicker } from "./project-picker";
import { readAgentEvents } from "./stream";
import {
  type AttachmentKind,
  type AttachmentState,
  type ChatMessage,
  fill,
  type RenderEvent,
  type ReplyPart,
  type WorkspaceLabels,
} from "./types";
import { uploadImage } from "./upload";

export type { WorkspaceLabels } from "./types";

/** Limits of the agent endpoint (src/agent/request.ts). */
const MAX_TURNS = 40;
const MAX_TURN_LENGTH = 4000;

type Connection = "checking" | "connected" | "not-connected" | "unreachable";

/** What the server said about the agent and about this visitor, once it has answered. */
type Standing = "checking" | "unreachable" | AgentStatus;

const initialSettings: ToolSettings = {
  market: "GB",
  roomType: null,
  style: null,
  budget: { max: null },
  requirements: "",
};

type LogAction =
  /** A request starts: the user's message, if it is new, and an empty reply. */
  | { type: "ask"; user: ChatMessage | null; replyId: string }
  | { type: "part"; replyId: string; part: ReplyPart }
  | { type: "finish"; replyId: string }
  | { type: "drop"; replyId: string };

function settle(parts: ReplyPart[]): ReplyPart[] {
  return parts.map((part) => (part.kind === "status" && part.active ? { ...part, active: false } : part));
}

function logReducer(messages: ChatMessage[], action: LogAction): ChatMessage[] {
  switch (action.type) {
    case "ask":
      return [
        ...messages,
        ...(action.user ? [action.user] : []),
        { id: action.replyId, role: "assistant", parts: [], streaming: true },
      ];
    case "drop":
      return messages.filter((message) => message.id !== action.replyId);
    case "finish":
      return messages.map((message) =>
        message.id === action.replyId && message.role === "assistant"
          ? { ...message, parts: settle(message.parts), streaming: false }
          : message,
      );
    case "part":
      return messages.map((message) => {
        if (message.id !== action.replyId || message.role !== "assistant") {
          return message;
        }
        const last = message.parts.at(-1);
        // Pieces of text that follow each other are one piece of the reply.
        if (action.part.kind === "text" && last?.kind === "text") {
          return {
            ...message,
            parts: [...message.parts.slice(0, -1), { kind: "text", text: last.text + action.part.text }],
          };
        }
        // Whatever comes next means the step before it is over.
        return { ...message, parts: [...settle(message.parts), action.part] };
      });
  }
}

/** The chat opens with the tool's first message, from the agent. */
function openingLog(tool: ToolDefinition): ChatMessage[] {
  return [
    {
      id: "opening",
      role: "assistant",
      parts: [{ kind: "text", text: tool.brief.firstMessage }],
      streaming: false,
    },
  ];
}

function replyText(parts: readonly ReplyPart[]): string {
  return parts
    .map((part) => (part.kind === "text" ? part.text : ""))
    .join("")
    .trim();
}

/**
 * A line for the agent about the products of a picture. The agent's own reply
 * does not repeat the list, so without this it would not know, at the next
 * message, which products are in the picture the user is looking at.
 */
function productsNote(render: RenderEvent): string {
  const lines = render.items.map(
    (item) =>
      `${item.productId} × ${item.quantity} (${item.name}, ${formatPrice(item.price, render.currency, "en")} each)`,
  );
  return `[Workspace note: the picture shown last placed these catalogue products: ${lines.join("; ")}. Total ${formatPrice(render.total, render.currency, "en")}.]`;
}

/** The conversation as the agent endpoint takes it: at most 40 turns, ending with the user's. */
export function toTurns(messages: readonly ChatMessage[]): ChatTurn[] {
  const turns: ChatTurn[] = [];
  let note: string | null = null;
  for (const message of messages) {
    if (message.role === "assistant") {
      const text = replyText(message.parts);
      if (text !== "") {
        turns.push({ role: "assistant", text: text.slice(0, MAX_TURN_LENGTH).trim() });
      }
      for (const part of message.parts) {
        if (part.kind === "render") {
          note = part.render.items.length > 0 ? productsNote(part.render) : null;
        }
      }
    } else {
      const text = note === null ? message.text : `${message.text}\n\n${note}`;
      turns.push({ role: "user", text: text.slice(0, MAX_TURN_LENGTH).trim() });
      note = null;
    }
  }
  return turns.slice(-MAX_TURNS);
}

/** The settings at a glance: "UK · Living room · Japandi · up to £2,000". */
export function summarise(
  tool: Pick<ToolDefinition, "controls">,
  settings: ToolSettings,
  locale: Locale,
  labels: WorkspaceLabels["summary"],
  roomTypes: WorkspaceLabels["brief"]["roomTypes"],
): string {
  const parts: string[] = [];
  for (const control of tool.controls) {
    if (control === "market") {
      parts.push(labels.markets[settings.market]);
    } else if (control === "roomType") {
      parts.push(settings.roomType === null ? labels.anyRoom : roomTypeLabel(settings.roomType, roomTypes));
    } else if (control === "style") {
      const style = settings.style === null ? undefined : getLocalizedStyle(settings.style, locale);
      parts.push(style?.name ?? labels.anyStyle);
    } else if (control === "budget") {
      const max = settings.budget.max;
      parts.push(
        max === null
          ? labels.noLimit
          : fill(labels.upTo, { amount: formatPrice(max, currencyOf(settings.market), locale) }),
      );
    } else if (settings.requirements.trim() !== "") {
      parts.push(labels.requirements);
    } else if (tool.controls.length === 1) {
      parts.push(labels.noRequirements);
    }
  }
  const line = parts.join(" · ");
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/**
 * Asks the server whether the agent is connected and where this visitor
 * stands with it. Null when the question was withdrawn before it was answered.
 */
/** The visitor's country and the market it starts in; null when it cannot be read. */
async function readRegion(locale: Locale, signal: AbortSignal): Promise<Region | null> {
  try {
    const response = await fetch(`/api/region?locale=${locale}`, { cache: "no-store", signal });
    if (!response.ok) return null;
    const body = (await response.json()) as Partial<Region>;
    const market = body.market === "GB" || body.market === "DE" ? body.market : null;
    if (market === null || typeof body.served !== "boolean" && body.served !== null) return null;
    return { country: typeof body.country === "string" ? body.country : null, market, served: body.served ?? null };
  } catch {
    return null;
  }
}

/** The name of a country in the page's language, or its code when the browser cannot name it. */
function countryName(code: string, locale: Locale): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

async function readStanding(signal?: AbortSignal): Promise<Standing | null> {
  try {
    const response = await fetch("/api/agent/status", {
      cache: "no-store",
      credentials: "same-origin",
      signal,
    });
    const status = response.ok ? parseAgentStatus(await response.json()) : null;
    return status ?? "unreachable";
  } catch {
    return signal?.aborted ? null : "unreachable";
  }
}

/** The server's readable message and its reason from a refusal, when it sent them. */
async function readRefusal(response: Response): Promise<{ message: string | null; reason: string | null }> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null) {
      const { error, reason } = body as Record<string, unknown>;
      return {
        message: typeof error === "string" && error !== "" ? error : null,
        reason: typeof reason === "string" ? reason : null,
      };
    }
  } catch {
    // Not JSON: a proxy's error page, for example. Its text is not shown.
  }
  return { message: null, reason: null };
}

function isLimit(reason: string | null): reason is LimitReason {
  return reason === "quota" || reason === "paused" || reason === "unavailable";
}

/** A limit of one paid project, not of the visitor: the chat stays open. */
function isProjectLimit(reason: string | null): boolean {
  return reason !== null && reason.startsWith("project-");
}

function previewOf(file: File): string | null {
  try {
    return typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null;
  } catch {
    return null;
  }
}

/**
 * A tool's workspace: the chat with the tool's agent, and beside it the
 * brief, whose values go with every message. The conversation lives here, in
 * the browser, and nowhere else.
 *
 * Nothing is simulated. Whether the agent is connected, and whether this
 * visitor is signed in and has free designs left, is asked of the server.
 * Until the chat can be used there is a notice where the message box would
 * be: that the agent is not connected, a "Sign in to use this tool" panel,
 * or what stops new designs for now. The page itself is public; only using
 * the tool needs an account.
 */
export function Workspace({
  tool,
  locale,
  labels,
}: {
  tool: ToolDefinition;
  locale: Locale;
  labels: WorkspaceLabels;
}) {
  const briefId = useId();
  const [standing, setStanding] = useState<Standing>("checking");
  // The market starts as the page's country and can be changed independently of the language.
  const [settings, setSettings] = useState<ToolSettings>(() => ({
    ...initialSettings,
    market: locale === "de" ? "DE" : "GB",
  }));
  /** Set once the visitor picks a market themselves; their choice is never overridden. */
  const marketChosen = useRef(false);
  const [region, setRegion] = useState<Region | null>(null);
  const [messages, dispatch] = useReducer(logReducer, tool, openingLog);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<AttachmentState | null>(null);
  const [reference, setReference] = useState<AttachmentState | null>(null);
  const [briefOpen, setBriefOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [project, setProject] = useState<ProjectChoice>(null);
  /** The customer chose a free design over a paid project themselves. */
  const [pickedFree, setPickedFree] = useState(false);

  const counter = useRef(0);
  const request = useRef<AbortController | null>(null);
  const uploads = useRef<Partial<Record<AttachmentKind, { file: File; controller: AbortController }>>>({});
  const previews = useRef<string[]>([]);

  const applyStanding = useCallback((result: Standing | null) => {
    if (result !== null) {
      setStanding(result);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void readStanding(controller.signal).then(applyStanding);
    return () => controller.abort();
  }, [applyStanding]);

  // The visitor's country decides the market they start in, unless it is not
  // known or the visitor chose a market on an earlier visit: that choice wins.
  useEffect(() => {
    const remembered = readMarketChoice();
    if (remembered !== null && !marketChosen.current) {
      marketChosen.current = true;
      setSettings((current) => ({ ...current, market: remembered }));
    }
    const controller = new AbortController();
    void readRegion(locale, controller.signal).then((found) => {
      if (found === null || controller.signal.aborted) return;
      setRegion(found);
      if (found.served === null || marketChosen.current) return;
      setSettings((current) => ({ ...current, market: found.market }));
    });
    return () => controller.abort();
  }, [locale]);

  const changeSettings = (next: ToolSettings) => {
    if (next.market !== settings.market) {
      marketChosen.current = true;
      rememberMarketChoice(next.market);
    }
    setSettings(next);
  };
  const marketNote =
    region !== null && region.served === false && region.country !== null && settings.market === region.market
      ? fill(labels.brief.marketNotServed, { country: countryName(region.country, locale) })
      : null;

  const connection: Connection =
    typeof standing === "string" ? standing : standing.connected ? "connected" : "not-connected";
  const account: ToolAccount | null = typeof standing === "string" ? null : standing.account;
  const designs = typeof standing === "string" ? null : standing.designs;
  /** The user's paid projects; undefined while payments are off. */
  const projects = typeof standing === "string" ? undefined : standing.projects;
  const billing = projects === undefined ? null : getBillingCopy(locale);
  /**
   * With the month's free designs used up, a customer with a paid project
   * designs with it: the first project with designs left is chosen for them,
   * unless they chose a free design themselves.
   */
  const firstUsable = projects?.find((p) => p.designsLeft > 0);
  const chosenProject: ProjectChoice =
    project ??
    (account === "quota" && !pickedFree && firstUsable !== undefined && billing !== null
      ? { id: firstUsable.id, room: firstUsable.rooms[0] ?? billing.defaultRoom }
      : null);
  const chooseProject = (next: ProjectChoice) => {
    setProject(next);
    setPickedFree(next === null);
  };
  /**
   * The project the next design is for, as the request carries it: only a
   * project that still has designs left, and a room name that is not blank.
   */
  const projectOf = (): { project?: { id: string; room: string } } => {
    const current =
      chosenProject === null ? undefined : projects?.find((p) => p.id === chosenProject.id && p.designsLeft > 0);
    if (chosenProject === null || current === undefined || billing === null) {
      return {};
    }
    return { project: { id: current.id, room: chosenProject.room.trim() || billing.defaultRoom } };
  };
  /**
   * The chat can be used: connected, signed in, and no limit in the way. A
   * paid project with designs left is not held back by the free allowance.
   */
  const ready =
    connection === "connected" &&
    (account === "ok" || (account === "quota" && projectOf().project !== undefined));

  /** The server said something new about this visitor: signed out, or at a limit. */
  const setAccount = (next: ToolAccount) =>
    setStanding((current) => (typeof current === "string" ? current : { ...current, account: next }));

  // Leaving the page ends whatever is under way and frees the previews.
  useEffect(() => {
    const pending = uploads.current;
    const made = previews.current;
    return () => {
      request.current?.abort();
      for (const upload of Object.values(pending)) {
        upload.controller.abort();
      }
      for (const preview of made) {
        URL.revokeObjectURL(preview);
      }
    };
  }, []);

  const nextId = () => {
    counter.current += 1;
    return `m${counter.current}`;
  };

  /** A refusal that is about the visitor, not about the message: the workspace changes state. */
  const applyRefusal = (status: number, reason: string | null): boolean => {
    if (status === 401) {
      setAccount(reason === "unconfirmed" ? "unconfirmed" : "signed-out");
      return true;
    }
    if (isLimit(reason)) {
      setAccount(reason);
      return true;
    }
    if (status === 503) {
      setStanding((current) => (typeof current === "string" ? current : { ...current, connected: false }));
      return true;
    }
    return false;
  };

  const setAttachment = (
    kind: AttachmentKind,
    update: (current: AttachmentState | null) => AttachmentState | null,
  ) => (kind === "photo" ? setPhoto(update) : setReference(update));

  const startUpload = (kind: AttachmentKind, file: File) => {
    if (!ready) {
      return;
    }
    uploads.current[kind]?.controller.abort();
    const preview = previewOf(file);
    if (preview !== null) {
      previews.current.push(preview);
    }
    const base: AttachmentState = {
      name: file.name,
      status: "uploading",
      progress: 0,
      preview,
      url: null,
      size: null,
      error: null,
    };

    const controller = new AbortController();
    const upload = { file, controller };
    uploads.current[kind] = upload;
    // False once the picture was removed or replaced, or the page was left.
    const current = () => uploads.current[kind] === upload && !controller.signal.aborted;
    setAttachment(kind, () => base);

    void (async () => {
      // The picture is made small enough to send first: at most 2048 px on
      // the long side, as a JPEG. What is uploaded is that, not the file chosen.
      const prepared = await prepareImage(file);
      if (!current()) {
        return;
      }
      if (!prepared.ok) {
        // Trying the same file again would end the same way.
        delete uploads.current[kind];
        setAttachment(kind, (state) =>
          state ? { ...state, status: "error", error: labels.attachments[prepared.problem] } : state,
        );
        return;
      }

      const result = await uploadImage(prepared.file, {
        signal: controller.signal,
        onProgress: (share) => {
          if (current()) {
            setAttachment(kind, (state) => (state ? { ...state, progress: share } : state));
          }
        },
      });
      if (!current()) {
        return;
      }
      if (result.ok) {
        setAttachment(kind, (state) =>
          state
            ? {
                ...state,
                status: "ready",
                progress: 1,
                url: result.url,
                size: { width: result.width, height: result.height },
              }
            : state,
        );
      } else if (result.status === 401) {
        // No longer signed in: the sign-in panel takes the place of the chat.
        delete uploads.current[kind];
        setAttachment(kind, () => null);
        setAccount("signed-out");
      } else if (result.reason !== "aborted") {
        setAttachment(kind, (state) =>
          state
            ? {
                ...state,
                status: "error",
                // The server writes its reasons in English; another language gets its own words.
                error: (locale === "en" ? result.message : null) ?? labels.attachments.failed,
              }
            : state,
        );
      }
    })();
  };

  const removeAttachment = (kind: AttachmentKind) => {
    uploads.current[kind]?.controller.abort();
    delete uploads.current[kind];
    setAttachment(kind, () => null);
  };

  const retryUpload = (kind: AttachmentKind) => {
    const upload = uploads.current[kind];
    if (upload) {
      startUpload(kind, upload.file);
    } else {
      setAttachment(kind, () => null);
    }
  };

  /** Asks the agent for a reply to a conversation that ends with the user's message. */
  const run = async (history: readonly ChatMessage[], replyId: string) => {
    if (!ready) {
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);

    // The pictures as they are when the message is sent.
    const sentPhoto = photo?.status === "ready" && photo.url !== null && photo.size !== null ? photo : null;
    const sentReference =
      tool.acceptsReference && reference?.status === "ready" && reference.url !== null
        ? reference
        : null;
    const attachments: Attachments = {
      photoUrl: sentPhoto?.url ?? null,
      photoSize: sentPhoto?.size ?? null,
      referenceUrl: sentReference?.url ?? null,
    };
    const before = sentPhoto ? (sentPhoto.preview ?? mediaSrc(sentPhoto.url ?? "")) : null;
    const sentProject = projectOf();
    const sentBudget = settings.budget.max;

    const spoken: string[] = [];
    let text = "";
    const add = (part: ReplyPart) => dispatch({ type: "part", replyId, part });
    const fail = (message: string) => {
      add({ kind: "error", message });
      spoken.push(message);
    };
    const show = (event: Exclude<AgentEvent, { type: "done" }>) => {
      if (event.type === "text") {
        text += event.text;
        add({ kind: "text", text: event.text });
      } else if (event.type === "status") {
        add({ kind: "status", message: event.message, active: true });
        setAnnouncement(event.message);
      } else if (event.type === "limit") {
        // No picture was made, and none will be for now: say why, and let the
        // notice take the place of the message box.
        add({ kind: "notice", message: event.message });
        spoken.push(event.message);
        if (isProjectLimit(event.reason)) {
          // Only the project is spent: the chat stays, the next design is a
          // free one, and the projects are read again.
          chooseProject(null);
          void readStanding().then(applyStanding);
        } else {
          setAccount(event.reason);
        }
      } else if (event.type === "render") {
        add({ kind: "render", render: event, before, aspect: sentPhoto?.size ?? null, budget: sentBudget });
        const forProject = sentProject.project;
        if (forProject !== undefined) {
          if (event.preview === true) {
            // The design was not added to the project: read where it stands now.
            void readStanding().then(applyStanding);
          } else {
            // One of the project's designs is used, and its room may be new.
            setStanding((current) =>
              typeof current === "string" || current.projects === undefined
                ? current
                : {
                    ...current,
                    projects: current.projects.map((p) =>
                      p.id !== forProject.id
                        ? p
                        : {
                            ...p,
                            designsLeft: Math.max(0, p.designsLeft - 1),
                            rooms: p.rooms.includes(forProject.room) ? p.rooms : [...p.rooms, forProject.room],
                            roomsLeft: p.rooms.includes(forProject.room) ? p.roomsLeft : Math.max(0, p.roomsLeft - 1),
                          },
                    ),
                  },
            );
          }
        } else {
          // One more of the month's free designs is used.
          setStanding((current) =>
            typeof current === "string" || current.designs === null
              ? current
              : { ...current, designs: { ...current.designs, used: current.designs.used + 1 } },
          );
        }
        spoken.push(
          event.items.length > 0
            ? fill(labels.result.announcedWithList, {
                total: formatPrice(event.total, event.currency, locale),
              })
            : labels.result.announced,
        );
      } else {
        fail(event.message);
      }
    };

    let dropped = false;
    try {
      const response = await fetch(`/api/agent/${encodeURIComponent(tool.slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, settings, turns: toTurns(history), attachments, ...sentProject }),
        cache: "no-store",
        credentials: "same-origin",
        signal: controller.signal,
      });

      if (!response.ok || response.body === null) {
        const refusal = await readRefusal(response);
        if (applyRefusal(response.status, refusal.reason)) {
          // Not a reply: the workspace itself changes state.
          dropped = true;
          dispatch({ type: "drop", replyId });
        } else {
          fail(refusal.message ?? labels.errors.refused);
          if (isProjectLimit(refusal.reason)) {
            // The project is spent or gone: the next design is a free one.
            chooseProject(null);
            void readStanding().then(applyStanding);
          }
        }
      } else {
        let finished = false;
        for await (const event of readAgentEvents(response.body, controller.signal)) {
          if (event.type === "done") {
            finished = true;
            break;
          }
          show(event);
        }
        if (!finished) {
          fail(controller.signal.aborted ? labels.errors.stopped : labels.errors.interrupted);
        }
      }
    } catch {
      fail(controller.signal.aborted ? labels.errors.stopped : labels.errors.network);
    } finally {
      if (request.current === controller) {
        request.current = null;
      }
      if (!dropped) {
        dispatch({ type: "finish", replyId });
        const said = [text.trim(), ...spoken].filter((line) => line !== "").join(" ");
        if (said !== "") {
          setAnnouncement(`${labels.agent}: ${said}`);
        }
      }
      setBusy(false);
    }
  };

  const uploading = photo?.status === "uploading" || reference?.status === "uploading";

  const send = (text: string) => {
    if (busy || uploading) {
      return;
    }
    const user: ChatMessage = { id: nextId(), role: "user", text };
    const replyId = nextId();
    dispatch({ type: "ask", user, replyId });
    void run([...messages, user], replyId);
  };

  const last = messages.at(-1);
  const canRetry =
    !busy &&
    ready &&
    last?.role === "assistant" &&
    last.parts.some((part) => part.kind === "error") &&
    messages.at(-2)?.role === "user";

  const retry = () => {
    if (!canRetry || last === undefined) {
      return;
    }
    const replyId = nextId();
    dispatch({ type: "drop", replyId: last.id });
    dispatch({ type: "ask", user: null, replyId });
    void run(messages.slice(0, -1), replyId);
  };

  const started = messages.some((message) => message.role === "user");

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files[0];
    if (file) {
      startUpload("photo", file);
    }
  };

  const lead =
    ready && photo === null && !started ? (
      <div
        className="ws-drop-area"
        data-over={dragOver}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        <FileButton
          label={labels.attachments.dropTitle}
          className="ws-drop"
          onPick={(file) => startUpload("photo", file)}
        >
          <span className="ws-drop-icon">
            <PlusIcon />
          </span>
          <span className="ws-drop-title">{labels.attachments.dropTitle}</span>
          <span className="ws-drop-body">{labels.attachments.dropBody}</span>
        </FileButton>
      </div>
    ) : null;

  const stateLabel =
    connection === "checking"
      ? null
      : connection === "connected"
        ? labels.connection.connected
        : labels.connection.notConnected;

  const toolPath = `/${locale}/tools/${tool.slug}`;
  const left = designs === null ? null : Math.max(designs.limit - designs.used, 0);

  // What stands in for the message box (a notice, the sign-in panel) comes
  // before the conversation; the message box itself comes after it.
  const compose = (
    <div className="ws-compose">
      {connection === "checking" ? (
        <p role="status" className="ws-notice-line">
          <span aria-hidden="true" className="ws-step-dot" />
          {labels.connection.checking}
          <noscript>{` ${labels.connection.noScript}`}</noscript>
        </p>
      ) : null}

      {connection === "not-connected" && account === "not-configured" ? (
        <div role="status" className="ws-notice">
          <p className="ws-notice-title">{labels.account.notConfiguredTitle}</p>
          <p className="ws-notice-body">{labels.account.notConfiguredBody}</p>
        </div>
      ) : null}

      {connection === "not-connected" && account !== "not-configured" ? (
        <div role="status" className="ws-notice">
          <p className="ws-notice-title">{labels.connection.notConnectedTitle}</p>
          <p className="ws-notice-body">{labels.connection.notConnectedBody}</p>
        </div>
      ) : null}

      {connection === "unreachable" ? (
        <div role="status" className="ws-notice">
          <p className="ws-notice-title">{labels.connection.unreachableTitle}</p>
          <p className="ws-notice-body">{labels.connection.unreachableBody}</p>
          <button
            type="button"
            className="pill pill-ghost pill-sm mt-4"
            onClick={() => {
              setStanding("checking");
              void readStanding().then(applyStanding);
            }}
          >
            {labels.connection.checkAgain}
          </button>
        </div>
      ) : null}

      {connection === "connected" && account === "signed-out" ? (
        <div role="status" className="ws-notice ws-gate" data-gate="sign-in">
          <p className="ws-notice-title">{labels.account.signInTitle}</p>
          <p className="ws-notice-body">{labels.account.signInBody}</p>
          <p className="ws-gate-actions">
            <Link href={signInPath(toolPath)} className="pill pill-primary pill-sm">
              {labels.account.signIn}
            </Link>
            <Link
              href={`/${locale}/sign-up?returnTo=${encodeURIComponent(toolPath)}`}
              className="pill pill-ghost pill-sm"
            >
              {labels.account.create}
            </Link>
          </p>
        </div>
      ) : null}

      {connection === "connected" && account === "unconfirmed" ? (
        <div role="status" className="ws-notice ws-gate" data-gate="unconfirmed">
          <p className="ws-notice-title">{labels.account.unconfirmedTitle}</p>
          <p className="ws-notice-body">{labels.account.unconfirmedBody}</p>
          <p className="ws-gate-actions">
            <Link href={`/${locale}/account`} className="pill pill-ghost pill-sm">
              {labels.account.toAccount}
            </Link>
          </p>
        </div>
      ) : null}

      {connection === "connected" && account === "quota" && !ready ? (
        <div role="status" className="ws-notice ws-gate" data-gate="quota">
          <p className="ws-notice-title">{labels.account.quotaTitle}</p>
          <p className="ws-notice-body">
            {designs === null
              ? labels.account.quotaBodyPlain
              : fill(designs.limit === 1 ? labels.account.quotaBodyOne : labels.account.quotaBody, {
                  limit: designs.limit,
                })}
          </p>
          {designs !== null ? (
            <div
              role="img"
              aria-label={fill(labels.account.meter, { used: designs.used, limit: designs.limit })}
              className="meter ws-gate-meter"
            >
              <div className="meter-fill" style={{ transform: "scaleX(1)" }} />
            </div>
          ) : null}
          <p className="ws-gate-actions">
            <Link href={`/${locale}/account/designs`} className="pill pill-ghost pill-sm">
              {labels.account.myDesigns}
            </Link>
            {billing !== null ? (
              <Link href={`/${locale}/pricing`} className="pill pill-sm">
                {billing.orders.toPricing}
              </Link>
            ) : null}
          </p>
        </div>
      ) : null}

      {connection === "connected" && (account === "paused" || account === "unavailable") ? (
        <div role="status" className="ws-notice ws-gate" data-gate={account}>
          <p className="ws-notice-title">
            {account === "paused" ? labels.account.pausedTitle : labels.account.unavailableTitle}
          </p>
          <p className="ws-notice-body">
            {account === "paused" ? labels.account.pausedBody : labels.account.unavailableBody}
          </p>
          {account === "unavailable" ? (
            <button
              type="button"
              className="pill pill-ghost pill-sm mt-4"
              onClick={() => {
                setStanding("checking");
                void readStanding().then(applyStanding);
              }}
            >
              {labels.connection.checkAgain}
            </button>
          ) : null}
        </div>
      ) : null}

      {ready ? (
        <>
          <div className="ws-attach-row">
            <AttachmentTray
              photo={photo}
              reference={tool.acceptsReference ? reference : undefined}
              onPick={startUpload}
              onRemove={removeAttachment}
              onRetry={retryUpload}
              labels={labels.attachments}
            />
            {photo === null ? (
              <p className="ws-attach-note">{labels.attachments.noPhoto}</p>
            ) : null}
          </div>
          <div className="ws-summary">
            <p className="ws-summary-line">
              <span className="ws-summary-label">{labels.summary.label}</span>
              <span data-testid="brief-summary">
                {summarise(tool, settings, locale, labels.summary, labels.brief.roomTypes)}
              </span>
            </p>
            <button
              type="button"
              className="ws-text-button ws-brief-toggle"
              aria-expanded={briefOpen}
              aria-controls={briefId}
              onClick={() => setBriefOpen((open) => !open)}
            >
              {briefOpen ? labels.brief.hide : labels.brief.show}
            </button>
          </div>
          <Composer
            busy={busy}
            blockedReason={uploading ? labels.attachments.waiting : null}
            onSend={send}
            onStop={() => request.current?.abort()}
            labels={labels.composer}
          />
        </>
      ) : null}
    </div>
  );

  return (
    <section
      aria-label={fill(labels.region, { name: tool.name })}
      className="ws"
      data-connection={connection}
      data-account={account ?? undefined}
      data-ready={ready}
      data-brief-open={briefOpen}
    >
      <div className="ws-bar">
        <BrandMark width={20} height={20} className="shrink-0" />
        <p className="ws-bar-title">{tool.name}</p>
        {stateLabel !== null ? (
          <p className="ws-bar-state" data-on={connection === "connected"}>
            <span aria-hidden="true" />
            {stateLabel}
          </p>
        ) : null}
        {ready && left !== null && designs !== null ? (
          <p className="ws-bar-allowance">
            {/* The full sentence, and a short form where the bar is narrow. */}
            <span className="ws-bar-allowance-long" data-testid="designs-left">
              <span className="t-figure">{left}</span> {fill(labels.account.left, { limit: designs.limit })}
            </span>
            <span className="ws-bar-allowance-short">
              <span className="t-figure">{left}</span> {fill(labels.account.leftShort, { limit: designs.limit })}
            </span>
          </p>
        ) : null}
      </div>

      <div className="ws-body">
        {ready ? null : compose}
        <ChatLog
          messages={messages}
          toolName={tool.name}
          locale={locale}
          labels={labels}
          canRetry={canRetry}
          onRetry={retry}
          onVariation={!busy && ready && !uploading ? () => send(labels.result.variationPrompt) : null}
          lead={lead}
        />

        <aside id={briefId} aria-label={labels.brief.title} className="ws-brief">
          <div className="ws-brief-head">
            <p className="t-label">{labels.brief.title}</p>
            <p className="ws-field-hint">{labels.brief.note}</p>
          </div>
          {projects !== undefined && billing !== null ? (
            <ProjectPicker projects={projects} value={chosenProject} onChange={chooseProject} copy={billing} />
          ) : null}
          <ControlsPanel
            tool={tool}
            settings={settings}
            onChange={changeSettings}
            locale={locale}
            labels={labels.brief}
            marketNote={marketNote}
          />
        </aside>

        {ready ? compose : null}
      </div>

      <p className="sr-only" aria-live="polite" data-announcer>
        {announcement}
      </p>
    </section>
  );
}
