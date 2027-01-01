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
import { PORTAL_MESSAGES } from "@/libs/messages/portal";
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

    if (newPassword.length < 6) {
      setFeedback({
        kind: "error",
        text: PORTAL_MESSAGES.settings.authentication.minLengthError,
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setFeedback({
        kind: "error",
        text: PORTAL_MESSAGES.settings.authentication.mismatchError,
      });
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
          text: keysData.error || PORTAL_MESSAGES.settings.authentication.loadKeysError,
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
          text: data.error || PORTAL_MESSAGES.settings.authentication.updateError,
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setFeedback({
        kind: "success",
        text: PORTAL_MESSAGES.settings.authentication.success,
      });
    } catch {
      setFeedback({
        kind: "error",
        text: PORTAL_MESSAGES.settings.authentication.incorrectOrFailed,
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
      throw new Error(
        data.error || PORTAL_MESSAGES.settings.privacy.savePreferencesError
      );
    }
    onPreferencesChange(data.preferences);
  }

  async function handleModalConfirm() {
    setModalError(null);
    setModalLoading(true);

    try {
      if (modalKind === "enable-app-lock") {
        if (modalPwd1.length < 6) {
          setModalError(PORTAL_MESSAGES.noteLock.minPasswordError);
          return;
        }
        if (modalPwd1 !== modalPwd2) {
          setModalError(PORTAL_MESSAGES.noteLock.passwordMismatch);
          return;
        }
        await patchPreferences({
          appLockEnabled: true,
          appLockPassword: modalPwd1,
        });
        setFeedback({
          kind: "success",
          text: PORTAL_MESSAGES.settings.privacy.appLockEnabled,
        });
        setModalKind(null);
      } else if (modalKind === "disable-app-lock") {
        if (!modalPwd1) {
          setModalError(PORTAL_MESSAGES.settings.modals.enterPasswordRequired);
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
            setModalError(
              data.error || PORTAL_MESSAGES.appLock.incorrectAccountPassword
            );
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
        setFeedback({
          kind: "success",
          text: PORTAL_MESSAGES.settings.privacy.appLockDisabled,
        });
        setModalKind(null);
      } else if (modalKind === "set-shared-note-lock") {
        if (modalPwd1.length < 6) {
          setModalError(PORTAL_MESSAGES.noteLock.minPasswordError);
          return;
        }
        if (modalPwd1 !== modalPwd2) {
          setModalError(PORTAL_MESSAGES.noteLock.passwordMismatch);
          return;
        }
        await patchPreferences({
          noteLockEnabled: true,
          noteLockMode: "shared",
          sharedNoteLockPassword: modalPwd1,
        });
        setFeedback({
          kind: "success",
          text: PORTAL_MESSAGES.settings.privacy.sharedPasswordSaved,
        });
        setModalKind(null);
      } else if (modalKind === "logout-all") {
        await onLogoutAllDevices();
        setModalKind(null);
      } else if (modalKind === "delete-account") {
        if (!modalPwd1) {
          setModalError(
            PORTAL_MESSAGES.settings.modals.deleteAccountPasswordRequired
          );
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
          setModalError(
            data.error || PORTAL_MESSAGES.settings.modals.deleteAccountError
          );
          return;
        }
        setModalKind(null);
        await onAccountDeleted();
      }
    } catch (err) {
      setModalError(
        err instanceof Error
          ? err.message
          : PORTAL_MESSAGES.settings.modals.genericError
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
        setFeedback({
          kind: "success",
          text: PORTAL_MESSAGES.settings.privacy.noteLockDisabled,
        });
      } catch (err) {
        setFeedback({
          kind: "error",
          text:
            err instanceof Error
              ? err.message
              : PORTAL_MESSAGES.settings.privacy.updateSettingError,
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
      setFeedback({
        kind: "success",
        text: PORTAL_MESSAGES.settings.privacy.noteLockEnabled,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : PORTAL_MESSAGES.settings.privacy.updateSettingError,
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
            ? PORTAL_MESSAGES.settings.privacy.sharedModeUpdated
            : PORTAL_MESSAGES.settings.privacy.perNoteModeUpdated,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : PORTAL_MESSAGES.settings.privacy.updateModeError,
      });
    }
  }

  const tabs: { id: SettingsTab; label: string; icon: typeof User }[] = [
    { id: "profile", label: PORTAL_MESSAGES.settings.tabs.profile, icon: User },
    {
      id: "authentication",
      label: PORTAL_MESSAGES.settings.tabs.authentication,
      icon: KeyRound,
    },
    { id: "privacy", label: PORTAL_MESSAGES.settings.tabs.privacy, icon: Shield },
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
              <h2 className="text-base font-semibold text-white">
                {PORTAL_MESSAGES.settings.title}
              </h2>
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
                      <span>{PORTAL_MESSAGES.settings.profile.emailTitle}</span>
                    </div>
                    <p className="text-xs text-muted">
                      {PORTAL_MESSAGES.settings.profile.emailComingSoonDescription}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled
                    className="shrink-0 rounded-lg border border-white/10 bg-rail px-3 py-1.5 text-xs font-medium text-dim cursor-not-allowed"
                  >
                    {PORTAL_MESSAGES.settings.profile.comingSoon}
                  </button>
                </div>

                {/* Sessions */}
                <div className="space-y-3 rounded-xl border border-white/10 bg-surface-elevated p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                    {PORTAL_MESSAGES.settings.profile.sessionsTitle}
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">
                        {PORTAL_MESSAGES.settings.profile.signOutDeviceTitle}
                      </p>
                      <p className="text-xs text-muted">
                        {PORTAL_MESSAGES.settings.profile.signOutDeviceDescription}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onLogout}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-rail px-3 py-1.5 text-xs font-medium text-text-soft hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {PORTAL_MESSAGES.notes.nav.logout}
                    </button>
                  </div>

                  <div className="border-t border-white/10 pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-white">
                        {PORTAL_MESSAGES.settings.profile.signOutAllTitle}
                      </p>
                      <p className="text-xs text-muted">
                        {PORTAL_MESSAGES.settings.profile.signOutAllDescription}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openModal("logout-all")}
                      className="shrink-0 rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/25 cursor-pointer"
                    >
                      {PORTAL_MESSAGES.settings.profile.logoutAllButton}
                    </button>
                  </div>
                </div>

                {/* Delete account */}
                <div className="flex flex-col gap-3 rounded-xl border border-red-400/25 bg-red-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-sm font-medium text-red-200">
                      <Trash2 className="h-4 w-4" />
                      <span>{PORTAL_MESSAGES.settings.profile.deleteAccountTitle}</span>
                    </div>
                    <p className="text-xs text-muted">
                      {PORTAL_MESSAGES.settings.profile.deleteAccountDescription}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openModal("delete-account")}
                    className="shrink-0 rounded-lg bg-red-500/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 cursor-pointer"
                  >
                    {PORTAL_MESSAGES.settings.profile.deleteAccountButton}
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
                    {PORTAL_MESSAGES.settings.authentication.title}
                  </h3>
                  <p className="text-xs text-muted">
                    {PORTAL_MESSAGES.settings.authentication.description}
                  </p>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs text-subtle">
                    {PORTAL_MESSAGES.settings.authentication.currentPasswordLabel}
                  </span>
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
                  <span className="text-xs text-subtle">
                    {PORTAL_MESSAGES.settings.authentication.newPasswordLabel}
                  </span>
                  <div className="relative">
                    <input
                      type={showNewPwd ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={6}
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
                  <span className="text-xs text-subtle">
                    {PORTAL_MESSAGES.settings.authentication.confirmNewPasswordLabel}
                  </span>
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    required
                    minLength={6}
                    className="w-full rounded-lg border border-white/10 bg-input px-3 py-2 text-xs text-white outline-none focus:border-accent"
                  />
                </label>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-btn-ink transition hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
                  >
                    {changingPassword
                      ? PORTAL_MESSAGES.settings.authentication.updatingButton
                      : PORTAL_MESSAGES.settings.authentication.updateButton}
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
                        <span>{PORTAL_MESSAGES.settings.privacy.appLockTitle}</span>
                      </div>
                      <p className="text-xs text-muted">
                        {PORTAL_MESSAGES.settings.privacy.appLockDescription}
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
                        <span>{PORTAL_MESSAGES.settings.privacy.noteLockTitle}</span>
                      </div>
                      <p className="text-xs text-muted">
                        {PORTAL_MESSAGES.settings.privacy.noteLockDescription}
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
                        {PORTAL_MESSAGES.settings.privacy.passwordModeLabel}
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
                          <p className="font-medium">
                            {PORTAL_MESSAGES.settings.privacy.sharedModeTitle}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {PORTAL_MESSAGES.settings.privacy.sharedModeDescription}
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
                          <p className="font-medium">
                            {PORTAL_MESSAGES.settings.privacy.perNoteModeTitle}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {PORTAL_MESSAGES.settings.privacy.perNoteModeDescription}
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
                            ? PORTAL_MESSAGES.settings.privacy.changeSharedPassword
                            : PORTAL_MESSAGES.settings.privacy.setSharedPassword}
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
            ? PORTAL_MESSAGES.settings.modals.enableAppLockTitle
            : modalKind === "disable-app-lock"
              ? PORTAL_MESSAGES.settings.modals.disableAppLockTitle
              : modalKind === "set-shared-note-lock"
                ? PORTAL_MESSAGES.settings.modals.setSharedNoteLockTitle
                : modalKind === "logout-all"
                  ? PORTAL_MESSAGES.settings.modals.logoutAllTitle
                  : PORTAL_MESSAGES.settings.modals.deleteAccountTitle
        }
        message={
          modalKind === "enable-app-lock"
            ? PORTAL_MESSAGES.settings.modals.enableAppLockMessage
            : modalKind === "disable-app-lock"
              ? useAccountPwdReset
                ? PORTAL_MESSAGES.settings.modals.disableAppLockAccountMessage
                : PORTAL_MESSAGES.settings.modals.disableAppLockMessage
              : modalKind === "set-shared-note-lock"
                ? PORTAL_MESSAGES.settings.modals.setSharedNoteLockMessage
                : modalKind === "logout-all"
                  ? PORTAL_MESSAGES.settings.modals.logoutAllMessage
                  : PORTAL_MESSAGES.settings.modals.deleteAccountMessage
        }
        confirmLabel={
          modalKind === "delete-account"
            ? PORTAL_MESSAGES.settings.modals.deleteAccountConfirm
            : modalKind === "logout-all"
              ? PORTAL_MESSAGES.settings.modals.logoutAllConfirm
              : PORTAL_MESSAGES.common.confirm
        }
        cancelLabel={PORTAL_MESSAGES.common.cancel}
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
                  ? PORTAL_MESSAGES.settings.modals.accountPasswordPlaceholder
                  : modalKind === "disable-app-lock"
                    ? PORTAL_MESSAGES.settings.modals.currentAppLockPlaceholder
                    : PORTAL_MESSAGES.settings.modals.enterPasswordPlaceholder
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
                placeholder={PORTAL_MESSAGES.settings.modals.confirmPasswordPlaceholder}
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
                  ? PORTAL_MESSAGES.settings.modals.useAppLockInstead
                  : PORTAL_MESSAGES.settings.modals.forgotUseAccountPassword}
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
