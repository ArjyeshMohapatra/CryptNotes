import { Loader2 } from "lucide-react";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type AuthLoaderProps = {
  label?: string;
};

export function AuthLoader({
  label = PORTAL_MESSAGES.notes.session.restoring,
}: AuthLoaderProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 text-text-soft">
      <div className="flex items-center gap-3 rounded-full border border-white/10 bg-surface-elevated px-5 py-3 text-sm font-medium shadow-xl shadow-black/25">
        <Loader2 className="h-4 w-4 animate-spin text-accent" />
        {label}
      </div>
    </main>
  );
}
