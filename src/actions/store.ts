"use server";

import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionResult } from "./auth";

/**
 * Processes a store purchase via the atomic PostgreSQL RPC `process_store_purchase`.
 * Players can NEVER alter their wallet balance, ranks, or ownership directly.
 * Real-money top-ups are intentionally disabled until a payment provider is integrated.
 */
export async function purchaseProductAction(
  productId: string
): Promise<ActionResult<{ purchaseId: string; balanceHC: number }>> {
  if (!isSupabaseConfigured()) {
    return { ok: false, code: "BACKEND_NOT_CONFIGURED" };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, code: "BACKEND_NOT_CONFIGURED" };

  const { data, error } = await supabase.rpc("process_store_purchase", {
    p_product_id: productId,
  });

  if (error || !data?.ok) {
    return {
      ok: false,
      code: data?.code || "PURCHASE_FAILED",
      message: error?.message,
    };
  }

  return {
    ok: true,
    data: {
      purchaseId: data.purchase_id,
      balanceHC: Number(data.balance_hc),
    },
  };
}
