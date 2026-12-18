"use client";

import {
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { ArrowUpIcon, CheckIcon, CloseIcon, PlusIcon, StopIcon } from "@/components/ui/icons";
import type { Locale } from "@/i18n/locales";
import { mediaSrc } from "@/lib/media";
import { RenderResult } from "./render-result";
import {
  type AttachmentKind,
  type AttachmentState,
  type ChatMessage,
  fill,
  type ReplyPart,
  type WorkspaceLabels,
} from "./types";
import { UPLOAD_TYPES } from "./upload";

/** The longest message the composer takes. The server allows 4000 per turn. */
const MAX_MESSAGE_LENGTH = 3000;

/** How close to the end the log must be for new content to keep it there. */
const STICK_DISTANCE = 96;

/**
 * The conversation: every message in order. A reply is a list of parts (text,
 * steps, rendered pictures, errors) shown in the order they arrived. The log
 * scrolls inside its pane and follows new content while the reader is at the
 * end of it.
 */
export function ChatLog({
  messages,
  toolName,
  locale,
  labels,
  canRetry,
  onRetry,
  onVariation,
  lead,
}: {
  messages: readonly ChatMessage[];
  toolName: string;
  locale: Locale;
  labels: WorkspaceLabels;
  /** Whether the latest reply may be asked for again. */
  canRetry: boolean;
  onRetry: () => void;
  /** Asks for another take on the latest picture; null when nothing can be sent now. */
  onVariation: (() => void) | null;
  /** Shown above the messages while the conversation is empty: the drop target. */
  lead?: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    const node = scroller.current;
    if (node && stick.current) {
      node.scrollTop = node.scrollHeight;
    }
  }, [messages]);

  const lastIndex = messages.length - 1;

  return (
    <div
      ref={scroller}
      className="ws-log"
      // A box that scrolls must be reachable from the keyboard.
      role="group"
      aria-label={labels.conversation}
      tabIndex={0}
      onScroll={(event) => {
        const node = event.currentTarget;
        stick.current = node.scrollHeight - node.scrollTop - node.clientHeight < STICK_DISTANCE;
      }}
    >
      {lead}
      <ol aria-label={labels.conversation} className="ws-messages">
        {messages.map((message, index) =>
          message.role === "user" ? (
            <li key={message.id} data-role="user" className="ws-message">
              <p className="ws-author">{labels.you}</p>
              <p className="ws-bubble ws-text">{message.text}</p>
            </li>
          ) : (
            <li
              key={message.id}
              data-role="assistant"
              data-streaming={message.streaming}
              className="ws-message"
            >
              <p className="ws-author">{labels.agent}</p>
              {message.parts.map((part, partIndex) => (
                <Part
                  key={partIndex}
                  part={part}
                  toolName={toolName}
                  locale={locale}
                  labels={labels}
                  onRetry={canRetry && index === lastIndex && !message.streaming ? onRetry : null}
                  onVariation={index === lastIndex && !message.streaming ? onVariation : null}
                />
              ))}
              {message.streaming && message.parts.length === 0 ? (
                <p className="ws-typing" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </p>
              ) : null}
            </li>
          ),
        )}
      </ol>
    </div>
  );
}

function Part({
  part,
  toolName,
  locale,
  labels,
  onRetry,
  onVariation,
}: {
  part: ReplyPart;
  toolName: string;
  locale: Locale;
  labels: WorkspaceLabels;
  onRetry: (() => void) | null;
  onVariation: (() => void) | null;
}) {
  switch (part.kind) {
    case "text": {
      // A piece that follows a step or a picture starts with a paragraph break.
      const text = part.text.replace(/^\s+/, "");
      return text === "" ? null : (
        <p data-part="text" className="ws-bubble ws-text">
          {text}
        </p>
      );
    }
    case "status":
      return (
        <p data-part="status" data-active={part.active} className="ws-step">
          {part.active ? (
            <span aria-hidden="true" className="ws-step-dot" />
          ) : (
            <CheckIcon width={14} height={14} />
          )}
          {part.message}
        </p>
      );
    case "render":
      return (
        <div data-part="render">
          <RenderResult
            render={part.render}
            budget={part.budget}
            onVariation={onVariation}
            before={part.before}
            aspect={part.aspect}
            toolName={toolName}
            locale={locale}
            labels={labels.result}
          />
        </div>
      );
    case "notice":
      return (
        <div data-part="notice" className="ws-error">
          <p>{part.message}</p>
        </div>
      );
    case "error":
      return (
        <div data-part="error" className="ws-error">
          <p>{part.message}</p>
          {onRetry ? (
            <button type="button" className="pill pill-ghost pill-sm" onClick={onRetry}>
              {labels.errors.retry}
            </button>
          ) : null}
        </div>
      );
  }
}

/**
 * The message box. Enter sends, Shift and Enter breaks the line. While a
 * reply is streaming the box is disabled and the button stops the reply.
 */
