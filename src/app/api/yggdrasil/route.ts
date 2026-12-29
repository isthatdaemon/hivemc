import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import { getSkinDomains, getYggdrasilKeypair } from "@/lib/yggdrasil/helpers";

export async function GET() {
  const { siteUrl } = getPublicEnv();
  const { publicKey } = getYggdrasilKeypair();

  return NextResponse.json({
    meta: {
      serverName: "Hive Modded MC",
      implementationName: "HiveModdedMC-Yggdrasil",
      implementationVersion: "1.0.0",
      links: {
        homepage: siteUrl,
        register: `${siteUrl.replace(/\/+$/, "")}/?auth=register`,
      },
      "feature.non_email_login": true,
    },
    skinDomains: getSkinDomains(),
    signaturePublickey: publicKey,
  });
}
