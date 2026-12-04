import { NextResponse } from "next/server";
import { sendPushToAll } from "@/lib/web-push";

export async function POST() {
  try {
    const result = await sendPushToAll({
      title: "SatsVault — Tes Notifikasi",
      body: "Push Notification aktif tanpa Firebase! Siap memantau Health Factor Aave Anda.",
      url: "/aave",
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal mengirim tes notifikasi",
      },
      { status: 500 }
    );
  }
}
