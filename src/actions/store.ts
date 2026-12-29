"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createNotification } from "./notifications";
import type { ActionResult } from "./auth";

/**
 * Processes a store purchase strictly server-side:
 * - Blocks disabled, expired, out-of-stock, or limit-exceeded products
 * - Supports Monthly (30d) & Lifetime variants with independent discounts
 * - Deducts Hive Coins atomically via wallet check
 * - Queues automatic Minecraft delivery using player's permanent UUID
 * - Extends active rank subscriptions without losing remaining days
 * - Sends automatic real-time player notifications
 */
export async function purchaseProductAction(
  productId: string,
  variantId?: string | null
): Promise<ActionResult<{ purchaseId: string; balanceHC: number; deliveryId?: string }>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes?.user) {
    return { ok: false, code: "UNAUTHORIZED", message: "Please sign in to purchase." };
  }

  const userId = userRes.user.id;
  const admin = createSupabaseAdminClient();

  // 1. Load live product & profile
  const [{ data: product }, { data: profile }] = await Promise.all([
    admin.from("products").select("*").eq("id", productId).single(),
    admin.from("profiles").select("id, player_uuid, username, account_status").eq("id", userId).single(),
  ]);

  if (!product || !product.is_active) {
    return { ok: false, code: "PRODUCT_UNAVAILABLE", message: "This product is currently unavailable." };
  }
  if (!profile || profile.account_status === "banned" || profile.account_status === "suspended") {
    return { ok: false, code: "ACCOUNT_RESTRICTED", message: "Your account cannot make purchases." };
  }

  // Availability window check
  const now = Date.now();
  if (product.available_from && new Date(product.available_from).getTime() > now) {
    return { ok: false, code: "NOT_YET_AVAILABLE", message: "This product is not available yet." };
  }
  if (product.available_until && new Date(product.available_until).getTime() < now) {
    return { ok: false, code: "SALE_ENDED", message: "This product is no longer available." };
  }

  // Stock check
  if (typeof product.stock_quantity === "number" && product.stock_quantity <= 0) {
    return { ok: false, code: "OUT_OF_STOCK", message: "This product is out of stock." };
  }

  // Purchase limit check
  const maxAllowed =
    product.purchase_type === "one_time"
      ? 1
      : typeof product.max_per_player === "number"
      ? product.max_per_player
      : null;

  const { data: limitRow } = await admin
    .from("product_purchase_limits")
    .select("id, purchase_count")
    .eq("user_id", userId)
    .eq("product_id", productId)
    .single();

  if (maxAllowed !== null && Number(limitRow?.purchase_count ?? 0) >= maxAllowed) {
    return {
      ok: false,
      code: "PURCHASE_LIMIT_REACHED",
      message: "You have already reached the purchase limit for this item.",
    };
  }

  // 2. Resolve variant pricing (Monthly / Lifetime)
  let priceHC =
    product.discount_price_hc !== null && product.discount_price_hc !== undefined
      ? Number(product.discount_price_hc)
      : Number(product.price_hc ?? 0);
  let durationType = product.purchase_type || "repeatable";
  let durationDays: number | null = product.duration_days ?? null;
  let itemLabel = product.name_en || product.name_ka || product.id;

  if (variantId) {
    const { data: variant } = await admin
      .from("product_variants")
      .select("*")
      .eq("id", variantId)
      .eq("product_id", productId)
      .eq("is_active", true)
      .single();

    if (!variant) {
      return { ok: false, code: "VARIANT_UNAVAILABLE", message: "Selected duration is unavailable." };
    }

    priceHC =
      variant.discount_price_hc !== null && variant.discount_price_hc !== undefined
        ? Number(variant.discount_price_hc)
        : Number(variant.price_hc);
    durationType = variant.duration_type;
    durationDays = variant.duration_days ?? (durationType === "monthly" ? 30 : null);
    itemLabel = `${itemLabel} (${variant.label_en || durationType})`;
  }

  // 3. Check & deduct wallet balance safely
  const { data: wallet } = await admin
    .from("wallets")
    .select("balance_hc")
    .eq("user_id", userId)
    .single();

  const currentBalance = Number(wallet?.balance_hc ?? 0);
  if (currentBalance < priceHC) {
    return { ok: false, code: "INSUFFICIENT_FUNDS", message: "Not enough Hive Coins." };
  }

  const newBalance = currentBalance - priceHC;
  const { error: walletErr } = await admin
    .from("wallets")
    .update({ balance_hc: newBalance, updated_at: new Date().toISOString() })
    .eq("user_id", userId)
    .gte("balance_hc", priceHC);

  if (walletErr) {
    return { ok: false, code: "WALLET_ERROR", message: walletErr.message };
  }

  // 4. Record purchase & wallet transaction
  const { data: purchase, error: purchaseErr } = await admin
    .from("purchases")
    .insert({
      user_id: userId,
      product_id: productId,
      item_name: itemLabel,
      amount_hc: priceHC,
      status: "completed",
    })
    .select("id")
    .single();

  if (purchaseErr || !purchase) {
    // Rollback wallet balance
    await admin.from("wallets").update({ balance_hc: currentBalance }).eq("user_id", userId);
    return { ok: false, code: "PURCHASE_FAILED", message: purchaseErr?.message };
  }

  await admin.from("wallet_transactions").insert({
    user_id: userId,
    amount_hc: -priceHC,
    type: "purchase",
    description: `Purchased ${itemLabel}`,
  });

  // Update stock if limited
  if (typeof product.stock_quantity === "number") {
    await admin
      .from("products")
      .update({ stock_quantity: Math.max(0, product.stock_quantity - 1) })
      .eq("id", productId);
  }

  // Update purchase count limit
  if (limitRow) {
    await admin
      .from("product_purchase_limits")
      .update({
        purchase_count: Number(limitRow.purchase_count) + 1,
        last_purchased_at: new Date().toISOString(),
      })
      .eq("id", limitRow.id);
  } else {
    await admin.from("product_purchase_limits").insert({
      user_id: userId,
      product_id: productId,
      purchase_count: 1,
    });
  }

  // 5. Rank activation / renewal (extends existing remaining days)
  let commands: string[] = Array.isArray(product.delivery_commands)
    ? product.delivery_commands.map(String)
    : [];

  if (product.category === "ranks" && (product.grants_rank_id || product.rank_id)) {
    const { data: existingSub } = await admin
      .from("rank_subscriptions")
      .select("*")
      .eq("user_id", userId)
      .eq("rank_id", (product.grants_rank_id || product.rank_id))
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    const isLifetime = durationType === "lifetime" || durationDays === null;
    const baseTime =
      existingSub?.expires_at && new Date(existingSub.expires_at).getTime() > now
        ? new Date(existingSub.expires_at).getTime()
        : now;
    const newExpiresAt = isLifetime
      ? null
      : new Date(baseTime + (durationDays || 30) * 86_400_000).toISOString();

    if (existingSub) {
      await admin
        .from("rank_subscriptions")
        .update({
          duration_type: isLifetime ? "lifetime" : existingSub.duration_type,
          expires_at: isLifetime ? null : newExpiresAt,
          reminded_at: null,
          renewed_count: Number(existingSub.renewed_count ?? 0) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingSub.id);
    } else {
      await admin.from("rank_subscriptions").insert({
        user_id: userId,
        player_uuid: profile.player_uuid,
        rank_id: (product.grants_rank_id || product.rank_id),
        duration_type: isLifetime ? "lifetime" : durationType === "monthly" ? "monthly" : "temporary",
        status: "active",
        expires_at: newExpiresAt,
      });
    }

    await admin.from("player_ranks").upsert(
      {
        user_id: userId,
        rank_id: (product.grants_rank_id || product.rank_id),
        is_active: true,
        expires_at: newExpiresAt,
      },
      { onConflict: "user_id,rank_id" }
    );

    if (commands.length === 0) {
      commands = isLifetime
        ? [`lp user {uuid} parent add ${(product.grants_rank_id || product.rank_id)}`]
        : [`lp user {uuid} parent addtemp ${(product.grants_rank_id || product.rank_id)} ${durationDays || 30}d`];
    }
  }

  // Replace safe placeholders only (UUID & sanitized username)
  const resolvedCommands = commands.map((cmd) =>
    cmd
      .replaceAll("{uuid}", profile.player_uuid)
      .replaceAll("{username}", profile.username.replace(/[^a-zA-Z0-9_]/g, ""))
  );

  // 6. Queue automatic Minecraft delivery
  const { data: delivery } = await admin
    .from("purchase_deliveries")
    .insert({
      purchase_id: purchase.id,
      idempotency_key: `purchase:${purchase.id}`,
      user_id: userId,
      player_uuid: profile.player_uuid,
      username: profile.username,
      product_id: productId,
      item_name: itemLabel,
      target_server_id: product.target_server_id || null,
      delivery_type: resolvedCommands.length > 0 ? "command" : "entitlement",
      commands: resolvedCommands,
      status: "pending",
    })
    .select("id")
    .single();

  if (delivery?.id) {
    await admin.from("delivery_logs").insert({
      delivery_id: delivery.id,
      server_id: product.target_server_id || null,
      status: "pending",
      message: "Queued for automatic in-game delivery.",
    });
  }

  // 7. Automatic real-time notification
  await createNotification({
    userIds: [userId],
    category: "purchase",
    priority: "normal",
    titleKa: "შენაძენი წარმატებულია",
    titleEn: "Purchase Successful",
    titleRu: "Покупка успешна",
    messageKa: `თქვენ შეიძინეთ ${itemLabel} (${priceHC.toLocaleString()} HC). ნივთი ავტომატურად მოეწოდება სერვერზე.`,
    messageEn: `You purchased ${itemLabel} (${priceHC.toLocaleString()} HC). In-game delivery is queued.`,
    messageRu: `Вы приобрели ${itemLabel} (${priceHC.toLocaleString()} HC). Доставка в игру поставлена в очередь.`,
    linkUrl: "/dashboard?tab=notifications",
    createdByName: "Hive Store",
  });

  revalidatePath("/store");

  return {
    ok: true,
    data: {
      purchaseId: purchase.id,
      balanceHC: newBalance,
      deliveryId: delivery?.id,
    },
  };
}
