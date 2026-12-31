"use client";

import { FormEvent, useState } from "react";
import { Eye, EyeOff, Loader2, Lock, LogOut } from "lucide-react";
import { deriveAuthHash } from "@/libs/crypto-client";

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
          setError(data.error || "Incorrect account password.");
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
        setError(data.error || "Incorrect app lock password.");
        return;
      }
      onUnlocked();
    } catch {
      setError("Could not verify password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="fixed inset-0 z-[100] flex items-center justify-center bg-bg p-6 text-foreground">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-white/10 bg-card p-7 shadow-2xl shadow-black/45">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-accent/40 bg-surface-deep text-accent">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-semibold text-white">CryptNotes Locked</h1>
          <p className="text-xs text-muted">
            {useAccountPassword
              ? `Enter the account password for ${username} to disable app lock.`
              : `Welcome back, ${username}. Enter your app lock password to unlock.`}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                useAccountPassword ? "Account password" : "App lock password"
              }
              autoFocus
              required
              className="w-full rounded-lg border border-white/10 bg-input px-3 py-2.5 pr-10 text-sm text-white placeholder:text-dim outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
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
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-btn-ink transition hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {useAccountPassword ? "Disable app lock & unlock" : "Unlock"}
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
              ? "Use app lock password"
              : "Forgot app lock password?"}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 text-subtle hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>
    </main>
  );
}
