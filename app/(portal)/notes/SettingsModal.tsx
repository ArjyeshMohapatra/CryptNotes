"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Shield,
  Trash2,
  User,
  X,
} from "lucide-react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { deriveAuthHash, rewrapMasterKey, type KdfParameters } from "@/libs/crypto-client";
import type { UserPreferencesDto } from "./models";

type SettingsTab = "profile" | "authentication" | "privacy";

type SettingsModalProps = {
  open: boolean;
  onClose: () => void;
  user: { id: string; username: string; email: string };
  preferences: UserPreferencesDto;
  onPreferencesChange: (next: UserPreferencesDto) => void;
  onLogout: () => Promise<void>;
  onLogoutAllDevices: () => Promise<void>;
  onAccountDeleted: () => Promise<void>;
};

export function SettingsModal({
  open,
  onClose,
  user,
  preferences,
  onPreferencesChange,
  onLogout,
  onLogoutAllDevices,
  onAccountDeleted,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>("profile");
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  // Shared modal state for App Lock / Note Lock / Delete Account / Logout All
  const [modalKind, setModalKind] = useState<
    | null
    | "enable-app-lock"
    | "disable-app-lock"
    | "set-shared-note-lock"
    | "delete-account"
    | "logout-all"
  >(null);
  const [modalPwd1, setModalPwd1] = useState("");
  const [modalPwd2, setModalPwd2] = useState("");
  const [useAccountPwdReset, setUseAccountPwdReset] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  if (!open) return null;

  function openModal(kind: NonNullable<typeof modalKind>) {
    setModalPwd1("");
    setModalPwd2("");
    setUseAccountPwdReset(false);
    setModalError(null);
    setModalKind(kind);
  }

  function closeModal() {
    if (modalLoading) return;
    setModalKind(null);
    setModalError(null);
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (newPassword.length < 8) {
      setFeedback({
        kind: "error",
        text: "New password must be at least 8 characters.",
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setFeedback({ kind: "error", text: "New passwords do not match." });
      return;
    }

    setChangingPassword(true);
    try {
      const keysRes = await fetch("/api/auth/change-password", {
        cache: "no-store",
      });
      const keysData = await keysRes.json();
      if (!keysRes.ok || !keysData.encryption) {
        setFeedback({
          kind: "error",
          text: keysData.error || "Could not load encryption keys.",
        });
        return;
      }

      const [currentAuthHash, newAuthHash, rewrapped] = await Promise.all([
        deriveAuthHash(currentPassword, user.email),
        deriveAuthHash(newPassword, user.email),
        rewrapMasterKey(currentPassword, newPassword, keysData.encryption as {
          kdfSalt: string;
          kdfParameters: KdfParameters;
          wrappedMasterKey: string;
          wrapNonce: string;
        }),
      ]);

      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: currentAuthHash,
          newPassword: newAuthHash,
          ...rewrapped,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          kind: "error",
          text: data.error || "Failed to update password.",
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setFeedback({
        kind: "success",
        text: "Password updated and encryption key re-wrapped.",
      });
    } catch {
      setFeedback({
        kind: "error",
        text: "Current password is incorrect or update failed.",
      });
    } finally {
      setChangingPassword(false);
    }
  }

  async function patchPreferences(body: Record<string, unknown>) {
    const res = await fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to save preferences.");
    }
    onPreferencesChange(data.preferences);
  }

  async function handleModalConfirm() {
    setModalError(null);
    setModalLoading(true);

    try {
      if (modalKind === "enable-app-lock") {
        if (modalPwd1.length < 4) {
          setModalError("Password must be at least 4 characters.");
          return;
        }
        if (modalPwd1 !== modalPwd2) {
          setModalError("Passwords do not match.");
          return;
        }
        await patchPreferences({
          appLockEnabled: true,
          appLockPassword: modalPwd1,
        });
        setFeedback({ kind: "success", text: "App lock enabled." });
        setModalKind(null);
      } else if (modalKind === "disable-app-lock") {
        if (!modalPwd1) {
          setModalError("Please enter your password.");
          return;
        }
        if (useAccountPwdReset) {
          const authHash = await deriveAuthHash(modalPwd1, user.email);
          const res = await fetch("/api/preferences/reset-app-lock", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ accountPassword: authHash }),
          });
          const data = await res.json();
          if (!res.ok) {
            setModalError(data.error || "Incorrect account password.");
            return;
          }
          onPreferencesChange({
            ...preferences,
            appLockEnabled: false,
            hasAppLockPassword: false,
          });
        } else {
          await patchPreferences({
            appLockEnabled: false,
            currentAppLockPassword: modalPwd1,
          });
        }
        setFeedback({ kind: "success", text: "App lock disabled." });
        setModalKind(null);
      } else if (modalKind === "set-shared-note-lock") {
        if (modalPwd1.length < 4) {
          setModalError("Password must be at least 4 characters.");
          return;
        }
        if (modalPwd1 !== modalPwd2) {
          setModalError("Passwords do not match.");
          return;
        }
        await patchPreferences({
          noteLockEnabled: true,
          noteLockMode: "shared",
          sharedNoteLockPassword: modalPwd1,
        });
        setFeedback({
          kind: "success",
          text: "Shared note lock password saved.",
        });
        setModalKind(null);
      } else if (modalKind === "logout-all") {
        await onLogoutAllDevices();
        setModalKind(null);
      } else if (modalKind === "delete-account") {
        if (!modalPwd1) {
          setModalError("Enter your account password to confirm deletion.");
          return;
        }
        const authHash = await deriveAuthHash(modalPwd1, user.email);
        const res = await fetch("/api/auth/delete-account", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: authHash }),
        });
        const data = await res.json();
        if (!res.ok) {
          setModalError(data.error || "Could not delete account.");
          return;
        }
        setModalKind(null);
        await onAccountDeleted();
      }
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setModalLoading(false);
    }
  }

  async function handleToggleNoteLock() {
    setFeedback(null);
    if (preferences.noteLockEnabled) {
      try {
        await patchPreferences({ noteLockEnabled: false });
        setFeedback({ kind: "success", text: "Note lock disabled." });
      } catch (err) {
        setFeedback({
          kind: "error",
          text: err instanceof Error ? err.message : "Failed to update setting.",
        });
      }
      return;
    }

    if (
      preferences.noteLockMode === "shared" &&
      !preferences.hasSharedNoteLockPassword
    ) {
      openModal("set-shared-note-lock");
      return;
    }

    try {
      await patchPreferences({ noteLockEnabled: true });
      setFeedback({ kind: "success", text: "Note lock enabled." });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to update setting.",
      });
    }
  }

  async function handleChangeNoteLockMode(mode: "shared" | "per_note") {
    setFeedback(null);
    if (mode === "shared" && !preferences.hasSharedNoteLockPassword) {
      openModal("set-shared-note-lock");
      return;
    }
    try {
      await patchPreferences({ noteLockMode: mode });
      setFeedback({
        kind: "success",
        text:
          mode === "shared"
            ? "Locked notes will share one password."
            : "Each locked note will use its own password.",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to update mode.",
      });
    }
  }

  const tabs: { id: SettingsTab; label: string; icon: typeof User }[] = [
    { id: "profile", label: "Profile", icon: User },
    { id: "authentication", label: "Authentication", icon: KeyRound },
    { id: "privacy", label: "Privacy", icon: Shield },
  ];

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] md:p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          onClick={(e) => e.stopPropagation()}
          className="flex h-full w-full flex-col overflow-hidden bg-card text-foreground shadow-2xl shadow-black/50 md:h-auto md:max-h-[85vh] md:max-w-2xl md:rounded-2xl md:border md:border-white/10"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-rail px-4 py-3 md:px-6">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to notes"
                className="rounded-md p-1 text-subtle hover:bg-white/10 hover:text-white md:hidden cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-base font-semibold text-white">Settings</h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="hidden rounded-md p-1 text-subtle hover:bg-white/10 hover:text-white md:flex cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Horizontal top tab bar */}
          <div className="flex shrink-0 gap-1 border-b border-white/10 bg-surface-deep px-4 py-2 md:px-6">
            {tabs.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    setFeedback(null);
                  }}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    active
                      ? "bg-hover-active text-white"
                      : "text-subtle hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? "text-accent" : ""}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Content area */}
          <div className="cryptnotes-scroll-y min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
            {feedback && (
              <div
                className={`mb-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                  feedback.kind === "success"
                    ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                    : "border-red-400/30 bg-red-500/15 text-red-200"
                }`}
              >
                {feedback.kind === "success" && <Check className="h-3.5 w-3.5" />}
                <span>{feedback.text}</span>
              </div>
            )}

            {tab === "profile" && (
              <div className="space-y-5">
                {/* Identity card */}
                <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-surface-deep p-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-bg text-lg font-semibold uppercase text-white">
                    {user.username.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {user.username}
                    </p>
                    <p className="truncate text-xs text-faint">{user.email}</p>
                  </div>
                </div>

                {/* Email row */}
                <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-surface-elevated p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-medium text-white">
                      <Mail className="h-4 w-4 text-accent" />
                      <span>Email address</span>
                    </div>
                    <p className="text-xs text-muted">
                      Email changes will be available once verification codes are
                      enabled.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled
                    className="shrink-0 rounded-lg border border-white/10 bg-rail px-3 py-1.5 text-xs font-medium text-dim cursor-not-allowed"
                  >
                    Coming soon
                  </button>
                </div>

                {/* Sessions */}
                <div className="space-y-3 rounded-xl border border-white/10 bg-surface-elevated p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                    Sessions
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">
                        Sign out of this device
                      </p>
                      <p className="text-xs text-muted">
                        Clears the unlocked encryption key stored in this browser.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onLogout}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-rail px-3 py-1.5 text-xs font-medium text-text-soft hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Logout
                    </button>
                  </div>

                  <div className="border-t border-white/10 pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">
                        Sign out everywhere
                      </p>
                      <p className="text-xs text-muted">
                        Revokes every active session, including this browser.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openModal("logout-all")}
                      className="shrink-0 rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/25 cursor-pointer"
                    >
                      Logout all devices
                    </button>
                  </div>
                </div>

                {/* Delete account */}
                <div className="flex flex-col gap-3 rounded-xl border border-red-400/25 bg-red-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-medium text-red-200">
                      <Trash2 className="h-4 w-4" />
                      <span>Delete account</span>
                    </div>
                    <p className="text-xs text-muted">
                      Permanently erases your profile, encryption keys, notebooks,
                      and notes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openModal("delete-account")}
                    className="shrink-0 rounded-lg bg-red-500/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 cursor-pointer"
                  >
                    Delete account
                  </button>
                </div>
              </div>
            )}

            {tab === "authentication" && (
              <form
                onSubmit={handleChangePassword}
                className="space-y-4 rounded-xl border border-white/10 bg-surface-elevated p-4"
              >
                <div className="space-y-0.5">
                  <h3 className="text-sm font-medium text-white">
                    Change password
                  </h3>
                  <p className="text-xs text-muted">
                    Your encryption key is securely re-wrapped locally so your
                    existing notes remain accessible.
                  </p>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs text-subtle">Current password</span>
                  <div className="relative">
                    <input
                      type={showCurrentPwd ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      className="w-full rounded-lg border border-white/10 bg-input px-3 py-2 pr-9 text-xs text-white outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPwd((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-faint hover:text-white cursor-pointer"
                    >
                      {showCurrentPwd ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-subtle">New password</span>
                  <div className="relative">
                    <input
                      type={showNewPwd ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={8}
                      className="w-full rounded-lg border border-white/10 bg-input px-3 py-2 pr-9 text-xs text-white outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPwd((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-faint hover:text-white cursor-pointer"
                    >
                      {showNewPwd ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-subtle">Confirm new password</span>
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    required
                    minLength={8}
                    className="w-full rounded-lg border border-white/10 bg-input px-3 py-2 text-xs text-white outline-none focus:border-accent"
                  />
                </label>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-btn-ink transition hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
                  >
                    {changingPassword ? "Updating..." : "Update password"}
                  </button>
                </div>
              </form>
            )}

            {tab === "privacy" && (
              <div className="space-y-4">
                {/* App Lock */}
                <div className="rounded-xl border border-white/10 bg-surface-elevated p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-sm font-medium text-white">
                        <Lock className="h-4 w-4 text-accent" />
                        <span>App lock</span>
                      </div>
                      <p className="text-xs text-muted">
                        Prompts for your app lock password whenever you switch
                        tabs, minimize, or reopen the app.
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={preferences.appLockEnabled}
                      onClick={() =>
                        openModal(
                          preferences.appLockEnabled
                            ? "disable-app-lock"
                            : "enable-app-lock"
                        )
                      }
                      className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer ${
                        preferences.appLockEnabled ? "bg-accent" : "bg-rail border border-white/15"
                      }`}
                    >
                      <span
                        className={`block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
                          preferences.appLockEnabled
                            ? "translate-x-5.5"
                            : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Note Lock */}
                <div className="space-y-3 rounded-xl border border-white/10 bg-surface-elevated p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 text-sm font-medium text-white">
                        <Shield className="h-4 w-4 text-accent" />
                        <span>Note lock</span>
                      </div>
                      <p className="text-xs text-muted">
                        Protect individual notes behind an extra password prompt.
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={preferences.noteLockEnabled}
                      onClick={handleToggleNoteLock}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer ${
                        preferences.noteLockEnabled ? "bg-accent" : "bg-rail border border-white/15"
                      }`}
                    >
                      <span
                        className={`block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
                          preferences.noteLockEnabled
                            ? "translate-x-5.5"
                            : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>

                  {preferences.noteLockEnabled && (
                    <div className="space-y-2.5 border-t border-white/10 pt-3">
                      <p className="text-[11px] font-medium text-subtle">
                        Password mode
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => handleChangeNoteLockMode("shared")}
                          className={`rounded-lg border p-2.5 text-left text-xs transition cursor-pointer ${
                            preferences.noteLockMode === "shared"
                              ? "border-accent bg-accent/15 text-white"
                              : "border-white/10 bg-rail text-text-soft hover:border-white/20"
                          }`}
                        >
                          <p className="font-medium">Same password</p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            One password unlocks every locked note.
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleChangeNoteLockMode("per_note")}
                          className={`rounded-lg border p-2.5 text-left text-xs transition cursor-pointer ${
                            preferences.noteLockMode === "per_note"
                              ? "border-accent bg-accent/15 text-white"
                              : "border-white/10 bg-rail text-text-soft hover:border-white/20"
                          }`}
                        >
                          <p className="font-medium">Per-note password</p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            Set a separate password for each note.
                          </p>
                        </button>
                      </div>

                      {preferences.noteLockMode === "shared" && (
                        <button
                          type="button"
                          onClick={() => openModal("set-shared-note-lock")}
                          className="rounded-md border border-white/10 bg-rail px-3 py-1.5 text-xs text-text-soft hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          {preferences.hasSharedNoteLockPassword
                            ? "Change shared note password"
                            : "Set shared note password"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reused shared ConfirmModal for password confirmations */}
      <ConfirmModal
        open={modalKind !== null}
        title={
          modalKind === "enable-app-lock"
            ? "Set app lock password"
            : modalKind === "disable-app-lock"
              ? "Disable app lock"
              : modalKind === "set-shared-note-lock"
                ? "Set shared note lock password"
                : modalKind === "logout-all"
                  ? "Sign out of all devices?"
                  : "Delete account permanently?"
        }
        message={
          modalKind === "enable-app-lock"
            ? "Enter and confirm a password to lock CryptNotes when you switch away or reopen it."
            : modalKind === "disable-app-lock"
              ? useAccountPwdReset
                ? "Enter your account login password to disable app lock."
                : "Enter your current app lock password to disable it."
              : modalKind === "set-shared-note-lock"
                ? "Enter and confirm the password used to lock and unlock notes."
                : modalKind === "logout-all"
                  ? "This revokes every active session across all browsers and devices, including this one."
                  : "Enter your account password to permanently delete your account and all notes. This cannot be undone."
        }
        confirmLabel={
          modalKind === "delete-account"
            ? "Delete account"
            : modalKind === "logout-all"
              ? "Logout everywhere"
              : "Confirm"
        }
        cancelLabel="Cancel"
        variant={
          modalKind === "delete-account" || modalKind === "logout-all"
            ? "danger"
            : "default"
        }
        loading={modalLoading}
        onConfirm={handleModalConfirm}
        onCancel={closeModal}
      >
        {modalKind !== "logout-all" && (
          <div className="space-y-2.5">
            <input
              type="password"
              value={modalPwd1}
              onChange={(e) => setModalPwd1(e.target.value)}
              placeholder={
                modalKind === "delete-account" || useAccountPwdReset
                  ? "Account password"
                  : modalKind === "disable-app-lock"
                    ? "Current app lock password"
                    : "Enter password"
              }
              autoFocus
              className="w-full rounded-lg border border-white/10 bg-input px-3 py-2 text-xs text-white placeholder:text-dim outline-none focus:border-accent"
            />
            {(modalKind === "enable-app-lock" ||
              modalKind === "set-shared-note-lock") && (
              <input
                type="password"
                value={modalPwd2}
                onChange={(e) => setModalPwd2(e.target.value)}
                placeholder="Confirm password"
                className="w-full rounded-lg border border-white/10 bg-input px-3 py-2 text-xs text-white placeholder:text-dim outline-none focus:border-accent"
              />
            )}
            {modalKind === "disable-app-lock" && (
              <button
                type="button"
                onClick={() => {
                  setUseAccountPwdReset((prev) => !prev);
                  setModalPwd1("");
                  setModalError(null);
                }}
                className="text-[11px] text-accent hover:underline cursor-pointer"
              >
                {useAccountPwdReset
                  ? "Use app lock password instead"
                  : "Forgot app lock password? Use account password"}
              </button>
            )}
            {modalError && (
              <p className="text-xs text-red-300">{modalError}</p>
            )}
          </div>
        )}
      </ConfirmModal>
    </>
  );
}
