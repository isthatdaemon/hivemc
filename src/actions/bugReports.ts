"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffPermission } from "@/lib/auth/rbac";
import { isSupabaseConfigured } from "@/lib/env";
import { createNotification, type ActionResult } from "./notifications";

export type BugCategory =
  | "website"
  | "launcher"
  | "minecraft_server"
  | "store_payments"
  | "authentication"
  | "skin_cape"
  | "gameplay"
  | "other";

export type BugStatus =
  | "open"
  | "under_review"
  | "in_progress"
  | "resolved"
  | "rejected"
  | "closed";

export type BugPriority = "low" | "medium" | "high" | "critical";

export interface BugReportRow {
  id: string;
  userId: string | null;
  username: string;
  title: string;
  category: BugCategory;
  affectedServer: string | null;
  description: string;
  stepsToReproduce: string | null;
  attachments: string[];
  status: BugStatus;
  priority: BugPriority;
  assignedTo: string | null;
  assignedName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BugMessageRow {
  id: string;
  reportId: string;
  senderName: string;
  senderRole: string;
  message: string;
  isInternal: boolean;
  createdAt: string;
}

const SubmitBugSchema = z.object({
  title: z.string().min(4).max(150),
  category: z.enum([
    "website",
    "launcher",
    "minecraft_server",
    "store_payments",
    "authentication",
    "skin_cape",
    "gameplay",
    "other",
  ]),
  affectedServer: z.string().max(80).optional().nullable(),
  description: z.string().min(10).max(3000),
  stepsToReproduce: z.string().max(2000).optional().nullable(),
  attachments: z.array(z.string().url()).max(5).optional(),
});

function mapBugRow(r: Record<string, unknown>): BugReportRow {
  return {
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    username: String(r.username || "Player"),
    title: String(r.title || ""),
    category: String(r.category || "other") as BugCategory,
    affectedServer: r.affected_server ? String(r.affected_server) : null,
    description: String(r.description || ""),
    stepsToReproduce: r.steps_to_reproduce ? String(r.steps_to_reproduce) : null,
    attachments: Array.isArray(r.attachments) ? r.attachments.map(String) : [],
    status: String(r.status || "open") as BugStatus,
    priority: String(r.priority || "medium") as BugPriority,
    assignedTo: r.assigned_to ? String(r.assigned_to) : null,
    assignedName: r.assigned_name ? String(r.assigned_name) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at || r.created_at),
  };
}

export async function submitBugReportAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  if (!isSupabaseConfigured()) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) return { ok: false, code: "UNAUTHORIZED", message: "Please sign in first." };

  const parsed = SubmitBugSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Please fill in all required fields." };
  }

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("username")
    .eq("id", userRes.user.id)
    .single();

  const username = profile?.username || "Player";
  const d = parsed.data;

  const { data: created, error } = await admin
    .from("bug_reports")
    .insert({
      user_id: userRes.user.id,
      username,
      title: d.title.trim(),
      category: d.category,
      affected_server: d.affectedServer?.trim() || null,
      description: d.description.trim(),
      steps_to_reproduce: d.stepsToReproduce?.trim() || null,
      attachments: d.attachments || [],
      status: "open",
      priority: "medium",
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, code: "DB_ERROR", message: error?.message || "Failed to submit bug report." };
  }

  // Notify player of receipt
  await createNotification({
    userIds: [userRes.user.id],
    category: "bug_report",
    priority: "normal",
    titleKa: "ბაგის რეპორტი მიღებულია",
    titleEn: "Bug Report Received",
    titleRu: "Отчёт об ошибке получен",
    messageKa: `თქვენი რეპორტი "${d.title.trim()}" წარმატებით გაიგზავნა და განიხილება.`,
    messageEn: `Your bug report "${d.title.trim()}" has been received and queued for review.`,
    messageRu: `Ваш отчёт "${d.title.trim()}" принят и скоро будет рассмотрен.`,
    linkUrl: "/dashboard?tab=bugs",
    createdByName: "Support Team",
  });

  return { ok: true, data: { id: created.id } };
}

