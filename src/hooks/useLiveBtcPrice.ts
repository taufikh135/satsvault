"use client";

import { useEffect, useRef, useState } from "react";

interface LivePriceState {
  liveBtcPriceUsd: number | null;
  liveUsdToIdr: number | null;
  isLiveConnected: boolean;
}

export function useLiveBtcPrice(isOnline: boolean): LivePriceState {
  const [liveBtcPriceUsd, setLiveBtcPriceUsd] = useState<number | null>(null);
  const [liveUsdToIdr, setLiveUsdToIdr] = useState<number | null>(null);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const wsActiveRef = useRef(false);
  const lastWsUpdateRef = useRef<number>(0);

  useEffect(() => {
    if (!isOnline) {
      setIsLiveConnected(false);
      wsActiveRef.current = false;
      return;
    }

    let active = true;
    let ws: WebSocket | null = null;

    const fetchApiPrices = async () => {
      try {
        const res = await fetch("/api/portfolio", { cache: "no-store" });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (typeof data.btcPriceUsd === "number" && data.btcPriceUsd > 0) {
          // Only overwrite from API polling if WebSocket isn't actively streaming
          if (!wsActiveRef.current) {
            setLiveBtcPriceUsd(data.btcPriceUsd);
            setIsLiveConnected(true);
          }
        }
        if (typeof data.usdToIdr === "number" && data.usdToIdr > 0) {
          setLiveUsdToIdr(data.usdToIdr);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const connectWs = () => {
      if (!active) return;
      try {
        ws = new WebSocket(
          "wss://stream.binance.com:9443/ws/btcusdt@miniTicker"
        );

        ws.onopen = () => {
          if (active) {
            wsActiveRef.current = true;
            setIsLiveConnected(true);
          }
        };

        ws.onmessage = (event) => {
          if (!active) return;
          const now = Date.now();
          if (now - lastWsUpdateRef.current < 1000) return;
          try {
            const payload = JSON.parse(event.data);
            const price = Number(payload?.c);
            if (price > 0) {
              lastWsUpdateRef.current = now;
              setLiveBtcPriceUsd(price);
            }
          } catch {
            // Ignore malformed message
          }
        };

        ws.onerror = () => {
          wsActiveRef.current = false;
        };

        ws.onclose = () => {
          wsActiveRef.current = false;
        };
      } catch {
        wsActiveRef.current = false;
      }
    };

    fetchApiPrices();
    connectWs();
    const pollInterval = setInterval(fetchApiPrices, 5_000);

    return () => {
      active = false;
      wsActiveRef.current = false;
      clearInterval(pollInterval);
      if (ws && ws.readyState < WebSocket.CLOSING) {
        ws.close();
      }
    };
  }, [isOnline]);

  return { liveBtcPriceUsd, liveUsdToIdr, isLiveConnected };
}
