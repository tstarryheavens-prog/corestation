// Cloudflare Pages Function: Live Address & Transactions
export async function onRequest(context) {
  const url = new URL(context.request.url);
  const rawWallet = (url.searchParams.get("wallet") || "cb57b88d24678c2091332971e3a38cca472dd8aac0cd").trim().toLowerCase();
  if (!/^[a-z0-9]{20,64}$/.test(rawWallet)) {
    return new Response(JSON.stringify({ state: false, error: "Invalid wallet address format" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" }
    });
  }
  const wallet = rawWallet;
  const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get("pageSize") || "50", 10) || 50));
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);

  const targetUrl = `https://blockindex.net/api/v2/address/${wallet}?details=txs&pageSize=${pageSize}&page=${page}`;

  try {
    const signal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined;
    const res = await fetch(targetUrl, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "CoreStation/1.0"
      },
      signal,
      cf: { cacheTtl: 15, timeoutMs: 10000 }
    });

    if (res.ok) {
      const data = await res.json();
      return new Response(JSON.stringify({ state: true, data: data }), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=15, s-maxage=15"
        }
      });
    }
  } catch (err) {}

  return new Response(JSON.stringify({ state: false, error: "Failed to fetch on-chain address" }), {
    status: 502,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*"
    }
  });
}
