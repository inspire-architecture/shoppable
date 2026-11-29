"use client";

import {
  type DragEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
} from "react";
import type { AgentEvent, Attachments, ChatTurn } from "@/agent/events";
import { BrandMark, PlusIcon } from "@/components/ui/icons";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import { mediaSrc } from "@/lib/media";
import { getStyle } from "@/tools/styles";
import type { ToolDefinition, ToolSettings } from "@/tools/types";
import {
  ACCESS_HEADER,
  checkAccessCode,
  forgetAccessCode,
  readAccessCode,
  storeAccessCode,
} from "./access-code";
import { currencyOf } from "./budget-control";
import { AttachmentTray, ChatLog, Composer, FileButton } from "./chat";
import { ControlsPanel } from "./controls-panel";
import { prepareImage } from "./prepare-image";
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
): string {
  const parts: string[] = [];
  for (const control of tool.controls) {
    if (control === "market") {
      parts.push(labels.markets[settings.market]);
    } else if (control === "roomType") {
      parts.push(settings.roomType ?? labels.anyRoom);
    } else if (control === "style") {
      const style = settings.style === null ? undefined : getStyle(settings.style);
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
 * Asks the server whether the agent is connected. Null when the question was
 * withdrawn before it was answered.
 */
async function readConnection(signal?: AbortSignal): Promise<Connection | null> {
  try {
    const response = await fetch("/api/agent/status", { cache: "no-store", signal });
    const body: unknown = response.ok ? await response.json() : null;
    if (typeof body !== "object" || body === null || !("connected" in body)) {
      return "unreachable";
    }
    return body.connected === true ? "connected" : "not-connected";
  } catch {
    return signal?.aborted ? null : "unreachable";
  }
}

/** The server's readable message from a refusal, when it sent one. */
async function refusalMessage(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "error" in body) {
      return typeof body.error === "string" && body.error !== "" ? body.error : null;
    }
  } catch {
    // Not JSON: a proxy's error page, for example. Its text is not shown.
  }
  return null;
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
 * Nothing is simulated. Whether the agent is connected is asked of the
 * server; while it is not, there is a notice where the message box would be.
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
  const [connection, setConnection] = useState<Connection>("checking");
  const [code, setCode] = useState<string | null>(null);
  const [accessNotice, setAccessNotice] = useState<string | null>(null);
  const [settings, setSettings] = useState(initialSettings);
  const [messages, dispatch] = useReducer(logReducer, tool, openingLog);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<AttachmentState | null>(null);
  const [reference, setReference] = useState<AttachmentState | null>(null);
  const [briefOpen, setBriefOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const counter = useRef(0);
  const request = useRef<AbortController | null>(null);
  const uploads = useRef<Partial<Record<AttachmentKind, { file: File; controller: AbortController }>>>({});
  const previews = useRef<string[]>([]);

  const applyConnection = useCallback((result: Connection | null) => {
    if (result === null) {
      return;
    }
    if (result === "connected") {
      setCode(readAccessCode());
    }
    setConnection(result);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void readConnection(controller.signal).then(applyConnection);
    return () => controller.abort();
  }, [applyConnection]);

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

  /** The server turned the code away: ask for it again. */
  const loseAccess = () => {
    forgetAccessCode();
    setCode(null);
    setAccessNotice(labels.access.rejected);
  };

  const setAttachment = (
    kind: AttachmentKind,
    update: (current: AttachmentState | null) => AttachmentState | null,
  ) => (kind === "photo" ? setPhoto(update) : setReference(update));

  const startUpload = (kind: AttachmentKind, file: File) => {
    if (code === null) {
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

      const result = await uploadImage(prepared.file, code, {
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
        delete uploads.current[kind];
        setAttachment(kind, () => null);
        loseAccess();
      } else if (result.reason !== "aborted") {
        setAttachment(kind, (state) =>
          state
            ? { ...state, status: "error", error: result.message ?? labels.attachments.failed }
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
    if (code === null) {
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
      } else if (event.type === "render") {
        add({ kind: "render", render: event, before, aspect: sentPhoto?.size ?? null });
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
        headers: { "Content-Type": "application/json", [ACCESS_HEADER]: code },
        body: JSON.stringify({ settings, turns: toTurns(history), attachments }),
        cache: "no-store",
        signal: controller.signal,
      });

      if (response.status === 401 || response.status === 503) {
        // Not a reply: the workspace itself changes state.
        await response.body?.cancel().catch(() => {});
        dropped = true;
        dispatch({ type: "drop", replyId });
        if (response.status === 401) {
          loseAccess();
        } else {
          setConnection("not-connected");
        }
      } else if (!response.ok || response.body === null) {
        fail((await refusalMessage(response)) ?? labels.errors.refused);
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
    code !== null &&
    connection === "connected" &&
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

  const ready = connection === "connected" && code !== null;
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

  // What stands in for the message box (a notice, the access-code form) comes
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

      {connection === "not-connected" ? (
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
              setConnection("checking");
              void readConnection().then(applyConnection);
            }}
          >
            {labels.connection.checkAgain}
          </button>
        </div>
      ) : null}

      {connection === "connected" && code === null ? (
        <AccessForm
          toolSlug={tool.slug}
          notice={accessNotice}
          onAccepted={(accepted) => {
            storeAccessCode(accepted);
            setAccessNotice(null);
            setCode(accepted);
          }}
          labels={labels.access}
        />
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
                {summarise(tool, settings, locale, labels.summary)}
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
        {ready ? (
          <button
            type="button"
            className="ws-text-button ml-auto"
            onClick={() => {
              request.current?.abort();
              // An upload under way was sent with the code; it goes too.
              for (const kind of ["photo", "reference"] as const) {
                if ((kind === "photo" ? photo : reference)?.status === "uploading") {
                  removeAttachment(kind);
                }
              }
              forgetAccessCode();
              setCode(null);
              setAccessNotice(null);
            }}
          >
            {labels.access.forget}
          </button>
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
          lead={lead}
        />

        <aside id={briefId} aria-label={labels.brief.title} className="ws-brief">
          <div className="ws-brief-head">
            <p className="t-label">{labels.brief.title}</p>
            <p className="ws-field-hint">{labels.brief.note}</p>
          </div>
          <ControlsPanel
            tool={tool}
            settings={settings}
            onChange={setSettings}
            locale={locale}
            labels={labels.brief}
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

/** Asks for the access code and checks it with the server before it is kept. */
function AccessForm({
  toolSlug,
  notice,
  onAccepted,
  labels,
}: {
  toolSlug: string;
  /** Why the form is shown again, when a stored code was turned away. */
  notice: string | null;
  onAccepted: (code: string) => void;
  labels: WorkspaceLabels["access"];
}) {
  const id = useId();
  const [value, setValue] = useState("");
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState(notice);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = value.trim();
    if (code === "" || checking) {
      return;
    }
    setChecking(true);
    setProblem(null);
    const result = await checkAccessCode(toolSlug, code);
    if (result === "accepted") {
      onAccepted(code);
      return;
    }
    setChecking(false);
    setProblem(result === "rejected" ? labels.rejected : labels.failed);
  };

  return (
    <form className="ws-notice ws-access" onSubmit={submit}>
      <p className="ws-notice-title">{labels.title}</p>
      <p className="ws-notice-body">{labels.body}</p>
      <div className="ws-access-row">
        <label htmlFor={`${id}-code`} className="sr-only">
          {labels.label}
        </label>
        <input
          id={`${id}-code`}
          type="password"
          className="ws-input"
          autoComplete="off"
          spellCheck={false}
          placeholder={labels.label}
          aria-describedby={problem !== null ? `${id}-problem` : undefined}
          aria-invalid={problem !== null}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <button type="submit" className="pill pill-primary pill-sm" disabled={checking || value.trim() === ""}>
          {checking ? labels.checking : labels.submit}
        </button>
      </div>
      {problem !== null ? (
        <p id={`${id}-problem`} role="alert" className="ws-access-problem">
          {problem}
        </p>
      ) : null}
    </form>
  );
}
