import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { addDashes, buildYggdrasilProfileByUserId } from "@/lib/yggdrasil/helpers";

export async function GET(
  request: Request,
  context: { params: Promise<{ uuid: string }> }
) {
  try {
    const { uuid } = await context.params;
    const { searchParams } = new URL(request.url);
    const unsigned = searchParams.get("unsigned") !== "false";

    const dashedUuid = addDashes(uuid);
    const admin = createSupabaseAdminClient();

    const { data: profile } = await admin
      .from("profiles")
      .select("id")
      .eq("player_uuid", dashedUuid)
      .single();

    if (!profile) {
      return new NextResponse(null, { status: 204 });
    }

    const yggProfile = await buildYggdrasilProfileByUserId(profile.id, !unsigned);
    if (!yggProfile) {
      return new NextResponse(null, { status: 204 });
    }

    return NextResponse.json(yggProfile);
  } catch (err) {
    console.error("[/api/yggdrasil/sessionserver/profile]", err);
    return new NextResponse(null, { status: 204 });
  }
}
