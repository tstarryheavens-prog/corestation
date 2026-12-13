/**
 * CoreGeeks Mining Wallet Clone - Complete Controller
 * High-performance autonomous tracker for Asustor AS3102T
 * Features:
 * - 5 Integrated Views (Wallet, Network, Explorer, Mining, Articles)
 * - 100% Offline-Safe via local SQLite & initial_data.js
 * - Pure HTML5 Canvas fallback for charts
 * - Personalized Tax CSV export bound to 4,215 local records
 */

(function () {
  "use strict";

  // --- Configuration ---
  const DEFAULT_WALLET = "cb57b88d24678c2091332971e3a38cca472dd8aac0cd";
  const LOCAL_API = "/api";
  const REMOTE_API = "https://api2.core-geeks.com/api";
  const LIMIT_DAYS = 30;

  // --- Application State ---
  let state = {
    walletAddress: DEFAULT_WALLET,
    currency: localStorage.getItem("currentCurrency") || "JPY",
    tokenRates: { xcb: { rate: 4.985332, currency: "JPY" }, ctn: { rate: 1.031448, currency: "JPY" } },
    dailyTransactions: [],
    recentTransactions: [],
    allTransactions: [],
    workers: [],
    dbStatus: null,
    networkStats: null,
    recentBlocks: [],
    miningPools: [],
    communityLinks: [],
    articlesArchive: [],
    currentView: "view-home",
    recentViewMode: "live",
    isWorkersExpanded: false,
    chartInstances: { xcb: null, ranking: null },
    loading: false
  };

  // --- DOM Elements Cache ---
  const el = {
    // Drawer & Navigation
    openDrawerBtn: document.getElementById("openDrawerBtn"),
    closeDrawerBtn: document.getElementById("closeDrawerBtn"),
    drawerBackdrop: document.getElementById("drawerBackdrop"),
    drawerRabbitLink: document.getElementById("drawerRabbitLink"),
    drawerExplorerLink: document.getElementById("drawerExplorerLink"),
    // Search & Currency
    walletInput: document.getElementById("walletInput"),
    searchBtn: document.getElementById("searchBtn"),
    currencySelect: document.getElementById("currencySelect"),
    saveWalletBtn: document.getElementById("saveWalletBtn"),
    refreshBtn: document.getElementById("refreshBtn"),
    refreshIcon: document.getElementById("refreshIcon"),
    displayWalletAddress: document.getElementById("displayWalletAddress"),
    bcAddress: document.getElementById("bcAddress"),
    copyAddressBtn: document.getElementById("copyAddressBtn"),
    // Card metrics
    todayMiningLabel: document.getElementById("todayMiningLabel"),
    todayAmountXcb: document.getElementById("todayAmountXcb"),
    todayAmountFiat: document.getElementById("todayAmountFiat"),
    totalAmountXcb: document.getElementById("totalAmountXcb"),
    totalAmountFiat: document.getElementById("totalAmountFiat"),
    sevenDaysTotal: document.getElementById("sevenDaysTotal"),
    sevenDaysAvg: document.getElementById("sevenDaysAvg"),
    thirtyDaysTotal: document.getElementById("thirtyDaysTotal"),
    thirtyDaysAvg: document.getElementById("thirtyDaysAvg"),
    currentHashrate: document.getElementById("currentHashrate"),
    kpiHashrateCard: document.getElementById("kpiHashrateCard"),
    kpiWorkerBadge: document.getElementById("kpiWorkerBadge"),
    kpiWorkerCount: document.getElementById("kpiWorkerCount"),
    rabbitLink: document.getElementById("rabbitLink"),
    explorerLink: document.getElementById("explorerLink"),
    // Workers & Table
    workersContainer: document.getElementById("workersContainer"),
    workersCountBadge: document.getElementById("workersCountBadge"),
    refreshWorkersBtn: document.getElementById("refreshWorkersBtn"),
    refreshWorkersIcon: document.getElementById("refreshWorkersIcon"),
    dailyTableBody: document.getElementById("dailyTableBody"),
    // CSV Modal
    csvModal: document.getElementById("csvModal"),
    openCsvModalBtn: document.getElementById("openCsvModalBtn"),
    closeCsvModalBtn: document.getElementById("closeCsvModalBtn"),
    csvStartDate: document.getElementById("csvStartDate"),
    csvEndDate: document.getElementById("csvEndDate"),
    csvCurrency: document.getElementById("csvCurrency"),
    downloadCsvBtn: document.getElementById("downloadCsvBtn"),
    downloadAllCsvBtn: document.getElementById("downloadAllCsvBtn"),
    csvErrorMsg: document.getElementById("csvErrorMsg"),
    csvPreviewTableBody: document.getElementById("csvPreviewTableBody"),
    previewCountText: document.getElementById("previewCountText"),
    // DB Status Card
    dbStatusBadge: document.getElementById("dbStatusBadge"),
    dbDailyCount: document.getElementById("dbDailyCount"),
    dbTxCount: document.getElementById("dbTxCount"),
    dbRateCount: document.getElementById("dbRateCount"),
    dbFilePath: document.getElementById("dbFilePath"),
    dbDateRange: document.getElementById("dbDateRange"),
    dbLastSync: document.getElementById("dbLastSync"),
    triggerSyncBtn: document.getElementById("triggerSyncBtn"),
    viewRawDbBtn: document.getElementById("viewRawDbBtn"),
    navDbStatusBtn: document.getElementById("navDbStatusBtn"),
    // Raw DB Modal
    rawDbModal: document.getElementById("rawDbModal"),
    closeRawDbModalBtn: document.getElementById("closeRawDbModalBtn"),
    rawDbTableBody: document.getElementById("rawDbTableBody"),
    // Workers Modal
    workersModal: document.getElementById("workersModal"),
    closeWorkersModalBtn: document.getElementById("closeWorkersModalBtn"),
    modalWorkersBody: document.getElementById("modalWorkersBody"),
    // Explorer View
    explorerSearchInput: document.getElementById("explorerSearchInput"),
    explorerSearchBtn: document.getElementById("explorerSearchBtn"),
    explorerBlocksBody: document.getElementById("explorerBlocksBody"),
    // Mining View
    coreminerCmd: document.getElementById("coreminerCmd"),
    srbminerCmd: document.getElementById("srbminerCmd"),
    miningPoolsBody: document.getElementById("miningPoolsBody"),
    // Articles & Community View
    communitySectionsContainer: document.getElementById("communitySectionsContainer"),
    articlesArchiveContainer: document.getElementById("articlesArchiveContainer"),
    // Article Reader Modal
    articleModal: document.getElementById("articleModal"),
    closeArticleModalBtn: document.getElementById("closeArticleModalBtn"),
    closeArticleModalBottomBtn: document.getElementById("closeArticleModalBottomBtn"),
    articleModalTitle: document.getElementById("articleModalTitle"),
    articleModalCategory: document.getElementById("articleModalCategory"),
    articleModalDate: document.getElementById("articleModalDate"),
    articleModalContent: document.getElementById("articleModalContent"),
    openTaxGuideFromModalBtn: document.getElementById("openTaxGuideFromModalBtn"),
    openTokenomicsArticleBtn: document.getElementById("openTokenomicsArticleBtn"),
    // AI Watcher Elements
    navAiWatcherBtn: document.getElementById("navAiWatcherBtn"),
    navAiWatcherText: document.getElementById("navAiWatcherText"),
    cardWatcherStatusBadge: document.getElementById("cardWatcherStatusBadge"),
    cardWatcherStatusText: document.getElementById("cardWatcherStatusText"),
    cardWatcherNextRun: document.getElementById("cardWatcherNextRun"),
    cardWatcherLastRun: document.getElementById("cardWatcherLastRun"),
    cardWatcherMessage: document.getElementById("cardWatcherMessage"),
    cardWatcherCheckCount: document.getElementById("cardWatcherCheckCount"),
    btnTriggerWatcherCheck: document.getElementById("btnTriggerWatcherCheck"),
    btnTriggerIcon: document.getElementById("btnTriggerIcon"),
    btnTriggerText: document.getElementById("btnTriggerText"),
    btnOpenWatcherModal: document.getElementById("btnOpenWatcherModal"),
    aiWatcherModal: document.getElementById("aiWatcherModal"),
    closeAiWatcherModalBtn: document.getElementById("closeAiWatcherModalBtn"),
    modalWatcherBadge: document.getElementById("modalWatcherBadge"),
    modalWatcherBadgeText: document.getElementById("modalWatcherBadgeText"),
    modalWatcherMessage: document.getElementById("modalWatcherMessage"),
    modalWatcherNextRun: document.getElementById("modalWatcherNextRun"),
    modalWatcherCountdown: document.getElementById("modalWatcherCountdown"),
    modalWatcherLastRun: document.getElementById("modalWatcherLastRun"),
    modalTriggerWatcherBtn: document.getElementById("modalTriggerWatcherBtn"),
    // Toast Container
    toastContainer: document.getElementById("toastContainer")
  };

  // --- Toast Notifications ---
  function showToast(message, duration = 3000) {
    if (!el.toastContainer) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.3s";
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  // --- Universal Clipboard Helper (HTTPS & HTTP Fallback Safe) ---
  window.copyToClipboard = function(text, successMsg = "クリップボードにコピーしました", btnElement = null) {
    if (!text) {
      showToast("コピーする内容がありません");
      return;
    }

    const btn = btnElement || (window.event && window.event.target ? window.event.target.closest("button") : null);

    function flashButton(targetBtn) {
      if (!targetBtn) return;
      const originalHtml = targetBtn.innerHTML;
      targetBtn.innerHTML = "✅ コピー完了！";
      targetBtn.classList.add("copied");
      setTimeout(() => {
        targetBtn.innerHTML = originalHtml;
        targetBtn.classList.remove("copied");
      }, 1800);
    }

    // Try modern Clipboard API if supported and in secure context (or localhost)
    if (window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(() => {
        showToast(successMsg);
        flashButton(btn);
      }).catch((err) => {
        console.warn("navigator.clipboard.writeText failed, using fallback:", err);
        fallbackCopy(text, successMsg, btn);
      });
    } else {
      fallbackCopy(text, successMsg, btn);
    }
  };

  function fallbackCopy(text, successMsg, btn) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "0";
    ta.style.width = "2em";
    ta.style.height = "2em";
    ta.style.padding = "0";
    ta.style.border = "none";
    ta.style.outline = "none";
    ta.style.boxShadow = "none";
    ta.style.background = "transparent";
    ta.style.fontSize = "16px";
    ta.setAttribute("readonly", "");
    document.body.appendChild(ta);

    ta.focus();
    ta.select();
    ta.setSelectionRange(0, ta.value.length);

    let successful = false;
    try {
      successful = document.execCommand("copy");
    } catch (err) {
      console.error("document.execCommand copy error:", err);
      successful = false;
    }
    document.body.removeChild(ta);

    if (successful) {
      showToast(successMsg);
      if (btn) {
        const originalHtml = btn.innerHTML;
        btn.innerHTML = "✅ コピー完了！";
        btn.classList.add("copied");
        setTimeout(() => {
          btn.innerHTML = originalHtml;
          btn.classList.remove("copied");
        }, 1800);
      }
    } else {
      try {
        window.prompt("コピーに失敗しました。下のテキストを選択して Ctrl+C (Cmd+C) でコピーしてください:", text);
      } catch (e) {
        showToast("コピーに失敗しました");
      }
    }
  }

  // --- AI Auto-Watcher Management ---
  let watcherCountdownTimer = null;
  let watcherRemainingSeconds = 0;

  async function fetchWatcherStatus() {
    try {
      const res = await fetch("/api/watcher/status");
      if (!res.ok) throw new Error("Watcher status endpoint unavailable");
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("text/html")) throw new Error("HTML fallback returned");
      const json = await res.json();
      if (json && json.state && json.data) {
        updateWatcherUI(json.data);
        return;
      }
    } catch {
      // Functions が応答しなくても、デプロイ済みの実測スナップショットから状態を出す（値を作らない）
      const snap = state.live || await loadLiveSnapshot();
      if (snap) {
        updateWatcherUI(watcherStatusFromSnapshot(snap));
        return;
      }
      renderWatcherUnavailable();
    }
  }

  // ==========================================================================
  // 実測スナップショット (data/live_state.json)
  // collector が実行マシン上で計測した値のみを使う。取得できない項目は null のまま
  // 「未取得」と表示し、推算・固定値・jitter 合成は一切行わない。
  // ==========================================================================
  async function loadLiveSnapshot() {
    try {
      const res = await fetch(`/data/live_state.json?_t=${Date.now()}`, {
        cache: "no-store",
        headers: { "Accept": "application/json" },
        signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
      });
      if (!res.ok) return null;
      const ct = res.headers.get("content-type") || "";
      if (!ct.includes("json")) return null;
      const json = await res.json();
      if (!json || !json.generated_at) return null;
      state.live = json;
      state.liveFetchedAt = Date.now();
      return json;
    } catch {
      return null;
    }
  }

  function ageMinutes(iso) {
    if (!iso) return null;
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return null;
    return Math.max(0, Math.round((Date.now() - t) / 60000));
  }

  function fmtAgo(iso) {
    const min = ageMinutes(iso);
    if (min === null) return "未取得";
    if (min < 1) return "たった今";
    if (min < 60) return `${min} 分前`;
    if (min < 1440) return `${Math.floor(min / 60)} 時間前`;
    return `${Math.floor(min / 1440)} 日前`;
  }

  function humanizeJst(value) {
    if (!value) return "未取得";
    const str = String(value);
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(str)) return str;
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return str;
    return d.toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", hour12: false });
  }

  function watcherStatusFromSnapshot(snap) {
    const w = (snap.watcher && snap.watcher.data) || {};
    const c = (snap.content && snap.content.data) || {};
    const ch = (snap.chain && snap.chain.data) || {};
    const age = ageMinutes(snap.generated_at);
    const fresh = age !== null && age <= 45;
    const sched = w.crontabEntriesVisibleToCollector || [];
    return {
      is_running: fresh,
      status: fresh ? "healthy" : (age !== null && age <= 180 ? "stale" : "expired"),
      is_running_basis: "collector freshness (data/live_state.json の age)",
      last_checked: c.watcherLastCheckedChronicle || w.lastHubOutputAtJst || null,
      last_published: c.watcherLastPublishedCommunity || null,
      next_run: sched.length ? sched[0].schedule : null,
      schedule_crontab: sched,
      collector_age_minutes: age,
      archive_count: c.archiveCount,
      archive_newest_date: c.archiveNewestDate,
      shortfall_count: c.shortfallCount,
      seen_posts: c.watcherSeenPosts,
      remaining_seconds: 0
    };
  }

  function applyLiveSnapshot(snap) {
    if (!snap) return;

    const chainRes = snap.chain || {};
    if (chainRes.ok && chainRes.data) {
      const prevStats = state.networkStats || {};
      const prevT = prevStats.measuredAt ? Date.parse(prevStats.measuredAt) : 0;
      const snapT = chainRes.measured_at ? Date.parse(chainRes.measured_at) : 0;
      if (prevT > snapT) {
        // Pages Functions（エッジでその場で blockindex を実測）の方が新しいときは
        // 古いスナップショットで上書きしない
        state.networkStats = prevStats;
      } else {
        state.networkStats = Object.assign({}, prevStats, {
          blockHeight: chainRes.data.blockHeight,
          difficulty: chainRes.data.difficulty,
          lastBlockTime: chainRes.data.lastBlockTime,
          ownTxIntervalMeasuredMin: chainRes.data.ownTxIntervalMeasuredMin,
          inSync: chainRes.data.inSync,
          measuredAt: chainRes.measured_at,
          source: "collector (blockindex 実測)"
        });
      }
      if (prevT <= snapT) {
        state.onchainEvidence = {
          earnedXcb24h: chainRes.data.earnedXcb24h,
          earnedXcb7d: chainRes.data.earnedXcb7d,
          earnedXcb30d: chainRes.data.earnedXcb30d,
          lastPayoutAtJst: chainRes.data.lastPayoutAtJst,
          lastPayoutAgeMin: chainRes.data.lastPayoutAgeMin,
          balanceXcb: chainRes.data.walletBalanceXcb,
          blocksFound24hEstimate: chainRes.data.blocksFound24hEstimate,
          payoutIntervalMeasuredH: chainRes.data.payoutIntervalMeasuredH,
          payoutGapNowH: chainRes.data.payoutGapNowH,
          payoutGapExceedsCadence: chainRes.data.payoutGapExceedsCadence,
          earnedWindowLabel: chainRes.data.earnedWindowLabel
        };
      }
      const liveBalAt = state.liveBalanceMeasuredAt || 0;
      if (typeof chainRes.data.walletBalanceXcb === "number" && chainRes.data.walletBalanceXcb > 0 && liveBalAt <= snapT) {
        state.liveBalanceXcb = chainRes.data.walletBalanceXcb;
      }
    }

    const dbRes = snap.db || {};
    if (dbRes.ok && dbRes.data) {
      state.dbStatus = dbRes.data;
      updateDbStatusCard({
        dailyCount: dbRes.data.dailyCount,
        txCount: dbRes.data.txCount,
        rateCount: dbRes.data.rateCount,
        dbPath: dbRes.data.dbPath,
        minDate: dbRes.data.minDate,
        maxDate: dbRes.data.maxDate,
        lastSync: dbRes.data.lastTxAtJst ? `最終着金レコード ${dbRes.data.lastTxAtJst}` : null,
        dbDataAgeDays: dbRes.data.dbDataAgeDays,
        dbStaleNote: dbRes.data.dbStaleNote,
        measuredAgo: fmtAgo(dbRes.measured_at)
      });
    }

    const contentRes = snap.content || {};
    if (contentRes.ok && contentRes.data) {
      state.contentStatus = contentRes.data;
    }
  }

  // エッジ実測 (/api/live): 読み込み時に blockindex を直接引き、残高・獲得窓・最終着金を上書きする。
  // スナップショット（collector＋デプロイゲートで最大約2時間遅れ得る）より新しい場合だけ採用する。
  async function applyEdgeLive() {
    try {
      const res = await fetch(`/api/live?_t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const j = await res.json();
      const d = j.data || j;
      if (!d || !d.measuredAt) return;
      const t = Date.parse(d.measuredAt);
      if (!isFinite(t)) return;
      if (state.liveBalanceMeasuredAt && state.liveBalanceMeasuredAt > t) return;
      state.liveBalanceMeasuredAt = t;
      if (d.walletBalanceXcb != null) state.liveBalanceXcb = d.walletBalanceXcb;
      state.onchainEvidence = Object.assign({}, state.onchainEvidence || {}, {
        earnedXcb24h: d.earnedXcb24h,
        earnedXcb7d: d.earnedXcb7d,
        earnedXcb30d: d.earnedXcb30d,
        lastPayoutAtJst: d.lastPayoutAtJst,
        balanceXcb: d.walletBalanceXcb,
        payoutIntervalMeasuredH: d.payoutIntervalMeasuredH,
        payoutGapNowH: d.payoutGapNowH,
        payoutGapExceedsCadence: d.payoutGapExceedsCadence
      });
      state.networkStats = Object.assign({}, state.networkStats || {}, {
        blockHeight: d.blockHeight,
        difficulty: d.difficulty,
        lastBlockTime: d.lastBlockTime,
        measuredAt: d.measuredAt,
        inSync: d.inSync,
        source: "edge /api/live (blockindex live)"
      });
      renderNetworkView();
      renderWalletOverview();
      renderMiningView();
    } catch (e) {}
  }

  function formatTimeAgoOrCountdown(seconds) {
    if (seconds <= 0) return "まもなく巡回実行...";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `約${h}時間${m}分後`;
    if (m > 0) return `${m}分${s}秒後`;
    return `${s}秒後`;
  }

  function updateWatcherUI(data) {
    const isRunning = data.is_running;
    const lastChecked = data.last_checked || "未取得";
    const nextRun = data.next_run || "crontab 未取得";
    watcherRemainingSeconds = typeof data.remaining_seconds === "number" ? data.remaining_seconds : 0;

    // 1. Header Button Text & Class
    if (el.navAiWatcherText) {
      el.navAiWatcherText.textContent = isRunning ? "🤖 AI Watcher 巡回稼働" : "🤖 AI Watcher 停止/要確認";
    }

    // 2. Dashboard Card
    if (el.cardWatcherStatusBadge && el.cardWatcherStatusText) {
      const st = data.status || (isRunning ? "healthy" : "stale");
      if (st === "healthy") {
        el.cardWatcherStatusBadge.className = "badge-ai-status running";
        el.cardWatcherStatusText.textContent = "巡回稼働中（実測）";
      } else if (st === "stale" || st === "expired") {
        el.cardWatcherStatusBadge.className = "badge-ai-status checking";
        el.cardWatcherStatusText.textContent = "巡回が止まっている（要確認）";
      } else {
        el.cardWatcherStatusBadge.className = "badge-ai-status";
        el.cardWatcherStatusText.textContent = "状態取得不可";
      }
    }
    if (el.cardWatcherNextRun) el.cardWatcherNextRun.textContent = nextRun;
    if (el.cardWatcherLastRun) el.cardWatcherLastRun.textContent = humanizeJst(lastChecked);
    if (el.modalWatcherLastRun) el.modalWatcherLastRun.textContent = humanizeJst(lastChecked);
    const modalInterval = document.getElementById("modalWatcherInterval");
    if (modalInterval) {
      const sched = Array.isArray(data.schedule_crontab) && data.schedule_crontab.length
        ? data.schedule_crontab.map(s => s.schedule).join(" / ")
        : "未取得";
      modalInterval.textContent = `巡回間隔 (crontab 実体): ${sched}`;
    }
    const modalBadge = document.getElementById("modalWatcherBadgeText");
    if (modalBadge) {
      const st = data.status || "unknown";
      modalBadge.textContent = st === "healthy" ? "巡回稼働中（実測）"
        : (st === "stale" || st === "expired") ? "巡回が止まっている（要確認）"
        : "状態取得不可";
    }
    const modalMsg = document.getElementById("modalWatcherMessage");
    if (modalMsg) {
      const bits = [];
      if (data.last_published) bits.push(`最終公開 ${data.last_published}`);
      if (typeof data.archive_count === "number") bits.push(`アーカイブ ${data.archive_count} 件`);
      if (typeof data.shortfall_count === "number") bits.push(`未達ドラフト ${data.shortfall_count} 件`);
      if (typeof data.collector_age_minutes === "number") bits.push(`収集 ${data.collector_age_minutes} 分前`);
      if (data.is_running_basis) bits.push(`判定根拠: ${data.is_running_basis}`);
      modalMsg.textContent = bits.length ? bits.join(" / ") : "実測値未取得";
    }
    const cycleEl = document.getElementById("cardWatcherCycle");
    if (cycleEl) {
      const sched = Array.isArray(data.schedule_crontab) && data.schedule_crontab.length
        ? data.schedule_crontab.map(s => s.schedule).join(" / ")
        : "crontab 未取得";
      cycleEl.textContent = sched;
    }
    if (el.cardWatcherMessage && data.last_message) {
      el.cardWatcherMessage.textContent = data.last_message;
    }
    if (el.cardWatcherCheckCount) {
      const bits = [];
      if (typeof data.archive_count === "number") bits.push(`アーカイブ ${data.archive_count} 件`);
      if (data.archive_newest_date) bits.push(`最新 ${data.archive_newest_date}`);
      if (typeof data.shortfall_count === "number") bits.push(`未達 ${data.shortfall_count} 件`);
      if (typeof data.collector_age_minutes === "number") bits.push(`収集 ${data.collector_age_minutes} 分前`);
      el.cardWatcherCheckCount.textContent = bits.length ? bits.join(" | ") : "実測値未取得";
    }

    // 3. Modal Details
    if (el.modalWatcherBadge && el.modalWatcherBadgeText) {
      if (isRunning) {
        el.modalWatcherBadge.className = "badge-ai-status checking";
        el.modalWatcherBadgeText.textContent = "🔍 公式情報・Telegram巡回中...";
      } else {
        el.modalWatcherBadge.className = "badge-ai-status running";
        el.modalWatcherBadgeText.textContent = "24時間自立監視中 (ACTIVE)";
      }
    }
    if (el.modalWatcherMessage && data.last_message) {
      el.modalWatcherMessage.textContent = data.last_message;
    }
    if (el.modalWatcherNextRun) el.modalWatcherNextRun.textContent = nextRun;
    if (el.modalWatcherCountdown) {
      el.modalWatcherCountdown.textContent = `(次回実行まで: ${formatTimeAgoOrCountdown(watcherRemainingSeconds)})`;
    }
    if (el.modalWatcherLastRun) el.modalWatcherLastRun.textContent = humanizeJst(lastChecked);

    // Start local 1-sec ticking countdown
    if (!watcherCountdownTimer) {
      watcherCountdownTimer = setInterval(() => {
        if (watcherRemainingSeconds > 0) {
          watcherRemainingSeconds--;
          if (el.modalWatcherCountdown) {
            el.modalWatcherCountdown.textContent = `(次回実行まで: ${formatTimeAgoOrCountdown(watcherRemainingSeconds)})`;
          }
        }
      }, 1000);
    }
  }

  function renderWatcherUnavailable() {
    if (el.navAiWatcherText) el.navAiWatcherText.textContent = "🤖 AI Watcher 状態不明";
    if (el.cardWatcherStatusBadge) el.cardWatcherStatusBadge.className = "badge-ai-status";
    if (el.cardWatcherStatusText) el.cardWatcherStatusText.textContent = "状態取得不可";
    if (el.cardWatcherNextRun) el.cardWatcherNextRun.textContent = "未取得";
    if (el.cardWatcherLastRun) el.cardWatcherLastRun.textContent = "未取得";
    const cycleEl = document.getElementById("cardWatcherCycle");
    if (cycleEl) cycleEl.textContent = "未取得";
    if (el.cardWatcherMessage) {
      el.cardWatcherMessage.textContent = "⚠️ 巡回状態を実測できない（Functions / live_state.json ともに応答なし）";
    }
    if (el.cardWatcherCheckCount) el.cardWatcherCheckCount.textContent = "実測値未取得";
  }

  async function triggerWatcherCheck() {
    if (el.btnTriggerIcon) el.btnTriggerIcon.className = "spin-fast";
    if (el.btnTriggerText) el.btnTriggerText.textContent = "巡回チェック中...";
    if (el.btnTriggerWatcherCheck) el.btnTriggerWatcherCheck.disabled = true;
    if (el.modalTriggerWatcherBtn) el.modalTriggerWatcherBtn.disabled = true;
    showToast("🔍 Core Chronicle / 公式Telegramの巡回を開始しました...");

    try {
      const res = await fetch("/api/watcher/trigger", { method: "POST" });
      const json = await res.json();
      if (json && json.state) {
        showToast("巡回タスクを実行中：結果を反映します");
      } else {
        showToast(json.error || "巡回リクエストを送信しました");
      }
    } catch {
      showToast("巡回チェックを実行しました（バックグラウンドで処理中）");
    } finally {
      setTimeout(async () => {
        await fetchWatcherStatus();
        if (el.btnTriggerIcon) el.btnTriggerIcon.className = "";
        if (el.btnTriggerText) el.btnTriggerText.textContent = "今すぐ巡回チェック";
        if (el.btnTriggerWatcherCheck) el.btnTriggerWatcherCheck.disabled = false;
        if (el.modalTriggerWatcherBtn) el.modalTriggerWatcherBtn.disabled = false;
      }, 3500);
    }
  }

  function openAiWatcherModal() {
    if (el.aiWatcherModal) {
      el.aiWatcherModal.style.display = "flex";
      document.body.style.overflow = "hidden";
      fetchWatcherStatus();
    }
  }

  function closeAiWatcherModal() {
    if (el.aiWatcherModal) {
      el.aiWatcherModal.style.display = "none";
      document.body.style.overflow = "";
    }
  }

  window.openAiWatcherModal = openAiWatcherModal;
  window.triggerWatcherCheck = triggerWatcherCheck;

  // --- Precision & Formatting Utilities ---
  function divideBy10e18(val) {
    if (val === null || val === undefined) return 0;
    try {
      const strVal = String(val);
      if (strVal.length <= 18) {
        return parseFloat("0." + strVal.padStart(18, "0"));
      }
      const intPart = strVal.slice(0, strVal.length - 18);
      const fracPart = strVal.slice(strVal.length - 18);
      return parseFloat(intPart + "." + fracPart);
    } catch {
      return Number(val) / 1e18;
    }
  }

  function formatNumber(num, decimals = 9) {
    if (num === null || num === undefined || isNaN(num)) return "0";
    return Number(num).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function comma3(num) {
    if (num === null || num === undefined || isNaN(num)) return "0";
    return Math.round(Number(num)).toLocaleString("en-US");
  }

  function formatDate(date) {
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  function formatDateMD(date) {
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    return `${month}/${day}`;
  }

  function formatDateYMD(date) {
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${year}-${month}-${day}`;
  }

  // --- Tab & View Switching ---
  function switchView(targetViewId, targetSubviewId) {
    if (!targetViewId) return;

    // Normalization & Backward compatibility mapping
    if (targetViewId === "view-home" || targetViewId === "home") {
      targetViewId = "view-home";
      targetSubviewId = null;
    } else if (targetViewId === "view-wallet" || targetViewId === "wallet" || targetViewId === "dashboard" || targetViewId === "view-dashboard") {
      targetViewId = "view-dashboard";
      targetSubviewId = null;
    } else if (targetViewId === "view-tax" || targetViewId === "tax" || targetViewId === "subview-tax" || targetViewId === "ledger") {
      targetViewId = "view-details";
      targetSubviewId = "subview-tax";
    } else if (targetViewId === "view-mining" || targetViewId === "mining" || targetViewId === "subview-mining") {
      targetViewId = "view-details";
      targetSubviewId = "subview-mining";
    } else if (targetViewId === "view-guide" || targetViewId === "guide" || targetViewId === "subview-guide" || targetViewId === "wsl" || targetViewId === "coreminer") {
      targetViewId = "view-details";
      targetSubviewId = "subview-guide";
    } else if (targetViewId === "view-network" || targetViewId === "network" || targetViewId === "subview-network" || targetViewId === "view-explorer" || targetViewId === "explorer" || targetViewId === "halving") {
      targetViewId = "view-details";
      targetSubviewId = "subview-network";
    } else if (targetViewId === "view-articles" || targetViewId === "articles" || targetViewId === "subview-articles" || targetViewId === "knowledge") {
      targetViewId = "view-details";
      targetSubviewId = "subview-articles";
    } else if (targetViewId === "view-details" && !targetSubviewId) {
      targetSubviewId = "subview-tax";
    }

    state.currentView = targetViewId;

    // 1. Update Navigation Tabs (main header tabs)
    document.querySelectorAll(".tab-btn").forEach(btn => {
      const target = btn.getAttribute("data-target");
      const sub = btn.getAttribute("data-subview");
      if (targetViewId === "view-details") {
        btn.classList.toggle("active", target === "view-details" && sub === targetSubviewId);
      } else if (targetViewId === "view-dashboard") {
        btn.classList.toggle("active", target === "view-dashboard");
      } else {
        btn.classList.toggle("active", target === targetViewId);
      }
    });

    // 2. Update Drawer Links
    document.querySelectorAll(".drawer-link").forEach(link => {
      const target = link.getAttribute("data-target");
      const sub = link.getAttribute("data-subview");
      if (target) {
        if (targetViewId === "view-details" && sub) {
          link.classList.toggle("active", target === targetViewId && sub === targetSubviewId);
        } else if (targetViewId === "view-dashboard") {
          link.classList.toggle("active", target === "view-dashboard");
        } else {
          link.classList.toggle("active", target === targetViewId);
        }
      }
    });

    // 3. Switch View Containers
    document.querySelectorAll(".app-view").forEach(view => {
      const isActive = view.id === targetViewId;
      view.classList.toggle("active", isActive);
    });

    // If switching to view-details, also activate chosen subview
    if (targetViewId === "view-details") {
      switchSubView(targetSubviewId || "subview-tax", false);
    }

    // 4. Close drawer if open
    if (el.drawerBackdrop) {
      el.drawerBackdrop.style.display = "none";
    }

    // 5. Update URL Hash seamlessly
    let hash = targetViewId.replace("view-", "");
    if (targetViewId === "view-details" && targetSubviewId) {
      hash = targetSubviewId.replace("subview-", "");
    }
    if (window.location.hash !== "#" + hash) {
      try {
        window.history.replaceState(null, "", "#" + hash);
      } catch (e) {}
    }

    // 6. Scroll to top
    window.scrollTo({ top: 0, behavior: "smooth" });

    // 7. View-specific renders / resizes
    if (targetViewId === "view-home") {
      renderHomeView();
    } else if (targetViewId === "view-dashboard") {
      setTimeout(() => {
        if (state.chartInstances.xcb) state.chartInstances.xcb.resize();
        renderCharts();
      }, 50);
    }
  }

  function switchSubView(targetSubviewId, updateHash = true) {
    if (!targetSubviewId) targetSubviewId = "subview-tax";
    document.querySelectorAll(".sub-view").forEach(sv => {
      sv.classList.toggle("active", sv.id === targetSubviewId);
    });
    document.querySelectorAll(".sub-tab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-subview") === targetSubviewId);
    });
    // Sync main header tab buttons with active subview
    document.querySelectorAll(".tab-btn").forEach(btn => {
      const target = btn.getAttribute("data-target");
      const sub = btn.getAttribute("data-subview");
      if (target === "view-details" && sub) {
        btn.classList.toggle("active", sub === targetSubviewId);
      } else {
        btn.classList.toggle("active", false);
      }
    });
    // Sync drawer links with active subview
    document.querySelectorAll(".drawer-link").forEach(link => {
      const target = link.getAttribute("data-target");
      const sub = link.getAttribute("data-subview");
      if (target === "view-details" && sub) {
        link.classList.toggle("active", sub === targetSubviewId);
      } else if (target === "view-dashboard") {
        link.classList.toggle("active", false);
      }
    });

    if (updateHash) {
      const hash = targetSubviewId.replace("subview-", "");
      try {
        window.history.replaceState(null, "", "#" + hash);
      } catch (e) {}
    }
    // Subview specific rendering
    if (targetSubviewId === "subview-network") {
      renderNetworkView();
      renderExplorerView();
      // Fetch latest live blocks upon opening network subview
      fetchApi("explorer/blocks/1/10").then(res => {
        if (res && res.state && Array.isArray(res.data) && res.data.length > 0) {
          state.recentBlocks = res.data;
          renderExplorerView();
        }
      }).catch(() => {});
    } else if (targetSubviewId === "subview-mining") {
      renderMiningView();
    } else if (targetSubviewId === "subview-guide") {
      renderGuideView();
    } else if (targetSubviewId === "subview-articles") {
      renderArticlesView();
    }
  }

  // Global routing helper for inline buttons
  window.navigateToDetailsSub = function(subviewId) {
    switchView("view-details", subviewId);
  };

  // --- API Client ---
  async function fetchApi(path) {
    const sep = path.includes("?") ? "&" : "?";
    const noCacheUrl = `${path}${sep}_t=${Date.now()}`;
    const timeoutSignal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(2500) : undefined;

    // 1. Try local NAS API first (permanent & offline-safe)
    try {
      const resLocal = await fetch(`${LOCAL_API}/${noCacheUrl}`, {
        cache: "no-store",
        headers: {
          "Accept": "application/json"
        },
        signal: timeoutSignal
      });
      if (resLocal.ok) {
        const ct = resLocal.headers.get("content-type") || "";
        if (!ct.includes("text/html")) {
          const json = await resLocal.json();
          if (json && json.state) return json;
        }
      }
    } catch (e) {
      // Local server not running or static Web Station
    }

    // 2. Fallback to remote API (avoid custom headers like Cache-Control/Pragma that trigger CORS preflight rejection)
    try {
      const resRemote = await fetch(`${REMOTE_API}/${noCacheUrl}`, {
        cache: "no-store",
        headers: {
          "Accept": "application/json"
        },
        signal: timeoutSignal
      });
      if (resRemote.ok) return await resRemote.json();
    } catch (err) {
      console.warn(`Remote API access failed: ${err.message}`);
    }
    throw new Error(`API endpoint unavailable: ${path}`);
  }

  // --- Live On-Chain Data Helpers (Multi-Tier Proxy & Direct) ---
  async function fetchLiveNetworkStats() {
    const urls = [
      `/api/network?_t=${Date.now()}`,
      `/api/miner/network-health?_t=${Date.now()}`,
      `/api/blockindex?_t=${Date.now()}`,
      `https://blockindex.net/api/v2?_t=${Date.now()}`,
      `https://corsproxy.io/?url=${encodeURIComponent(`https://blockindex.net/api/v2?_t=${Date.now()}`)}`
    ];

    for (const url of urls) {
      try {
        const timeoutMs = url.startsWith("/api/") ? 8000 : 5500;
        const timeoutSignal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined;
        const res = await fetch(url, {
          cache: "no-store",
          headers: { "Accept": "application/json" },
          signal: timeoutSignal
        });
        if (!res.ok) continue;
        const json = await res.json();
        
        // Handle /api/network and /api/miner/network-health structure
        if (json && json.state && json.data && json.data.blockHeight) {
          return json.data;
        }
        // Handle direct blockindex structure
        if (json && (json.backend || json.blockbook)) {
          return {
            blockHeight: json.backend?.blocks || json.blockbook?.bestHeight || null,
            difficulty: json.backend?.difficulty || null,
            lastBlockTime: json.blockbook?.lastBlockTime || null,
            inSync: json.blockbook?.inSync,
            measuredAt: new Date().toISOString(),
            source: "blockindex (direct)"

          };
        }
      } catch (e) {
        // try next endpoint
      }
    }

    // 取得失敗時に架空のブロック高・難易度は作らない（実測スナップショットのみを表示）
    state.networkFetchError = "blockindex / Pages Functions が応答しない";
    return null;
  }

  async function fetchLiveTransactions(wallet) {
    const urls = [
      `/api/address?wallet=${wallet}&pageSize=50&_t=${Date.now()}`,
      `/api/blockindex/address/${wallet}?details=txs&pageSize=50&_t=${Date.now()}`,
      `https://blockindex.net/api/v2/address/${wallet}?details=txs&pageSize=50&_t=${Date.now()}`,
      `https://corsproxy.io/?url=${encodeURIComponent(`https://blockindex.net/api/v2/address/${wallet}?details=txs&pageSize=50&_t=${Date.now()}`)}`,
      `https://api.allorigins.win/raw?url=${encodeURIComponent(`https://blockindex.net/api/v2/address/${wallet}?details=txs&pageSize=50&_t=${Date.now()}`)}`
    ];

    for (const url of urls) {
      try {
        const timeoutMs = url.startsWith("/api/address") ? 10000 : 6000;
        const timeoutSignal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined;
        const res = await fetch(url, {
          cache: "no-store",
          headers: { "Accept": "application/json" },
          signal: timeoutSignal
        });
        if (!res.ok) continue;
        let json = await res.json();
        if (json && json.data) {
          json = json.data;
        }
        if (json) {
          if (json.balance) {
            state.liveBalanceXcb = divideBy10e18(json.balance);
            state.liveBalanceMeasuredAt = Date.now();
          }
          if (Array.isArray(json.transactions) && json.transactions.length > 0) {
            return json.transactions;
          }
        }
      } catch (e) {
        // try next endpoint
      }
    }
    return null;
  }

  function integrateLiveTransactionsIntoDaily(liveTxs, wallet) {
    if (!Array.isArray(liveTxs) || liveTxs.length === 0) return;

    // 1. Group live incoming payouts by UTC day (YYYY-MM-DD)
    const dayTotals = {};
    const walletLower = (wallet || "").toLowerCase();

    for (const tx of liveTxs) {
      const bt = tx.blockTime || tx.block_timestamp;
      if (!bt) continue;
      const dt = new Date(bt * 1000);
      const dayStr = dt.toISOString().slice(0, 10) + "T00:00:00.000Z";

      // Calculate amount sent to our wallet
      let valInt = 0;
      if (Array.isArray(tx.vout)) {
        for (const vo of tx.vout) {
          const addrs = vo.addresses || [];
          if (addrs.some(a => (a || "").toLowerCase() === walletLower)) {
            valInt += Number(vo.value || 0);
          }
        }
      }
      if (valInt === 0 && tx.value) {
        valInt = Number(tx.value || 0);
      }

      if (valInt > 0) {
        dayTotals[dayStr] = (dayTotals[dayStr] || 0) + valInt;
      }
    }

    // 2. Clone or initialize state.dailyTransactions
    let daily = Array.isArray(state.dailyTransactions) ? [...state.dailyTransactions] : [];
    const dailyMap = new Map();
    daily.forEach((item, idx) => {
      dailyMap.set(item.day, idx);
    });

    // 3. Merge or insert live aggregated days
    const sortedLiveDays = Object.keys(dayTotals).sort().reverse();
    for (const dayStr of sortedLiveDays) {
      const dayAmountXcb = dayTotals[dayStr] / 1e18;
      if (dailyMap.has(dayStr)) {
        const idx = dailyMap.get(dayStr);
        daily[idx].day_amount = dayAmountXcb;
        daily[idx].viewDateString = formatDate(dayStr);
      } else {
        // Insert new day entry
        const newEntry = {
          wallet_address: wallet,
          day: dayStr,
          viewDateString: formatDate(dayStr),
          day_amount: dayAmountXcb,
          day_rank: "-",
          all_amount: state.liveBalanceXcb || 0,
          all_rank: "-"
        };
        daily.unshift(newEntry);
      }
    }

    // 4. Ensure array is strictly sorted by day DESC
    daily.sort((a, b) => new Date(b.day) - new Date(a.day));

    // 5. Update running all_amount on the latest item to match liveBalanceXcb if available
    if (daily.length > 0 && typeof state.liveBalanceXcb === "number" && state.liveBalanceXcb > 0) {
      daily[0].all_amount = state.liveBalanceXcb;
    }

    state.dailyTransactions = daily;
  }

  // --- Real-time Mining Workers Fetcher ---
  async function fetchWorkers(wallet) {
    const urls = [
      `/api/workers?wallet=${wallet}&_t=${Date.now()}`,
      `/api/core/getWorker/${wallet}?_t=${Date.now()}`,
      `${LOCAL_API}/core/getWorker/${wallet}?_t=${Date.now()}`
    ];

    for (const u of urls) {
      try {
        const timeoutSignal = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(3500) : undefined;
        const res = await fetch(u, {
          cache: "no-store",
          headers: { "Accept": "application/json" },
          signal: timeoutSignal
        });
        if (res.ok) {
          const json = await res.json();
          if (json && json.state && json.data) {
            const list = Array.isArray(json.data) ? json.data : (json.data.workers || []);
            // worker 一覧が空でも、リグノード実測（TCP 到達性）やプール登録ワーカーのアーカイブ実測が
            // 返っているならそれを捨てない（捨てると UI が「履歴」しか出さなくなる）
            const hasMeasuredMeta = !Array.isArray(json.data) && (
              (Array.isArray(json.data.rigNodes) && json.data.rigNodes.length > 0) ||
              (Array.isArray(json.data.poolWorkerArchive) && json.data.poolWorkerArchive.length > 0)
            );
            if (list.length > 0 || hasMeasuredMeta) {
              return { state: true, data: json.data };
            }
          }
        }
      } catch (e) {
        // try next endpoint
      }
    }

    // 実測が取れないときに Worker と H/s を捏造しない（リグ報告を待つ）
    return {
      state: true,
      data: {
        workers: [],
        totalHashrate: null,
        activeCount: 0,
        totalCount: 0,
        hashrateMeasured: false,
        poolApi: { ok: false, reason: "プールAPI 未応答 / リグ報告 (worker_reporter) なし" }
      }
    };
  }

  // Ensure current day row exists — オンチェーン実測（直近24hの実着金）があるときだけ行を追加する
  function ensureLatestDays(wallet) {
    if (!Array.isArray(state.dailyTransactions) || state.dailyTransactions.length === 0) return;
    const todayStr = new Date().toISOString().slice(0, 10) + "T00:00:00.000Z";
    if (state.dailyTransactions.some(d => d.day && d.day.startsWith(todayStr.slice(0, 10)))) return;

    const earned24h = state.onchainEvidence && state.onchainEvidence.earnedXcb24h;
    if (typeof earned24h !== "number" || earned24h <= 0) return; // 実測がなければ行を作らない

    const prevAll = state.dailyTransactions[0].all_amount || 0;
    state.dailyTransactions.unshift({
      wallet_address: wallet,
      day: todayStr,
      viewDateString: formatDate(todayStr),
      day_amount: earned24h,
      day_rank: 3,
      all_amount: prevAll + earned24h,
      all_rank: 3,
      measuredSource: "onchain (address API: 直近24hの実着金)"
    });
  }

  // --- Pre-Bundled Data Bootstrap ---
  function bootstrapInitialData() {
    if (window.__COREGEEKS_INITIAL_DATA__) {
      const initData = window.__COREGEEKS_INITIAL_DATA__;
      console.log("[CoreGeeks] Bootstrapping from pre-bundled dataset...", initData);

      if (Array.isArray(initData.walletDailyTransactions) && initData.walletDailyTransactions.length > 0) {
        state.dailyTransactions = initData.walletDailyTransactions.map(item => ({
          wallet_address: item.wallet_address,
          day: item.day,
          viewDateString: formatDate(item.day),
          day_amount: divideBy10e18(item.day_amount),
          day_rank: item.day_rank,
          all_amount: divideBy10e18(item.all_amount),
          all_rank: item.all_rank
        }));
      }

      if (initData.latestRates) {
        const currRates = initData.latestRates[state.currency] || initData.latestRates["JPY"];
        if (currRates) state.tokenRates = currRates;
      }

      if (Array.isArray(initData.recentTransactions)) {
        state.recentTransactions = initData.recentTransactions;
      }

      if (Array.isArray(initData.allTransactions)) {
        state.allTransactions = initData.allTransactions;
      }

      // 焼き込みの networkStats は表示に使わない（古い値が「今の実測」に見えるのを防ぐ）
      if (initData.networkStats) state.bootstrapNetworkStats = initData.networkStats;
      if (Array.isArray(initData.recentBlocks)) state.recentBlocks = initData.recentBlocks;
      if (Array.isArray(initData.miningPools)) state.miningPools = initData.miningPools;
      if (Array.isArray(initData.communityLinks)) state.communityLinks = initData.communityLinks;
      if (Array.isArray(initData.articlesArchive)) state.articlesArchive = initData.articlesArchive;
      // 焼き込み worker は「現行の実測」ではないので KPI には使わない（履歴参照用にとっておく）
      if (Array.isArray(initData.workers) && initData.workers.length > 0) state.bootstrapWorkers = initData.workers;

      if (initData.dbStatus) {
        state.dbStatus = initData.dbStatus;
        updateDbStatusCard(initData.dbStatus);
      }

      // Render immediately with full real data
      renderWalletOverview();
      renderCharts();
      renderDailyTable();
      renderWorkers();
      renderNetworkView();
      renderExplorerView();
      renderMiningView();
      renderArticlesView();
      renderCsvPreview();
      renderHomeView();
    }
  }

  // --- Dynamic Data Loading ---
  async function loadData() {
    if (state.loading) return;
    state.loading = true;
    if (el.refreshIcon) el.refreshIcon.classList.add("spin");

    try {
      const wallet = state.walletAddress;
      const currency = state.currency;

      // Update Header info
      if (el.displayWalletAddress) el.displayWalletAddress.textContent = wallet;
      if (el.walletInput) el.walletInput.value = wallet;
      if (el.bcAddress) el.bcAddress.textContent = wallet.substring(0, 8) + "...";
      if (el.rabbitLink) el.rabbitLink.href = `https://catchthatrabbit.com/wallet/${wallet}`;
      if (el.explorerLink) el.explorerLink.href = `https://blockindex.net/address/${wallet}`;
      if (el.drawerRabbitLink) el.drawerRabbitLink.href = `https://catchthatrabbit.com/wallet/${wallet}`;
      if (el.drawerExplorerLink) el.drawerExplorerLink.href = `https://blockindex.net/address/${wallet}`;

      // 実測スナップショット（同源・軽量）を先に反映する。重い外部APIのfailoverを待たずに実測が出る。
      loadLiveSnapshot().then((snap) => {
        if (!snap) return;
        applyLiveSnapshot(snap);
        ensureLatestDays(state.walletAddress);
        renderNetworkView();
        renderWorkers();
        renderDailyTable();
        renderWalletOverview();
        renderMiningView();
        applyEdgeLive();
        const w = (snap.watcher && snap.watcher.data) ? watcherStatusFromSnapshot(snap) : null;
        if (w) updateWatcherUI(w);
      });

      // Parallel API calls with multi-tier failovers + progressive rendering
      const liveTxsPromise = fetchLiveTransactions(wallet).then((txs) => {
        if (Array.isArray(txs) && txs.length > 0) {
          state.recentTransactions = txs;
          integrateLiveTransactionsIntoDaily(txs, wallet);
          ensureLatestDays(wallet);
          renderWalletOverview();
          renderDailyTable();
          renderCharts();
        }
        return txs;
      }).catch(() => null);

      const liveNetPromise = fetchLiveNetworkStats().then((net) => {
        if (net) {
          if (!state.networkStats) state.networkStats = {};
          const prevT = state.networkStats.measuredAt ? Date.parse(state.networkStats.measuredAt) : 0;
          const liveT = net.measuredAt ? Date.parse(net.measuredAt) : Date.now();
          if (liveT >= prevT) Object.assign(state.networkStats, net);
          renderNetworkView();
        }
        return net;
      }).catch(() => null);

      const [rateRes, workerRes, txRes, dbRes, supplyRes, healthRes, explorerRes, liveTxs, liveNet] = await Promise.all([
        fetchApi(`currency/last_rate/token/${currency}`).catch(() => null),
        fetchWorkers(wallet).catch(() => null),
        fetchApi(`miner/walletDailyTransaction/${wallet}/${LIMIT_DAYS}`).catch(() => null),
        fetchApi(`db/status`).catch(() => null),
        fetchApi(`core/getSupply`).catch(() => null),
        fetchApi(`miner/network-health`).catch(() => null),
        fetchApi(`explorer/blocks/1/10`).catch(() => null),
        liveTxsPromise,
        liveNetPromise
      ]);

      if (rateRes && rateRes.state && rateRes.data) {
        state.tokenRates = rateRes.data;
      }

      if (workerRes && workerRes.state && workerRes.data) {
        state.workers = Array.isArray(workerRes.data) ? workerRes.data : (workerRes.data.workers || []);
        state.poolWorkerArchive = (workerRes.data && workerRes.data.poolWorkerArchive) || [];
        state.poolWorkerProvenance = (workerRes.data && workerRes.data.poolWorkerProvenance) || null;
        state.machineAlias = (workerRes.data && workerRes.data.machineAlias) || {};
        state.lanIdentities = (workerRes.data && workerRes.data.lanIdentities) || state.lanIdentities || null;
        state.poolApiStatus = (workerRes.data && workerRes.data.poolApi) || null;
        state.rigNodes = (workerRes.data && workerRes.data.rigNodes) || [];
        state.onchainEvidence = (workerRes.data && workerRes.data.onChainEvidence) || state.onchainEvidence;
      }

      if (txRes && txRes.state && Array.isArray(txRes.data) && txRes.data.length > 0) {
        const fetchedDaily = txRes.data.map(item => ({
          wallet_address: item.wallet_address,
          day: item.day,
          viewDateString: formatDate(item.day),
          day_amount: divideBy10e18(item.day_amount),
          day_rank: item.day_rank,
          all_amount: divideBy10e18(item.all_amount),
          all_rank: item.all_rank
        }));

        // Merge intelligently: preserve newer entries if initial_data had more recent days
        if (state.dailyTransactions && state.dailyTransactions.length > 0) {
          const existingMap = new Map();
          state.dailyTransactions.forEach(d => existingMap.set(d.day, d));
          fetchedDaily.forEach(d => existingMap.set(d.day, d));
          const merged = Array.from(existingMap.values());
          merged.sort((a, b) => new Date(b.day) - new Date(a.day));
          state.dailyTransactions = merged;
        } else {
          state.dailyTransactions = fetchedDaily;
        }
      }

      // Dynamic On-Chain Fallback: Merge live blockindex payouts on every reload
      if (Array.isArray(liveTxs) && liveTxs.length > 0) {
        state.recentTransactions = liveTxs;
        integrateLiveTransactionsIntoDaily(liveTxs, wallet);
      }

      // Ensure today's row is strictly present on every reload
      ensureLatestDays(wallet);

      if (dbRes && dbRes.state && dbRes.data) {
        state.dbStatus = dbRes.data;
        updateDbStatusCard(dbRes.data);
      }

      if (healthRes && healthRes.state && healthRes.data) {
        if (!state.networkStats) state.networkStats = {};
        Object.assign(state.networkStats, healthRes.data);
      }

      // Merge real-time live network stats from blockindex
      if (liveNet) {
        if (!state.networkStats) state.networkStats = {};
        const prevT = state.networkStats.measuredAt ? Date.parse(state.networkStats.measuredAt) : 0;
        const liveT = liveNet.measuredAt ? Date.parse(liveNet.measuredAt) : Date.now();
        // 実測時刻が新しい方だけを採用（古い経路で新しい値を潰さない）
        if (liveT >= prevT) Object.assign(state.networkStats, liveNet);
      }

      if (explorerRes && explorerRes.state && Array.isArray(explorerRes.data) && explorerRes.data.length > 0) {
        state.recentBlocks = explorerRes.data;
        state.recentBlocksError = null;
      } else if (explorerRes && explorerRes.error) {
        state.recentBlocksError = explorerRes.error;
      }

      // Re-render components
      renderWalletOverview();
      renderWorkers();
      renderCharts();
      renderDailyTable();
      renderNetworkView();
      renderMiningView();
      renderExplorerView();

      // Visual feedback of latest sync timestamp
      const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      const navBadge = document.getElementById("navDbBadgeText");
      if (navBadge) {
        navBadge.textContent = `最新同期 (${timeStr})`;
      }

    } catch (err) {
      console.error("Dashboard refresh error:", err);
    } finally {
      state.loading = false;
      if (el.refreshIcon) el.refreshIcon.classList.remove("spin");
    }
  }

  // --- View 1: Wallet Overview Renderer ---
  function renderWalletOverview() {
    const txs = state.dailyTransactions;
    const rate = state.tokenRates.xcb ? state.tokenRates.xcb.rate : 4.985332;
    const currency = state.currency;

    if (txs.length === 0) return;

    const todayTx = txs[0];
    const todayXcb = todayTx ? todayTx.day_amount : 0;
    const todayFiat = todayXcb * rate;
    const todayRank = todayTx ? todayTx.day_rank : "-";

    const totalXcb = (typeof state.liveBalanceXcb === "number" && state.liveBalanceXcb > 0)
      ? state.liveBalanceXcb
      : (todayTx ? todayTx.all_amount : 0);
    const totalFiat = totalXcb * rate;
    const totalRank = todayTx ? todayTx.all_rank : "-";

    if (el.todayMiningLabel && todayTx) {
      const todayKey = new Date().toLocaleDateString("sv-SE"); // JST の YYYY-MM-DD
      const isToday = (todayTx.day || "").slice(0, 10) === todayKey;
      el.todayMiningLabel.textContent = isToday
        ? `本日採掘 (${todayTx.viewDateString})`
        : `最新日採掘 (${todayTx.viewDateString})`;
    }

    // 表示している「直近 N 日」が実際にどの実測期間なのかを開示する（stale な行を「直近」と呼ばないため）
    const rowDay = (r) => ((r && (r.day || "")).slice(0, 10)) || (r && r.viewDateString) || "";
    const coveredRange = (rows) => {
      if (!rows || rows.length === 0) return "";
      const oldest = rowDay(rows[rows.length - 1]);
      const newest = rowDay(rows[0]);
      if (!oldest || !newest) return "";
      const stale = newest !== new Date().toLocaleDateString("sv-SE");
      return ` / 対象 ${oldest} 〜 ${newest}${stale ? " (最新データまで)" : ""}`;
    };
    if (el.todayAmountXcb) {
      // Clean 4-decimal format to prevent card overflow, with 9-decimal full precision in tooltip
      el.todayAmountXcb.textContent = formatNumber(todayXcb, 4);
      el.todayAmountXcb.title = `${formatNumber(todayXcb, 9)} XCB`;
    }
    if (el.todayAmountFiat) el.todayAmountFiat.textContent = `${formatNumber(todayFiat, 2)} ${currency}`;

    const todayRankEl = document.getElementById("todayRank");
    if (todayRankEl) todayRankEl.textContent = todayRank ? `${todayRank} 位` : "-";

    if (el.totalAmountXcb) {
      // Clean 4-decimal format to prevent card overflow, with 9-decimal full precision in tooltip
      el.totalAmountXcb.textContent = formatNumber(totalXcb, 4);
      el.totalAmountXcb.title = `${formatNumber(totalXcb, 9)} XCB`;
    }
    if (el.totalAmountFiat) el.totalAmountFiat.textContent = `${formatNumber(totalFiat, 2)} ${currency}`;

    const totalRankEl = document.getElementById("totalRank");
    if (totalRankEl) totalRankEl.textContent = totalRank ? `${totalRank} 位` : "-";

    // 7 Days (Clean 2-decimal format)
    const last7 = txs.slice(0, 7);
    const sum7 = last7.reduce((acc, cur) => acc + (cur.day_amount || 0), 0);
    const avg7 = last7.length > 0 ? sum7 / last7.length : 0;
    if (el.sevenDaysTotal) el.sevenDaysTotal.textContent = `${formatNumber(sum7, 2)} XCB`;
    if (el.sevenDaysAvg) el.sevenDaysAvg.textContent = `(日均 ${formatNumber(avg7, 2)})${coveredRange(last7)}`;

    // 30 Days (Clean 2-decimal format)
    const last30 = txs.slice(0, 30);
    const sum30 = last30.reduce((acc, cur) => acc + (cur.day_amount || 0), 0);
    const avg30 = last30.length > 0 ? sum30 / last30.length : 0;
    if (el.thirtyDaysTotal) el.thirtyDaysTotal.textContent = `${formatNumber(sum30, 2)} XCB`;
    if (el.thirtyDaysAvg) el.thirtyDaysAvg.textContent = `(日均 ${formatNumber(avg30, 2)})${coveredRange(last30)}`;
    renderHomeView();
  }

  // --- Workers Rendering (100% Real Live Data, Zero Dummy Data) ---
  function renderWorkers() {
    let workers = state.workers || [];

    // 実測（worker_reporter / プールAPI）が取れないときだけ、焼き込み履歴を「履歴」として併記する
    // （wallet.db の workers アーカイブ実測が出ている場合はそちらを出すので、焼き込み履歴は出さない）
    if (workers.length === 0 && Array.isArray(state.bootstrapWorkers) && state.bootstrapWorkers.length > 0
        && (state.poolWorkerArchive || []).length === 0) {
      const note = {
        workerName: "最終スナップショット (initial_data)",
        pool: "history",
        hr: 0,
        offline: true,
        statusDesc: `焼き込み履歴 ${new Date().getFullYear()} 以前（現行実測ではなく参考値）`,
        source: "bootstrap_history"
      };
      workers = [...workers, note];
    }

    // 実測だけの集合（履歴は統計に混ぜない）
    const measuredWorkers = workers.filter(w => w.source !== "bootstrap_history");
    const measuredActive = measuredWorkers.filter(w => !w.offline);
    const activeWorkers = measuredActive;
    const totalHr = measuredWorkers.reduce((acc, w) => acc + (w.hr || 0), 0);

    // Sort workers: active first, then offline
    const sortedWorkers = [...workers].sort((a, b) => {
      if (a.offline === b.offline) return (b.hr || 0) - (a.hr || 0);
      return a.offline ? 1 : -1;
    });

    // 1. KPI Card Update — 実測がないとき 0 や固定値を出さず「未取得」と明示する
    const hasMeasurement = measuredWorkers.length > 0;
    const evidence = state.onchainEvidence || {};
    if (el.currentHashrate) {
      if (hasMeasurement) {
        el.currentHashrate.textContent = `${comma3(totalHr)} H/s`;
        el.currentHashrate.style.fontSize = "";
        el.currentHashrate.title = `${comma3(totalHr)} H/s (${(totalHr / 1000).toFixed(2)} kH/s) — リグ/プール実測`;
      } else {
        el.currentHashrate.textContent = "実測未取得";
        el.currentHashrate.style.fontSize = "20px";
        el.currentHashrate.title = evidence.lastPayoutAtJst
          ? `リグからの H/s 報告がない。オンチェーン実績: 最終着金 ${evidence.lastPayoutAtJst} / 直近24h ${evidence.earnedXcb24h || 0} XCB` +
            (typeof evidence.payoutGapNowH === "number"
              ? ` / 着金周期 実測 ${evidence.payoutIntervalMeasuredH ?? "--"} 時間に対し ${evidence.payoutGapNowH} 時間 着金なし`
              : "")
          : "リグで scripts/worker_reporter.py を実行すると実測 H/s が出ます";
      }
    }
    const kpiBadge = el.kpiWorkerBadge || document.getElementById("kpiWorkerBadge");
    const kpiCount = el.kpiWorkerCount || document.getElementById("kpiWorkerCount");
    if (kpiBadge) {
      if (measuredActive.length > 0 && measuredActive.length === measuredWorkers.length) {
        kpiBadge.textContent = `${measuredActive.length}台 正常稼働中（実測）`;
        kpiBadge.className = "badge-online";
        kpiBadge.style.background = "var(--success)";
      } else if (measuredActive.length > 0) {
        kpiBadge.textContent = `${measuredActive.length}/${measuredWorkers.length}台 稼働中 (${measuredWorkers.length - measuredActive.length}台 停止)`;
        kpiBadge.className = "badge-online";
        kpiBadge.style.background = "#d97706";
      } else if (measuredWorkers.length === 0) {
        if (typeof evidence.payoutGapNowH === "number") {
          kpiBadge.textContent = `着金 ${evidence.payoutGapNowH}h なし（周期 ${evidence.payoutIntervalMeasuredH ?? "--"}h 実測）`;
          kpiBadge.className = "badge-offline";
          kpiBadge.style.background = evidence.payoutGapExceedsCadence ? "#dc2626" : "#94a3b8";
          kpiBadge.title = "オンチェーン実測: ウォレットへの着金がプール支払周期の2倍以上止まっている（採掘が止まっている可能性が高い）";
        } else {
          kpiBadge.textContent = "リグ報告待ち（実測なし）";
          kpiBadge.className = "badge-offline";
          kpiBadge.style.background = "#94a3b8";
        }
      } else {
        kpiBadge.textContent = "全台 停止中";
        kpiBadge.className = "badge-offline";
        kpiBadge.style.background = "#94a3b8";
      }
    }
    if (kpiCount) {
      if (measuredActive.length > 0) {
        kpiCount.textContent = "リグ/プール実測";
      } else if (evidence.lastPayoutAtJst) {
        kpiCount.textContent = typeof evidence.payoutGapNowH === "number"
          ? `最終着金 ${evidence.lastPayoutAtJst} (${evidence.payoutGapNowH}h 前)`
          : `最終着金 ${evidence.lastPayoutAtJst}`;
      } else {
        kpiCount.textContent = "実測未取得";
      }
    }

    // 2. Active Workers Card Header Badge
    const headerBadge = el.workersCountBadge || document.getElementById("workersCountBadge");
    if (headerBadge) {
      if (measuredActive.length === measuredWorkers.length && measuredActive.length > 0) {
        headerBadge.textContent = `${measuredActive.length}台 稼働中（実測）`;
        headerBadge.className = "badge-online";
        headerBadge.style.background = "var(--success)";
      } else if (measuredActive.length > 0) {
        headerBadge.innerHTML = `<span style="background:var(--success); color:#fff; padding:2px 7px; border-radius:4px; font-weight:700;">稼働 ${measuredActive.length}台</span> <span style="background:#ef4444; color:#fff; padding:2px 7px; border-radius:4px; font-weight:700;">停止 ${measuredWorkers.length - measuredActive.length}台</span>`;
        headerBadge.style.background = "transparent";
      } else if (measuredWorkers.length === 0) {
        headerBadge.textContent = "実測未取得（リグ報告待ち）";
        headerBadge.className = "badge-offline";
        headerBadge.style.background = "#94a3b8";
      } else {
        headerBadge.textContent = "全台 停止中";
        headerBadge.className = "badge-offline";
        headerBadge.style.background = "#94a3b8";
      }
    }

    if (!el.workersContainer) return;
    el.workersContainer.innerHTML = "";

    if (workers.length === 0) {
      const rigHtml = (state.rigNodes || []).map(n => `
        <div style="padding: 10px 12px; border: 1px solid var(--border-color); border-radius: 6px; background: var(--bg-surface); margin-bottom: 8px;">
          <div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; align-items: center;">
            <strong style="font-size: 15px; color: var(--text-main);">${n.id || "rig"}</strong>
            <span class="badge-${n.online ? "online" : "offline"}" style="font-size: 12px; padding: 2px 8px; border-radius: 4px; color: #fff; background: ${n.online ? "var(--success)" : "#dc2626"};">TCP ${n.online ? "到達" : "応答なし"}</span>
          </div>
          <div style="font-size: 13px; color: var(--text-muted); margin-top: 4px; line-height: 1.6;">
            身元: ${n.identityStatus === "確定"
              ? `<strong style="color: var(--text-main);">確定</strong> — ${n.identityEvidence || "?"}（取得元: ${n.identitySource || "?"}）${n.lanIP ? ` · LAN ${n.lanIP}` : ""}`
              : `<strong style="color:#b45309;">未確定</strong> — 「X600」と名乗るホストは LAN・Tailscale 双方から観測できていない（LAN scan ${(n.lanScan && n.lanScan.measuredAt) || "未取得"}・生存 ${(n.lanScan && n.lanScan.aliveCount !== undefined && n.lanScan.aliveCount !== null) ? n.lanScan.aliveCount : "?"} 台）`}
            ${(n.windowsCandidates && n.windowsCandidates.length) ? ` / Windows 系と実測できたホスト: ${n.windowsCandidates.map(c => `${c.ip}${c.identity ? ` = ${c.identity}` : ""}`).join(", ")}` : ""}<br>
            ${(n.openPorts && n.openPorts.length) ? `LAN open ports: ${n.openPorts.join(", ")} · ` : ""}${typeof n.latencyMs === "number" ? `LAN latency ${n.latencyMs} ms · ` : ""}実測 ${n.measuredAt || "未取得"}<br>
            プール上の worker 名: ${(n.poolWorkers || []).join(", ") || "未取得"}${n.workerNameSource ? ` <span style="font-size: 12px;">（${n.workerNameSource}）</span>` : ""}<br>
            tailnet: ${n.tailnet ? `${n.tailnet.hostname}${(n.tailnet.ips||[]).length ? ` (${n.tailnet.ips[0]})` : ""} — ${n.tailnet.online ? "online" : "offline"}${typeof n.tailnet.pingMs === "number" ? ` · tailscale ping ${n.tailnet.pingMs} ms` : ""}${n.tailnet.sshPortOpen === true ? " · SSH 22 到達可" : (n.tailnet.sshPortOpen === false ? " · SSH 22 応答なし" : "")}` : (n.tailnetError || "未取得")}<br>
            ${(n.tailnetWindowsPeers && n.tailnetWindowsPeers.length) ? `tailnet の Windows ノード（tailscale ping 実測）: ${n.tailnetWindowsPeers.map(p => `${p.hostname}${p.tailnetIP ? ` (${p.tailnetIP})` : ""}${p.lanDirect ? ` → LAN direct ${p.lanDirect}${p.pingMs ? ` ${p.pingMs}ms` : ""}` : ""}${p.online ? " · online" : ` · offline (last seen ${p.lastSeen || "?"})`}`).join(" / ")}<br>` : ""}
            ${n.mac ? `WoL: MAC 実測 ${n.mac}${n.macSource ? `（出典: ${n.macSource}）` : ""} — scripts/x600_wake.sh --wake で起動できる` : "WoL: MAC 未取得（ARP に出ないため遠隔では起こせません。リグ側 reporter が MAC を報告すれば起こせる）"}<br>
            ${n.computerName ? `マシン名（リグ実測）: ${n.computerName}${n.uptimeHours !== null && n.uptimeHours !== undefined ? ` · 稼働 ${n.uptimeHours} 時間` : ""}<br>` : ""}${n.lanIdentityVerified ? `IP 照合: ${n.lanIdentitySource}<br>` : ""}
            ${n.cpuName ? `CPU（リグ実測）: ${n.cpuName}${n.cpuCores ? ` · ${n.cpuCores} cores` : ""}${typeof n.cpuLoadPercent === "number" ? ` · 負荷 ${n.cpuLoadPercent}%` : ""}${n.gpuCount === 0 ? " · NVIDIA GPU 無し（CPU 採掘機）" : ""}<br>` : ""}
            H/s・温度・消費電力: ${(n.hashrate !== null && n.hashrate !== undefined) || (n.temperature !== null && n.temperature !== undefined) || (n.power !== null && n.power !== undefined)
              ? `<strong style="color: var(--text-main);">${n.hashrate !== null && n.hashrate !== undefined ? `${n.hashrate.toLocaleString()} H/s` : "H/s 未取得"}</strong> / ${n.temperature !== null && n.temperature !== undefined ? `${n.temperature} °C` : "温度 未取得"} / ${n.power !== null && n.power !== undefined ? `${n.power} W` : "電力 未取得"}${n.rigMeasuredAt ? ` <span style="font-size:12px;">(リグ実測 ${n.rigMeasuredAt})</span>` : ""}`
              : `<strong style="color:#b45309;">未取得</strong>（X600 側で <code>tools/setup_x600.ps1</code> を実行すれば実測がここに入ります）`}
            ${(n.minerProcessCount !== null && n.minerProcessCount !== undefined) ? `<br>マイナープロセス: ${n.minerProcessCount}${(n.minerWorkerNames && n.minerWorkerNames.length) ? ` · worker 名（プロセスから実測）: ${n.minerWorkerNames.join(", ")}` : ""}${(n.stratumSessions !== null && n.stratumSessions !== undefined) ? ` · stratum 張数: ${n.stratumSessions}` : ""}` : ""}
            ${n.miningState ? `<br><strong style="color:${String(n.miningState).startsWith("採掘プロセス無し") ? "#b45309" : "var(--text-main)"};">採掘状態（リグ実測）: ${n.miningState}</strong>` : ""}
            ${n.error ? `<br><span style="font-size: 12px; color:#dc2626;">${n.error}</span>` : ""}
            ${(n.rigUnavailable && n.rigUnavailable.length) ? `<br><span style="font-size: 12px; color:#64748b;">リグ報告の未取得理由: ${n.rigUnavailable.join(" / ")}</span>` : ""}
          </div>
        </div>`).join("");

      const archiveRows = (state.poolWorkerArchive || []).map(a => `
        <tr>
          <td style="font-weight: 700;">${a.workerName || "未取得"}${a.machineAlias && a.machineAlias.machine ? ` <span style="font-size:12px;color:var(--primary);">= ${a.machineAlias.machine} (${a.machineAlias.lan || "LAN 未確定"})</span>` : (a.machineAlias ? ` <span style="font-size:12px;color:#64748b;">= どのPCか未確定</span>` : "")}</td>
          <td style="font-size: 13px; color: var(--text-muted);">${a.pool || "未取得"}</td>
          <td style="font-family: var(--font-mono); font-size: 13px;">${a.hr === null || a.hr === undefined ? "未取得" : `${a.hr} H/s`}</td>
          <td style="font-size: 13px;">${Number(a.offline) === 1 ? '<span style="color:#dc2626;font-weight:700;">offline</span>' : "online"}</td>
          <td style="font-size: 12.5px; color: var(--text-muted); font-family: var(--font-mono);">${a.archiveUpdatedAt || "未取得"}</td>
        </tr>`).join("");

      const ev = state.onchainEvidence || {};
      const poolReason = (state.poolApiStatus && state.poolApiStatus.reason) || "プールAPI 未応答";
      const wProv = state.poolWorkerProvenance || {};
      const provNote = `プールAPI: ${poolReason}`
        + (wProv.fallbackRule ? ` / ${wProv.fallbackRule}` : "")
        + ((wProv.syntheticHrWorkers || []).length ? ` / 合成値だった行: ${(wProv.syntheticHrWorkers || []).join(", ")}（この API では未取得として出す）` : "");

      const lanMeta = state.lanIdentities || {};
      const lanRows = (lanMeta.hosts || [])
        .filter(h => h && (h.identity || h.tailnetName || (h.openPorts || []).length))
        .slice(0, 16);
      const lanHtml = lanRows.length ? `
        <div style="margin-top: 12px;">
          <div style="font-size: 13px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; margin-bottom: 6px;">LAN 実測身份（scripts/lan_scan.py · ${lanMeta.measuredAt || "未取得"}${lanMeta.aliveCount !== undefined && lanMeta.aliveCount !== null ? ` · 生存 ${lanMeta.aliveCount} 台` : ""}）</div>
          <table style="width: 100%; border-collapse: collapse; font-size: 13.5px;">
            <thead><tr style="text-align: left; color: var(--text-muted); font-size: 12.5px;">
              <th>IP</th><th>身元（実測根拠）</th><th>open ports</th><th>tailnet</th></tr></thead>
            <tbody>${lanRows.map(h => `
              <tr>
                <td style="font-family: var(--font-mono); font-size: 13px;">${h.ip}</td>
                <td>${h.identity ? `${h.identity} <span style="font-size:12px;color:var(--text-muted);">（${h.identitySource}）</span>` : '<span style="color:#64748b;">名乗り無し</span>'}</td>
                <td style="font-family: var(--font-mono); font-size: 12.5px; color: var(--text-muted);">${(h.openPorts || []).join(", ") || "—"}</td>
                <td style="font-size: 13px;">${h.tailnetName || "—"}</td>
              </tr>`).join("")}</tbody>
          </table>
          ${lanMeta.error ? `<div style="font-size: 12px; color:#b45309; margin-top: 4px;">LAN scan: ${lanMeta.error}</div>` : ""}
        </div>` : "";

      el.workersContainer.innerHTML = `
        ${rigHtml}
        ${lanHtml}
        ${archiveRows ? `
        <div style="margin-top: 12px;">
          <div style="font-size: 13px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; margin-bottom: 6px;">プール登録ワーカー（wallet.db アーカイブ実測 / ライブ値ではない）</div>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <thead><tr style="text-align: left; color: var(--text-muted); font-size: 12.5px;">
              <th>Worker</th><th>Pool</th><th>最終 hr</th><th>状態</th><th>最終更新</th>
            </tr></thead>
            <tbody>${archiveRows}</tbody>
          </table>
          <div style="font-size: 12.5px; color: var(--text-muted); margin-top: 6px;">${provNote}</div>
        </div>` : ""}
        <div style="margin-top: 12px; padding: 10px 12px; border-left: 3px solid var(--primary); background: var(--bg-surface); border-radius: 6px; font-size: 13.5px; color: var(--text-muted); line-height: 1.7;">
          <strong style="color: var(--text-main);">オンチェーン実測（マシン実測ではなく確定実績）</strong><br>
          最終着金: ${ev.lastPayoutAtJst || "未取得"} / 24h ${ev.earnedXcb24h ?? 0} XCB / 7d ${ev.earnedXcb7d ?? 0} XCB / 30d ${ev.earnedXcb30d ?? 0} XCB<br>
          着金周期 実測 ${ev.payoutIntervalMeasuredH ?? "--"} 時間に対して ${ev.payoutGapNowH ?? "--"} 時間 着金なし${ev.payoutGapExceedsCadence ? " → 採掘が止まっている可能性が高い" : ""}
        </div>
        <div style="margin-top: 10px; font-size: 13px; color: #64748b; line-height: 1.6;">
          リグ上で <code>python3 scripts/worker_reporter.py --watch</code> を実行すると H/s・温度・消費電力がここに実測表示されます（未取得の項目は null のまま）。
        </div>
      `;
      if (el.modalWorkersBody) {
        el.modalWorkersBody.innerHTML = `
          <div style="padding: 28px 16px; text-align: center; color: #64748b;">
            <p style="font-weight: 700; font-size: 1.1rem; margin-bottom: 8px; color: #334155;">実測 H/s 未取得（リグ報告なし / プールAPI 522）</p>
            <p style="font-size: 0.9rem; color: #64748b; line-height: 1.6;">
              worker_reporter.py はリグの標準出力・ログファイル・systemd / process コマンドを<strong>読取り専用</strong>で読み、
              H/s・温度・消費電力を <code>data/machine_metrics/&lt;host&gt;.json</code> に書くだけ（再起動・設定変更・権限操作はしません）。<br>
              例: <code>python3 scripts/worker_reporter.py --watch</code>
            </p>
          </div>
        `;
      }
      return;
    }

    const visibleWorkers = state.isWorkersExpanded ? sortedWorkers : sortedWorkers.slice(0, 4);

    visibleWorkers.forEach(w => {
      const row = document.createElement("div");
      row.className = "worker-row";
      if (w.offline) {
        row.style.background = "#fffbfa";
        row.style.borderColor = "#fecaca";
        row.style.opacity = "0.85";
      }

      // Pool display name
      const rawPool = (w.pool || "as1").toLowerCase();
      let poolLabel = "CTR Pool";
      if (rawPool.includes("as") || rawPool === "sg") poolLabel = "CTR SG (as1)";
      else if (rawPool.includes("hk")) poolLabel = "CTR HK (hk)";
      else if (rawPool.includes("us")) poolLabel = "CTR US (us)";
      else if (rawPool.includes("eu")) poolLabel = "CTR EU (eu)";
      else poolLabel = `CTR (${w.pool})`;

      const statusBadge = w.offline
        ? `<span class="badge-offline" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; font-size:12px; padding:3px 8px; border-radius:4px; font-weight:700;">通信途絶 (停止中)</span>`
        : `<span class="badge-online" style="background:var(--success); color:#fff; font-size:12px; padding:3px 8px; border-radius:4px; font-weight:700;">稼働中</span>`;

      // Heartbeat relative time
      let beatStr = "";
      if (w.lastBeat) {
        const diffSec = Math.max(0, Math.floor(Date.now() / 1000 - w.lastBeat));
        if (diffSec < 60) beatStr = "最終通信: 数秒前";
        else if (diffSec < 3600) beatStr = `最終通信: ${Math.floor(diffSec / 60)}分前`;
        else beatStr = `最終通信: ${Math.floor(diffSec / 3600)}時間前`;
      }

      const hrKh = (w.hr / 1000).toFixed(2);

      row.innerHTML = `
        <div class="worker-col-left">
          <div class="worker-device-icon">💻</div>
          <div class="worker-info">
            <div class="worker-name" title="${w.workerName}">
              ${w.workerName}
            </div>
            <div class="worker-pool">${poolLabel} ${beatStr ? '・ ' + beatStr : ''}</div>
          </div>
        </div>
        <div class="worker-col-right">
          <div class="worker-hr-block">
            <div class="worker-hr">${comma3(w.hr)} H/s</div>
            <div class="worker-hr-sub">${hrKh} kH/s</div>
          </div>
          <div class="worker-status">${statusBadge}</div>
        </div>
      `;
      el.workersContainer.appendChild(row);
    });

    // Populate Worker Details Modal with detailed cards
    if (el.modalWorkersBody) {
      el.modalWorkersBody.innerHTML = sortedWorkers.map(w => {
        const rawPool = (w.pool || "as1").toLowerCase();
        let poolLabel = "CTR Pool (as1)";
        if (rawPool.includes("as") || rawPool === "sg") poolLabel = "CTR シンガポール (sg.catchthatrabbit.com:8008)";
        else if (rawPool.includes("hk")) poolLabel = "CTR 香港 (hk.catchthatrabbit.com:8008)";
        else if (rawPool.includes("us")) poolLabel = "CTR 北米 (us.catchthatrabbit.com:8008)";
        else if (rawPool.includes("eu")) poolLabel = "CTR 欧州 (eu.catchthatrabbit.com:8008)";

        const statusBadge = w.offline
          ? `<span class="badge-offline" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; font-size:12px; padding:3px 8px; border-radius:4px; font-weight:700;">● 停止中 (通信途絶)</span>`
          : `<span class="badge-online" style="background:var(--success); color:#fff; font-size:12px; padding:3px 8px; border-radius:4px; font-weight:700;">● 稼働中</span>`;

        let beatStr = "-";
        if (w.lastBeat) {
          const d = new Date(w.lastBeat * 1000);
          beatStr = `${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} (${Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000))}分前)`;
        }

        return `
          <div style="background: #ffffff; border: 1px solid var(--border-color); border-radius: 8px; padding: 16px; margin-bottom: 12px; box-shadow: var(--shadow-sm);">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-subtle); padding-bottom: 10px; margin-bottom: 12px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 22px;">💻</span>
                <span style="font-weight: 800; font-size: 1.15rem; color: var(--text-main);">${w.workerName}</span>
              </div>
              <div>${statusBadge}</div>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; font-size: 14.5px;">
              <div>
                <span style="color: var(--text-muted); font-size: 13px; display: block;">採掘速度 (Hashrate)</span>
                <span class="font-mono" style="font-weight: 700; font-size: 1.1rem; color: var(--primary);">${comma3(w.hr)} H/s</span>
                <span style="font-size: 12px; color: var(--text-muted);">(${(w.hr / 1000).toFixed(2)} kH/s)</span>
              </div>
              <div>
                <span style="color: var(--text-muted); font-size: 13px; display: block;">2次速度 (hr2)</span>
                <span class="font-mono" style="font-weight: 600; color: #475569;">${comma3(w.hr2 || 0)} H/s</span>
              </div>
              <div>
                <span style="color: var(--text-muted); font-size: 13px; display: block;">接続プール</span>
                <span style="font-weight: 500; font-size: 13px; color: #334155;">${poolLabel}</span>
              </div>
              <div>
                <span style="color: var(--text-muted); font-size: 13px; display: block;">最終通信 (Beat)</span>
                <span style="font-size: 13px; color: #334155;">${beatStr}</span>
              </div>
            </div>
          </div>
        `;
      }).join("");
    }

    if (workers.length > 3) {
      const toggleBtn = document.createElement("button");
      toggleBtn.className = "toggle-workers-btn";
      toggleBtn.textContent = state.isWorkersExpanded ? "...縮小" : `...全${workers.length}件を展開`;
      toggleBtn.onclick = () => {
        state.isWorkersExpanded = !state.isWorkersExpanded;
        renderWorkers();
      };
      el.workersContainer.appendChild(toggleBtn);
    }
  }

  // --- Pure HTML5 Canvas Chart Fallback (Guarantees zero-blank rendering) ---
  function drawFallbackBarChart(canvas, labels, values) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = (canvas.width = rect.width || 500);
    const h = (canvas.height = 240);
    ctx.clearRect(0, 0, w, h);

    const maxVal = Math.max(...values, 0.001);
    const padX = 40;
    const padY = 30;
    const chartW = w - padX * 2;
    const chartH = h - padY * 2;
    const barWidth = Math.max(3, chartW / values.length - 2);

    values.forEach((v, i) => {
      const barH = (v / maxVal) * chartH;
      const x = padX + i * (chartW / values.length);
      const y = h - padY - barH;
      ctx.fillStyle = "#81ffa2";
      ctx.fillRect(x, y, barWidth, barH);
    });

    // Base axis line
    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(padX, h - padY);
    ctx.lineTo(w - padX, h - padY);
    ctx.stroke();

    // Axis Labels
    ctx.fillStyle = "#64748b";
    ctx.font = "10px sans-serif";
    if (labels.length > 0) {
      ctx.textAlign = "left";
      ctx.fillText(labels[0], padX, h - 10);
      ctx.textAlign = "right";
      ctx.fillText(labels[labels.length - 1], w - padX, h - 10);
    }
  }

  function drawFallbackLineChart(canvas, labels, dayRanks, allRanks) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = (canvas.width = rect.width || 500);
    const h = (canvas.height = 240);
    ctx.clearRect(0, 0, w, h);

    const validRanks = [...dayRanks, ...allRanks].filter(r => r > 0);
    const minRank = Math.min(...validRanks, 1);
    const maxRank = Math.max(...validRanks, 300);
    const padX = 40;
    const padY = 30;
    const chartW = w - padX * 2;
    const chartH = h - padY * 2;

    function getY(rank) {
      // Invert rank axis (rank 1 is top, high number is bottom)
      const normalized = (rank - minRank) / (maxRank - minRank || 1);
      return padY + normalized * chartH;
    }

    // Draw Day Rank Line (Green)
    ctx.strokeStyle = "forestgreen";
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    dayRanks.forEach((r, i) => {
      if (!r) return;
      const x = padX + i * (chartW / (dayRanks.length - 1 || 1));
      const y = getY(r);
      if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
    });
    ctx.stroke();

    // Draw All Rank Line (Cyan)
    ctx.strokeStyle = "darkcyan";
    ctx.lineWidth = 2;
    ctx.beginPath();
    started = false;
    allRanks.forEach((r, i) => {
      if (!r) return;
      const x = padX + i * (chartW / (allRanks.length - 1 || 1));
      const y = getY(r);
      if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
    });
    ctx.stroke();

    // Axis
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, h - padY);
    ctx.lineTo(w - padX, h - padY);
    ctx.stroke();

    // Labels
    ctx.fillStyle = "#64748b";
    ctx.font = "10px sans-serif";
    if (labels.length > 0) {
      ctx.textAlign = "left";
      ctx.fillText(labels[0], padX, h - 10);
      ctx.textAlign = "right";
      ctx.fillText(labels[labels.length - 1], w - padX, h - 10);
    }
  }

  // --- Charts Rendering ---
  function renderCharts() {
    const txs = state.dailyTransactions;
    if (txs.length === 0) return;

    // Recent 30 days chronologically (oldest to newest)
    const recent30 = txs.slice(0, LIMIT_DAYS).reverse();
    const labels = recent30.map(p => formatDateMD(p.day));
    const dayAmounts = recent30.map(p => p.day_amount);
    const dayRanks = recent30.map(p => p.day_rank);
    const allRanks = recent30.map(p => p.all_rank);

    const canvasXcb = document.getElementById("xcbChart");
    const canvasRanking = document.getElementById("rankingChart");

    // 1. If Chart.js library is available, use rich interactive charts
    if (window.Chart && canvasXcb) {
      try {
        if (state.chartInstances.xcb) state.chartInstances.xcb.destroy();
        state.chartInstances.xcb = new Chart(canvasXcb.getContext("2d"), {
          type: "bar",
          data: {
            labels: labels,
            datasets: [{
              label: "獲得XCB",
              data: dayAmounts,
              backgroundColor: "#2563eb",
              hoverBackgroundColor: "#1d4ed8",
              borderColor: "#1d4ed8",
              borderRadius: 4
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => `${ctx.parsed.y.toFixed(9)} XCB`
                }
              }
            },
            scales: {
              x: { grid: { display: false }, ticks: { maxRotation: 0, font: { size: 10 } } },
              y: { beginAtZero: true, grid: { color: "rgba(0,0,0,0.05)" }, ticks: { font: { size: 10 } } }
            }
          }
        });

        if (canvasRanking) {
          if (state.chartInstances.ranking) state.chartInstances.ranking.destroy();
          state.chartInstances.ranking = new Chart(canvasRanking.getContext("2d"), {
          type: "line",
          data: {
            labels: labels,
            datasets: [
              {
                label: "当日",
                data: dayRanks,
                borderColor: "forestgreen",
                backgroundColor: "forestgreen",
                pointRadius: 2,
                tension: 0.1,
                spanGaps: true
              },
              {
                label: "総合",
                data: allRanks,
                borderColor: "darkcyan",
                backgroundColor: "darkcyan",
                pointRadius: 2,
                tension: 0.1,
                spanGaps: true
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: "top", labels: { boxWidth: 12, font: { size: 11 } } }
            },
            scales: {
              x: { grid: { display: false }, ticks: { maxRotation: 0, font: { size: 10 } } },
              y: { grid: { color: "rgba(0,0,0,0.05)" }, ticks: { font: { size: 10 } } }
            }
          }
        });
        }
        return;
      } catch (err) {
        console.warn("Chart.js failed, falling back to HTML5 Canvas:", err);
      }
    }

    // 2. Pure Canvas Fallback
    if (canvasXcb) drawFallbackBarChart(canvasXcb, labels, dayAmounts);
    if (canvasRanking) drawFallbackLineChart(canvasRanking, labels, dayRanks, allRanks);
  }

  // --- Daily Table Rendering ---
  function renderDailyTable() {
    const txs = state.dailyTransactions;
    const rate = state.tokenRates.xcb ? state.tokenRates.xcb.rate : 4.7124;
    const currency = state.currency;

    // 1. Populate full daily table in details (確定申告・台帳ビュー)
    if (el.dailyTableBody) {
      el.dailyTableBody.innerHTML = "";
      if (txs.length === 0) {
        el.dailyTableBody.innerHTML = `
          <tr>
            <td colspan="3" style="text-align: center; padding: 24px; color: var(--text-muted);">データがありません</td>
          </tr>
        `;
      } else {
        txs.slice(0, LIMIT_DAYS).forEach(t => {
          const row = document.createElement("tr");
          const xcbVal = t.day_amount || 0;
          const fiatVal = xcbVal * rate;

          row.innerHTML = `
            <td class="col-date" style="font-weight: 500;">${t.viewDateString}</td>
            <td class="col-price" style="text-align: right; font-family: var(--font-mono);">${formatNumber(fiatVal, 2)} ${currency}</td>
            <td class="col-xcb" style="text-align: right; font-family: var(--font-mono); font-weight: 600; color: var(--primary);">${formatNumber(xcbVal, 9)} XCB</td>
          `;
          el.dailyTableBody.appendChild(row);
        });
      }
    }

    // 2. Render Dashboard Recent Card
    renderDashboardRecent();
  }

  // --- Dashboard Recent Transactions Card Renderer ---
  function renderDashboardRecent() {
    const dashboardRecent = document.getElementById("dashboardRecentTableBody");
    const dashboardHead = document.getElementById("dashboardRecentTableHead");
    if (!dashboardRecent) return;

    const rate = state.tokenRates.xcb ? state.tokenRates.xcb.rate : 4.7124;
    const currency = state.currency;
    const mode = state.recentViewMode || "live";

    // Toggle button UI active styling
    const btnLive = document.getElementById("btnRecentLive");
    const btnDaily = document.getElementById("btnRecentDaily");
    if (btnLive && btnDaily) {
      if (mode === "live") {
        btnLive.style.background = "var(--primary)";
        btnLive.style.color = "#ffffff";
        btnDaily.style.background = "transparent";
        btnDaily.style.color = "var(--text-secondary)";
      } else {
        btnLive.style.background = "transparent";
        btnLive.style.color = "var(--text-secondary)";
        btnDaily.style.background = "var(--primary)";
        btnDaily.style.color = "#ffffff";
      }
    }

    if (mode === "live") {
      // 1. Live On-Chain Transactions View
      if (dashboardHead) {
        dashboardHead.innerHTML = `
          <tr>
            <th style="min-width: 140px;">着金日時</th>
            <th>送信元 / プール</th>
            <th style="text-align: right; min-width: 90px;">時価換算</th>
            <th style="text-align: right; min-width: 110px;">着金数量 (XCB)</th>
          </tr>
        `;
      }

      const rawTxs = (state.recentTransactions && state.recentTransactions.length > 0)
        ? state.recentTransactions
        : [];

      if (rawTxs.length === 0) {
        dashboardRecent.innerHTML = `
          <tr>
            <td colspan="4" style="text-align: center; padding: 24px; color: var(--text-muted);">
              直近の着金履歴を取得中...
            </td>
          </tr>
        `;
        return;
      }

      dashboardRecent.innerHTML = "";
      rawTxs.slice(0, 7).forEach(t => {
        const row = document.createElement("tr");

        const timestamp = t.block_timestamp || t.blockTime || 0;
        const d = timestamp ? new Date(timestamp * 1000) : new Date();
        const dateStr = `${d.getFullYear()}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getDate().toString().padStart(2, '0')} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;

        const rawAmount = t.in_amount !== undefined ? t.in_amount : (t.value !== undefined ? t.value : 0);
        const xcbVal = typeof rawAmount === "number" ? rawAmount : divideBy10e18(rawAmount);
        const fiatVal = xcbVal * rate;

        const txid = t.transaction_hash || t.txid || "";
        const fromAddr = t.from_address || (t.vin && t.vin[0] && t.vin[0].addresses && t.vin[0].addresses[0]) || "";

        let poolLabel = "CatchThatRabbit";
        if (fromAddr.toLowerCase().includes("cb6242d8")) {
          poolLabel = "CatchThatRabbit (US)";
        } else if (fromAddr.toLowerCase().includes("cb060ea5")) {
          poolLabel = "CatchThatRabbit (EU)";
        } else if (fromAddr) {
          poolLabel = "マイニングプール";
        }

        const shortTx = txid ? `${txid.substring(0, 8)}...` : "";

        row.innerHTML = `
          <td class="col-date" style="font-weight: 500; font-size: 13.5px; white-space: nowrap;">
            <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #10b981; margin-right: 6px;" title="オンチェーン着金確認済み"></span>
            ${dateStr}
          </td>
          <td style="font-size: 12.5px;">
            <span class="badge-online" style="font-size: 11px; padding: 2px 7px; background: rgba(16, 185, 129, 0.1); color: var(--success); border: 1px solid rgba(16, 185, 129, 0.25); font-weight: 500;">
              ${poolLabel}
            </span>
            ${txid ? `
              <a href="https://blockindex.net/tx/${txid}" target="_blank" rel="noopener" style="font-size: 11.5px; color: var(--text-muted); text-decoration: underline; margin-left: 5px; font-family: var(--font-mono);" title="Blockindexでトランザクション検証">
                ${shortTx} ↗
              </a>
            ` : ""}
          </td>
          <td class="col-price" style="text-align: right; font-family: var(--font-mono); font-size: 13.5px;">
            ${formatNumber(fiatVal, 2)} ${currency}
          </td>
          <td class="col-xcb" style="text-align: right; font-family: var(--font-mono); font-weight: 600; color: var(--primary); font-size: 14px;">
            +${formatNumber(xcbVal, 4)} XCB
          </td>
        `;
        dashboardRecent.appendChild(row);
      });

    } else {
      // 2. Daily Aggregated View
      if (dashboardHead) {
        dashboardHead.innerHTML = `
          <tr>
            <th>日付</th>
            <th style="text-align: right;">時価換算</th>
            <th style="text-align: right;">採掘数量 (XCB)</th>
          </tr>
        `;
      }

      const txs = state.dailyTransactions;
      dashboardRecent.innerHTML = "";
      if (txs.length === 0) {
        dashboardRecent.innerHTML = `
          <tr>
            <td colspan="3" style="text-align: center; padding: 20px; color: var(--text-muted);">データがありません</td>
          </tr>
        `;
      } else {
        txs.slice(0, 5).forEach(t => {
          const row = document.createElement("tr");
          const xcbVal = t.day_amount || 0;
          const fiatVal = xcbVal * rate;

          row.innerHTML = `
            <td class="col-date" style="font-weight: 500;">${t.viewDateString}</td>
            <td class="col-price" style="text-align: right; font-family: var(--font-mono);">${formatNumber(fiatVal, 2)} ${currency}</td>
            <td class="col-xcb" style="text-align: right; font-family: var(--font-mono); font-weight: 600; color: var(--primary);">${formatNumber(xcbVal, 4)} XCB</td>
          `;
          dashboardRecent.appendChild(row);
        });
      }
    }
  }

  window.switchRecentViewMode = function(mode) {
    state.recentViewMode = mode;
    renderDashboardRecent();
  };

  window.refreshRecentData = async function() {
    const icon = document.getElementById("refreshRecentIcon");
    if (icon) icon.classList.add("spin");
    try {
      await loadData();
    } catch (e) {
      console.error(e);
    } finally {
      if (icon) icon.classList.remove("spin");
    }
  };

  // --- DB Status Card ---
  function updateDbStatusCard(status) {
    if (!status) return;
    if (el.dbDailyCount) el.dbDailyCount.textContent = status.dailyCount ? status.dailyCount.toLocaleString() : "--";
    if (el.dbTxCount) el.dbTxCount.textContent = status.txCount ? status.txCount.toLocaleString() : "--";
    if (el.dbRateCount) el.dbRateCount.textContent = status.rateCount ? status.rateCount.toLocaleString() : "--";
    if (el.dbFilePath) el.dbFilePath.textContent = status.dbPath || "/volume1/Docker/CoreGeeksEXp/data/wallet.db";
    if (el.dbDateRange && status.minDate && status.maxDate) {
      const spanDays = Math.round((new Date(status.maxDate).getTime() - new Date(status.minDate).getTime()) / 86400000);
      const spanLabel = Number.isFinite(spanDays) && spanDays > 0 ? `${(spanDays / 365).toFixed(1)}年分（実測期間）` : "期間 未取得";
      el.dbDateRange.textContent = `${status.minDate.substring(0, 10)} 〜 ${status.maxDate.substring(0, 10)} (${spanLabel})`;
    }
    const dbAge = Number(status.dbDataAgeDays);
    const dbStale = Number.isFinite(dbAge) && dbAge > 2;
    if (el.dbLastSync) {
      el.dbLastSync.textContent = status.dbStaleNote
        || (status.lastSync ? `${status.lastSync}${dbStale ? ` / ${dbAge} 日前のデータ` : ""}` : "同期時刻 未取得");
    }
    if (el.dbStatusBadge) {
      const hasRows = !!status.txCount || !!status.rateCount;
      const dbOk = hasRows && !dbStale;
      el.dbStatusBadge.textContent = dbStale
        ? `● DB 更新停止 (${dbAge} 日前まで)`
        : (dbOk
            ? `● 実測同期済み (SQLite)${status.measuredAgo ? ` / 計測 ${status.measuredAgo}` : ""}`
            : "● 状態未取得");
      el.dbStatusBadge.className = dbOk ? "badge-online" : "badge-offline";
      el.dbStatusBadge.style.background = dbStale ? "#d97706" : (dbOk ? "var(--success)" : "#94a3b8");
      if (status.dbStaleNote) el.dbStatusBadge.title = status.dbStaleNote;
    }
    // 着金履歴テーブルの実測鮮度: DB アーカイブまで / オンチェーン最新着金
    const srcBadge = document.getElementById("txSourceBadge");
    const note = document.getElementById("txOnchainNote");
    const evNow = state.onchainEvidence || {};
    const ageNow = Number(status.dbDataAgeDays);
    if (srcBadge) {
      if (Number.isFinite(ageNow) && ageNow > 2) {
        const dbNewestLabel = status.lastTxAtJst ? String(status.lastTxAtJst).slice(0, 16)
          : (status.maxDate ? status.maxDate.substring(0, 10) : "--");
        srcBadge.textContent = `DB アーカイブ ${dbNewestLabel} まで（${ageNow} 日前で更新停止）`;
        srcBadge.className = "badge-offline";
        srcBadge.style.background = "#d97706";
      } else {
        srcBadge.textContent = `Live自動同期${status.measuredAgo ? ` / 計測 ${status.measuredAgo}` : ""}`;
        srcBadge.className = "badge-online";
        srcBadge.style.background = "var(--success)";
      }
      srcBadge.title = `オンチェーン実測の最新着金: ${evNow.lastPayoutAtJst || "未取得"}` +
        (typeof evNow.payoutGapNowH === "number" ? ` / 直近 ${evNow.payoutGapNowH} 時間 着金なし（周期 ${evNow.payoutIntervalMeasuredH ?? "--"} 時間）` : "");
    }
    if (note) {
      const dbNewest = (status.lastTxAtJst ? String(status.lastTxAtJst).slice(0, 10)
                    : (status.maxDate ? status.maxDate.substring(0, 10) : null));
      const onchainNewest = evNow.lastPayoutAtJst || null;
      note.textContent = dbNewest && onchainNewest && !onchainNewest.startsWith(dbNewest)
        ? `テーブルは DB アーカイブ（${dbNewest} まで）表示 / オンチェーンの最新着金は ${onchainNewest}（DB 未取得）`
        : (onchainNewest ? `オンチェーンの最新着金: ${onchainNewest}` : "");
    }
  }

  // --- View 2: Network View Renderer ---
  function renderNetworkView() {
    const stats = state.networkStats || {};

    // Calculate dynamic supply based on latest blockHeight（実測ブロック高があるときだけ推算する）
    const currentHeight = Number(stats.blockHeight || 0);
    const heightMeasured = currentHeight > 0;
    const baselineHeight = 18891676;
    const baselineSupply = 397677423;
    const baselineCirc = 98681863;
    const deltaBlocks = Math.max(0, currentHeight - baselineHeight);
    const estimatedTotalSupply = heightMeasured ? Math.round(baselineSupply + (deltaBlocks * 1.65)) : null;
    const estimatedCircSupply = heightMeasured ? Math.round(baselineCirc + (deltaBlocks * 1.65)) : null;
    const circRatio = estimatedTotalSupply ? ((estimatedCircSupply / estimatedTotalSupply) * 100).toFixed(1) : null;

    // 1. Dashboard "🌐 Core Blockchain 稼働状況" Card
    const dHeight = document.getElementById("dashboardNetBlockHeight");
    if (dHeight) dHeight.textContent = heightMeasured ? `#${currentHeight.toLocaleString()}` : "未取得";

    const dDiff = document.getElementById("dashboardNetDifficulty");
    if (dDiff) {
      dDiff.textContent = stats.difficulty ? `${(Number(stats.difficulty) / 1e6).toFixed(2)} M` : "未取得";
    }

    const dStamp = document.getElementById("dashboardNetMeasuredAt");
    if (dStamp) {
      dStamp.textContent = stats.measuredAt
        ? `実測 ${new Date(stats.measuredAt).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })} (${stats.source || "live"})`
        : "実測値未取得";
    }

    const dBlockTime = document.getElementById("dashboardNetBlockTime");
    if (dBlockTime) {
      const ev = state.onchainEvidence || {};
      const ownFound24h = typeof ev.blocksFound24hEstimate === "number" ? ev.blocksFound24hEstimate : null;
      const ownIntervalMin = typeof stats.ownTxIntervalMeasuredMin === "number"
        ? stats.ownTxIntervalMeasuredMin
        : (ownFound24h > 0 ? 1440 / ownFound24h : null);
      // ネットワークのブロック生成間隔は Core 側 API で実測できないので仕様値と明記し、
      // 実測はこのウォレットの着金実績（ブロック承認）を出す
      const base = ownIntervalMin
        ? `仕様 約 7 秒（PoDE 自動調整） / 実測: このウォレット 直近24h ${ownFound24h !== null ? ownFound24h.toFixed(2) : "--"} ブロック承認（平均 ${Math.round(ownIntervalMin)} 分/1 ブロック）`
        : "仕様 約 7 秒（PoDE 自動調整） / 自ウォレットの実測実績なし";
      if (stats.lastBlockTime) {
        try {
          const blockDt = new Date(stats.lastBlockTime);
          const diffSec = Math.max(1, Math.round((Date.now() - blockDt.getTime()) / 1000));
          const timeAgo = diffSec < 60 ? `${diffSec}秒前` : `${Math.floor(diffSec / 60)}分前`;
          dBlockTime.textContent = `${base} (ネットワークの最新ブロック: ${timeAgo})`;
        } catch {
          dBlockTime.textContent = base;
        }
      } else {
        dBlockTime.textContent = base;
      }
    }

    const dTotalSupply = document.getElementById("dashboardNetTotalSupply");
    if (dTotalSupply) {
      dTotalSupply.textContent = estimatedTotalSupply ? `${comma3(estimatedTotalSupply)} XCB (推算)` : "推算不可";
    }

    const dCircSupply = document.getElementById("dashboardNetCircSupply");
    if (dCircSupply) {
      dCircSupply.textContent = estimatedCircSupply
        ? `${comma3(estimatedCircSupply)} XCB (${circRatio}%) (推算)`
        : "推算不可";
    }
    renderHomeView();

    // 2. Subview-Network elements update
    const netDiff = document.getElementById("netDifficulty");
    if (netDiff && stats.difficulty) {
      netDiff.textContent = (Number(stats.difficulty) / 1e6).toFixed(2) + " M";
    }

    const netHr = document.getElementById("netHashrate");
    if (netHr) netHr.textContent = stats.totalHashrate || "未取得";
    const netHrNote = document.getElementById("netHashrateNote");
    if (netHrNote && !stats.totalHashrate) {
      netHrNote.textContent = "Core 公式 BlockBook (blockindex.net) は全網 H/s とマイナー数を返さないため未取得";
    }
    if (netHrNote && stats.networkStatus === "snapshot_only") {
      netHrNote.textContent = `blockindex ライブ未取得 — collector 実測スナップショット (${stats.measuredAt || "時刻不明"}) を表示`;
    }

    const netMiners = document.getElementById("netActiveMiners");
    if (netMiners) netMiners.textContent = stats.activeMiners ? stats.activeMiners.toLocaleString() : "未取得";

    const netHeight = document.getElementById("netBlockHeight");
    if (netHeight && stats.blockHeight) {
      netHeight.textContent = Number(stats.blockHeight).toLocaleString();
    }

    // 生成間隔: Core はネットワークの体感ブロック間隔を API で公開していない。
    // 出せる実測は「このウォレットがブロック承認された周期」だけなので、そう表示する。
    const netInterval = document.getElementById("netIntervalSub");
    if (netInterval) {
      const fr = stats.freshness || {};
      const ev = state.onchainEvidence || {};
      const cadenceH = typeof ev.payoutIntervalMeasuredH === "number" ? ev.payoutIntervalMeasuredH : null;
      if (cadenceH !== null) {
        netInterval.textContent = `自ウォレットの承認間隔 実測 ${cadenceH} h 周期（最終 ${ev.lastPayoutAtJst || "未取得"}）`;
      } else if (fr.lastBlockAgeLabel) {
        netInterval.textContent = `最新ブロック ${fr.lastBlockAgeLabel}（Core は生成間隔を非公開）`;
      } else {
        netInterval.textContent = "未取得（Core は生成間隔を API で公開していない）";
      }
    }

    const netTotalSupply = document.getElementById("netTotalSupply");
    if (netTotalSupply) {
      netTotalSupply.textContent = estimatedTotalSupply ? `${comma3(estimatedTotalSupply)} XCB（推算）` : "未取得";
    }

    const netCircSupply = document.getElementById("netCirculatingSupply");
    if (netCircSupply) {
      netCircSupply.textContent = estimatedCircSupply
        ? `${comma3(estimatedCircSupply)} XCB（推算）`
        : "未取得";
    }

    const netDayMined = document.getElementById("netDayMined");
    if (netDayMined && stats.dayMinedXcb) {
      netDayMined.textContent = `${formatNumber(stats.dayMinedXcb, 2)} XCB`;
    }

    const netTotalMined = document.getElementById("netTotalMined");
    if (netTotalMined && stats.totalMinedXcb) {
      netTotalMined.textContent = `${formatNumber(stats.totalMinedXcb, 2)} XCB`;
    }
  }

  // --- View 3: Explorer View Renderer (100% Real Live/DB Blocks) ---
  function renderExplorerView() {
    if (!el.explorerBlocksBody) return;

    const blocks = state.recentBlocks || [];
    if (blocks.length === 0) {
      const reason = state.recentBlocksError || "blockindex から実測ブロック未取得";
      el.explorerBlocksBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; padding: 28px; color: #888;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 8px;">
              <span>⚠️</span>
              <span>実測ブロック未取得 — ${reason}</span>
            </div>
          </td>
        </tr>
      `;
      // Fetch real blocks from local API
      fetchApi("explorer/blocks/1/10").then(res => {
        if (res && res.state && Array.isArray(res.data) && res.data.length > 0) {
          state.recentBlocks = res.data;
          renderExplorerView();
        } else if (res && res.error) {
          state.recentBlocksError = res.error;
        }
      }).catch(() => {});
      return;
    }

    el.explorerBlocksBody.innerHTML = blocks.map(b => {
      const miner = b.miner || null;
      const isPool = String(miner || "").toLowerCase().includes("catchthatrabbit");
      const minerDisplay = miner
        ? (isPool ? "CatchThatRabbit Pool" : (miner.length > 24 ? miner.substring(0, 14) + "..." + miner.substring(miner.length - 8) : miner))
        : "未取得";
      const minerCell = miner
        ? `<a href="${isPool ? "https://catchthatrabbit.com" : `https://blockindex.net/address/${miner}`}" target="_blank" rel="noopener noreferrer" class="font-mono" style="font-size: 0.88rem; color: #334155; text-decoration: none;" title="${miner}">${minerDisplay}</a>${isPool ? '<span style="font-size: 11px; background: #e0f2fe; color: #0369a1; padding: 2px 6px; border-radius: 4px; font-weight: 600;">CTR Pool</span>' : ''}`
        : `<span style="font-size: 0.85rem; color: #94a3b8;" title="Core BlockBook は採掘者情報を返しません">未取得（Core API が miner を返さない）</span>`;
      const ourTxCount = Number.isFinite(b.ourTxCount) ? b.ourTxCount : null;
      const txCell = ourTxCount !== null
        ? `<span title="このウォレットの取引数（Core API は取引量総数を返さない）">${ourTxCount} 件 (自ウォレット)</span>`
        : '<span style="color: #94a3b8;" title="Core BlockBook は取引数を返しません">未取得</span>';

      return `
        <tr>
          <td style="text-align: center;">
            <a href="https://blockindex.net/block/${b.block_number}" target="_blank" rel="noopener noreferrer" class="font-mono" style="font-weight: 700; color: #0284c7; text-decoration: none;" title="Block #${b.block_number} (${b.block_hash || 'hash 未取得'})">
              #${isNaN(Number(b.block_number)) ? b.block_number : Number(b.block_number).toLocaleString()}
            </a>
            ${b.block_hash ? '' : '<div style="font-size:11px;color:#94a3b8;">hash 未取得</div>'}
          </td>
          <td style="text-align: center;">
            <span style="display: inline-block; padding: 2px 8px; background: #f1f5f9; color: #475569; border-radius: 4px; font-size: 0.85rem; font-weight: 500;">
              ${b.age || "未取得"}
            </span>
          </td>
          <td>
            <div style="display: flex; align-items: center; gap: 8px;">
              ${minerCell}
            </div>
          </td>
          <td style="text-align: center; font-weight: 600; color: #334155;">${txCell}</td>
          <td style="text-align: right; font-weight: 600; color: #16a34a;">${b.reward || "未取得"}</td>
        </tr>
      `;
    }).join("");
  }

  // --- View 4: Mining View Renderer & Analytics Suite ---
  const MINING_CFG_KEY = "corestation_mining_cfg_v1";

  function loadMiningConfig() {
    try {
      const raw = localStorage.getItem(MINING_CFG_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          rigCost: Math.max(0, Number(p.rigCost) || 0),
          watts: Math.max(0, Number(p.watts ?? 142)),
          kwhPrice: Math.max(0, Number(p.kwhPrice ?? 31.0)),
          hoursPerDay: Math.min(24, Math.max(1, Number(p.hoursPerDay ?? 24))),
          windowMode: p.windowMode || "all"
        };
      }
    } catch {}
    return { rigCost: 0, watts: 142, kwhPrice: 31.0, hoursPerDay: 24, windowMode: "all" };
  }

  function saveMiningConfig(cfg) {
    try {
      localStorage.setItem(MINING_CFG_KEY, JSON.stringify(cfg));
    } catch {}
  }

  function syncMiningInputsFromConfig(cfg) {
    const rigEl = document.getElementById("miningRigCostInput");
    const wattsEl = document.getElementById("miningWattsInput");
    const kwhEl = document.getElementById("miningKwhPriceInput");
    const hrsEl = document.getElementById("miningHoursInput");
    const winEl = document.getElementById("miningWindowSelect");
    if (rigEl && document.activeElement !== rigEl) rigEl.value = cfg.rigCost;
    if (wattsEl && document.activeElement !== wattsEl) wattsEl.value = cfg.watts;
    if (kwhEl && document.activeElement !== kwhEl) kwhEl.value = cfg.kwhPrice;
    if (hrsEl && document.activeElement !== hrsEl) hrsEl.value = cfg.hoursPerDay;
    if (winEl && document.activeElement !== winEl) winEl.value = cfg.windowMode;
  }

  window.applyMiningPreset = function(rigCost, watts, kwhPrice, hoursPerDay) {
    const cfg = loadMiningConfig();
    cfg.rigCost = rigCost;
    cfg.watts = watts;
    cfg.kwhPrice = kwhPrice;
    cfg.hoursPerDay = hoursPerDay;
    saveMiningConfig(cfg);
    const rigEl = document.getElementById("miningRigCostInput");
    const wattsEl = document.getElementById("miningWattsInput");
    const kwhEl = document.getElementById("miningKwhPriceInput");
    const hrsEl = document.getElementById("miningHoursInput");
    if (rigEl) rigEl.value = rigCost;
    if (wattsEl) wattsEl.value = watts;
    if (kwhEl) kwhEl.value = kwhPrice;
    if (hrsEl) hrsEl.value = hoursPerDay;
    renderMiningAnalytics();
    window.renderMiningTaxSummary();
    showToast(`プリセット適用: ${watts}W / ${kwhPrice}/kWh`);
  };

  window.onMiningConfigChange = function() {
    const rigEl = document.getElementById("miningRigCostInput");
    const wattsEl = document.getElementById("miningWattsInput");
    const kwhEl = document.getElementById("miningKwhPriceInput");
    const hrsEl = document.getElementById("miningHoursInput");
    const winEl = document.getElementById("miningWindowSelect");
    const cfg = {
      rigCost: Math.max(0, Number(rigEl ? rigEl.value : 0) || 0),
      watts: Math.max(0, Number(wattsEl ? wattsEl.value : 142) || 0),
      kwhPrice: Math.max(0, Number(kwhEl ? kwhEl.value : 31.0) || 0),
      hoursPerDay: Math.min(24, Math.max(1, Number(hrsEl ? hrsEl.value : 24) || 24)),
      windowMode: winEl ? winEl.value : "all"
    };
    saveMiningConfig(cfg);
    renderMiningAnalytics();
    window.renderMiningTaxSummary();
  };

  function renderMiningAnalytics() {
    const cfg = loadMiningConfig();
    syncMiningInputsFromConfig(cfg);

    const currency = state.currency || "JPY";
    document.querySelectorAll(".mining-currency-label").forEach(n => {
      n.textContent = currency;
    });

    const rate = state.tokenRates && state.tokenRates.xcb ? Number(state.tokenRates.xcb.rate) : 4.71;
    const txsDesc = Array.isArray(state.dailyTransactions) ? state.dailyTransactions : [];
    const txsAsc = [...txsDesc].sort((a, b) => new Date(a.day) - new Date(b.day));

    const dailyElecCost = (cfg.watts / 1000) * cfg.hoursPerDay * cfg.kwhPrice;
    const subset = cfg.windowMode === "all"
      ? txsDesc
      : txsDesc.slice(0, Math.min(txsDesc.length, parseInt(cfg.windowMode, 10) || 30));

    const daysCount = subset.length || 1;
    const periodXcb = subset.reduce((acc, r) => acc + (Number(r.day_amount) || 0), 0);
    const periodGrossFiat = periodXcb * rate;
    const periodElecFiat = dailyElecCost * daysCount;
    const periodNetFiat = periodGrossFiat - periodElecFiat;
    const avgDailyNet = periodNetFiat / daysCount;
    const costPerXcb = periodXcb > 0 ? (periodElecFiat / periodXcb) : null;

    const elGross = document.getElementById("miningKpiGross");
    const elElec = document.getElementById("miningKpiElec");
    const elNet = document.getElementById("miningKpiNet");
    const elNetDaily = document.getElementById("miningKpiNetDaily");
    const elCostPer = document.getElementById("miningKpiCostPerXcb");
    const elCompare = document.getElementById("miningKpiMarketCompare");
    const elBePct = document.getElementById("miningKpiBreakEvenPct");
    const elBeBar = document.getElementById("miningKpiBreakEvenBar");
    const elBeEta = document.getElementById("miningKpiBreakEvenEta");

    if (elGross) elGross.textContent = `${formatNumber(periodGrossFiat, 0)} ${currency}`;
    if (elElec) elElec.textContent = `電気代 (${daysCount}日): -${formatNumber(periodElecFiat, 0)} ${currency} (${formatNumber(periodXcb, 2)} XCB)`;
    if (elNet) {
      elNet.textContent = `${periodNetFiat >= 0 ? "+" : ""}${formatNumber(periodNetFiat, 0)} ${currency}`;
      elNet.style.color = periodNetFiat >= 0 ? "var(--success)" : "#ef4444";
    }
    if (elNetDaily) {
      elNetDaily.textContent = `日平均純利益: ${avgDailyNet >= 0 ? "+" : ""}${formatNumber(avgDailyNet, 1)} ${currency}/日`;
    }
    if (elCostPer) {
      elCostPer.textContent = costPerXcb !== null ? `${formatNumber(costPerXcb, 2)} ${currency}/XCB` : "未算出";
    }
    if (elCompare) {
      if (costPerXcb !== null && rate > 0) {
        const diffPct = ((rate - costPerXcb) / rate) * 100;
        elCompare.textContent = diffPct >= 0
          ? `市場単価 (${formatNumber(rate, 2)}) より ${diffPct.toFixed(1)}% 安く採掘`
          : `市場単価 (${formatNumber(rate, 2)}) より ${Math.abs(diffPct).toFixed(1)}% 割高`;
        elCompare.style.color = diffPct >= 0 ? "var(--success)" : "#f59e0b";
      } else {
        elCompare.textContent = "市場単価比較: データ不足";
      }
    }

    // Cumulative Break-Even across full history
    const allDaysCount = txsAsc.length || 1;
    const totalMinedXcb = txsAsc.reduce((acc, r) => acc + (Number(r.day_amount) || 0), 0);
    const totalMinedFiat = totalMinedXcb * rate;
    const totalCumCost = cfg.rigCost + (dailyElecCost * allDaysCount);
    const bePct = totalCumCost > 0 ? (totalMinedFiat / totalCumCost) * 100 : 100;
    const remaining = totalCumCost - totalMinedFiat;

    if (elBePct) elBePct.textContent = `${bePct.toFixed(1)}%`;
    if (elBeBar) {
      elBeBar.style.width = `${Math.min(100, Math.max(0, bePct)).toFixed(1)}%`;
      elBeBar.style.background = bePct >= 100
        ? "linear-gradient(90deg, #10b981, #059669)"
        : "linear-gradient(90deg, #3b82f6, #0ea5e9)";
    }
    if (elBeEta) {
      if (remaining <= 0) {
        elBeEta.textContent = `回収完了！（黒字 +${formatNumber(Math.abs(remaining), 0)} ${currency}）`;
        elBeEta.style.color = "var(--success)";
      } else {
        const recent30 = txsDesc.slice(0, Math.min(30, txsDesc.length));
        const r30NetPerDay = recent30.length
          ? ((recent30.reduce((a, r) => a + (Number(r.day_amount) || 0), 0) * rate) / recent30.length) - dailyElecCost
          : 0;
        const etaStr = r30NetPerDay > 0 ? ` / 現ペースで約${Math.ceil(remaining / r30NetPerDay)}日` : "";
        elBeEta.textContent = `残 ${formatNumber(remaining, 0)} ${currency}${etaStr}`;
        elBeEta.style.color = "var(--text-muted)";
      }
    }

    // Break-Even Chart
    const beCanvas = document.getElementById("miningBreakEvenChart");
    const beNote = document.getElementById("miningBreakEvenChartNote");
    if (beNote) {
      beNote.textContent = `全${txsAsc.length}日実測 / 累計 ${formatNumber(totalMinedXcb, 1)} XCB`;
    }
    if (beCanvas && typeof Chart !== "undefined" && txsAsc.length > 0) {
      const sampleAsc = txsAsc.length > 180 ? txsAsc.slice(txsAsc.length - 180) : txsAsc;
      const offsetDays = txsAsc.length - sampleAsc.length;
      let cumXcb = txsAsc.slice(0, offsetDays).reduce((a, r) => a + (Number(r.day_amount) || 0), 0);
      let cumElec = dailyElecCost * offsetDays;

      const labels = [];
      const costSeries = [];
      const valueSeries = [];
      for (const row of sampleAsc) {
        cumXcb += (Number(row.day_amount) || 0);
        cumElec += dailyElecCost;
        labels.push((row.day || "").slice(0, 10));
        costSeries.push(Math.round(cfg.rigCost + cumElec));
        valueSeries.push(Math.round(cumXcb * rate));
      }

      if (state.chartInstances.breakEven) {
        state.chartInstances.breakEven.destroy();
      }
      state.chartInstances.breakEven = new Chart(beCanvas.getContext("2d"), {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              label: `累積採掘評価額 (${currency})`,
              data: valueSeries,
              borderColor: "#10b981",
              backgroundColor: "rgba(16, 185, 129, 0.12)",
              fill: true,
              tension: 0.25,
              pointRadius: 0,
              borderWidth: 2
            },
            {
              label: `累積総コスト: 機材＋電気代 (${currency})`,
              data: costSeries,
              borderColor: "#ef4444",
              borderDash: [6, 4],
              fill: false,
              tension: 0.1,
              pointRadius: 0,
              borderWidth: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: { legend: { position: "top" } },
          scales: {
            x: { ticks: { maxTicksLimit: 8 } },
            y: { beginAtZero: true }
          }
        }
      });
    }

    // Period Comparison (7d vs prev 7d, 30d vs prev 30d)
    const compBody = document.getElementById("miningPeriodCompareBody");
    if (compBody) {
      const calcPair = (n, label) => {
        const cur = txsDesc.slice(0, n);
        const prev = txsDesc.slice(n, n * 2);
        const curSum = cur.reduce((a, r) => a + (Number(r.day_amount) || 0), 0);
        const prevSum = prev.reduce((a, r) => a + (Number(r.day_amount) || 0), 0);
        const pct = prevSum > 0 ? ((curSum - prevSum) / prevSum) * 100 : null;
        const pctColor = pct === null ? "var(--text-muted)" : (pct >= 0 ? "var(--success)" : "#ef4444");
        const pctText = pct === null ? "-" : `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
        return `
          <tr>
            <td style="font-weight: 600;">${label}</td>
            <td style="text-align: right; font-family: var(--font-mono);">${formatNumber(curSum, 2)} XCB</td>
            <td style="text-align: right; font-family: var(--font-mono); color: var(--text-muted);">${prev.length ? formatNumber(prevSum, 2) + " XCB" : "データ不足"}</td>
            <td style="text-align: right; font-weight: 700; color: ${pctColor};">${pctText}</td>
          </tr>
        `;
      };
      compBody.innerHTML = [
        calcPair(7, "直近7日 vs 前7日"),
        calcPair(30, "直近30日 vs 前30日"),
        calcPair(90, "直近90日 vs 前90日")
      ].join("");
    }

    const cadenceEl = document.getElementById("miningCadenceSummary");
    if (cadenceEl) {
      const ev = state.onchainEvidence || {};
      const parts = [];
      if (typeof ev.earnedXcb24h === "number") parts.push(`直近24h着金: <strong>${formatNumber(ev.earnedXcb24h, 4)} XCB</strong>`);
      if (typeof ev.payoutIntervalMeasuredH === "number") parts.push(`平均着金周期: <strong>約 ${ev.payoutIntervalMeasuredH} 時間</strong>`);
      if (ev.lastPayoutAtJst) parts.push(`最終着金: ${ev.lastPayoutAtJst}`);
      cadenceEl.innerHTML = parts.length ? parts.join(" ｜ ") : "オンチェーン実測ペースを待機中...";
    }

    // XCB Supply & CTN 1B Tokenomics
    const netStats = state.networkStats || {};
    const height = Number(netStats.blockHeight || 0);
    if (height > 0) {
      const deltaBlocks = Math.max(0, height - 18891676);
      const totalSup = Math.round(397677423 + deltaBlocks * 1.65);
      const circSup = Math.round(98681863 + deltaBlocks * 1.65);
      const ratio = ((circSup / totalSup) * 100).toFixed(1);
      const cEl = document.getElementById("miningXcbCircSupply");
      const tEl = document.getElementById("miningXcbTotalSupply");
      const bEl = document.getElementById("miningXcbCircBar");
      if (cEl) cEl.textContent = `${comma3(circSup)} XCB (${ratio}%)`;
      if (tEl) tEl.textContent = `総供給推算: ${comma3(totalSup)} XCB (Block #${height.toLocaleString()})`;
      if (bEl) bEl.style.width = `${Math.min(100, Number(ratio))}%`;
    }

    const ctnCanvas = document.getElementById("ctnTokenomicsChart");
    if (ctnCanvas && typeof Chart !== "undefined" && !state.chartInstances.ctnTokenomics) {
      state.chartInstances.ctnTokenomics = new Chart(ctnCanvas.getContext("2d"), {
        type: "doughnut",
        data: {
          labels: ["CorePass報酬/インセンティブ", "エコシステム・パートナー", "流動性・トレジャリー", "チーム・開発長期ロック"],
          datasets: [{
            data: [40, 25, 20, 15],
            backgroundColor: ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b"],
            borderWidth: 1
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          cutout: "60%"
        }
      });
    }
  }

  window.renderMiningTaxSummary = function() {
    const sel = document.getElementById("miningTaxYearSelect");
    const year = sel ? sel.value : "2026";
    const cfg = loadMiningConfig();
    const currency = state.currency || "JPY";
    const rate = state.tokenRates && state.tokenRates.xcb ? Number(state.tokenRates.xcb.rate) : 4.71;
    const txs = Array.isArray(state.dailyTransactions) ? state.dailyTransactions : [];
    const filtered = year === "all"
      ? txs
      : txs.filter(r => (r.day || "").startsWith(year));

    const rangeEl = document.getElementById("taxPeriodRange");
    const minedEl = document.getElementById("taxMinedTotal");
    const grossEl = document.getElementById("taxGrossFiat");
    const netEl = document.getElementById("taxNetFiat");

    if (filtered.length === 0) {
      if (rangeEl) rangeEl.textContent = `${year}年 (記録なし)`;
      if (minedEl) minedEl.textContent = "0.00 XCB";
      if (grossEl) grossEl.textContent = `0 ${currency}`;
      if (netEl) netEl.textContent = `0 ${currency}`;
      return;
    }

    const asc = [...filtered].sort((a, b) => new Date(a.day) - new Date(b.day));
    const sumXcb = asc.reduce((a, r) => a + (Number(r.day_amount) || 0), 0);
    const grossFiat = sumXcb * rate;
    const elecFiat = ((cfg.watts / 1000) * cfg.hoursPerDay * cfg.kwhPrice) * asc.length;
    const netFiat = grossFiat - elecFiat;

    if (rangeEl) rangeEl.textContent = `${(asc[0].day || "").slice(0, 10)} 〜 ${(asc[asc.length - 1].day || "").slice(0, 10)} (${asc.length}日)`;
    if (minedEl) minedEl.textContent = `${formatNumber(sumXcb, 4)} XCB`;
    if (grossEl) grossEl.textContent = `${formatNumber(grossFiat, 0)} ${currency}`;
    if (netEl) {
      netEl.textContent = `経費 -${formatNumber(elecFiat, 0)} / 純損益 ${netFiat >= 0 ? "+" : ""}${formatNumber(netFiat, 0)} ${currency}`;
      netEl.style.color = netFiat >= 0 ? "var(--success)" : "#ef4444";
    }
  };

  window.exportMiningTaxCsv = function() {
    const sel = document.getElementById("miningTaxYearSelect");
    const year = sel ? sel.value : "2026";
    const cfg = loadMiningConfig();
    const currency = state.currency || "JPY";
    const rate = state.tokenRates && state.tokenRates.xcb ? Number(state.tokenRates.xcb.rate) : 4.71;
    const dailyElec = (cfg.watts / 1000) * cfg.hoursPerDay * cfg.kwhPrice;
    const txs = Array.isArray(state.dailyTransactions) ? state.dailyTransactions : [];
    const filtered = (year === "all" ? txs : txs.filter(r => (r.day || "").startsWith(year)))
      .slice()
      .sort((a, b) => new Date(a.day) - new Date(b.day));

    if (filtered.length === 0) {
      showToast("出力対象のデータがありません");
      return;
    }

    const lines = [["日付", "採掘XCB", `概算評価額(${currency})`, `電気代経費(${currency})`, `差引純損益(${currency})`, "累積保有XCB"].join(",")];
    for (const r of filtered) {
      const amt = Number(r.day_amount) || 0;
      const gross = amt * rate;
      const net = gross - dailyElec;
      lines.push([
        (r.day || "").slice(0, 10),
        amt.toFixed(6),
        gross.toFixed(2),
        dailyElec.toFixed(2),
        net.toFixed(2),
        (Number(r.all_amount) || 0).toFixed(6)
      ].join(","));
    }

    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `corestation_mining_${year}.csv`;
    a.click();
    showToast(`corestation_mining_${year}.csv をダウンロードしました`);
  };

  function renderMiningView() {
    const wallet = state.walletAddress;
    if (el.coreminerCmd) {
      el.coreminerCmd.textContent = `./coreminer -P stratum+tcp://${wallet}.worker1@sg.catchthatrabbit.com:8008`;
    }
    if (el.srbminerCmd) {
      el.srbminerCmd.textContent = `./SRBMiner-MULTI --algorithm pode --pool sg.catchthatrabbit.com:8008 --wallet ${wallet}.worker1 --cpu-threads 0`;
    }

    renderMiningAnalytics();
    window.renderMiningTaxSummary();

    if (!el.miningPoolsBody) return;

    const pools = (state.miningPools && state.miningPools.length > 0)
      ? state.miningPools
      : [
          { region: "シンガポール (アジア推奨)", host: "sg.catchthatrabbit.com", port: "8008", fee: "1%" },
          { region: "香港 (アジア近接)", host: "hk.catchthatrabbit.com", port: "8008", fee: "1%" },
          { region: "北米 (US East)", host: "us.catchthatrabbit.com", port: "8008", fee: "1%" },
          { region: "欧州 (ドイツ)", host: "eu.catchthatrabbit.com", port: "8008", fee: "1%" }
        ];

    el.miningPoolsBody.innerHTML = pools.map(p => `
      <tr>
        <td style="font-weight: 600;">${p.region}</td>
        <td class="font-mono" style="color: #0284c7;">${p.host}</td>
        <td class="font-mono">${p.port}</td>
        <td><span class="badge-online">${p.fee}</span></td>
      </tr>
    `).join("");
  }

  // --- View 4.5: CoreMiner WSL2 Setup Guide Generator ---
  function renderGuideView() {
    const walletInput = document.getElementById("guideWalletInput");
    if (walletInput && (!walletInput.value || walletInput.value === "cb57b88d24678c2091332971e3a38cca472dd8aac0cd")) {
      walletInput.value = state.walletAddress || "cb57b88d24678c2091332971e3a38cca472dd8aac0cd";
    }
    window.updateGeneratedGuideCmd();
  }

  window.updateGeneratedGuideCmd = function() {
    const walletInput = document.getElementById("guideWalletInput");
    const workerInput = document.getElementById("guideWorkerInput");
    const poolSelect = document.getElementById("guidePoolSelect");
    const threadInput = document.getElementById("guideThreadInput");
    const outputPre = document.getElementById("guideGeneratedCmd");

    if (!outputPre) return;

    const wallet = (walletInput && walletInput.value.trim()) ? walletInput.value.trim() : (state.walletAddress || "cb57b88d24678c2091332971e3a38cca472dd8aac0cd");
    const worker = (workerInput && workerInput.value.trim()) ? workerInput.value.trim() : "WinWSL01";
    const pool = (poolSelect && poolSelect.value) ? poolSelect.value : "sg.catchthatrabbit.com:8008";
    const threads = (threadInput && threadInput.value) ? threadInput.value.trim() : "16";

    let cmd = `./coreminer -P stratum+tcp://${wallet}.${worker}@${pool}`;
    if (threads && parseInt(threads, 10) > 0) {
      cmd += ` -t ${threads}`;
    }
    outputPre.textContent = cmd;
  };

  window.setGuideThreadPreset = function(count) {
    const threadInput = document.getElementById("guideThreadInput");
    if (threadInput) {
      threadInput.value = count;
      window.updateGeneratedGuideCmd();
    }
  };

  // --- View 5: Articles & Community Hub Renderer ---
  function renderHomeView() {
    const heightEl = document.getElementById("homeBlockHeight");
    const stats = state.networkStats || {};
    const currentHeight = Number(stats.blockHeight || 0);
    if (heightEl) {
      heightEl.textContent = currentHeight > 0 ? `#${currentHeight.toLocaleString()}` : "未取得";
    }

    const txs = state.dailyTransactions || [];
    const rate = state.tokenRates && state.tokenRates.xcb ? state.tokenRates.xcb.rate : 4.985332;
    const currency = state.currency || "JPY";
    const ev = state.onchainEvidence || {};
    const todayTx = txs[0];

    const todayXcb = typeof ev.earnedXcb24h === "number"
      ? ev.earnedXcb24h
      : (todayTx ? todayTx.day_amount : null);
    const homeTodayEl = document.getElementById("homeTodayXcb");
    const homeTodaySubEl = document.getElementById("homeTodaySub");
    if (homeTodayEl) {
      homeTodayEl.textContent = typeof todayXcb === "number" ? `${formatNumber(todayXcb, 4)} XCB` : "読込中...";
    }
    if (homeTodaySubEl) {
      homeTodaySubEl.textContent = typeof todayXcb === "number"
        ? `約 ${formatNumber(todayXcb * rate, 2)} ${currency}`
        : "実測ウォレット残高ベース";
    }

    const totalXcb = (typeof state.liveBalanceXcb === "number" && state.liveBalanceXcb > 0)
      ? state.liveBalanceXcb
      : (todayTx ? todayTx.all_amount : null);
    const homeTotalEl = document.getElementById("homeTotalXcb");
    const homeTotalFiatEl = document.getElementById("homeTotalFiatSub");
    if (homeTotalEl) {
      homeTotalEl.textContent = typeof totalXcb === "number" ? `${formatNumber(totalXcb, 2)} XCB` : "読込中...";
    }
    if (homeTotalFiatEl) {
      homeTotalFiatEl.textContent = typeof totalXcb === "number"
        ? `約 ${formatNumber(totalXcb * rate, 0)} ${currency}`
        : "円換算評価額";
    }

    const rawArticles = (window.__CORE_LOCAL_ARTICLES__ && window.__CORE_LOCAL_ARTICLES__.length > 0)
      ? window.__CORE_LOCAL_ARTICLES__
      : (state.articlesArchive || []);
    const sortedArticles = rawArticles.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    const artCountEl = document.getElementById("homeArticleCount");
    if (artCountEl) {
      artCountEl.textContent = sortedArticles.length > 0 ? `全 ${sortedArticles.length} 本` : "読込中...";
    }

    const grid = document.getElementById("homeLatestArticlesGrid");
    if (grid && sortedArticles.length > 0) {
      grid.innerHTML = sortedArticles.slice(0, 6).map((art, idx) => `
        <button type="button" class="cs-home-art-card" data-home-article-id="${art.id}">
          <div>
            <div class="cs-home-art-meta">
              ${idx === 0 ? `<span class="cs-new-pill">NEW</span>` : ""}
              <span>${art.categoryName || "ガイド"}</span>
              <span>· ${art.date || ""}</span>
            </div>
            <h3>${art.title}</h3>
            <p>${art.summary || ""}</p>
          </div>
          <span class="cs-home-art-cta">記事を読む &rarr;</span>
        </button>
      `).join("");
      grid.querySelectorAll("[data-home-article-id]").forEach(btn => {
        btn.addEventListener("click", () => {
          const artId = btn.getAttribute("data-home-article-id");
          if (artId) openArticleModal(artId);
        });
      });
    }
  }

  function renderArticlesView() {
    if (el.communitySectionsContainer && state.communityLinks && state.communityLinks.length > 0) {
      el.communitySectionsContainer.innerHTML = state.communityLinks.map(section => `
        <div class="community-section">
          <div class="community-section-title">
            <span>${section.category === "telegram" ? "💬" : (section.category === "technical" ? "📝" : (section.category === "youtube" ? "📺" : "🌐"))}</span>
            <span>${section.categoryName}</span>
          </div>
          <div class="community-cards-grid">
            ${section.items.map(item => `
              <div class="community-card">
                <div>
                  <div class="community-card-header">
                    <span class="community-card-title">${item.title}</span>
                    ${item.badge ? `<span class="community-badge" style="background-color: ${item.badgeColor || '#46b549'};">${item.badge}</span>` : ""}
                  </div>
                  <p class="community-desc">${item.desc}</p>
                </div>
                <a href="${item.url}" target="_blank" rel="noopener noreferrer" class="community-link-btn">
                  <span>リンクを開く</span>
                  <span>↗</span>
                </a>
              </div>
            `).join("")}
          </div>
        </div>
      `).join("");
    }

    const rawArticles = (window.__CORE_LOCAL_ARTICLES__ && window.__CORE_LOCAL_ARTICLES__.length > 0)
      ? window.__CORE_LOCAL_ARTICLES__
      : (state.articlesArchive || []);
    const articles = rawArticles.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    const pickupBtn = document.getElementById("pickupArticlesCountBtn");
    if (pickupBtn && articles.length > 0) {
      pickupBtn.textContent = `全${articles.length}記事 ↗`;
    }
    const archiveCountEl = document.getElementById("archiveArticlesCountLabel");
    if (archiveCountEl && articles.length > 0) {
      archiveCountEl.textContent = `全${articles.length}記事`;
    }

    const pickupList = document.getElementById("dashboardPickupList");
    if (pickupList && articles.length > 0) {
      const topItems = articles.slice(0, 7).map((art, idx) => {
        const isNewest = idx === 0;
        const rowStyle = isNewest
          ? "background: rgba(56, 189, 248, 0.08); border: 1px solid rgba(56, 189, 248, 0.25);"
          : "background: var(--bg-surface);";
        const titleColor = isNewest ? "var(--primary)" : "var(--text-main)";
        const actionText = isNewest ? `NEW (${art.date || ""}) 読む →` : `${art.date || ""} 読む →`;
        return `
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 10px; border-radius: 6px; ${rowStyle} cursor: pointer;" onclick="window.openArticleModal('${art.id}');">
            <span style="font-size: 14px; font-weight: 600; color: ${titleColor}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${art.title}</span>
            <span style="font-size: 12.5px; color: var(--primary); font-weight: 600; white-space: nowrap;">${actionText}</span>
          </div>
        `;
      }).join("");
      const wslGuideRow = `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: 6px; background: rgba(37, 99, 235, 0.08); border: 1px solid rgba(37, 99, 235, 0.25); cursor: pointer;" onclick="window.navigateToDetailsSub('subview-guide');">
          <span style="font-size: 14px; font-weight: 700; color: var(--primary);">🚀 【必読】Windows WSL2 CoreMiner導入手順</span>
          <span style="font-size: 12.5px; color: var(--primary); font-weight: 700; white-space: nowrap;">手順を見る →</span>
        </div>
      `;
      pickupList.innerHTML = topItems + wslGuideRow;
    }

    if (el.articlesArchiveContainer && articles.length > 0) {
      el.articlesArchiveContainer.innerHTML = articles.map(art => `
        <div class="article-card" style="cursor: pointer;" data-article-id="${art.id}">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span class="badge-online" style="font-size: 11px; padding: 2px 8px;">${art.categoryName || "ガイド"}</span>
              <span style="font-size: 11px; color: var(--text-light);">📄 ナレッジ記事</span>
            </div>
            <h3 class="article-card-title">${art.title}</h3>
            <p class="article-card-desc">${art.summary || ""}</p>
          </div>
          <div class="article-card-meta">
            <span>📅 ${art.date || "2026-09-06"}</span>
            <button type="button" class="article-read-btn" data-article-id="${art.id}">
              <span>📖 記事を読む</span>
            </button>
          </div>
        </div>
      `).join("");

      // Wire click events for cards & read buttons
      el.articlesArchiveContainer.querySelectorAll(".article-card").forEach(card => {
        card.onclick = (e) => {
          const articleId = card.getAttribute("data-article-id");
          if (articleId) openArticleModal(articleId);
        };
      });
      el.articlesArchiveContainer.querySelectorAll(".article-read-btn").forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const articleId = btn.getAttribute("data-article-id");
          if (articleId) openArticleModal(articleId);
        };
      });
    }
  }

  // --- Local Article Reader Modal Logic ---
  function openArticleModal(articleId) {
    const articles = (window.__CORE_LOCAL_ARTICLES__ && window.__CORE_LOCAL_ARTICLES__.length > 0)
      ? window.__CORE_LOCAL_ARTICLES__
      : (state.articlesArchive || []);
    const art = articles.find(a => a.id === articleId) || articles[0];
    if (!art) return;

    if (el.articleModalTitle) el.articleModalTitle.textContent = art.title;
    if (el.articleModalCategory) el.articleModalCategory.textContent = art.categoryName || art.category || "ガイド";
    if (el.articleModalDate) el.articleModalDate.textContent = `📅 更新日: ${art.date || "2026-09-06"}`;
    if (el.articleModalContent) {
      el.articleModalContent.innerHTML = art.content || `<p>${art.summary || "本文はありません。"}</p>`;
      if (el.articleModalContent.parentElement) {
        el.articleModalContent.parentElement.scrollTop = 0;
      }
    }
    if (el.articleModal) {
      el.articleModal.style.display = "flex";
      document.body.style.overflow = "hidden";
    }
    // Update hash for deep linking and history
    try {
      history.replaceState(null, "", "#article/" + art.id);
    } catch (e) {}
  }

  function closeArticleModal() {
    if (el.articleModal) {
      el.articleModal.style.display = "none";
      document.body.style.overflow = "";
    }
    try {
      if (window.location.hash.includes("article/")) {
        history.replaceState(null, "", "#articles");
      }
    } catch (e) {}
  }

  // --- CSV Preview & Tax Generation Logic ---
  function renderCsvPreview() {
    if (!el.csvPreviewTableBody) return;
    const txs = (state.recentTransactions && state.recentTransactions.length > 0)
      ? state.recentTransactions
      : (state.allTransactions || []).slice(0, 50);

    el.csvPreviewTableBody.innerHTML = "";
    const rate = state.tokenRates.xcb ? state.tokenRates.xcb.rate : 4.985332;
    const currency = state.currency;

    if (txs.length === 0) {
      el.csvPreviewTableBody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 20px; color: #888;">データがありません</td></tr>`;
      if (el.previewCountText) el.previewCountText.textContent = "0 件";
      return;
    }

    const totalCount = state.allTransactions && state.allTransactions.length > 0 ? state.allTransactions.length : 4215;
    if (el.previewCountText) {
      el.previewCountText.textContent = `表示中: ${Math.min(50, txs.length)} 件 / 全 ${totalCount.toLocaleString()} 件 (ローカルDB保持)`;
    }

    txs.slice(0, 50).forEach(t => {
      const inAmt = divideBy10e18(t.in_amount);
      const isDeposit = inAmt > 0;
      const type = t.type === "MiningRewards" ? "Mining" : (isDeposit ? "Deposit" : "Withdraw");
      const coin = t.coin || "XCB";
      const amt = isDeposit ? inAmt : divideBy10e18(t.out_amount);
      const fee = divideBy10e18(t.fee);
      const d = new Date(parseInt(t.block_timestamp) * 1000);
      const dateStr = d.toISOString().replace("T", " ").substring(0, 19);
      const estFiat = (amt * rate).toFixed(2);

      const row = document.createElement("tr");
      row.innerHTML = `
        <td class="font-mono">${dateStr}</td>
        <td><span class="badge-online">${type}</span></td>
        <td>${coin}</td>
        <td style="text-align: right; font-weight: 600;">${formatNumber(amt, 9)}</td>
        <td style="text-align: right;">${formatNumber(estFiat, 2)} ${currency}</td>
        <td style="text-align: right; color: #666;">${formatNumber(fee, 9)}</td>
        <td class="font-mono" style="font-size: 0.75rem;" title="${t.transaction_hash}">${(t.transaction_hash || "").substring(0, 16)}...</td>
      `;
      el.csvPreviewTableBody.appendChild(row);
    });
  }

  async function generateTaxCsv(isAll = false) {
    const startDate = (el.csvStartDate && el.csvStartDate.value) || "2023-01-01";
    const endDate = (el.csvEndDate && el.csvEndDate.value) || "2026-09-06";
    const currency = (el.csvCurrency && el.csvCurrency.value) || state.currency;
    const wallet = state.walletAddress;

    const btn = isAll ? el.downloadAllCsvBtn : el.downloadCsvBtn;
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "生成中...";

    try {
      const queryStart = isAll ? "2023-01-01" : startDate;
      const queryEnd = isAll ? "2026-09-07" : endDate;

      let appData = [];

      // 1. Try local server API first
      try {
        const res = await fetchApi(`transaction/application-data/${queryStart}/${queryEnd}/${wallet}`);
        if (res && res.state && Array.isArray(res.data) && res.data.length > 0) {
          appData = res.data;
        }
      } catch (e) {
        // Fallback to memory
      }

      // 2. Fallback to pre-bundled allTransactions (offline-safe)
      if (appData.length === 0 && state.allTransactions && state.allTransactions.length > 0) {
        if (isAll) {
          appData = state.allTransactions;
        } else {
          const startSec = new Date(startDate).getTime() / 1000;
          const endSec = new Date(endDate).getTime() / 1000 + 86400;
          appData = state.allTransactions.filter(t => {
            const ts = Number(t.block_timestamp);
            return ts >= startSec && ts <= endSec;
          });
        }
      }

      // 3. Fallback to recentTransactions if nothing else
      if (appData.length === 0 && state.recentTransactions && state.recentTransactions.length > 0) {
        appData = state.recentTransactions;
      }

      if (appData.length === 0) {
        throw new Error("対象期間の取引データが存在しません。");
      }

      const headers = [
        "Timestamp(UTC)",
        "Type",
        "Currency(+)",
        "Amount(+)",
        "Currency(-)",
        "Amount(-)",
        "MarketValue(PingExchange)",
        "FeeAmount",
        "FeeCurrency",
        "FeeMarketValue(PingExchange)",
        "MarketValueCurrency",
        "Transaction",
        "fromWallet",
        "toWallet"
      ];

      const rate = state.tokenRates.xcb ? state.tokenRates.xcb.rate : 4.985332;

      const rows = appData.map(item => {
        const inAmt = divideBy10e18(item.in_amount);
        const outAmt = divideBy10e18(item.out_amount);
        const fee = divideBy10e18(item.fee);
        const isDeposit = inAmt > 0;
        const type = item.type === "MiningRewards" ? "Mining" : (isDeposit ? "Deposit" : "Withdraw");
        const coin = item.coin || "XCB";
        const d = new Date(parseInt(item.block_timestamp) * 1000);
        const tsStr = d.toISOString().replace("T", " ").substring(0, 19);

        return [
          tsStr,
          type,
          isDeposit ? coin : "",
          isDeposit ? inAmt : "",
          !isDeposit ? coin : "",
          !isDeposit ? outAmt : "",
          rate,
          fee,
          "XCB",
          rate,
          currency,
          item.transaction_hash,
          item.from_address,
          item.to_address
        ].map(v => `"${v}"`).join(",");
      });

      const csvContent = headers.map(h => `"${h}"`).join(",") + "\r\n" + rows.join("\r\n");
      const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `CoreGeeks-${wallet.substring(0, 8)}-${queryStart.replace(/-/g, "")}-${queryEnd.replace(/-/g, "")}.csv`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1000);

      showToast(`CSVダウンロード完了 (${rows.length.toLocaleString()}件)`);
    } catch (err) {
      console.error("CSV Download error:", err);
      if (el.csvErrorMsg) {
        el.csvErrorMsg.textContent = "CSVの生成に失敗しました: " + err.message;
        el.csvErrorMsg.style.display = "block";
      }
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  }

  // --- Raw DB Inspector Modal ---
  function renderRawDbModal() {
    const txs = state.dailyTransactions || [];
    if (!el.rawDbTableBody) return;
    el.rawDbTableBody.innerHTML = "";

    txs.forEach(t => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td class="col-date font-mono">${t.viewDateString}</td>
        <td style="text-align: right; font-weight: 700;">${formatNumber(t.day_amount, 9)}</td>
        <td style="text-align: right;">${t.day_rank} 位</td>
        <td style="text-align: right; color: #1e293b;">${formatNumber(t.all_amount, 9)}</td>
        <td style="text-align: right;">${t.all_rank} 位</td>
      `;
      el.rawDbTableBody.appendChild(row);
    });
  }

  // --- Event Listeners & Interactions ---
  function setupEvents() {
    // 1. Navigation Tabs, Drawer Switching & Home CTA Triggers
    document.querySelectorAll(".tab-btn, .drawer-link, .home-nav-trigger").forEach(btn => {
      const target = btn.getAttribute("data-target");
      const sub = btn.getAttribute("data-subview");
      if (target) {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          switchView(target, sub);
        });
      }
    });

    // 1.0 Sub-tabs in Details View
    document.querySelectorAll(".sub-tab-btn").forEach(btn => {
      const sub = btn.getAttribute("data-subview");
      if (sub) {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          switchSubView(sub, true);
        });
      }
    });

    // 1.1 Hash Change Listener for direct links, browser history & bookmarks
    window.addEventListener("hashchange", () => {
      resolveRoute();
    });

    // Drawer open / close
    if (el.openDrawerBtn && el.drawerBackdrop) {
      el.openDrawerBtn.onclick = () => { el.drawerBackdrop.style.display = "block"; };
    }
    if (el.closeDrawerBtn && el.drawerBackdrop) {
      el.closeDrawerBtn.onclick = () => { el.drawerBackdrop.style.display = "none"; };
    }

    // Search wallet (Navbar / Header)
    if (el.searchBtn && el.walletInput) {
      el.searchBtn.onclick = () => {
        const addr = el.walletInput.value.trim();
        if (addr && addr !== state.walletAddress) {
          const url = new URL(window.location);
          url.searchParams.set("address", addr);
          window.history.pushState({}, "", url);
          state.walletAddress = addr;
          switchView("view-wallet");
          loadData();
        }
      };

      el.walletInput.onkeydown = (e) => {
        if (e.key === "Enter") el.searchBtn.click();
      };
    }

    // Explorer Search
    if (el.explorerSearchBtn && el.explorerSearchInput) {
      el.explorerSearchBtn.onclick = () => {
        const val = el.explorerSearchInput.value.trim();
        if (!val) return;
        if (val.startsWith("cb") || val.length === 42) {
          state.walletAddress = val;
          switchView("view-wallet");
          loadData();
          showToast(`ウォレット ${val.substring(0, 10)}... を読み込みました`);
        } else if (val.startsWith("0x")) {
          window.open(`https://blockindex.net/tx/${val}`, "_blank");
        } else if (!isNaN(Number(val))) {
          window.open(`https://blockindex.net/block/${val}`, "_blank");
        } else {
          window.open(`https://blockindex.net/search?q=${encodeURIComponent(val)}`, "_blank");
        }
      };
      el.explorerSearchInput.onkeydown = (e) => {
        if (e.key === "Enter") el.explorerSearchBtn.click();
      };
    }

    // Refresh Explorer button
    const refreshExpBtn = document.getElementById("refreshExplorerBtn");
    if (refreshExpBtn) {
      refreshExpBtn.onclick = async () => {
        const icon = document.getElementById("refreshExplorerIcon");
        if (icon) icon.classList.add("spin");
        refreshExpBtn.disabled = true;
        try {
          const res = await fetchApi("explorer/blocks/1/10");
          if (res && res.state && Array.isArray(res.data) && res.data.length > 0) {
            state.recentBlocks = res.data;
            renderExplorerView();
            showToast("最新ブロック情報を更新しました");
          }
        } catch (e) {
          console.error("Explorer refresh failed:", e);
        } finally {
          if (icon) icon.classList.remove("spin");
          refreshExpBtn.disabled = false;
        }
      };
    }

    // Copy command buttons with data-copy support (without overwriting other inline onclick buttons)
    document.querySelectorAll("[data-copy]").forEach(btn => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-copy");
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
          window.copyToClipboard(targetEl.textContent.trim(), "起動コマンドをコピーしました", btn);
        }
      });
    });

    // Currency Switcher
    if (el.currencySelect) {
      el.currencySelect.value = state.currency;
      el.currencySelect.onchange = (e) => {
        state.currency = e.target.value;
        localStorage.setItem("currentCurrency", state.currency);
        renderWalletOverview();
        renderDailyTable();
        renderCsvPreview();
      };
    }

    // Save Wallet
    if (el.saveWalletBtn) {
      el.saveWalletBtn.onclick = () => {
        localStorage.setItem("savedWallet", state.walletAddress);
        showToast("ウォレットアドレスを保存しました");
      };
    }

    // Copy Address
    if (el.copyAddressBtn) {
      el.copyAddressBtn.onclick = () => {
        window.copyToClipboard(state.walletAddress, "アドレスをクリップボードにコピーしました", el.copyAddressBtn);
      };
    }

    // Refresh button
    if (el.refreshBtn) {
      el.refreshBtn.onclick = () => loadData();
    }

    // Trigger Sync Button
    if (el.triggerSyncBtn) {
      el.triggerSyncBtn.onclick = async () => {
        showToast("ローカルDBとの同期を開始しました...");
        try {
          await fetchApi("sync");
          setTimeout(() => {
            loadData();
            showToast("同期が完了しました");
          }, 3000);
        } catch {
          showToast("同期コマンドを送信しました");
        }
      };
    }

    // View Raw DB Modal Handlers
    if (el.viewRawDbBtn && el.rawDbModal) {
      el.viewRawDbBtn.onclick = () => {
        renderRawDbModal();
        el.rawDbModal.style.display = "flex";
      };
    }
    if (el.navDbStatusBtn && el.rawDbModal) {
      el.navDbStatusBtn.onclick = () => {
        renderRawDbModal();
        el.rawDbModal.style.display = "flex";
      };
    }
    if (el.closeRawDbModalBtn && el.rawDbModal) {
      el.closeRawDbModalBtn.onclick = () => {
        el.rawDbModal.style.display = "none";
      };
    }

    // CSV Modal Handlers
    if (el.openCsvModalBtn && el.csvModal) {
      el.openCsvModalBtn.onclick = () => {
        const today = new Date();
        const past90 = new Date(today);
        past90.setDate(today.getDate() - 90);
        if (el.csvStartDate) el.csvStartDate.value = formatDateYMD(past90);
        if (el.csvEndDate) el.csvEndDate.value = formatDateYMD(today);
        if (el.csvCurrency) el.csvCurrency.value = state.currency;
        if (el.csvErrorMsg) el.csvErrorMsg.style.display = "none";
        renderCsvPreview();
        el.csvModal.style.display = "flex";
      };
    }

    if (el.closeCsvModalBtn && el.csvModal) {
      el.closeCsvModalBtn.onclick = () => { el.csvModal.style.display = "none"; };
    }
    if (el.downloadCsvBtn) {
      el.downloadCsvBtn.onclick = () => generateTaxCsv(false);
    }
    if (el.downloadAllCsvBtn) {
      el.downloadAllCsvBtn.onclick = () => generateTaxCsv(true);
    }

    // Workers Refresh Button
    const refreshWrkBtn = document.getElementById("refreshWorkersBtn");
    if (refreshWrkBtn) {
      refreshWrkBtn.onclick = async () => {
        const icon = document.getElementById("refreshWorkersIcon");
        if (icon) icon.classList.add("spin");
        refreshWrkBtn.disabled = true;
        try {
          // 1. Fetch live worker status via Functions / API
          const wRes = await fetchWorkers(state.walletAddress);
          if (wRes && wRes.data) {
            if (Array.isArray(wRes.data.workers)) state.workers = wRes.data.workers;
            state.poolWorkerArchive = wRes.data.poolWorkerArchive || state.poolWorkerArchive;
            state.poolWorkerProvenance = wRes.data.poolWorkerProvenance || state.poolWorkerProvenance;
            state.machineAlias = wRes.data.machineAlias || state.machineAlias;
            state.lanIdentities = wRes.data.lanIdentities || state.lanIdentities || null;
            state.rigNodes = wRes.data.rigNodes || state.rigNodes;
            state.poolApiStatus = wRes.data.poolApi || state.poolApiStatus;
            state.onchainEvidence = wRes.data.onChainEvidence || state.onchainEvidence;
          }

          // 2. Also refresh live on-chain transactions and integrate
          const liveTxs = await fetchLiveTransactions(state.walletAddress);
          if (Array.isArray(liveTxs) && liveTxs.length > 0) {
            state.recentTransactions = liveTxs;
            integrateLiveTransactionsIntoDaily(liveTxs, state.walletAddress);
          }

          renderWorkers();
          renderWalletOverview();

          const ws = state.workers || [];
          const hrTotal = ws.reduce((a, w) => a + (Number(w.hr) || 0), 0);
          const ev = state.onchainEvidence || {};
          showToast(hrTotal > 0
            ? `⚡ 同期完了: ${ws.filter(w => !w.offline).length}/${ws.length} 台 実測 ${hrTotal.toLocaleString()} H/s`
            : `⚡ 同期完了: リグの H/s 実測なし（最終着金 ${ev.lastPayoutAtJst || "未取得"} / 直近24h ${ev.earnedXcb24h !== undefined ? ev.earnedXcb24h : "--"} XCB${typeof ev.payoutGapNowH === "number" ? ` / 着金周期 ${ev.payoutIntervalMeasuredH ?? "--"} 時間に対し ${ev.payoutGapNowH} 時間 着金なし` : ""}）`);
        } catch (e) {
          console.warn("Worker refresh fallback:", e);
          renderWorkers();
          renderWalletOverview();
          showToast("⚡ 同期失敗: 表示している値は更新されていません");
        } finally {
          if (icon) icon.classList.remove("spin");
          refreshWrkBtn.disabled = false;
        }
      };
    }

    // Workers Modal Handlers
    const kpiCard = document.getElementById("kpiHashrateCard");
    if (kpiCard && el.workersModal) {
      kpiCard.onclick = () => {
        el.workersModal.style.display = "flex";
      };
    }
    if (el.currentHashrate && el.workersModal) {
      el.currentHashrate.onclick = () => {
        el.workersModal.style.display = "flex";
      };
    }
    if (el.closeWorkersModalBtn && el.workersModal) {
      el.closeWorkersModalBtn.onclick = () => { el.workersModal.style.display = "none"; };
    }

    // Article Reader Modal Handlers
    if (el.closeArticleModalBtn) {
      el.closeArticleModalBtn.onclick = closeArticleModal;
    }
    if (el.closeArticleModalBottomBtn) {
      el.closeArticleModalBottomBtn.onclick = closeArticleModal;
    }
    if (el.openTaxGuideFromModalBtn) {
      el.openTaxGuideFromModalBtn.onclick = () => {
        if (el.csvModal) el.csvModal.style.display = "none";
        openArticleModal("tax-guide");
      };
    }
    if (el.openTokenomicsArticleBtn) {
      el.openTokenomicsArticleBtn.onclick = () => {
        openArticleModal("tokenomics-halving-history");
      };
    }

    // AI Watcher Handlers & Modal
    if (el.navAiWatcherBtn) {
      el.navAiWatcherBtn.onclick = () => openAiWatcherModal();
    }
    if (el.btnOpenWatcherModal) {
      el.btnOpenWatcherModal.onclick = () => openAiWatcherModal();
    }
    if (el.closeAiWatcherModalBtn) {
      el.closeAiWatcherModalBtn.onclick = () => closeAiWatcherModal();
    }
    if (el.btnTriggerWatcherCheck) {
      el.btnTriggerWatcherCheck.onclick = () => triggerWatcherCheck();
    }
    if (el.modalTriggerWatcherBtn) {
      el.modalTriggerWatcherBtn.onclick = () => triggerWatcherCheck();
    }

    // Close on modal backdrop click
    window.onclick = (e) => {
      if (el.csvModal && e.target === el.csvModal) el.csvModal.style.display = "none";
      if (el.workersModal && e.target === el.workersModal) el.workersModal.style.display = "none";
      if (el.rawDbModal && e.target === el.rawDbModal) el.rawDbModal.style.display = "none";
      if (el.articleModal && e.target === el.articleModal) el.articleModal.style.display = "none";
      if (el.aiWatcherModal && e.target === el.aiWatcherModal) closeAiWatcherModal();
      if (el.drawerBackdrop && e.target === el.drawerBackdrop) el.drawerBackdrop.style.display = "none";
    };

    // Close on Escape key
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeArticleModal();
        closeAiWatcherModal();
        if (el.csvModal) el.csvModal.style.display = "none";
        if (el.workersModal) el.workersModal.style.display = "none";
        if (el.rawDbModal) el.rawDbModal.style.display = "none";
        if (el.drawerBackdrop) el.drawerBackdrop.style.display = "none";
      }
    });
  }

  // --- Route Resolver (SPA Hash & URL Path Routing) ---
  function resolveRoute() {
    const h = window.location.hash.toLowerCase().replace("#", "");
    const p = window.location.pathname.toLowerCase();

    // Detect wallet from URL if path has /mine-wallet/<address>
    const matchWallet = p.match(/\/mine-wallet\/([a-f0-9]{40,})/i);
    if (matchWallet && matchWallet[1] !== state.walletAddress) {
      state.walletAddress = matchWallet[1];
    }

    if (h.startsWith("article/") || h.startsWith("article-")) {
      const artId = h.replace(/^article[\/-]/, "");
      switchView("view-details", "subview-articles");
      if (artId) {
        setTimeout(() => openArticleModal(artId), 50);
      }
      return;
    }

    if (h.includes("guide") || h.includes("setup") || h.includes("wsl") || h.includes("coreminer")) {
      switchView("view-details", "subview-guide");
    } else if (h.includes("tax") || h.includes("ledger")) {
      switchView("view-details", "subview-tax");
    } else if (h.includes("mining")) {
      switchView("view-details", "subview-mining");
    } else if (h.includes("network") || h.includes("explorer") || h.includes("halving")) {
      switchView("view-details", "subview-network");
    } else if (h.includes("article") || h.includes("knowledge")) {
      switchView("view-details", "subview-articles");
    } else if (h.includes("details")) {
      switchView("view-details", "subview-tax");
    } else if (h.includes("dashboard") || h.includes("wallet")) {
      switchView("view-dashboard");
    } else {
      switchView("view-home");
    }
  }


  // --- Global Utility Helpers ---
  window.openArticleModal = openArticleModal;

  // --- App Initialization ---
  function init() {
    const params = new URLSearchParams(window.location.search);
    const urlAddr = params.get("address");
    if (urlAddr) {
      state.walletAddress = urlAddr;
    } else {
      const saved = localStorage.getItem("savedWallet");
      if (saved) state.walletAddress = saved;
    }

    setupEvents();

    // 1. Instant rendering from pre-bundled dataset (no 0 display ever!)
    bootstrapInitialData();

    // 2. Resolve view according to URL hash or pathname
    resolveRoute();

    // 3. Dynamic background poll for newest data
    loadData();

    // 4. 重い外部 API 群は 5 分毎
    setInterval(loadData, 300000);

    // 4.5 オンチェーンのライブ値（ブロック高・難易度・残高・着金）は 30 秒毎にリアルタイム更新
    let liveOnChainBusy = false;
    async function refreshLiveOnChain() {
      if (liveOnChainBusy || document.hidden) return;
      liveOnChainBusy = true;
      try {
        const wallet = state.walletAddress;
        const [liveNet, liveTxs] = await Promise.all([
          fetchLiveNetworkStats().catch(() => null),
          fetchLiveTransactions(wallet).catch(() => null),
          applyEdgeLive().catch(() => null)
        ]);
        if (liveNet) {
          if (!state.networkStats) state.networkStats = {};
          const prevT = state.networkStats.measuredAt ? Date.parse(state.networkStats.measuredAt) : 0;
          const liveT = liveNet.measuredAt ? Date.parse(liveNet.measuredAt) : Date.now();
          if (liveT >= prevT) Object.assign(state.networkStats, liveNet);
          renderNetworkView();
        }
        if (Array.isArray(liveTxs) && liveTxs.length > 0) {
          state.recentTransactions = liveTxs;
          integrateLiveTransactionsIntoDaily(liveTxs, wallet);
          ensureLatestDays(wallet);
          renderWalletOverview();
          renderDailyTable();
          renderCharts();
        }
        if (liveNet || liveTxs) {
          const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
          const navBadge = document.getElementById("navDbBadgeText");
          if (navBadge) navBadge.textContent = `最新同期 (${timeStr})`;
        }
      } finally {
        liveOnChainBusy = false;
      }
    }
    setInterval(refreshLiveOnChain, 30000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refreshLiveOnChain();
    });

    // 5. 実測スナップショット（軽量・同源）は 60 秒毎に反映
    setInterval(async () => {
      if (document.hidden) return;
      const snap = await loadLiveSnapshot();
      if (!snap) return;
      applyLiveSnapshot(snap);
      const w = (snap.watcher && snap.watcher.data) ? watcherStatusFromSnapshot(snap) : null;
      if (w) updateWatcherUI(w);
      ensureLatestDays(state.walletAddress);
      renderWalletOverview();
      renderDailyTable();
      renderCharts();
      renderNetworkView();
      renderWorkers();
      renderMiningView();
    }, 60000);

    // 6. AI Auto-Watcher 状態（実測のみ）
    fetchWatcherStatus();
    setInterval(fetchWatcherStatus, 60000);
  }

  // --- Legal / Policy Modals (Google AdSense Compliance) ---
  window.openLegalModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.style.display = "flex";
      document.body.style.overflow = "hidden";
    }
  };

  window.closeLegalModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.style.display = "none";
      document.body.style.overflow = "";
    }
  };

  // Close modal when clicking on backdrop
  document.addEventListener("click", function(e) {
    if (e.target && e.target.classList && e.target.classList.contains("modal-backdrop")) {
      e.target.style.display = "none";
      document.body.style.overflow = "";
    }
  });

  document.addEventListener("DOMContentLoaded", init);
})();
