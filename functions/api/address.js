// Cloudflare Pages Function: Live Address & Transactions
export async function onRequest(context) {
  const url = new URL(context.request.url);
  const wallet = url.searchParams.get("wallet") || "cb2524c6c2bf93bc156f0c5cb8e21b600a3545e83a69";
  const pageSize = url.searchParams.get("pageSize") || "50";

  const targetUrl = `https://blockindex.net/api/v2/address/${wallet}?details=txs&pageSize=${pageSize}`;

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
