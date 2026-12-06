"use client";

import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import PasswordForm from "@/components/PasswordForm";
import { createPasswordSetupClient } from "@/lib/supabase/password-setup-client";
import { readSetupLink, setupLinkError, verifySetupLink, type SetupLink } from "@/lib/auth/password-setup";
import "@/app/studio.css";

type SetupState = { kind: "checking" } | { kind: "confirm"; link: SetupLink } | { kind: "ready"; user: User } | { kind: "error" };

export default function PasswordSetup({ allowSession = false, invalidLink = false }: { allowSession?: boolean; invalidLink?: boolean }) {
  const [state, setState] = useState<SetupState>({ kind: "checking" });
  const [pending, setPending] = useState(false);
  const started = useRef(false);
  const confirming = useRef(false);

  async function finish(link: SetupLink) {
    try {
      const user = await verifySetupLink(createPasswordSetupClient().auth, link, allowSession);
      // Replace, rather than navigate: no second exchange, no token in history,
      // and no opportunity for a different session between callback and form.
      window.history.replaceState(null, "", "/auth/set-password");
      setState({ kind: "ready", user });
    } catch {
      window.history.replaceState(null, "", "/auth/set-password");
      setState({ kind: "error" });
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    queueMicrotask(() => {
      const link = invalidLink ? { kind: "invalid" } as const : readSetupLink(window.location.href);
      if (link.kind === "confirm") setState({ kind: "confirm", link });
      else void finish(link);
    });
    // Own one exchange per mounted flow, including React's development effect replay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function confirm() {
    if (state.kind !== "confirm" || confirming.current) return;
    confirming.current = true;
    setPending(true);
    await finish(state.link);
    setPending(false);
  }

  if (state.kind === "ready") return <PasswordForm expectedUserId={state.user.id} accountEmail={state.user.email} />;
  return (
    <main className="studio-shell min-h-screen bg-black text-paper font-text flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="studio-page-title">Set up your password</h1>
        {state.kind === "checking" && <p role="status" className="text-[15px] text-muted">Checking your setup link…</p>}
        {state.kind === "confirm" && <>
          <p className="text-[15px] text-muted">Continue to create your own password. You do not need an existing password.</p>
          <button onClick={confirm} disabled={pending} className="studio-btn studio-btn-primary w-full">{pending ? "Checking…" : "Create my password"}</button>
          <p className="studio-hint">This link works once. Use it promptly.</p>
        </>}
        {state.kind === "error" && <>
          <p role="alert" className="studio-error">{setupLinkError}</p>
          <p className="text-[15px] text-muted">If you can access the email on your account, you can request a new link below. Otherwise, contact the person who invited you.</p>
          <a href="/login?reset=1" className="studio-btn studio-btn-primary w-full">Request a new link</a>
        </>}
      </div>
    </main>
  );
}
