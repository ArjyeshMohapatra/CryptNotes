"use client";

import { useEffect, type ReactNode } from "react";
import { Loader2, X } from "lucide-react";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type ConfirmModalProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "danger";
  loading?: boolean;
  children?: ReactNode;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
};

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = PORTAL_MESSAGES.common.confirm,
  cancelLabel = PORTAL_MESSAGES.common.cancel,
  variant = "default",
  loading = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) {
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const confirmClasses =
    variant === "danger"
      ? "bg-red-500/90 text-white hover:bg-red-500"
      : "bg-accent text-btn-ink hover:bg-accent-hover";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-message"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[28px] border border-white/10 bg-surface-elevated p-6 text-foreground shadow-2xl shadow-black/50"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="confirm-modal-title"
            className="text-lg font-semibold tracking-tight text-white"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close dialog"
            className="rounded-full p-1.5 text-subtle transition hover:bg-white/10 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p
          id="confirm-modal-message"
          className="mt-2.5 text-sm leading-relaxed text-muted"
        >
          {message}
        </p>

        {children && <div className="mt-4">{children}</div>}

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-full border border-white/10 bg-rail px-4 py-2 text-xs font-medium text-text-soft transition hover:bg-white/10 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold transition disabled:opacity-60 cursor-pointer ${confirmClasses}`}
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
