"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { requestPartnerPasswordReset } from "@/lib/partner/password-reset";
import LogoMark from "@/components/LogoMark";
import "@/app/studio.css";

export default function SignInForm({partnerBranding=false, reset=false}:{partnerBranding?:boolean; reset?:boolean}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [view, setView] = useState<"login" | "reset">(reset ? "reset" : "login");
  const [resetSuccess, setResetSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);

    const form = new FormData(e.currentTarget);
    const email = form.get("email") as string;
    const password = form.get("password") as string;

    const supabase = createClient();

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      setError("Invalid email or password.");
      setPending(false);
      return;
    }

    // Partner entry stays in savings; the main entry keeps its existing role routing.
    const next=new URLSearchParams(window.location.search).get('next');
    window.location.href=partnerBranding||next==='/flames-partner/dashboard'?'/flames-partner/dashboard':'/admin';
  }

  async function handleReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);

    const form = new FormData(e.currentTarget);
    const email = form.get("email") as string;

    if(partnerBranding){
      try{await requestPartnerPasswordReset(email);setResetSuccess(true);}
      catch{setError("The request could not connect. Please try again.");}
      finally{setPending(false);}
      return;
    }
    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback`,
    });

    setPending(false);

    if (resetError) {
      setError("Failed to send reset email. Please try again.");
      return;
    }

    setResetSuccess(true);
  }

  const Container = partnerBranding ? "section" : "main";
  return (
    <Container className="studio-shell min-h-screen bg-black text-paper font-text flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          {partnerBranding ? <p className="font-poster text-4xl uppercase text-yellow mb-5">Flames Partner</p> : <LogoMark
            variant="stacked"
            ground="black"
            height={128}
            className="h-32 w-auto mx-auto mb-5"
            priority
          />}
          <h1 className="text-[15px] text-muted">
            {view === "login" ? "Sign in to continue" : "Reset password"}
          </h1>
        </div>

        {view === "login" ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="studio-field-label"
              >
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                className="studio-field"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="studio-field-label"
              >
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="studio-field"
              />
            </div>

            {error && <p className="studio-error">{error}</p>}

            <button
              type="submit"
              disabled={pending}
              className="studio-btn studio-btn-primary w-full"
            >
              {pending ? "Signing in…" : "Sign in"}
            </button>

            <button
              type="button"
              onClick={() => { setView("reset"); setError(null); }}
              className="studio-btn studio-btn-quiet studio-btn-sm w-full mt-1"
            >
              Forgot password?
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {resetSuccess ? (
              <div className="space-y-4">
                <p className="text-[15px] text-paper text-center">
                  {partnerBranding ? "If this email matches a Flames Partner account, check your inbox for a reset code." : "Check your email — a reset link is on its way."}
                </p>
                <button
                  type="button"
                  onClick={() => { setView("login"); setResetSuccess(false); setError(null); }}
                  className="studio-btn studio-btn-quiet studio-btn-sm w-full"
                >
                  Back to sign in
                </button>
              </div>
            ) : (
              <form onSubmit={handleReset} className="space-y-4">
                <p className="text-[15px] text-muted text-center">
                  Enter your email and we&apos;ll send you a reset link.
                </p>

                <div>
                  <label
                    htmlFor="reset-email"
                    className="studio-field-label"
                  >
                    Email
                  </label>
                  <input
                    id="reset-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    className="studio-field"
                    placeholder="you@example.com"
                  />
                </div>

                {error && <p className="studio-error">{error}</p>}

                <button
                  type="submit"
                  disabled={pending}
                  className="studio-btn studio-btn-primary w-full"
                >
                  {pending ? "Sending…" : "Send reset link"}
                </button>

                <button
                  type="button"
                  onClick={() => { setView("login"); setError(null); }}
                  className="studio-btn studio-btn-quiet studio-btn-sm w-full"
                >
                  Back to sign in
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </Container>
  );
}
