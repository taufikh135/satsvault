interface PriceCache {
  btcPriceUsd: number;
  usdToIdr: number;
  fetchedAt: number;
}

let cachedPrices: PriceCache | null = null;
const CACHE_TTL_MS = 5_000;

export async function getBtcPrices(): Promise<{
  btcPriceUsd: number;
  usdToIdr: number;
}> {
  if (cachedPrices && Date.now() - cachedPrices.fetchedAt < CACHE_TTL_MS) {
    return {
      btcPriceUsd: cachedPrices.btcPriceUsd,
      usdToIdr: cachedPrices.usdToIdr,
    };
  }

  // Primary: CoinGecko simple price (BTC in USD & IDR)
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,idr",
      {
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (res.ok) {
      const data = await res.json();
      const usd = Number(data?.bitcoin?.usd);
      const idr = Number(data?.bitcoin?.idr);
      if (usd > 0 && idr > 0) {
        cachedPrices = {
          btcPriceUsd: usd,
          usdToIdr: idr / usd,
          fetchedAt: Date.now(),
        };
        return {
          btcPriceUsd: cachedPrices.btcPriceUsd,
          usdToIdr: cachedPrices.usdToIdr,
        };
      }
    }
  } catch {
    // Fall through to secondary sources
  }

  // Secondary: Indodax BTC/IDR + open.er-api USD/IDR (works reliably in Indonesia)
  try {
    const [indodaxRes, fxRes] = await Promise.allSettled([
      fetch("https://indodax.com/api/ticker/btcidr", {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }),
      fetch("https://open.er-api.com/v6/latest/USD", {
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      }),
    ]);

    let usdToIdr = cachedPrices?.usdToIdr ?? 16200;
    if (fxRes.status === "fulfilled" && fxRes.value.ok) {
      const fxJson = await fxRes.value.json();
      const parsedIdr = Number(fxJson?.rates?.IDR);
      if (parsedIdr > 0) usdToIdr = parsedIdr;
    }

    if (indodaxRes.status === "fulfilled" && indodaxRes.value.ok) {
      const indodaxJson = await indodaxRes.value.json();
      const btcIdr = Number(indodaxJson?.ticker?.last);
      if (btcIdr > 0 && usdToIdr > 0) {
        cachedPrices = {
          btcPriceUsd: btcIdr / usdToIdr,
          usdToIdr,
          fetchedAt: Date.now(),
        };
        return {
          btcPriceUsd: cachedPrices.btcPriceUsd,
          usdToIdr: cachedPrices.usdToIdr,
        };
      }
    }
  } catch {
    // Fall through to last cached value
  }

  if (cachedPrices) {
    return {
      btcPriceUsd: cachedPrices.btcPriceUsd,
      usdToIdr: cachedPrices.usdToIdr,
    };
  }

  // Last resort fallback (not cached so next request retries immediately)
  return { btcPriceUsd: 51891, usdToIdr: 18400 };
}
