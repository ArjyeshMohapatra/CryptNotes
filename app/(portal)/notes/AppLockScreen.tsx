"use client";

import { FormEvent, useState } from "react";
import { Eye, EyeOff, Loader2, Lock, LogOut } from "lucide-react";
import { deriveAuthHash } from "@/libs/crypto-client";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type AppLockScreenProps = {
  username: string;
  email: string;
  onUnlocked: () => void;
  onResetDisabled: () => void;
  onLogout: () => Promise<void>;
};

export function AppLockScreen({
  username,
  email,
  onUnlocked,
  onResetDisabled,
  onLogout,
}: AppLockScreenProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [useAccountPassword, setUseAccountPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    setError(null);

    try {
      if (useAccountPassword) {
        const authHash = await deriveAuthHash(password, email);
        const res = await fetch("/api/preferences/reset-app-lock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accountPassword: authHash }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || PORTAL_MESSAGES.appLock.incorrectAccountPassword);
          return;
        }
        onResetDisabled();
        return;
      }

      const res = await fetch("/api/preferences/verify-lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: "app", password }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setError(data.error || PORTAL_MESSAGES.appLock.incorrectAppLockPassword);
        return;
      }
      onUnlocked();
    } catch {
      setError(PORTAL_MESSAGES.appLock.verifyFailed);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="fixed inset-0 z-[100] flex items-center justify-center bg-bg p-6 text-foreground">
      <div className="w-full max-w-sm space-y-5 rounded-[28px] border border-white/10 bg-surface-elevated p-7 shadow-2xl shadow-black/50">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <div className="flex h-13 w-13 items-center justify-center rounded-2xl border border-accent/35 bg-accent/15 text-accent">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-white">
            {PORTAL_MESSAGES.appLock.title}
          </h1>
          <p className="text-xs text-muted">
            {useAccountPassword
              ? PORTAL_MESSAGES.appLock.resetMessage(username)
              : PORTAL_MESSAGES.appLock.welcomeMessage(username)}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                useAccountPassword
                  ? PORTAL_MESSAGES.appLock.accountPasswordPlaceholder
                  : PORTAL_MESSAGES.appLock.appLockPlaceholder
              }
              autoFocus
              required
              className="w-full rounded-xl border border-white/10 bg-input px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-dim outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword
                  ? PORTAL_MESSAGES.common.hidePassword
                  : PORTAL_MESSAGES.common.showPassword
              }
              className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-white cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          {error && <p className="text-xs text-red-300">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-btn-ink transition hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {useAccountPassword
              ? PORTAL_MESSAGES.appLock.disableAndUnlockButton
              : PORTAL_MESSAGES.appLock.unlockButton}
          </button>
        </form>

        <div className="flex items-center justify-between pt-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setUseAccountPassword((prev) => !prev);
              setPassword("");
              setError(null);
            }}
            className="text-accent hover:underline cursor-pointer"
          >
            {useAccountPassword
              ? PORTAL_MESSAGES.appLock.useAppLockPassword
              : PORTAL_MESSAGES.appLock.forgotPassword}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 text-subtle hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {PORTAL_MESSAGES.notes.nav.logout}
          </button>
        </div>
      </div>
    </main>
  );
}
