"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import Link from "next/link";
import { deriveAuthHash, unwrapMasterKey } from "@/libs/crypto-client";
import { useCrypto } from "@/libs/crypto-context";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

export default function LoginPage() {
  const router = useRouter();
  const { setSession, isUnlocked, isRestoring } = useCrypto();

  useEffect(() => {
    if (!isRestoring && isUnlocked) {
      router.replace("/notes");
    }
  }, [isRestoring, isUnlocked, router]);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const authHash = await deriveAuthHash(password, email);

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          email,
          password: authHash,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || PORTAL_MESSAGES.auth.login.failed);
        return;
      }

      const masterKey = await unwrapMasterKey(password, data.encryption);
      await setSession(data.user, masterKey);
      router.replace("/notes");
    } catch (err) {
      console.error(err);
      setError(PORTAL_MESSAGES.auth.login.unlockFailed);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          {PORTAL_MESSAGES.auth.login.title}
        </h1>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-400/25 bg-red-500/15 px-4 py-3 text-sm text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="username"
            className="block text-sm font-medium text-text-soft"
          >
            Username
          </label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            placeholder={PORTAL_MESSAGES.auth.placeholders.username}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="w-full rounded-2xl border border-white/10 bg-input px-4 py-2.5 text-sm text-white placeholder:text-dim outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm font-medium text-text-soft"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={PORTAL_MESSAGES.auth.placeholders.email}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-2xl border border-white/10 bg-input px-4 py-2.5 text-sm text-white placeholder:text-dim outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-text-soft"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder={PORTAL_MESSAGES.auth.placeholders.currentPassword}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full rounded-2xl border border-white/10 bg-input px-4 py-2.5 pr-11 text-sm text-white placeholder:text-dim outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? PORTAL_MESSAGES.common.hidePassword : PORTAL_MESSAGES.common.showPassword}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-subtle transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-btn-ink shadow-sm transition hover:bg-accent-hover active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {PORTAL_MESSAGES.auth.login.loading}
            </>
          ) : (
            PORTAL_MESSAGES.auth.login.submit
          )}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        {PORTAL_MESSAGES.auth.login.switchPrompt}{" "}
        <Link
          href="/auth/signup"
          className="font-medium text-white underline-offset-4 hover:underline"
        >
          {PORTAL_MESSAGES.auth.login.switchLink}
        </Link>
      </p>
    </div>
  );
}
