"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Newspaper, Plus, Trash2, Upload, Loader2, Edit3, Save, X, Star, Eye } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  deleteNewsCmsAction,
  listAdminNewsCmsAction,
  upsertNewsCmsAction,
  type AdminNewsItem,
} from "@/actions/cms";

const L = {
  ka: {
    title: "სიახლეების და განცხადებების მართვა",
    add: "ახალი სტატია",
    edit: "რედაქტირება",
    save: "შენახვა",
    cancel: "გაუქმება",
    del: "წაშლა",
    confirmDel: "წაიშალოს სტატია?",
    slug: "Slug (ლათინურად)",
    cat: "კატეგორია",
    titleKa: "სათაური (KA) *",
    titleEn: "სათაური (EN)",
    titleRu: "სათაური (RU)",
    excerptKa: "მოკლე აღწერა (KA)",
    contentKa: "სტატიის ტექსტი (KA)",
    upload: "სურათის ატვირთვა",
    removeImg: "წაშლა",
    publish: "გამოქვეყნებული",
    featured: "გამორჩეული",
    schedule: "დაგეგმილი დრო",
    preview: "წინასწარი ნახვა",
    draft: "მონახაზი",
    empty: "სტატიები არ არის.",
  },
  en: {
    title: "News & Announcements CMS",
    add: "New Article",
    edit: "Edit",
    save: "Save Article",
    cancel: "Cancel",
    del: "Delete",
    confirmDel: "Delete this article?",
    slug: "Slug",
    cat: "Category",
    titleKa: "Title (KA) *",
    titleEn: "Title (EN)",
    titleRu: "Title (RU)",
    excerptKa: "Excerpt (KA)",
    contentKa: "Content (KA)",
    upload: "Upload Cover Image",
    removeImg: "Remove",
    publish: "Published",
    featured: "Featured",
    schedule: "Schedule Publish",
    preview: "Preview",
    draft: "Draft",
    empty: "No articles found.",
  },
  ru: {
    title: "Управление новостями",
    add: "Новая статья",
    edit: "Изменить",
    save: "Сохранить",
    cancel: "Отмена",
    del: "Удалить",
    confirmDel: "Удалить эту статью?",
    slug: "Slug",
    cat: "Категория",
    titleKa: "Заголовок (KA) *",
    titleEn: "Заголовок (EN)",
    titleRu: "Заголовок (RU)",
    excerptKa: "Краткое описание (KA)",
    contentKa: "Текст статьи (KA)",
    upload: "Загрузить обложку",
    removeImg: "Удалить",
    publish: "Опубликовано",
    featured: "Избранное",
    schedule: "Запланировать",
    preview: "Предпросмотр",
    draft: "Черновик",
    empty: "Статей пока нет.",
  },
};

