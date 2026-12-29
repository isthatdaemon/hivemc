"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Server, Plus, Trash2, Upload, Loader2, Eye, EyeOff, Edit3, Save, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  deleteServerCmsAction,
  listAdminServersCmsAction,
  upsertServerCmsAction,
  type AdminServerItem,
} from "@/actions/cms";

const L = {
  ka: {
    title: "სერვერების მართვა",
    add: "სერვერის დამატება",
    edit: "რედაქტირება",
    save: "შენახვა",
    cancel: "გაუქმება",
    del: "წაშლა",
    confirmDel: "ნამდვილად წაიშალოს სერვერი?",
    id: "სერვერის ID",
    name: "სახელი",
    modpack: "მოდპაკი",
    version: "ვერსია",
    modloader: "მოდლოადერი",
    status: "სტატუსი",
    maxPlayers: "მაქს. მოთამაშეები",
    order: "რიგითობა",
    host: "კავშირის მისამართი (მხოლოდ ადმინებისთვის)",
    manifest: "Manifest URL",
    cover: "ყდის სურათი",
    upload: "სურათის ატვირთვა",
    descKa: "აღწერა (KA)",
    descEn: "აღწერა (EN)",
    descRu: "აღწერა (RU)",
    visible: "ხილული საიტზე",
    hidden: "დამალული",
    empty: "სერვერები არ მოიძებნა.",
    online: "ონლაინ",
    offline: "ოფლაინ",
    maintenance: "ტექ. სამუშაოები",
  },
  en: {
    title: "Server Management",
    add: "Add Server",
    edit: "Edit",
    save: "Save Server",
    cancel: "Cancel",
    del: "Delete",
    confirmDel: "Delete this server?",
    id: "Server ID",
    name: "Name",
    modpack: "Modpack",
    version: "Minecraft Version",
    modloader: "Modloader",
    status: "Status",
    maxPlayers: "Max Players",
    order: "Display Order",
    host: "Connection Host (Admin-only)",
    manifest: "Manifest URL",
    cover: "Cover Image",
    upload: "Upload Image",
    descKa: "Description (KA)",
    descEn: "Description (EN)",
    descRu: "Description (RU)",
    visible: "Visible",
    hidden: "Hidden",
    empty: "No servers found.",
    online: "Online",
    offline: "Offline",
    maintenance: "Maintenance",
  },
  ru: {
    title: "Управление серверами",
    add: "Добавить сервер",
    edit: "Изменить",
    save: "Сохранить",
    cancel: "Отмена",
    del: "Удалить",
    confirmDel: "Удалить этот сервер?",
    id: "ID сервера",
    name: "Название",
    modpack: "Модпак",
    version: "Версия Minecraft",
    modloader: "Загрузчик модов",
    status: "Статус",
    maxPlayers: "Макс. игроков",
    order: "Порядок",
    host: "Адрес подключения (только админам)",
    manifest: "Manifest URL",
    cover: "Обложка",
    upload: "Загрузить фото",
    descKa: "Описание (KA)",
    descEn: "Описание (EN)",
    descRu: "Описание (RU)",
    visible: "Видимый",
    hidden: "Скрытый",
    empty: "Серверы не найдены.",
    online: "Онлайн",
    offline: "Офлайн",
    maintenance: "Тех. работы",
  },
};

const EMPTY_FORM: AdminServerItem = {
  id: "",
  name: "",
  modpack: "",
  version: "1.21.1",
  modloader: "NeoForge",
  status: "online",
  playersOnline: 0,
  playersMax: 150,
  tps: 20,
  serverHost: "",
  manifestUrl: "",
  coverImageUrl: "",
  descriptionKa: "",
  descriptionEn: "",
  descriptionRu: "",
  isVisible: true,
  displayOrder: 0,
};

