// Cloudflare Pages Function: Edge live wallet + network aggregate (free tier)
//
// 読み込み時に blockindex を直接実測し、残高・獲得窓（24h/7d/30d）・最終着金・
// ブロック高/難易度を返す。上流サブリクエストは cf.cacheTtl=30 でエッジキャッシュ
// （無料枠内）。失敗時は state:false を返し、画面側は live_state.json スナップショットへ
// フォールバックする（架空値を作らない）。DB由来セクション（日別台帳など）は従来どおり
// collector のスナップショットが正本。
const WALLET = "cb57b88d24678c2091332971e3a38cca472dd8aac0cd";

async function fetchJson(url, timeoutMs) {
  const signal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined;
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "CoreStation/1.0" },
    signal,
    cf: { cacheTtl: 30, timeoutMs }
  });
  if (!res.ok) throw new Error("upstream HTTP " + res.status);
  return res.json();
}

async function fetchJsonRetry(url, timeoutMs) {
  try { return await fetchJson(url, timeoutMs); }
  catch (e) { return await fetchJson(url, timeoutMs); }
}

function jst(ms) {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false
  }).format(new Date(ms)).replace(/\//g, "-") + " JST";
}

export async function onRequest(context) {
  try {
    const [net, first] = await Promise.all([
      fetchJsonRetry("https://blockindex.net/api/v2", 8000).catch(() => null),
      fetchJsonRetry(`https://blockindex.net/api/v2/address/${WALLET}?details=txs&pageSize=100&page=1`, 10000)
    ]);

    const balance = first && first.balance != null && isFinite(Number(first.balance))
      ? Number(first.balance) / 1e18 : null;

    const seen = new Set();
    const events = [];
    const nowSec = Math.floor(Date.now() / 1000);
    const cutoff30 = nowSec - 31 * 86400;
    let pageData = first;
    let pagesFetched = 0;
    for (let page = 1; page <= 3 && pageData; page++) {
      pagesFetched = page;
      const txs = pageData.transactions || [];
      let oldest = Infinity;
      for (const t of txs) {
        const bt = t.blockTime;
        if (!bt) continue;
        oldest = Math.min(oldest, bt);
        if (t.txid) {
          if (seen.has(t.txid)) continue;
          seen.add(t.txid);
        }
        const isSender = (t.vin || []).some(v => (v.addresses || []).includes(WALLET));
        let inbound = 0;
        for (const v of (t.vout || [])) {
          if ((v.addresses || []).includes(WALLET)) {
            const val = parseFloat(v.value || "0") / 1e18;
            if (isFinite(val)) inbound += val;
          }
        }
        if (inbound > 0 && !isSender) events.push({ bt, amount: inbound });
      }
      if (!txs.length || oldest < cutoff30 || page >= 3) break;
      pageData = await fetchJsonRetry(
        `https://blockindex.net/api/v2/address/${WALLET}?details=txs&pageSize=100&page=${page + 1}`, 10000
      ).catch(() => null);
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

    return new Response(JSON.stringify({
      state: true,
      data: {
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
        txPagesFetched: pagesFetched,
        measuredAt: new Date().toISOString(),
        source: "edge /api/live (blockindex live)"
      }
    }), {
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
}
