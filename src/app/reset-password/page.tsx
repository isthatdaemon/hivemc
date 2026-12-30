"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, KeyRound, Loader2, CheckCircle2, AlertTriangle, ArrowLeft } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useApp } from "@/context/AppContext";
import { completePasswordRecoveryAction } from "@/actions/auth";

function getStrength(pw: string) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  return score;
}

export default function ResetPasswordPage() {
  const { locale, pushToast } = useApp();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = useMemo(() => getStrength(newPassword), [newPassword]);
  const strengthLabel =
    strength <= 1
      ? locale === "ka" ? "სუსტი" : "Weak"
      : strength <= 2
        ? locale === "ka" ? "საშუალო" : "Fair"
        : strength === 3
          ? locale === "ka" ? "კარგი" : "Good"
          : locale === "ka" ? "ძლიერი" : "Strong";
  const strengthColor =
    strength <= 1 ? "#EF4444" : strength <= 2 ? "#F59E0B" : strength === 3 ? "#38BDF8" : "#22C55E";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError(locale === "ka" ? "პაროლი უნდა იყოს მინიმუმ 8 სიმბოლო." : "Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(locale === "ka" ? "პაროლები არ ემთხვევა." : "Passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setError("Authentication service unavailable.");
        setSaving(false);
        return;
      }

      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) {
        setError(updateErr.message);
        setSaving(false);
        return;
      }

      // Revoke all active launcher & game sessions server-side
      await completePasswordRecoveryAction();
      // Sign out all browser sessions so user logs in freshly with the new password
      await supabase.auth.signOut({ scope: "global" });

      setDone(true);
      pushToast(
        locale === "ka" ? "პაროლი წარმატებით შეიცვალა!" : "Password updated & old sessions revoked!",
        "success"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-20 sm:px-6">
      <div className="rounded-3xl border border-white/10 bg-[#18181B] p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFB800]/15 text-[#FFB800]">
          <KeyRound className="h-6 w-6" />
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-white">
            {locale === "ka" ? "ახალი პაროლის შექმნა" : "Reset Your Password"}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {locale === "ka"
              ? "შექმენით ახალი ძლიერი პაროლი. განახლების შემდეგ ყველა ძველი სესია გაუქმდება."
              : "Create a strong new password. All existing sessions will be signed out after reset."}
          </p>
        </div>

        {done ? (
          <div className="rounded-2xl border border-[#22C55E]/30 bg-[#22C55E]/10 p-5 space-y-3 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-[#22C55E]" />
            <p className="text-sm font-semibold text-white">
              {locale === "ka"
                ? "თქვენი პაროლი წარმატებით შეიცვალა და ძველი სესიები გაუქმდა."
                : "Your password has been updated and all previous sessions were invalidated."}
            </p>
            <Link
              href="/?auth=login"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-black"
            >
              <ArrowLeft className="h-4 w-4" />
              {locale === "ka" ? "შესვლაზე დაბრუნება" : "Return to Login"}
            </Link>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                {locale === "ka" ? "ახალი პაროლი" : "New Password"}
              </label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2.5 pr-10 text-sm text-white focus:border-[#FFB800] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {newPassword && (
                <div className="mt-2 space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-1.5 flex-1 rounded-full bg-white/10"
                        style={strength >= n ? { backgroundColor: strengthColor } : undefined}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] font-semibold" style={{ color: strengthColor }}>
                    {strengthLabel}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                {locale === "ka" ? "გაიმეორეთ ახალი პაროლი" : "Confirm New Password"}
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2.5 pr-10 text-sm text-white focus:border-[#FFB800] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] py-3 text-sm font-bold text-black hover:brightness-110 cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {locale === "ka" ? "პაროლის განახლება" : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