export default function NewsCmsPanel() {
  const { locale, pushToast } = useApp();
  const c = L[locale] || L.ka;
  const [articles, setArticles] = useState<AdminNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<AdminNewsItem> | null>(null);
  const [previewItem, setPreviewItem] = useState<Partial<AdminNewsItem> | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await listAdminNewsCmsAction();
    if (res.ok && res.data) setArticles(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase unavailable");
      const ext = file.name.split(".").pop() || "png";
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from("news-images").upload(path, file);
      if (error) throw error;
      const { data } = supabase.storage.from("news-images").getPublicUrl(path);
      if (data?.publicUrl) setEditing({ ...editing, imageUrl: data.publicUrl });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.slug || !editing.titleKa) return;
    setSaving(true);
    const res = await upsertNewsCmsAction({
      id: editing.id,
      slug: editing.slug,
      category: editing.category || "announcements",
      titleKa: editing.titleKa,
      titleEn: editing.titleEn,
      titleRu: editing.titleRu,
      excerptKa: editing.excerptKa,
      contentKa: editing.contentKa,
      imageUrl: editing.imageUrl || null,
      isPublished: Boolean(editing.isPublished),
      isFeatured: Boolean(editing.isFeatured),
      scheduledFor: editing.scheduledFor || null,
    });
    setSaving(false);
    if (!res.ok) {
      pushToast(res.message || "Failed to save", "error");
      return;
    }
    pushToast(c.save + " ✓", "success");
    setEditing(null);
    void load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm(c.confirmDel)) return;
    const res = await deleteNewsCmsAction(id);
    if (!res.ok) pushToast(res.message || "Failed", "error");
    void load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <Newspaper className="h-5 w-5 text-[#FFB800]" />
          {c.title}
        </h2>
        <button
          type="button"
          onClick={() => setEditing({ slug: "", category: "announcements", titleKa: "", isPublished: true, isFeatured: false })}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB800] px-3 py-1.5 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> {c.add}
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="rounded-xl border border-[#FFB800]/30 bg-[#0D0D0F] p-4 space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-3">
            <input required value={editing.slug || ""} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} placeholder={c.slug} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <select value={editing.category || "announcements"} onChange={(e) => setEditing({ ...editing, category: e.target.value as AdminNewsItem["category"] })} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white">
              <option value="announcements">Announcements</option>
              <option value="updates">Updates</option>
              <option value="events">Events</option>
              <option value="maintenance">Maintenance</option>
            </select>
            <input type="datetime-local" value={editing.scheduledFor ? editing.scheduledFor.slice(0, 16) : ""} onChange={(e) => setEditing({ ...editing, scheduledFor: e.target.value ? new Date(e.target.value).toISOString() : null })} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <input required value={editing.titleKa || ""} onChange={(e) => setEditing({ ...editing, titleKa: e.target.value })} placeholder={c.titleKa} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input value={editing.titleEn || ""} onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })} placeholder={c.titleEn} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input value={editing.titleRu || ""} onChange={(e) => setEditing({ ...editing, titleRu: e.target.value })} placeholder={c.titleRu} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          </div>
          <input value={editing.excerptKa || ""} onChange={(e) => setEditing({ ...editing, excerptKa: e.target.value })} placeholder={c.excerptKa} className="w-full rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          <textarea rows={4} value={editing.contentKa || ""} onChange={(e) => setEditing({ ...editing, contentKa: e.target.value })} placeholder={c.contentKa} className="w-full rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#18181B] px-3 py-1.5 text-xs text-zinc-300 cursor-pointer hover:border-[#FFB800]">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {c.upload}
              <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            </label>
            {editing.imageUrl && (
              <div className="flex items-center gap-2">
                <img src={editing.imageUrl} alt="cover" className="h-10 w-16 rounded object-cover border border-white/10" />
                <button type="button" onClick={() => setEditing({ ...editing, imageUrl: null })} className="text-[11px] text-rose-400 hover:underline cursor-pointer">{c.removeImg}</button>
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={Boolean(editing.isPublished)} onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })} />
              {c.publish}
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-amber-300 cursor-pointer">
              <input type="checkbox" checked={Boolean(editing.isFeatured)} onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })} />
              {c.featured}
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB800] px-4 py-2 text-xs font-bold text-black cursor-pointer">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} {c.save}
            </button>
            <button type="button" onClick={() => setPreviewItem(editing)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-200 cursor-pointer">
              <Eye className="h-3.5 w-3.5" /> {c.preview}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-400 cursor-pointer">
              <X className="h-3.5 w-3.5" /> {c.cancel}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-[#FFB800]" /></div>
      ) : articles.length === 0 ? (
        <p className="py-10 text-center text-xs text-zinc-500">{c.empty}</p>
      ) : (
        <div className="space-y-2">
          {articles.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0D0F] p-3.5 text-xs">
              <div className="flex items-center gap-3">
                {a.imageUrl && <img src={a.imageUrl} alt={a.titleKa} className="h-11 w-16 rounded-lg object-cover border border-white/10" />}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{locale === "ka" ? a.titleKa : locale === "ru" ? (a.titleRu || a.titleKa) : (a.titleEn || a.titleKa)}</span>
                    {a.isFeatured && <Star className="h-3.5 w-3.5 text-[#FFB800] fill-[#FFB800]" />}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${a.isPublished ? "bg-emerald-500/15 text-emerald-400" : "bg-zinc-500/20 text-zinc-400"}`}>
                      {a.isPublished ? c.publish : c.draft}
                    </span>
                  </div>
                  <p className="text-zinc-500">{a.category} • /{a.slug}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(a)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-zinc-200 hover:border-[#FFB800] cursor-pointer">
                  <Edit3 className="h-3.5 w-3.5" /> {c.edit}
                </button>
                <button type="button" onClick={() => handleDelete(a.id)} className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-rose-400 hover:bg-rose-500/20 cursor-pointer">
                  <Trash2 className="h-3.5 w-3.5" /> {c.del}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewItem && (
        <div onClick={() => setPreviewItem(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#18181B] p-6 space-y-3">
            {previewItem.imageUrl && <img src={previewItem.imageUrl} alt="preview" className="h-44 w-full rounded-xl object-cover" />}
            <h3 className="text-xl font-bold text-white">{previewItem.titleKa || previewItem.titleEn}</h3>
            <p className="text-xs text-zinc-400">{previewItem.excerptKa}</p>
            <p className="text-sm text-zinc-200 whitespace-pre-wrap">{previewItem.contentKa}</p>
            <button type="button" onClick={() => setPreviewItem(null)} className="rounded-lg bg-[#FFB800] px-4 py-2 text-xs font-bold text-black cursor-pointer">{c.cancel}</button>
          </div>
        </div>
      )}
    </div>
  );
}
