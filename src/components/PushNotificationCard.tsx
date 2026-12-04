"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2, Send } from "lucide-react";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationCard() {
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const ok =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setSupported(ok);

    if (ok) {
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => setSubscribed(Boolean(sub)))
        .catch(() => {});
    }
  }, []);

  const handleSubscribe = async () => {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!publicKey) {
      setMsg("VAPID Public Key belum disetel di .env.");
      return;
    }

    setLoading(true);
    setMsg(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error("Izin notifikasi ditolak oleh browser.");
      }

      const reg = await navigator.serviceWorker.ready;
      const appServerKey = urlBase64ToUint8Array(publicKey);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey.buffer as ArrayBuffer,
      });

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) throw new Error("Gagal menyimpan subscription ke server.");

      setSubscribed(true);
      setMsg("Notifikasi Push aktif (tanpa Firebase)!");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Gagal mengaktifkan push.");
    } finally {
      setLoading(false);
    }
  };

  const handleUnsubscribe = async () => {
    setLoading(true);
    setMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setMsg("Notifikasi Push dimatikan.");
    } finally {
      setLoading(false);
    }
  };

  const handleTest = async () => {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal mengirim tes.");
      setMsg(`Terkirim ke ${data.sent ?? 0} perangkat.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Gagal kirim tes.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Notifikasi Push HP (Tanpa Firebase)
          </h2>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            subscribed
              ? "bg-emerald-500/15 text-emerald-400"
              : "bg-zinc-800 text-zinc-400"
          }`}
        >
          {subscribed ? "Aktif" : "Nonaktif"}
        </span>
      </div>

      <p className="mt-1.5 text-[11px] text-zinc-400">
        Menggunakan standar Web Push (VAPID) langsung dari VPS Anda. Memerlukan
        HTTPS (atau localhost).
      </p>

      {!supported ? (
        <p className="mt-3 rounded-xl bg-zinc-950/70 px-3 py-2 text-xs text-zinc-500">
          Browser saat ini belum mendukung Web Push (pastikan dibuka lewat
          HTTPS, atau di iOS sudah di-install ke Home Screen).
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {!subscribed ? (
            <button
              type="button"
              disabled={loading}
              onClick={handleSubscribe}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Bell className="h-3.5 w-3.5" />
              )}
              Aktifkan Notifikasi HP
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={handleTest}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                Tes Kirim
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleUnsubscribe}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-60"
              >
                <BellOff className="h-3.5 w-3.5" />
                Matikan
              </button>
            </>
          )}
        </div>
      )}

      {msg && (
        <p className="mt-2.5 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          {msg}
        </p>
      )}
    </section>
  );
}
