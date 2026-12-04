import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { mysqlDb } from "@/db";
import { pushSubscriptionsTable } from "@/db/schema";

function endpointId(endpoint: string): string {
  return crypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 48);
}

export async function POST(request: Request) {
  try {
    const sub = await request.json();
    const endpoint = String(sub?.endpoint ?? "");
    const p256dh = String(sub?.keys?.p256dh ?? "");
    const auth = String(sub?.keys?.auth ?? "");

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "Subscription Web Push tidak lengkap" },
        { status: 400 }
      );
    }

    const id = endpointId(endpoint);
    await mysqlDb
      .insert(pushSubscriptionsTable)
      .values({
        id,
        endpoint,
        p256dh,
        auth,
        createdAt: Date.now(),
      })
      .onDuplicateKeyUpdate({
        set: { p256dh, auth },
      });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menyimpan subscription notifikasi",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const endpoint = String(body?.endpoint ?? "");
    if (!endpoint) {
      return NextResponse.json({ ok: true });
    }
    const id = endpointId(endpoint);
    await mysqlDb
      .delete(pushSubscriptionsTable)
      .where(eq(pushSubscriptionsTable.id, id));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
