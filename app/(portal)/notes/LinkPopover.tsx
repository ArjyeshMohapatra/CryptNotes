"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Check, Copy, ExternalLink, Pencil, Play, Trash2, X } from "lucide-react";
import {
  FloatingVideoPlayer,
  parseVideoUrl,
  type ParsedVideo,
} from "./FloatingVideoPlayer";

type HoverLinkState = {
  href: string;
  text: string;
  from: number;
  to: number;
  top: number;
  left: number;
};

type LinkControlsProps = {
  editor: Editor | null;
  editOpen: boolean;
  editPos: { top: number; left: number };
  isMobileViewport?: boolean;
  editTarget: {
    href: string;
    text: string;
    from: number;
    to: number;
    isExisting: boolean;
  } | null;
  onRequestEdit: (target: {
    href: string;
    text: string;
    from: number;
    to: number;
    isExisting: boolean;
    top: number;
    left: number;
  }) => void;
  onCloseEdit: () => void;
};

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (
    /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed)
  ) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function LinkControls({
  editor,
  editOpen,
  editPos,
  isMobileViewport = false,
  editTarget,
  onRequestEdit,
  onCloseEdit,
}: LinkControlsProps) {
  const [hoverLink, setHoverLink] = useState<HoverLinkState | null>(null);
  const [activeVideo, setActiveVideo] = useState<ParsedVideo | null>(null);
  const [copied, setCopied] = useState(false);

  const editPopoverRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close edit popover on outside click or Escape
  useEffect(() => {
    if (!editOpen) return;

    function handleMouseDown(e: MouseEvent) {
      if (editPopoverRef.current?.contains(e.target as Node)) return;
      onCloseEdit();
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCloseEdit();
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [editOpen, onCloseEdit]);

  // Hover detection over <a> elements inside the TipTap editor
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const dom = editor.view.dom;

    function clearHideTimer() {
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    }

    function scheduleHide() {
      clearHideTimer();
      hideTimerRef.current = setTimeout(() => {
        setHoverLink(null);
      }, 180);
    }

    function handleMouseOver(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a") as HTMLAnchorElement | null;
      if (!anchor || !dom.contains(anchor)) return;

      clearHideTimer();

      const rect = anchor.getBoundingClientRect();
      const href = anchor.getAttribute("href") ?? anchor.href;
      const text = anchor.textContent ?? "";

      let from = 0;
      let to = 0;
      try {
        const startPos = editor!.view.posAtDOM(anchor, 0);
        const endPos = startPos + text.length;
        from = startPos;
        to = endPos;
      } catch {
        // Fallback if posAtDOM fails on detached node
      }

      const menuWidth = 260;
      const clampedLeft = Math.min(
        rect.left,
        Math.max(8, window.innerWidth - menuWidth - 8)
      );

      setHoverLink({
        href,
        text,
        from,
        to,
        top: rect.bottom + 6,
        left: clampedLeft,
      });
    }

    function handleMouseOut(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest("a")) {
        scheduleHide();
      }
    }

    dom.addEventListener("mouseover", handleMouseOver);
    dom.addEventListener("mouseout", handleMouseOut);

    return () => {
      clearHideTimer();
      dom.removeEventListener("mouseover", handleMouseOver);
      dom.removeEventListener("mouseout", handleMouseOut);
    };
  }, [editor]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  if (!editor) return null;

  function handleSaveLink(rawText: string, rawUrl: string) {
    if (!editor || !editTarget) return;

    const url = normalizeUrl(rawUrl);
    if (!url) {
      editor
        .chain()
        .focus()
        .setTextSelection({ from: editTarget.from, to: editTarget.to })
        .extendMarkRange("link")
        .unsetLink()
        .run();
      onCloseEdit();
      return;
    }

    const displayText = rawText.trim() || url;
    const { from, to } = editTarget;

    if (from === to) {
      editor
        .chain()
        .focus()
        .insertContentAt(from, {
          type: "text",
          text: displayText,
          marks: [{ type: "link", attrs: { href: url } }],
        })
        .run();
    } else {
      editor
        .chain()
        .focus()
        .insertContentAt(
          { from, to },
          {
            type: "text",
            text: displayText,
            marks: [{ type: "link", attrs: { href: url } }],
          }
        )
        .run();
    }

    onCloseEdit();
  }

  function handleRemoveLink(from: number, to: number) {
    if (!editor) return;
    editor
      .chain()
      .focus()
      .setTextSelection({ from, to })
      .extendMarkRange("link")
      .unsetLink()
      .run();
    setHoverLink(null);
    onCloseEdit();
  }

  async function handleCopyLink(href: string) {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  }

  const hoverVideo = hoverLink ? parseVideoUrl(hoverLink.href) : null;

  return (
    <>
      {/* Hover popup on links inside editor */}
      {hoverLink && !editOpen && (
        <div
          style={{ top: hoverLink.top, left: hoverLink.left }}
          onMouseEnter={() => {
            if (hideTimerRef.current) {
              clearTimeout(hideTimerRef.current);
              hideTimerRef.current = null;
            }
          }}
          onMouseLeave={() => {
            hideTimerRef.current = setTimeout(() => setHoverLink(null), 150);
          }}
          className="fixed z-40 flex max-w-[340px] items-center gap-1 rounded-full border border-accent/25 bg-rail/95 px-2.5 py-1.5 text-xs text-text-soft shadow-xl shadow-black/40 backdrop-blur-sm"
        >
          <a
            href={hoverLink.href}
            target="_blank"
            rel="noopener noreferrer"
            title={hoverLink.href}
            className="min-w-0 max-w-[150px] truncate px-1 text-[11px] text-accent hover:underline"
          >
            {hoverLink.href}
          </a>

          <span className="h-3.5 w-px shrink-0 bg-white/10" />

          {hoverVideo && (
            <button
              type="button"
              title="Play video"
              aria-label="Play video"
              onClick={() => {
                setActiveVideo(hoverVideo);
                setHoverLink(null);
              }}
              className="rounded p-1 text-accent transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
            </button>
          )}

          <a
            href={hoverLink.href}
            target="_blank"
            rel="noopener noreferrer"
            title="Open in new tab"
            aria-label="Open link in new tab"
            className="rounded p-1 text-subtle transition hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            title="Copy link"
            aria-label="Copy link"
            onClick={() => handleCopyLink(hoverLink.href)}
            className="rounded p-1 text-subtle transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            title="Edit link"
            aria-label="Edit link"
            onClick={() => {
              onRequestEdit({
                href: hoverLink.href,
                text: hoverLink.text,
                from: hoverLink.from,
                to: hoverLink.to,
                isExisting: true,
                top: hoverLink.top,
                left: hoverLink.left,
              });
              setHoverLink(null);
            }}
            className="rounded p-1 text-subtle transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Remove link"
            aria-label="Remove link"
            onClick={() => handleRemoveLink(hoverLink.from, hoverLink.to)}
            className="rounded p-1 text-subtle transition hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Insert / Edit Link Popover */}
      {editOpen && editTarget && (
        <div
          ref={editPopoverRef}
          style={
            isMobileViewport
              ? { bottom: 96, left: "50%", transform: "translateX(-50%)" }
              : {
                  top:
                    typeof window !== "undefined"
                      ? Math.max(
                          16,
                          Math.min(editPos.top, window.innerHeight - 280)
                        )
                      : editPos.top,
                  right: 16,
                }
          }
          className="fixed z-50 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-surface-elevated p-4 text-xs text-text-soft shadow-2xl shadow-black/50"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              {editTarget.isExisting ? "Edit link" : "Insert link"}
            </h3>
            <button
              type="button"
              onClick={onCloseEdit}
              aria-label="Close link dialog"
              className="rounded-full p-1 text-subtle hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <LinkEditForm
            key={`${editTarget.from}-${editTarget.to}-${editTarget.href}-${editTarget.text}`}
            initialText={editTarget.text}
            initialUrl={editTarget.href}
            isExisting={editTarget.isExisting}
            onSave={handleSaveLink}
            onRemove={() => handleRemoveLink(editTarget.from, editTarget.to)}
          />
        </div>
      )}

      {/* Floating resizable video player */}
      {activeVideo && (
        <FloatingVideoPlayer
          key={activeVideo.rawUrl}
          video={activeVideo}
          onClose={() => setActiveVideo(null)}
        />
      )}
    </>
  );
}

type LinkEditFormProps = {
  initialText: string;
  initialUrl: string;
  isExisting: boolean;
  onSave: (text: string, url: string) => void;
  onRemove: () => void;
};

function LinkEditForm({
  initialText,
  initialUrl,
  isExisting,
  onSave,
  onRemove,
}: LinkEditFormProps) {
  const [linkText, setLinkText] = useState(initialText);
  const [linkUrl, setLinkUrl] = useState(initialUrl);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave(linkText, linkUrl);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <label className="block space-y-1">
        <span className="text-[11px] text-subtle">Link text</span>
        <input
          type="text"
          value={linkText}
          onChange={(e) => setLinkText(e.target.value)}
          placeholder="Display text"
          className="w-full rounded-xl border border-white/10 bg-input px-3 py-2 text-xs text-white placeholder:text-dim outline-none focus:border-accent"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-[11px] text-subtle">URL</span>
        <input
          type="text"
          autoFocus
          value={linkUrl}
          onChange={(e) => setLinkUrl(e.target.value)}
          placeholder="https://example.com"
          className="w-full rounded-xl border border-white/10 bg-input px-3 py-2 text-xs text-white placeholder:text-dim outline-none focus:border-accent"
        />
      </label>

      <div className="flex items-center justify-between pt-1">
        {isExisting ? (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-full px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/15 cursor-pointer"
          >
            Remove
          </button>
        ) : (
          <span />
        )}

        <button
          type="submit"
          className="rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-btn-ink transition hover:bg-accent-hover cursor-pointer"
        >
          Save
        </button>
      </div>
    </form>
  );
}
