"use client";

import React, { useState } from "react";
import { Bug, X, Upload, Send, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { submitBugReportAction, type BugCategory } from "@/actions/bugReports";

const CATEGORIES: { value: BugCategory; ka: string; en: string; ru: string }[] = [
  { value: "website", ka: "ვებგვერდი", en: "Website", ru: "Сайт" },
  { value: "launcher", ka: "ლაუნჩერი", en: "Launcher", ru: "Лаунчер" },
  { value: "minecraft_server", ka: "Minecraft სერვერი", en: "Minecraft Server", ru: "Сервер Minecraft" },
  { value: "store_payments", ka: "მაღაზია / გადახდები", en: "Store & Payments", ru: "Магазин и оплаты" },
  { value: "authentication", ka: "ავტორიზაცია", en: "Authentication", ru: "Авторизация" },
  { value: "skin_cape", ka: "სკინი / კეიპი", en: "Skin & Cape", ru: "Скин и плащ" },
  { value: "gameplay", ka: "თამაში", en: "Gameplay", ru: "Геймплей" },
  { value: "other", ka: "სხვა", en: "Other", ru: "Другое" },
];

export default function BugReportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { user, locale, pushToast, setAuthModal } = useApp();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<BugCategory>("minecraft_server");
  const [affectedServer, setAffectedServer] = useState("hive-tech");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState("");
  const [uploading, setUploading] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const l = {
    heading: locale === "ka" ? "ბაგის რეპორტი" : locale === "ru" ? "Сообщить об ошибке" : "Report a Bug",
    sub: locale === "ka" ? "დაგვეხმარეთ პროექტის გაუმჯობესებაში" : locale === "ru" ? "Помогите нам улучшить сервер" : "Help us improve Hive Modded MC",
    title: locale === "ka" ? "სათაური" : locale === "ru" ? "Заголовок" : "Title",
    category: locale === "ka" ? "კატეგორია" : locale === "ru" ? "Категория" : "Category",
    server: locale === "ka" ? "სერვერი" : locale === "ru" ? "Сервер" : "Affected Server",
    desc: locale === "ka" ? "აღწერა" : locale === "ru" ? "Описание" : "Description",
    steps: locale === "ka" ? "გამეორების ნაბიჯები (არასავალდებულო)" : locale === "ru" ? "Шаги воспроизведения" : "Steps to Reproduce (optional)",
    attach: locale === "ka" ? "სქრინშოტის ატვირთვა" : locale === "ru" ? "Прикрепить скриншот" : "Upload Screenshot",
    submit: locale === "ka" ? "გაგზავნა" : locale === "ru" ? "Отправить" : "Submit Report",
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) {
      pushToast("Max file size is 5MB", "error");
      return;
    }
    setUploading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase unavailable");
      const ext = file.name.split(".").pop() || "png";
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("bug-reports").upload(path, file);
      if (error) throw error;
      const { data } = supabase.storage.from("bug-reports").getPublicUrl(path);
      if (data?.publicUrl) {
        setAttachments((prev) => [...prev.slice(0, 4), data.publicUrl]);
        pushToast("Screenshot uploaded", "success");
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onClose();
      setAuthModal("login");
      return;
    }
    setSubmitting(true);
    const res = await submitBugReportAction({
      title,
      category,
      affectedServer,
      description,
      stepsToReproduce: steps || null,
      attachments,
    });
    setSubmitting(false);
    if (!res.ok) {
      pushToast(res.message || "Failed to submit report", "error");
      return;
    }
    pushToast(
      locale === "ka"
        ? "ბაგის რეპორტი წარმატებით გაიგზავნა!"
        : locale === "ru"
        ? "Отчёт успешно отправлен!"
        : "Bug report submitted!",
      "success"
    );
    setTitle("");
    setDescription("");
    setSteps("");
    setAttachments([]);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#18181B] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFB800]/15 text-[#FFB800]">
                  <Bug className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">{l.heading}</h2>
                  <p className="text-xs text-zinc-400">{l.sub}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">{l.title}</label>
                <input
                  required
                  minLength={4}
                  maxLength={150}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short summary of the bug..."
                  className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-sm text-white outline-none focus:border-[#FFB800]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">{l.category}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BugCategory)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-sm text-white outline-none focus:border-[#FFB800]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {locale === "ka" ? c.ka : locale === "ru" ? c.ru : c.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">{l.server}</label>
                  <select
                    value={affectedServer}
                    onChange={(e) => setAffectedServer(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-sm text-white outline-none focus:border-[#FFB800]"
                  >
                    <option value="hive-tech">Hive Tech (Youer 1.21.1)</option>
                    <option value="website">Website</option>
                    <option value="launcher">Desktop Launcher</option>
                    <option value="all">All / Network</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">{l.desc}</label>
                <textarea
                  required
                  minLength={10}
                  maxLength={3000}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-sm text-white outline-none focus:border-[#FFB800]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">{l.steps}</label>
                <textarea
                  rows={2}
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0D0D0F] px-3 py-2 text-sm text-white outline-none focus:border-[#FFB800]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#0D0D0F] px-3 py-2 text-xs text-zinc-300 hover:border-[#FFB800]">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {l.attach}
                  <input type="file" accept="image/*" className="hidden" onChange={handleFile} disabled={uploading} />
                </label>
                {attachments.length > 0 && (
                  <span className="text-xs text-emerald-400">{attachments.length} file(s) attached</span>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFB800] to-[#FF8A00] py-2.5 text-sm font-bold text-black hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {l.submit}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
