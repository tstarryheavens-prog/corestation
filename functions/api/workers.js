// Cloudflare Pages Function: Mining Workers — 実測できるものだけ返す（固定値・jitter 合成を廃止）
// 1) Catch That Rabbit の実 API（証明書失効/522 で通らない場合は ok:false と理由をそのまま返す）
// 2) リグ上で worker_reporter.py が書いた data/machine_metrics/*.json（H/s・温度・電力の実測）
// 3) オンチェーン実績（最終着金時刻・24h/7d/30d の着金 XCB）— マシン実測ではなく実績
async function readLiveState(context) {
  // Pages の静的アセットは env.ASSETS 経由で読む（context.fetch だけでは asset ルートに届かない）
  const url = new URL("/data/live_state.json", context.request.url);
  const attempts = [];
  const readers = [];
  if (context.env && context.env.ASSETS && typeof context.env.ASSETS.fetch === "function") {
    readers.push((u) => context.env.ASSETS.fetch(new Request(u.toString(), { headers: { Accept: "application/json" } })));
  }
  if (typeof context.fetch === "function") {
    readers.push((u) => context.fetch(new Request(u.toString(), { headers: { Accept: "application/json" } })));
  }
  readers.push((u) => fetch(u.toString(), { headers: { Accept: "application/json", "User-Agent": "CoreStation/1.0" } }));
  for (const read of readers) {
    try {
      const res = await read(url);
      attempts.push({ via: read.name || "reader", http: res.status });
      if (!res.ok) continue;
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("text/html")) { attempts.push({ note: "html fallback" }); continue; }
      return { ok: true, state: await res.json(), attempts };
    } catch (e) {
      attempts.push({ error: String(e).slice(0, 120) });
    }
  }
  return { ok: false, error: `live_state.json 読み取り失敗: ${JSON.stringify(attempts)}` };
}

