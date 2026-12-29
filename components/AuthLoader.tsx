import { Loader2 } from "lucide-react";
import { PORTAL_MESSAGES } from "@/libs/messages/portal";

type AuthLoaderProps = {
  label?: string;
};

export function AuthLoader({
  label = PORTAL_MESSAGES.notes.session.restoring,
}: AuthLoaderProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-card text-text-soft">
      <div className="flex items-center gap-2.5 text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        {label}
      </div>
    </main>
  );
}
