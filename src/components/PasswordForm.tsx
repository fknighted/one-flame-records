"use client";

import { useState } from "react";
import { createPasswordSetupClient } from "@/lib/supabase/password-setup-client";
import { passwordSetupDestination } from "@/app/auth/password-actions";
import "@/app/studio.css";

export default function PasswordForm({partnerBranding=false, expectedUserId, accountEmail}:{partnerBranding?:boolean; expectedUserId?:string; accountEmail?:string}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }

    if (loading) return;
    setLoading(true);
    try {
      const supabase = createPasswordSetupClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user || (expectedUserId && user.id !== expectedUserId)) {
        setError("Your setup session has ended or changed. Open a new password setup link before saving.");
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      window.location.href = partnerBranding ? "/flames-partner/dashboard" : await passwordSetupDestination();
    } catch {
      setError("Your password could not be saved. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="studio-shell min-h-screen bg-black text-paper font-text flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="studio-page-title mb-3">
            {partnerBranding ? "Flames Partner" : "One Flame Records"}
          </h1>
          <p className="text-[15px] text-muted">{partnerBranding ? "Set a password to access your savings account" : "Set a password to finish setting up your account"}</p>
        </div>

        {accountEmail && <p className="studio-hint mb-5 break-words">Setting the password for {accountEmail}</p>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="studio-error">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="setup-password" className="studio-field-label">
              New Password
            </label>
            <input
              id="setup-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="studio-field"
              placeholder="At least 8 characters"
            />
          </div>

          <div>
            <label htmlFor="setup-confirm" className="studio-field-label">
              Confirm Password
            </label>
            <input
              id="setup-confirm"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="studio-field"
              placeholder="Repeat password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="studio-btn studio-btn-primary w-full"
          >
            {loading ? "Saving…" : partnerBranding ? "Set password & view savings" : "Set password & continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