export function Composer({
  busy,
  blockedReason,
  onSend,
  onStop,
  labels,
}: {
  /** A reply is streaming. */
  busy: boolean;
  /** Why a message cannot be sent right now, or null when it can. */
  blockedReason: string | null;
  onSend: (text: string) => void;
  onStop: () => void;
  labels: WorkspaceLabels["composer"];
}) {
  const id = useId();
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const wasBusy = useRef(false);

  // Disabling the box drops the focus; give it back when the reply is over.
  useEffect(() => {
    if (wasBusy.current && !busy && document.activeElement === document.body) {
      box.current?.focus();
    }
    wasBusy.current = busy;
  }, [busy]);

  const ready = text.trim() !== "" && !busy && blockedReason === null;

  const send = () => {
    if (!ready) {
      return;
    }
    onSend(text.trim());
    setText("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter while an input method is composing a word confirms the word.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    send();
  };

  return (
    <form
      className="ws-composer"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <label htmlFor={`${id}-box`} className="sr-only">
        {labels.label}
      </label>
      <textarea
        ref={box}
        id={`${id}-box`}
        className="ws-composer-box"
        // Grows with its lines where the browser cannot size it to its content.
        rows={Math.min(6, text.split("\n").length)}
        maxLength={MAX_MESSAGE_LENGTH}
        placeholder={labels.placeholder}
        aria-describedby={`${id}-hint`}
        disabled={busy}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {busy ? (
        <button type="button" className="ws-send" aria-label={labels.stop} onClick={onStop}>
          <StopIcon />
        </button>
      ) : (
        <button type="submit" className="ws-send" aria-label={labels.send} disabled={!ready}>
          <ArrowUpIcon />
        </button>
      )}
      <p id={`${id}-hint`} className="ws-composer-hint">
        {labels.hint}
      </p>
      {blockedReason !== null ? (
        <p role="status" className="ws-composer-blocked">
          {blockedReason}
        </p>
      ) : null}
    </form>
  );
}

const ACCEPT = UPLOAD_TYPES.join(",");

/**
 * The pictures that go with the conversation: the room photo and, for a tool
 * that takes one, a reference picture. Each is a button to choose a file, or
 * the chosen picture with its upload progress, a thumbnail, any error and a
 * remove button.
 */
export function AttachmentTray({
  photo,
  reference,
  onPick,
  onRemove,
  onRetry,
  labels,
}: {
  photo: AttachmentState | null;
  /** Leave out for a tool that takes no reference picture. */
  reference?: AttachmentState | null;
  onPick: (kind: AttachmentKind, file: File) => void;
  onRemove: (kind: AttachmentKind) => void;
  onRetry: (kind: AttachmentKind) => void;
  labels: WorkspaceLabels["attachments"];
}) {
  const slots: {
    kind: AttachmentKind;
    state: AttachmentState | null;
    name: string;
    add: string;
    remove: string;
  }[] = [
    { kind: "photo", state: photo, name: labels.photo, add: labels.addPhoto, remove: labels.removePhoto },
    ...(reference === undefined
      ? []
      : [
          {
            kind: "reference" as const,
            state: reference,
            name: labels.reference,
            add: labels.addReference,
            remove: labels.removeReference,
          },
        ]),
  ];

  return (
    <ul aria-label={labels.label} className="ws-attachments">
      {slots.map((slot) => (
        <li key={slot.kind}>
          {slot.state === null ? (
            <FileButton label={slot.add} onPick={(file) => onPick(slot.kind, file)} />
          ) : (
            <Attachment
              state={slot.state}
              name={slot.name}
              removeLabel={slot.remove}
              onRemove={() => onRemove(slot.kind)}
              onRetry={() => onRetry(slot.kind)}
              labels={labels}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

/** A file input dressed as a dashed button. */
export function FileButton({
  label,
  onPick,
  className = "ws-attach-add",
  children,
}: {
  label: string;
  onPick: (file: File) => void;
  className?: string;
  children?: ReactNode;
}) {
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Let the same file be chosen again after it was removed.
    event.target.value = "";
    if (file) {
      onPick(file);
    }
  };
  return (
    <label className={className}>
      <input type="file" className="sr-only" accept={ACCEPT} aria-label={label} onChange={onChange} />
      {children ?? (
        <>
          <PlusIcon width={16} height={16} />
          <span aria-hidden="true">{label}</span>
        </>
      )}
    </label>
  );
}

function Attachment({
  state,
  name,
  removeLabel,
  onRemove,
  onRetry,
  labels,
}: {
  state: AttachmentState;
  name: string;
  /** The remove button's name, a whole phrase in the page's language. */
  removeLabel: string;
  onRemove: () => void;
  onRetry: () => void;
  labels: WorkspaceLabels["attachments"];
}) {
  const percent = Math.round(state.progress * 100);
  const thumb = state.preview ?? (state.url === null ? null : mediaSrc(state.url));

  return (
    <div className="ws-attachment" data-status={state.status}>
      <span className="ws-attachment-thumb">
        {thumb !== null ? (
          // A local preview or a picture from this site's proxy: nothing to optimise.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt={name} width={96} height={96} decoding="async" />
        ) : null}
      </span>
      <span className="ws-attachment-text">
        <span className="ws-attachment-name">{name}</span>
        {state.status === "uploading" ? (
          <>
            <span className="ws-attachment-state">{fill(labels.uploading, { percent })}</span>
            <span
              role="progressbar"
              aria-label={name}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="ws-progress"
            >
              <span style={{ transform: `scaleX(${state.progress})` }} />
            </span>
          </>
        ) : null}
        {state.status === "ready" ? (
          <span className="ws-attachment-state">
            <CheckIcon width={12} height={12} />
            {labels.ready}
          </span>
        ) : null}
        {state.status === "error" ? (
          <>
            <span role="alert" className="ws-attachment-error">
              {state.error ?? labels.failed}
            </span>
            <button type="button" className="ws-text-button" onClick={onRetry}>
              {labels.retry}
            </button>
          </>
        ) : null}
      </span>
      <button
        type="button"
        className="ws-attachment-remove"
        aria-label={removeLabel}
        onClick={onRemove}
      >
        <CloseIcon width={14} height={14} />
      </button>
    </div>
  );
}