export async function getMyBugReportsAction(): Promise<ActionResult<BugReportRow[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("bug_reports")
    .select("*")
    .eq("user_id", userRes.user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return { ok: false, code: "DB_ERROR", message: error.message };
  return { ok: true, data: (data || []).map((r) => mapBugRow(r as Record<string, unknown>)) };
}

export async function getBugReportThreadAction(
  reportId: string
): Promise<ActionResult<BugMessageRow[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const [{ data: profile }, { data: report }] = await Promise.all([
    admin.from("profiles").select("role").eq("id", userRes.user.id).single(),
    admin.from("bug_reports").select("user_id").eq("id", reportId).single(),
  ]);
  if (!report) return { ok: false, code: "NOT_FOUND" };

  const isStaff = ["support", "moderator", "admin", "founder"].includes(
    String(profile?.role || "player").toLowerCase()
  );
  if (!isStaff && report.user_id !== userRes.user.id) {
    return { ok: false, code: "FORBIDDEN" };
  }

  let query = admin
    .from("bug_report_messages")
    .select("*")
    .eq("report_id", reportId)
    .order("created_at", { ascending: true });

  if (!isStaff) {
    query = query.eq("is_internal", false);
  }

  const { data, error } = await query;
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  return {
    ok: true,
    data: (data || []).map((m) => ({
      id: m.id,
      reportId: m.report_id,
      senderName: m.sender_name,
      senderRole: m.sender_role,
      message: m.message,
      isInternal: Boolean(m.is_internal),
      createdAt: m.created_at,
    })),
  };
}

export async function playerReplyBugReportAction(
  reportId: string,
  message: string
): Promise<ActionResult> {
  const text = message.trim();
  if (text.length < 2 || text.length > 2000) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Message must be 2–2000 characters." };
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) return { ok: false, code: "UNAUTHORIZED" };

  const admin = createSupabaseAdminClient();
  const [{ data: report }, { data: profile }] = await Promise.all([
    admin.from("bug_reports").select("id, user_id").eq("id", reportId).single(),
    admin.from("profiles").select("username, role").eq("id", userRes.user.id).single(),
  ]);
  if (!report || report.user_id !== userRes.user.id) {
    return { ok: false, code: "FORBIDDEN" };
  }

  const { error } = await admin.from("bug_report_messages").insert({
    report_id: reportId,
    sender_id: userRes.user.id,
    sender_name: profile?.username || "Player",
    sender_role: profile?.role || "player",
    message: text,
    is_internal: false,
  });
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("bug_reports").update({ updated_at: new Date().toISOString() }).eq("id", reportId);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Staff Bug Report Management
// ---------------------------------------------------------------------------
export async function adminListBugReportsAction(params?: {
  status?: string;
  category?: string;
  search?: string;
}): Promise<ActionResult<BugReportRow[]>> {
  const guard = await requireStaffPermission("support.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("bug_reports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (params?.status && params.status !== "all") {
    query = query.eq("status", params.status);
  }
  if (params?.category && params.category !== "all") {
    query = query.eq("category", params.category);
  }
  if (params?.search?.trim()) {
    const s = params.search.trim();
    query = query.or(`title.ilike.%${s}%,username.ilike.%${s}%,description.ilike.%${s}%`);
  }

  const { data, error } = await query;
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };
  return { ok: true, data: (data || []).map((r) => mapBugRow(r as Record<string, unknown>)) };
}

export async function adminUpdateBugReportAction(input: {
  reportId: string;
  status?: BugStatus;
  priority?: BugPriority;
  assignToMe?: boolean;
}): Promise<ActionResult> {
  const guard = await requireStaffPermission("support.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const admin = createSupabaseAdminClient();
  const { data: report } = await admin
    .from("bug_reports")
    .select("id, user_id, title, status")
    .eq("id", input.reportId)
    .single();
  if (!report) return { ok: false, code: "NOT_FOUND" };

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.status) patch.status = input.status;
  if (input.priority) patch.priority = input.priority;
  if (input.assignToMe) {
    patch.assigned_to = guard.userId;
    patch.assigned_name = guard.username;
  }

  const { error } = await admin.from("bug_reports").update(patch).eq("id", input.reportId);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("audit_logs").insert({
    user_id: guard.userId,
    actor: guard.username,
    action: "bug_report.updated",
    target_type: "bug_report",
    target_id: input.reportId,
    details: patch,
  });

  if (report.user_id && input.status && input.status !== report.status) {
    await createNotification({
      userIds: [report.user_id],
      category: "bug_report",
      priority: "normal",
      titleKa: "ბაგის რეპორტის სტატუსი განახლდა",
      titleEn: "Bug Report Status Updated",
      titleRu: "Статус отчёта об ошибке обновлён",
      messageKa: `"${report.title}" — ახალი სტატუსი: ${input.status.replace("_", " ")}`,
      messageEn: `"${report.title}" status changed to ${input.status.replace("_", " ")}.`,
      messageRu: `"${report.title}" — новый статус: ${input.status.replace("_", " ")}.`,
      linkUrl: "/dashboard?tab=bugs",
      createdBy: guard.userId,
      createdByName: guard.username,
    });
  }

  return { ok: true };
}

export async function adminReplyBugReportAction(input: {
  reportId: string;
  message: string;
  isInternal?: boolean;
}): Promise<ActionResult> {
  const guard = await requireStaffPermission("support.manage");
  if (!guard.ok) return { ok: false, code: guard.code, message: guard.message };

  const text = input.message.trim();
  if (text.length < 2 || text.length > 2000) {
    return { ok: false, code: "VALIDATION_ERROR", message: "Message must be 2–2000 characters." };
  }

  const admin = createSupabaseAdminClient();
  const { data: report } = await admin
    .from("bug_reports")
    .select("id, user_id, title")
    .eq("id", input.reportId)
    .single();
  if (!report) return { ok: false, code: "NOT_FOUND" };

  const { error } = await admin.from("bug_report_messages").insert({
    report_id: input.reportId,
    sender_id: guard.userId,
    sender_name: guard.username,
    sender_role: guard.role,
    message: text,
    is_internal: Boolean(input.isInternal),
  });
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };

  await admin.from("bug_reports").update({ updated_at: new Date().toISOString() }).eq("id", input.reportId);

  if (!input.isInternal && report.user_id) {
    await createNotification({
      userIds: [report.user_id],
      category: "bug_report",
      priority: "normal",
      titleKa: "პასუხი ბაგის რეპორტზე",
      titleEn: "New Reply on Bug Report",
      titleRu: "Ответ на отчёт об ошибке",
      messageKa: `${guard.username}-მა უპასუხა რეპორტს "${report.title}".`,
      messageEn: `${guard.username} replied to "${report.title}".`,
      messageRu: `${guard.username} ответил на отчёт "${report.title}".`,
      linkUrl: "/dashboard?tab=bugs",
      createdBy: guard.userId,
      createdByName: guard.username,
    });
  }

  return { ok: true };
}
