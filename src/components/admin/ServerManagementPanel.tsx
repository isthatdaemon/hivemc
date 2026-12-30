"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Server,
  Plus,
  Trash2,
  Upload,
  Loader2,
  Eye,
  EyeOff,
  Edit3,
  Save,
  X,
  Package,
  Power,
  Cpu,
  Shield,
  Activity,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  deleteServerCmsAction,
  listAdminServersCmsAction,
  upsertServerCmsAction,
  type AdminServerItem,
} from "@/actions/cms";
import { toggleServerEnabledAction } from "@/actions/modpacks";
import ModpackFilesModal from "./ModpackFilesModal";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const L = {
  ka: {
    title: "სერვერებისა და მოდპაკების მართვა",
    add: "სერვერის დამატება",
    edit: "რედაქტირება",
    files: "ფაილები / ZIP",
    testQuery: "ტესტ-პინგი",
    save: "შენახვა",
    cancel: "გაუქმება",
    del: "წაშლა",
    confirmDel: "ნამდვილად წაიშალოს სერვერი და მისი ყველა ფაილი?",
    id: "სერვერის ID (slug)",
    name: "სახელი",
    modpack: "მოდპაკი",
    modpackVer: "მოდპაკის ვერსია",
    version: "Minecraft ვერსია",
    modloader: "მოდლოადერი",
    loaderVer: "Loader ვერსია (არასავ.)",
    status: "სტატუსი",
    maxPlayers: "მაქს. მოთამაშეები",
    minRam: "მინ. RAM (GB)",
    recRam: "რეკ. RAM (GB)",
    order: "რიგითობა",
    privateSection: "დაცული კავშირისა და Query პარამეტრები (დამალულია საჯარო API-დან)",
    host: "ბექენდის IP / ჰოსტი (დაცული)",
    port: "პორტი",
    queryPort: "Query პორტი",
    queryMode: "Query რეჟიმი",
    queryEnabled: "ცოცხალი სტატუსის ჩართვა",
    pluginUrl: "Plugin API URL (არასავ.)",
    pluginToken: "Plugin API Token (არასავ.)",
    proxyAddr: "საჯარო Proxy მისამართი (არასავ. — მაგ. play.hivemodded.ge)",
    manifest: "გარე Manifest URL (არასავ.)",
    upload: "სურათის ატვირთვა",
    descKa: "აღწერა (KA)",
    descEn: "აღწერა (EN)",
    visible: "ხილული საიტზე",
    hidden: "დამალული",
    enabled: "ჩართული ლაუნჩერში",
    disabled: "გამორთული",
    autoConnect: "ავტო-დაკავშირება გაშვებისას",
    empty: "სერვერები არ მოიძებნა.",
    online: "ონლაინ",
    offline: "ოფლაინ",
    maintenance: "ტექ. სამუშაოები",
  },
  en: {
    title: "Server & Modpack Management",
    add: "Add Server",
    edit: "Edit",
    files: "Files / ZIP",
    testQuery: "Ping",
    save: "Save Server",
    cancel: "Cancel",
    del: "Delete",
    confirmDel: "Delete this server and all of its modpack files?",
    id: "Server ID (slug)",
    name: "Server Name",
    modpack: "Modpack Name",
    modpackVer: "Modpack Version",
    version: "Minecraft Version",
    modloader: "Modloader",
    loaderVer: "Loader Version (opt.)",
    status: "Status",
    maxPlayers: "Max Players",
    minRam: "Min RAM (GB)",
    recRam: "Rec. RAM (GB)",
    order: "Display Order",
    privateSection: "Protected Connection & Query Settings (Hidden from public website & launcher UI)",
    host: "Backend IP / Hostname (Protected)",
    port: "Port",
    queryPort: "Query Port",
    queryMode: "Query Mode",
    queryEnabled: "Enable live status queries",
    pluginUrl: "Plugin API URL (optional)",
    pluginToken: "Plugin API Bearer Token (optional)",
    proxyAddr: "Public Proxy Address (optional — e.g. play.hivemodded.ge)",
    manifest: "External Manifest URL (optional — auto-generated if empty)",
    upload: "Upload Artwork",
    descKa: "Description (KA)",
    descEn: "Description (EN)",
    visible: "Visible on site",
    hidden: "Hidden",
    enabled: "Enabled in launcher",
    disabled: "Disabled",
    autoConnect: "Auto-connect on launch",
    empty: "No servers found.",
    online: "Online",
    offline: "Offline",
    maintenance: "Maintenance",
  },
};