export async function onRequest(context) {
  const DEFAULT_WALLET = "cb57b88d24678c2091332971e3a38cca472dd8aac0cd";
  const url = new URL(context.request.url);
  const rawWallet = (url.searchParams.get("wallet") || DEFAULT_WALLET).trim().toLowerCase();
  if (!/^[a-z0-9]{20,64}$/.test(rawWallet)) {
    return new Response(JSON.stringify({ state: false, error: "Invalid wallet address format" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" }
    });
  }
  const wallet = rawWallet;
  const isDefault = wallet === DEFAULT_WALLET;

  const live = await readLiveState(context);
  const liveData = live.ok ? (live.state || {}) : {};
  const machines = (liveData.machines && liveData.machines.data) || {};
  const chain = (liveData.chain && liveData.chain.data) || {};
  const dbSection = (liveData.db && liveData.db.data) || {};
  const dbWorkers = Array.isArray(dbSection.dbWorkersSnapshot) ? dbSection.dbWorkersSnapshot : [];
  const dbWorkersProv = dbSection.dbWorkersProvenance || null;
  const syntheticHrWorkers = new Set((dbWorkersProv && dbWorkersProv.syntheticHrWorkers) || []);
  const workerMachineAlias = machines.workerMachineAlias || {};

  // 1) リグ報告（実測 H/s / temperature / power）— 既定ウォレット時のみ結合
  const reporters = isDefault && Array.isArray(machines.rigReporters) ? machines.rigReporters : [];
  const workers = reporters
    .filter(r => r && (r.hashrateHs !== undefined || r.hashrate !== undefined))
    .map(r => ({
      workerName: r.worker || r.host || r.id || "rig",
      pool: r.pool || "local report",
      hr: Number(r.hashrateHs ?? r.hashrate ?? 0),
      threads: r.threads ?? null,
      temperatureC: r.temperatureC ?? null,
      powerW: r.powerW ?? null,
      acceptedPct: r.acceptedPct ?? null,
      offline: !!(r.online === false),
      statusDesc: r.statusDesc || (r.online === false ? "報告停止" : "実測報告中"),
      measuredAt: r.measured_at || null,
      source: "worker_reporter"
    }));

  // 2) Catch That Rabbit 公式リージョン API（/v2/api/accounts/<wallet>）を並列実測
  const poolRegions = [
    { region: "SG", base: "https://sg-api.catchthatrabbit.com", stratum: "sg.catchthatrabbit.com:8008" },
    { region: "DE", base: "https://de-api.catchthatrabbit.com", stratum: "de.catchthatrabbit.com:8008" },
    { region: "FI", base: "https://fi-api.catchthatrabbit.com", stratum: "fi.catchthatrabbit.com:8008" },
    { region: "HK", base: "https://id-api.catchthatrabbit.com", stratum: "hk.catchthatrabbit.com:8008" },
    { region: "US", base: "https://am-api.catchthatrabbit.com", stratum: "us.catchthatrabbit.com:8008" }
  ];
  const poolResults = await Promise.all(poolRegions.map(async ({ region, base, stratum }) => {
    const target = `${base}/v2/api/accounts/${encodeURIComponent(wallet)}`;
    try {
      const signal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined;
      const res = await fetch(target, {
        headers: { "Accept": "application/json", "User-Agent": "CoreStation/1.0" },
        signal, cf: { cacheTtl: 30 }
      });
      const text = await res.text();
      let parsed = null;
      try { parsed = JSON.parse(text); } catch { /* HTML or empty */ }
      const ok = res.ok && !!parsed && typeof parsed === "object" && (parsed.stats || parsed.currentHashrate !== undefined);
      return { region, base, stratum, target, http: res.status, ok, parsed, sample: ok ? undefined : text.slice(0, 120) };
    } catch (e) {
      return { region, base, stratum, target, ok: false, error: String(e).slice(0, 120) };
    }
  }));
  const poolAttempts = poolResults.map(r => ({
    region: r.region,
    url: r.target,
    http: r.http,
    ok: r.ok,
    currentHashrate: r.ok ? Number(r.parsed.currentHashrate || 0) : null,
    hashrate: r.ok ? Number(r.parsed.hashrate || 0) : null,
    workersOnline: r.ok ? Number(r.parsed.workersOnline || 0) : null,
    workersOffline: r.ok ? Number(r.parsed.workersOffline || 0) : null,
    ...(r.error ? { error: r.error } : {}),
    ...(r.sample ? { sample: r.sample } : {})
  }));
  const okRegions = poolResults.filter(r => r.ok);
  let poolSummary = null;
  if (okRegions.length > 0) {
    let curHr = 0, avgHr = 0, online = 0, offline = 0, bal = 0, imm = 0, paid = 0, blocks = 0, payments = 0, lastShare = 0;
    let activeRegion = null, activeStratum = null, maxCur = -1;
    for (const r of okRegions) {
      const d = r.parsed;
      const st = d.stats || {};
      const c = Number(d.currentHashrate || 0);
      const a = Number(d.hashrate || 0);
      const on = Number(d.workersOnline || 0);
      curHr += c; avgHr += a;
      online += on;
      offline += Number(d.workersOffline || 0);
      bal += Number(st.balance || 0);
      imm += Number(st.immature || 0);
      paid += Number(st.paid || 0);
      blocks += Number(st.blocksFound || 0);
      payments += Number(d.paymentsTotal || 0);
      if (Number(st.lastShare || 0) > lastShare) lastShare = Number(st.lastShare || 0);
      if (c > maxCur || (c === maxCur && on > 0)) { maxCur = c; activeRegion = r.region; activeStratum = r.stratum; }
      if (c > 0 || a > 0 || on > 0) {
        workers.push({
          workerName: `${r.region} Pool (${on} online)`,
          pool: r.stratum,
          hr: c || a,
          avgHr: a,
          threads: null,
          acceptedPct: null,
          temperatureC: null,
          powerW: null,
          offline: on === 0,
          statusDesc: on > 0 ? `プール実測 (${r.region}: ${on}台稼働)` : "プール側で offline 表示",
          measuredAt: new Date().toISOString(),
          source: "pool_api"
        });
      }
    }
    poolSummary = {
      okRegions: okRegions.length,
      totalRegions: poolRegions.length,
      activeRegion,
      activeStratum,
      currentHashrate: curHr,
      hashrate: avgHr,
      workersOnline: online,
      workersOffline: offline,
      balanceXcb: bal / 1e9,
      immatureXcb: imm / 1e9,
      paidXcb: paid / 1e9,
      blocksFound: blocks,
      paymentsTotal: payments,
      lastShareEpoch: lastShare || null,
      lastShareAt: lastShare ? new Date(lastShare * 1000).toISOString() : null
    };
  }

  const totalHr = workers.reduce((a, w) => a + (Number(w.hr) || 0), 0);

  return new Response(JSON.stringify({
    state: true,
    data: {
      workers,
      totalHashrate: workers.length ? totalHr : null,
      hashrateMeasured: workers.length > 0,
      activeCount: workers.filter(w => !w.offline).length,
      totalCount: workers.length,
      poolApi: poolAttempts.some(p => p.ok)
        ? { ok: true, summary: poolSummary, attempts: poolAttempts }
        : { ok: false, reason: "Catch That Rabbit リージョン API が応答しない", attempts: poolAttempts },
      onChainEvidence: {
        lastPayoutAtJst: chain.lastPayoutAtJst ?? null,
        lastPayoutAgeMinutes: chain.lastPayoutAgeMin ?? null,
        payoutIntervalMeasuredH: chain.payoutIntervalMeasuredH ?? null,
        payoutGapNowH: chain.payoutGapNowH ?? null,
        payoutGapExceedsCadence: chain.payoutGapExceedsCadence ?? null,
        earnedXcb24h: chain.earnedXcb24h ?? null,
        earnedXcb7d: chain.earnedXcb7d ?? null,
        earnedXcb30d: chain.earnedXcb30d ?? null,
        blocksFound24hEstimate: chain.blocksFound24hEstimate ?? null,
        walletBalanceXcb: chain.walletBalanceXcb ?? null
      },
      rigReporterCount: workers.filter(w => w.source === "worker_reporter").length,
      // プール登録ワーカーのアーカイブ実測（wallet.db workers 卓）— ライブ H/s ではなく「いつのの実測か」を明示
      poolWorkerArchive: Array.isArray(dbWorkers) ? dbWorkers.map(w => ({
        workerName: w.worker_name ?? null,
        pool: w.pool ?? null,
        hr: syntheticHrWorkers.has(String(w.worker_name || "").trim()) ? null : (w.hr ?? null),
        hrRaw: w.hr ?? null,
        hrProvenance: syntheticHrWorkers.has(String(w.worker_name || "").trim())
          ? "合成値（プール API 522 時のフォールバック 0/2358）— 実測 H/s ではない"
          : "wallet.db 記録（sync.py）",
        offline: w.offline ?? null,
        archiveUpdatedAt: w.updated_at ?? null,
        machineAlias: workerMachineAlias[String(w.worker_name || "").trim()] || null
      })) : [],
      poolWorkerProvenance: dbWorkersProv,
      poolWorkerArchiveNote: dbWorkers.length
        ? "wallet.db の workers 卓は sync.py が最後に更新した時点の値（ライブ H/s ではない）。プール API が 522 の間は hr は 0 / 2358 のフォールバック合成値なので、この API は null（未取得）として出す。採掘が動いているかの実測証拠は on-chain の着金間隔。"
        : "wallet.db に workers 記録が無い",
      machineAlias: workerMachineAlias,
      lanIdentities: (machines.lanIdentities && typeof machines.lanIdentities === "object") ? machines.lanIdentities : null,
      rigNodes: (Array.isArray(machines.nodes) ? machines.nodes : [])
        .filter(n => n && (n.kind === "rig" || String(n.id || "").includes("X600")))
        .map(n => ({
          id: n.id || null, role: n.role || null, online: n.online ?? null,
          identityStatus: n.identityStatus ?? null, identityEvidence: n.identityEvidence ?? null,
          identitySource: n.identitySource ?? null, lanIP: n.lanIP ?? null,
          lanScan: n.lanScan ?? null, windowsCandidates: n.windowsCandidates ?? null,
          tailnetWindowsPeers: n.tailnetWindowsPeers ?? null,
          openPorts: n.openPorts ?? null, latencyMs: n.latencyMs ?? null,
          hashrate: n.hashrate ?? null, temperature: n.temperature ?? null, power: n.power ?? null,
          poolWorkers: n.poolWorkers ?? null, workerNameSource: n.workerNameSource ?? null,
          tailnet: n.tailnet ?? null, tailnetError: n.tailnetError ?? null,
          mac: n.mac ?? null, wolReady: n.wolReady ?? false, macSource: n.macSource ?? null,
          lanIdentityVerified: n.lanIdentityVerified ?? false, lanIdentitySource: n.lanIdentitySource ?? null,
          computerName: n.computerName ?? null, uptimeHours: n.uptimeHours ?? null,
          hasRigReport: n.hasRigReport ?? false,
          miningState: n.miningState ?? null, rigSource: n.rigSource ?? null,
          cpuName: n.cpuName ?? null, cpuCores: n.cpuCores ?? null,
          cpuLoadPercent: n.cpuLoadPercent ?? null, gpuCount: n.gpuCount ?? null,
          minerWorkerNames: n.minerWorkerNames ?? null,
          minerProcessCount: n.minerProcessCount ?? null,
          stratumSessions: n.stratumSessions ?? null,
          rigMeasuredAt: n.rigMeasuredAt ?? null, rigUnavailable: n.rigUnavailable ?? null,
          error: n.error ?? null, measuredAt: n.measured_at || null
        })),
      measuredAt: (liveData.machines && liveData.machines.measured_at) || new Date().toISOString(),
      liveStateFresh: live.ok,
      note: "H/s はリグ実測（worker_reporter）またはプール API の値のみ。両方が取得できないときは hashrateMeasured=false を返す（数値は作らない）。"
    }
  }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store, no-cache, must-revalidate"
    }
  });
}
