"use client";

import React, { useMemo, useState } from "react";
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { changePasswordWithCurrentAction } from "@/actions/auth";

function getStrength(pw: string) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  return score;
}

export default function ChangePasswordForm() {
  const { locale, pushToast } = useApp();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  const strength = useMemo(() => getStrength(newPassword), [newPassword]);
  const strengthColor =
    strength <= 1 ? "#EF4444" : strength <= 2 ? "#F59E0B" : strength === 3 ? "#38BDF8" : "#22C55E";
  const strengthLabel =
    strength <= 1
      ? locale === "ka" ? "სუსტი" : "Weak"
      : strength <= 2
        ? locale === "ka" ? "საშუალო" : "Fair"
        : strength === 3
          ? locale === "ka" ? "კარგი" : "Good"
          : locale === "ka" ? "ძლიერი" : "Strong";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      pushToast(locale === "ka" ? "შეიყვანეთ მიმდინარე პაროლი." : "Please enter your current password.", "error");
      return;
    }
    if (newPassword.length < 8) {
      pushToast(locale === "ka" ? "ახალი პაროლი უნდა იყოს მინ. 8 სიმბოლო." : "New password must be at least 8 characters.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      pushToast(locale === "ka" ? "პაროლები არ ემთხვევა." : "New passwords do not match.", "error");
      return;
    }

    setSaving(true);
    const res = await changePasswordWithCurrentAction({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setSaving(false);

    if (!res.ok) {
      pushToast(res.message || "Failed to update password.", "error");
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    pushToast(
      locale === "ka"
        ? "პაროლი განახლდა! ლაუნჩერის ძველი სესიები გაუქმდა."
        : "Password updated! Old launcher sessions have been revoked.",
      "success"
    );
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 max-w-md">
      <div>
        <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
          {locale === "ka" ? "მიმდინარე პაროლი" : "Current Password"}
        </label>
        <div className="relative">
          <input
            type={showCurrent ? "text" : "password"}
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-2.5 pr-10 text-sm text-white focus:border-[#FFB800] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowCurrent((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
          >
            {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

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

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] px-5 py-2.5 text-sm font-bold text-black hover:brightness-110 cursor-pointer disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
        {locale === "ka" ? "პაროლის შეცვლა" : "Change Password"}
      </button>
    </form>
  );
}
