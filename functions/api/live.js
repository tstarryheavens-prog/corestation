// Cloudflare Pages Function: Edge live wallet + network aggregate (free tier)
//
// 読み込み時に blockindex を直接実測し、残高・獲得窓（24h/7d/30d）・最終着金・
// ブロック高/難易度を返す。応答は Cache API で30秒エッジキャッシュ（無料枠内、
// クエリの _t はキーから除く）。上流ページ取得は並列化し、失敗時は state:false を
// 返して画面側のスナップショット・フォールバックに委ねる（架空値を作らない）。
// DB由来セクション（日別台帳など）は従来どおり collector のスナップショットが正本。
const DEFAULT_WALLET = "cb57b88d24678c2091332971e3a38cca472dd8aac0cd";
const CACHE_TTL = 30;

async function fetchJson(url, timeoutMs) {
  const signal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "CoreStation/1.0" },
    signal,
    cf: { cacheTtl: CACHE_TTL, cacheEverything: true, timeoutMs }
  });
  if (!res.ok) throw new Error("upstream HTTP " + res.status);
  return res.json();
}

function jst(ms) {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false
  }).format(new Date(ms)).replace(/\//g, "-") + " JST";
}

async function computeLive(wallet) {
  const netP = fetchJson("https://blockindex.net/api/v2", 8000).catch(() => null);
  let first;
  try {
    first = await fetchJson(`https://blockindex.net/api/v2/address/${wallet}?details=txs&pageSize=100&page=1`, 10000);
  } catch (e) {
    first = await fetchJson(`https://blockindex.net/api/v2/address/${wallet}?details=txs&pageSize=100&page=1`, 10000);
  }
  const net = await netP;

  const balance = first && first.balance != null && isFinite(Number(first.balance))
    ? Number(first.balance) / 1e18 : null;

  const totalPages = Math.min(3, first.totalPages || 1);
  const pagePromises = [];
  for (let page = 2; page <= totalPages; page++) {
    pagePromises.push(
      fetchJson(`https://blockindex.net/api/v2/address/${wallet}?details=txs&pageSize=100&page=${page}`, 10000)
        .catch(() => null)
    );
  }
  const extraPages = await Promise.all(pagePromises);
  const pages = [first, ...extraPages.filter(Boolean)];

  const seen = new Set();
  const events = [];
  const nowSec = Math.floor(Date.now() / 1000);
  for (const pageData of pages) {
    for (const t of (pageData.transactions || [])) {
      const bt = t.blockTime;
      if (!bt) continue;
      if (t.txid) {
        if (seen.has(t.txid)) continue;
        seen.add(t.txid);
      }
      const isSender = (t.vin || []).some(v => (v.addresses || []).includes(wallet));
      let inbound = 0;
      for (const v of (t.vout || [])) {
        if ((v.addresses || []).includes(wallet)) {
          const val = parseFloat(v.value || "0") / 1e18;
          if (isFinite(val)) inbound += val;
        }
      }
      if (inbound > 0 && !isSender) events.push({ bt, amount: inbound });
    }
  }

  events.sort((a, b) => a.bt - b.bt);
  const sumSince = (sec) => events.filter(e => e.bt >= nowSec - sec).reduce((s, e) => s + e.amount, 0);
  const last = events.length ? events[events.length - 1] : null;

  let cadenceH = null;
  if (events.length > 1) {
    const tail = events.slice(-25);
    const gaps = [];
    for (let i = 1; i < tail.length; i++) gaps.push((tail[i].bt - tail[i - 1].bt) / 3600);
    gaps.sort((a, b) => a - b);
    cadenceH = gaps[Math.floor(gaps.length / 2)];
  }
  const gapNowH = last ? (nowSec - last.bt) / 3600 : null;

  const backend = (net && net.backend) || {};
  const blockbook = (net && net.blockbook) || {};

  return {
    wallet,
    walletBalanceXcb: balance,
    earnedXcb24h: sumSince(86400),
    earnedXcb7d: sumSince(7 * 86400),
    earnedXcb30d: sumSince(30 * 86400),
    lastPayoutAtJst: last ? jst(last.bt * 1000) : null,
    payoutIntervalMeasuredH: cadenceH,
    payoutGapNowH: gapNowH,
    payoutGapExceedsCadence: !!(cadenceH && gapNowH != null && gapNowH > 2 * cadenceH),
    recentPayouts: events.slice(-5).reverse().map(e => ({ atJst: jst(e.bt * 1000), amountXcb: e.amount })),
    blockHeight: backend.blocks || blockbook.bestHeight || null,
    difficulty: backend.difficulty || null,
    lastBlockTime: blockbook.lastBlockTime || null,
    inSync: blockbook.inSync,
    backendVersion: backend.version || null,
    txPagesFetched: pages.length,
    measuredAt: new Date().toISOString(),
    source: "edge /api/live (blockindex live)"
  };
}

export async function onRequest(context) {
  const reqUrl = new URL(context.request.url);
  const wallet = (reqUrl.searchParams.get("wallet") || DEFAULT_WALLET).trim().toLowerCase();
  if (!/^[a-z0-9]{20,64}$/.test(wallet)) {
    return new Response(JSON.stringify({ state: false, error: "Invalid wallet address format" }), {
      status: 400,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store"
      }
    });
  }
  const cachePath = wallet === DEFAULT_WALLET ? "/api/live" : `/api/live?wallet=${encodeURIComponent(wallet)}`;
  const cacheKey = new Request(new URL(cachePath, reqUrl.origin).toString());
  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }
  let response;
  try {
    const data = await computeLive(wallet);
    response = new Response(JSON.stringify({ state: true, data }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=0, s-maxage=30"
      }
    });
  } catch (e) {
    return new Response(JSON.stringify({ state: false, error: String(e).slice(0, 200) }), {
      status: 502,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store"
      }
    });
  }
  if (cache) {
    const store = response.clone();
    store.headers.set("Cache-Control", "public, max-age=30, s-maxage=30");
    context.waitUntil(cache.put(cacheKey, store));
  }
  return response;
}
