import { type ReactNode, Suspense } from "react";
import { redirect } from "next/navigation";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";
import { AuthLoader } from "@/components/AuthLoader";
import { getSession } from "@/libs/session";

const SECURITY_POINTS = [
  {
    icon: ShieldCheck,
    title: "End-to-end encrypted",
    description: "AES-256 encryption runs entirely in your browser.",
  },
  {
    icon: KeyRound,
    title: "Zero-knowledge storage",
    description: "Keys are never sent to the server.",
  },
];

async function AuthLayoutContent({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (session) {
    redirect("/notes");
  }

  return (
    <div className="min-h-screen w-full flex bg-bg text-foreground font-sans">
      {/* Left Brand Panel */}
      <aside className="hidden md:flex md:w-[54%] xl:w-[58%] relative flex-col justify-between gap-8 overflow-hidden bg-sidebar text-foreground p-8 lg:p-12 xl:p-16 border-r border-white/10">
        {/* Subtle grid + soft ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -left-32 h-[420px] w-[420px] rounded-full bg-glow-light/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 right-0 h-[360px] w-[360px] rounded-full bg-glow-dark/50 blur-3xl"
        />

        {/* Brand mark */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-accent/30 bg-accent/15 text-accent shadow-sm">
            <Lock className="h-4.5 w-4.5" strokeWidth={2.1} />
          </div>
          <span className="text-base font-semibold tracking-tight text-white">
            CryptNotes
          </span>
        </div>

        {/* Center editorial copy */}
        <div className="relative z-10 max-w-md space-y-4 lg:space-y-6">
          <h2 className="text-2xl lg:text-4xl xl:text-[42px] font-semibold leading-[1.15] tracking-tight text-white">
            Private notes, encrypted on your device.
          </h2>
          <p className="text-sm lg:text-[15px] leading-relaxed text-text-secondary">
            A quiet workspace built for thoughts that should stay yours. Unlock
            your vault locally—even across tabs—without exposing your keys.
          </p>
        </div>

        {/* Minimal security highlight cards */}
        <div className="relative z-10 grid grid-cols-2 gap-3 lg:gap-4 max-w-lg">
          {SECURITY_POINTS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="space-y-2 rounded-3xl border border-white/8 bg-surface-elevated/90 p-4 lg:p-5 shadow-sm"
            >
              <div className="flex items-center gap-2.5 text-btn-light">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xs lg:text-sm font-medium">{title}</span>
              </div>
              <p className="text-[11px] lg:text-xs leading-relaxed text-muted">
                {description}
              </p>
            </div>
          ))}
        </div>
      </aside>

      {/* Right Form Panel */}
      <main className="flex w-full md:w-[46%] xl:w-[42%] flex-col justify-center px-6 py-8 md:px-8 lg:px-14 bg-bg">
        <div className="mx-auto w-full max-w-[420px]">
          {/* Mobile brand header */}
          <div className="mb-5 flex items-center gap-2.5 md:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-accent/30 bg-accent/15 text-accent">
              <Lock className="h-4 w-4" strokeWidth={2.1} />
            </div>
            <span className="text-base font-semibold tracking-tight text-white">
              CryptNotes
            </span>
          </div>

          <div className="rounded-[28px] border border-white/10 bg-surface-elevated p-6 lg:p-8 shadow-2xl shadow-black/30">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AuthLoader />}>
      <AuthLayoutContent>{children}</AuthLayoutContent>
    </Suspense>
  );
}