const EMPTY_FORM: AdminServerItem = {
  id: "",
  name: "",
  modpack: "",
  modpackVersion: "1.0.0",
  version: "1.21.1",
  modloader: "NeoForge",
  loaderVersion: "",
  status: "online",
  playersOnline: 0,
  playersMax: 150,
  tps: 20,
  latencyMs: null,
  motd: null,
  minRamGb: 4,
  recRamGb: 6,
  serverHost: "",
  serverPort: 25565,
  queryEnabled: true,
  queryPort: 25565,
  queryMode: "slp",
  pluginApiUrl: "",
  pluginApiToken: "",
  proxyConnectAddress: "",
  autoConnect: true,
  manifestUrl: "",
  manifestVersion: "1.0.0",
  manifestUpdatedAt: null,
  manifestFileCount: 0,
  manifestTotalBytes: 0,
  coverImageUrl: "",
  descriptionKa: "",
  descriptionEn: "",
  isVisible: true,
  isEnabled: true,
  displayOrder: 0,
};

export default function ServerManagementPanel() {
  const { locale, pushToast } = useApp();
  const c = locale === "ka" ? L.ka : L.en;
  const [servers, setServers] = useState<AdminServerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<AdminServerItem>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [filesServer, setFilesServer] = useState<AdminServerItem | null>(null);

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

  const handleToggleEnabled = async (server: AdminServerItem) => {
    const next = !server.isEnabled;
    const res = await toggleServerEnabledAction(server.id, next);
    if (!res.ok) {
      pushToast(res.message || "Toggle failed", "error");
      return;
    }
    setServers((prev) => prev.map((s) => (s.id === server.id ? { ...s, isEnabled: next } : s)));
    pushToast(next ? c.enabled : c.disabled, "success");
  };

  const handlePing = async (serverId: string) => {
    setPingingId(serverId);
    try {
      const res = await fetch(`/api/v1/servers/status?serverId=${encodeURIComponent(serverId)}&force=1`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json?.ok && Array.isArray(json.data) && json.data[0]) {
        const s = json.data[0];
        pushToast(
          s.online
            ? `${s.name}: ONLINE (${s.playersOnline}/${s.playersMax}${s.latencyMs ? `, ${s.latencyMs}ms` : ""})`
            : `${s.name}: OFFLINE`,
          s.online ? "success" : "error"
        );
        void load();
      } else {
        pushToast(json?.error?.message || "Ping failed", "error");
      }
    } catch {
      pushToast("Ping request failed", "error");
    } finally {
      setPingingId(null);
    }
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
            <input value={form.modpackVersion} onChange={(e) => setForm({ ...form, modpackVersion: e.target.value, manifestVersion: e.target.value })} placeholder={c.modpackVer} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-4">
            <input required value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} placeholder={c.version} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <select value={form.modloader} onChange={(e) => setForm({ ...form, modloader: e.target.value })} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white">
              <option value="NeoForge">NeoForge</option>
              <option value="Fabric">Fabric</option>
              <option value="Forge">Forge</option>
              <option value="Vanilla">Vanilla</option>
            </select>
            <input value={form.loaderVersion} onChange={(e) => setForm({ ...form, loaderVersion: e.target.value })} placeholder={c.loaderVer} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AdminServerItem["status"] })} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white">
              <option value="online">{c.online}</option>
              <option value="offline">{c.offline}</option>
              <option value="maintenance">{c.maintenance}</option>
            </select>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-4">
            <input type="number" min={2} max={32} value={form.minRamGb} onChange={(e) => setForm({ ...form, minRamGb: Number(e.target.value) })} placeholder={c.minRam} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input type="number" min={2} max={32} value={form.recRamGb} onChange={(e) => setForm({ ...form, recRamGb: Number(e.target.value) })} placeholder={c.recRam} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input type="number" min={1} value={form.playersMax} onChange={(e) => setForm({ ...form, playersMax: Number(e.target.value) })} placeholder={c.maxPlayers} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <input type="number" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} placeholder={c.order} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          </div>

          {/* Protected Connection & Query Settings */}
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
              <Shield className="h-3.5 w-3.5" />
              {c.privateSection}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-4">
              <input value={form.serverHost} onChange={(e) => setForm({ ...form, serverHost: e.target.value })} placeholder={c.host} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white sm:col-span-2" />
              <input type="number" min={1} max={65535} value={form.serverPort} onChange={(e) => setForm({ ...form, serverPort: Number(e.target.value) })} placeholder={c.port} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
              <input type="number" min={1} max={65535} value={form.queryPort} onChange={(e) => setForm({ ...form, queryPort: Number(e.target.value) })} placeholder={c.queryPort} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <select value={form.queryMode} onChange={(e) => setForm({ ...form, queryMode: e.target.value as AdminServerItem["queryMode"] })} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white">
                <option value="slp">TCP Server List Ping (SLP)</option>
                <option value="query">UDP Minecraft Query (Full Player List)</option>
                <option value="plugin_api">Secure Plugin API (JSON + Token)</option>
              </select>
              <input value={form.proxyConnectAddress} onChange={(e) => setForm({ ...form, proxyConnectAddress: e.target.value })} placeholder={c.proxyAddr} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white sm:col-span-2" />
            </div>
            {form.queryMode === "plugin_api" && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input value={form.pluginApiUrl} onChange={(e) => setForm({ ...form, pluginApiUrl: e.target.value })} placeholder={c.pluginUrl} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
                <input type="password" value={form.pluginApiToken} onChange={(e) => setForm({ ...form, pluginApiToken: e.target.value })} placeholder={c.pluginToken} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
              </div>
            )}
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={form.queryEnabled} onChange={(e) => setForm({ ...form, queryEnabled: e.target.checked })} />
              {c.queryEnabled}
            </label>
          </div>

          <input value={form.manifestUrl} onChange={(e) => setForm({ ...form, manifestUrl: e.target.value })} placeholder={c.manifest} className="w-full rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />

          <div className="grid gap-2.5 sm:grid-cols-2">
            <textarea rows={2} value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} placeholder={c.descEn} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
            <textarea rows={2} value={form.descriptionKa} onChange={(e) => setForm({ ...form, descriptionKa: e.target.value })} placeholder={c.descKa} className="rounded-lg border border-white/10 bg-[#18181B] px-3 py-2 text-xs text-white" />
          </div>

          <div className="flex flex-wrap items-center gap-4">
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
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={form.isEnabled} onChange={(e) => setForm({ ...form, isEnabled: e.target.checked })} />
              {form.isEnabled ? c.enabled : c.disabled}
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={form.autoConnect} onChange={(e) => setForm({ ...form, autoConnect: e.target.checked })} />
              {c.autoConnect}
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
            <div key={s.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${s.isEnabled ? "border-white/10 bg-[#0D0D0F]" : "border-zinc-700/60 bg-[#0D0D0F]/50 opacity-75"}`}>
              <div className="flex items-center gap-3">
                {s.coverImageUrl && (
                  <img src={s.coverImageUrl} alt={s.name} className="h-12 w-18 rounded-lg object-cover border border-white/10" />
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{s.name}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] uppercase font-bold ${
                      s.status === "online"
                        ? "bg-emerald-500/20 text-emerald-400"
                        : s.status === "maintenance"
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-rose-500/20 text-rose-400"
                    }`}>
                      {s.status}
                    </span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      v{s.manifestVersion}
                    </span>
                    {s.latencyMs !== null && (
                      <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-emerald-400">
                        {s.latencyMs}ms
                      </span>
                    )}
                    {!s.isEnabled && (
                      <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">{c.disabled}</span>
                    )}
                    {s.isVisible ? <Eye className="h-3.5 w-3.5 text-emerald-400" /> : <EyeOff className="h-3.5 w-3.5 text-zinc-500" />}
                  </div>
                  <p className="mt-0.5 text-zinc-400">
                    {s.modpack} • {s.modloader} {s.version} • <Cpu className="inline h-3 w-3" /> {s.minRamGb}–{s.recRamGb} GB • {s.manifestFileCount} files ({formatBytes(s.manifestTotalBytes)})
                    {s.manifestUpdatedAt ? ` • ${new Date(s.manifestUpdatedAt).toLocaleDateString()}` : ""}
                  </p>
                  <p className="text-[10px] text-zinc-500">
                    Query: <span className="uppercase text-zinc-300">{s.queryMode}</span>
                    {s.serverHost ? ` • Private: ${s.serverHost}:${s.serverPort}` : " • No host set"}
                    {s.proxyConnectAddress ? ` • Proxy: ${s.proxyConnectAddress}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handlePing(s.id)}
                  disabled={pingingId === s.id}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
                >
                  {pingingId === s.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Activity className="h-3.5 w-3.5" />}
                  {c.testQuery}
                </button>
                <button
                  type="button"
                  onClick={() => setFilesServer(s)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#FFB800]/40 bg-[#FFB800]/10 px-2.5 py-1 font-semibold text-[#FFB800] hover:bg-[#FFB800]/20 cursor-pointer"
                >
                  <Package className="h-3.5 w-3.5" /> {c.files}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleEnabled(s)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 cursor-pointer ${
                    s.isEnabled
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                      : "border-zinc-600 bg-zinc-800 text-zinc-400"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                </button>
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

      {filesServer && (
        <ModpackFilesModal
          serverId={filesServer.id}
          serverName={filesServer.name}
          initialVersion={filesServer.manifestVersion}
          initialUpdatedAt={filesServer.manifestUpdatedAt}
          onClose={() => setFilesServer(null)}
          onMetaChanged={({ version, fileCount, totalSizeBytes }) =>
            setServers((prev) =>
              prev.map((s) =>
                s.id === filesServer.id
                  ? {
                      ...s,
                      manifestVersion: version,
                      modpackVersion: version,
                      manifestFileCount: fileCount,
                      manifestTotalBytes: totalSizeBytes,
                      manifestUpdatedAt: new Date().toISOString(),
                    }
                  : s
              )
            )
          }
        />
      )}
    </div>
  );
}
