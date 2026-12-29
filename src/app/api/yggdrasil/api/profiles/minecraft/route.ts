import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { stripDashes, yggError } from "@/lib/yggdrasil/helpers";

export async function POST(request: Request) {
  try {
    const names = (await request.json().catch(() => null)) as unknown;
    if (!Array.isArray(names)) {
      return yggError(400, "IllegalArgumentException", "Request body must be a JSON array of usernames.");
    }

    const uniqueNames = Array.from(
      new Set(
        names
          .filter((n): n is string => typeof n === "string" && n.trim().length >= 3)
          .map((n) => n.trim().toLowerCase())
          .slice(0, 10)
      )
    );

    if (uniqueNames.length === 0) {
      return NextResponse.json([]);
    }

    const admin = createSupabaseAdminClient();
    const { data: profiles } = await admin
      .from("profiles")
      .select("player_uuid, username")
      .in("username", uniqueNames);

    // Fallback case-insensitive match if needed
    const matched = (profiles || []).map((p) => ({
      id: stripDashes(p.player_uuid),
      name: p.username,
    }));

    return NextResponse.json(matched);
  } catch (err) {
    console.error("[/api/yggdrasil/api/profiles/minecraft]", err);
    return yggError(500, "InternalServerError", "Profile batch lookup failed.");
  }
}
