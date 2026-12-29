"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { X, Eye, EyeOff, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useApp } from "@/context/AppContext";

export default function AuthModal() {
  const { t, authModal, setAuthModal, loginMock } = useApp();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [terms, setTerms] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAuthModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setAuthModal]);

  const strength =
    password.length === 0 ? 0 : password.length < 6 ? 1 : /[A-Z]/.test(password) && /\d/.test(password) && password.length >= 8 ? 3 : 2;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (authModal === "login") {
      if (!username.trim() || !password.trim()) {
        setError(t.auth.errors.required);
        return;
      }
    } else {
      if (!username.trim() || !email.trim() || !password.trim()) {
        setError(t.auth.errors.required);
        return;
      }
      if (!/\S+@\S+\.\S+/.test(email)) {
        setError(t.auth.errors.email);
        return;
      }
      if (password.length < 6) {
        setError(t.auth.errors.passwordShort);
        return;
      }
      if (password !== confirm) {
        setError(t.auth.errors.mismatch);
        return;
      }
      if (!terms) {
        setError(t.auth.errors.terms);
        return;
      }
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      loginMock(username.trim(), email.trim() || undefined);
      setPassword("");
      setConfirm("");
    }, 550);
  };

  return (
    <AnimatePresence>
      {authModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setAuthModal(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="relative grid w-full max-w-3xl overflow-hidden rounded-2xl border border-[#FFB800]/25 bg-[#18181B] shadow-2xl md:grid-cols-2"
          >
            <button
              onClick={() => setAuthModal(null)}
              aria-label="Close"
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg bg-black/50 text-zinc-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative hidden md:flex items-center justify-center bg-gradient-to-b from-[#1A1610] via-[#0D0D0F] to-[#0D0D0F] p-6">
              <div className="pointer-events-none absolute inset-10 rounded-full bg-[#FFB800]/15 blur-3xl" />
              <Image
                src="/images/bee-wave.png"
                alt="Waving Hive Bee"
                width={320}
                height={350}
                className="relative h-auto max-h-[340px] w-auto object-contain drop-shadow-[0_14px_28px_rgba(255,184,0,0.3)]"
              />
            </div>

            <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
              {/* Switchable Tabs */}
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#0D0D0F] p-1">
                <button
                  type="button"
                  onClick={() => { setError(""); setAuthModal("login"); }}
                  className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
                    authModal === "login" ? "bg-[#FFB800] text-black" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {t.auth.loginTab}
                </button>
                <button
                  type="button"
                  onClick={() => { setError(""); setAuthModal("register"); }}
                  className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
                    authModal === "register" ? "bg-[#FFB800] text-black" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {t.auth.registerTab}
                </button>
              </div>

              <h2 className="text-xl font-bold text-white">
                {authModal === "login" ? t.auth.loginTitle : t.auth.registerTitle}
              </h2>

              {error && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  {authModal === "login" ? t.auth.usernameOrEmail : t.auth.username}
                </label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2.5 text-sm text-white outline-none focus:border-[#FFB800]"
                  placeholder="HoneyKnight_GE"
                />
              </div>

              {authModal === "register" && (
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">{t.auth.email}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2.5 text-sm text-white outline-none focus:border-[#FFB800]"
                    placeholder="you@example.com"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs text-zinc-400">{t.auth.password}</label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2.5 pr-10 text-sm text-white outline-none focus:border-[#FFB800]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {authModal === "register" && password.length > 0 && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex flex-1 gap-1">
                      {[1, 2, 3].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1.5 flex-1 rounded-full ${
                            strength >= lvl
                              ? strength === 1 ? "bg-red-500" : strength === 2 ? "bg-amber-400" : "bg-emerald-500"
                              : "bg-white/10"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-zinc-400">
                      {strength === 1 ? t.auth.strengthWeak : strength === 2 ? t.auth.strengthMedium : t.auth.strengthStrong}
                    </span>
                  </div>
                )}
              </div>

              {authModal === "register" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs text-zinc-400">{t.auth.confirmPassword}</label>
                    <input
                      type="password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2.5 text-sm text-white outline-none focus:border-[#FFB800]"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-zinc-300">
                    <input
                      type="checkbox"
                      checked={terms}
                      onChange={(e) => setTerms(e.target.checked)}
                      className="accent-[#FFB800]"
                    />
                    {t.auth.terms}
                  </label>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#FFB800] to-[#FF8A00] py-2.5 text-sm font-bold text-black hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {authModal === "login" ? t.auth.submitLogin : t.auth.submitRegister}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