export default function ServerManagementPanel() {
  const { locale, pushToast } = useApp();
  const c = L[locale] || L.ka;
  const [servers, setServers] = useState<AdminServerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<AdminServerItem>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await listAdminServersCmsAction();
    if (res.ok && res.data) setServers(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) throw new Error("Supabase unavailable");
      const ext = file.name.split(".").pop() || "png";
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from("server-images").upload(path, file);
      if (error) throw error;
      const { data } = supabase.storage.from("server-images").getPublicUrl(path);
      if (data?.publicUrl) setForm((f) => ({ ...f, coverImageUrl: data.publicUrl }));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await upsertServerCmsAction(form);
    setSaving(false);
    if (!res.ok) {
      pushToast(res.message || "Save failed", "error");
      return;
    }
    pushToast(c.save + " ✓", "success");
    setFormOpen(false);
    setForm(EMPTY_FORM);
    void load();
  };

  const handleDelete = async (id: string) => {
    if (!confirm(c.confirmDel)) return;
    const res = await deleteServerCmsAction(id);
    if (!res.ok) {
      pushToast(res.message || "Delete failed", "error");
      return;
    }
    void load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <Server className="h-5 w-5 text-[#FFB800]" />
          {c.title}
        </h2>
        <button
          type="button"
          onClick={() => {
            setForm(EMPTY_FORM);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB800] px-3 py-1.5 text-xs font-bold text-black hover:brightness-110 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          {c.add}
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSave} className="rounded-xl border border-[#FFB800]/30 bg-[#0D0D0F] p-4 space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-4">
            <input required value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} placeholder={c.id} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={c.name} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input required value={form.modpack} onChange={(e) => setForm({ ...form, modpack: e.target.value })} placeholder={c.modpack} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input required value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} placeholder={c.version} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-4">
            <input value={form.modloader} onChange={(e) => setForm({ ...form, modloader: e.target.value })} placeholder={c.modloader} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AdminServerItem["status"] })} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white">
              <option value="online">{c.online}</option>
              <option value="offline">{c.offline}</option>
              <option value="maintenance">{c.maintenance}</option>
            </select>
            <input type="number" min={1} value={form.playersMax} onChange={(e) => setForm({ ...form, playersMax: Number(e.target.value) })} placeholder={c.maxPlayers} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input type="number" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} placeholder={c.order} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input value={form.serverHost} onChange={(e) => setForm({ ...form, serverHost: e.target.value })} placeholder={c.host} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input value={form.manifestUrl} onChange={(e) => setForm({ ...form, manifestUrl: e.target.value })} placeholder={c.manifest} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <textarea rows={2} value={form.descriptionKa} onChange={(e) => setForm({ ...form, descriptionKa: e.target.value })} placeholder={c.descKa} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <textarea rows={2} value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} placeholder={c.descEn} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <textarea rows={2} value={form.descriptionRu} onChange={(e) => setForm({ ...form, descriptionRu: e.target.value })} placeholder={c.descRu} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#18181B] px-3 py-1.5 text-xs text-zinc-300 cursor-pointer hover:border-[#FFB800]">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {c.upload}
              <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            </label>
            {form.coverImageUrl && (
              <img src={form.coverImageUrl} alt="cover" className="h-10 w-16 rounded object-cover border border-white/10" />
            )}
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={form.isVisible} onChange={(e) => setForm({ ...form, isVisible: e.target.checked })} />
              {form.isVisible ? c.visible : c.hidden}
            </label>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFB800] px-4 py-2 text-xs font-bold text-black cursor-pointer">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {c.save}
            </button>
            <button type="button" onClick={() => setFormOpen(false)} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 cursor-pointer">
              <X className="h-3.5 w-3.5" /> {c.cancel}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-[#FFB800]" /></div>
      ) : servers.length === 0 ? (
        <p className="py-10 text-center text-xs text-zinc-500">{c.empty}</p>
      ) : (
        <div className="space-y-2">
          {servers.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0D0F] p-3.5 text-xs">
              <div className="flex items-center gap-3">
                {s.coverImageUrl && (
                  <img src={s.coverImageUrl} alt={s.name} className="h-11 w-16 rounded-lg object-cover border border-white/10" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{s.name}</span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-[#FFB800]">{s.status}</span>
                    {s.isVisible ? (
                      <Eye className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-zinc-500" />
                    )}
                  </div>
                  <p className="text-zinc-400">{s.modpack} • {s.modloader} {s.version} • #{s.displayOrder}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setForm(s); setFormOpen(true); }} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-zinc-200 hover:border-[#FFB800] cursor-pointer">
                  <Edit3 className="h-3.5 w-3.5" /> {c.edit}
                </button>
                <button type="button" onClick={() => handleDelete(s.id)} className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-rose-400 hover:bg-rose-500/20 cursor-pointer">
                  <Trash2 className="h-3.5 w-3.5" /> {c.del}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
