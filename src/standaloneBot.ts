export const STANDALONE_BOT_HTML = `<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SteadyEdge — Differs/Accu + Vol 25 Recovery (Standalone)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #0b1120; --surface: #111827; --subtle: #1e293b; --border: #1e293b; --input-border: #334155;
      --text: #f8fafc; --muted: #94a3b8; --accent: #2563eb; --accent-hover: #3b82f6;
      --green: #22c55e; --amber: #f59e0b; --red: #ef4444; --row-hover: rgba(30,41,59,0.35);
    }
    html.light {
      --bg: #f8fafc; --surface: #ffffff; --subtle: #ffffff; --border: #e2e8f0; --input-border: #cbd5e1;
      --text: #0f172a; --muted: #64748b; --accent: #2563eb; --accent-hover: #3b82f6;
      --green: #16a34a; --amber: #d97706; --red: #dc2626; --row-hover: #f8fafc;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; -webkit-tap-highlight-color: transparent; }
    body {
      margin: 0; background: var(--bg); color: var(--text);
      font-family: "DM Sans", system-ui, sans-serif; line-height: 1.5;
    }
    .log-box, div[style*="overflow-x:auto"] {
      scroll-behavior: smooth; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;
    }
    h1, h2, h3 { font-family: "Plus Jakarta Sans", system-ui, sans-serif; margin: 0; }
    .mono { font-family: "JetBrains Mono", monospace; font-variant-numeric: tabular-nums; }
    header {
      height: 56px; padding: 0 24px; border-bottom: 1px solid var(--border);
      background: var(--surface); display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }
    .hdr-right { display: flex; align-items: center; gap: 10px; }
    .theme-btn {
      border: 1px solid var(--input-border); background: var(--bg); color: var(--text);
      border-radius: 8px; padding: 6px 10px; font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .wrap { max-width: 1380px; margin: 0 auto; padding: 24px; display: grid; grid-template-columns: 350px 1fr; gap: 24px; }
    @media (max-width: 980px) { .wrap { grid-template-columns: 1fr; } }
    .panel {
      background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 20px;
    }
    .field { margin-bottom: 12px; }
    .field label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 5px; font-weight: 500; }
    .field input {
      width: 100%; background: var(--bg); color: var(--text); border: 1px solid var(--input-border);
      border-radius: 8px; padding: 8px 10px; font-size: 14px; font-family: inherit;
    }
    .field input:focus { outline: 2px solid var(--accent); border-color: transparent; }
    .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .row3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
    .seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; background: var(--bg); padding: 4px; border-radius: 8px; border: 1px solid var(--border); margin-bottom: 12px; }
    .seg button {
      border: 0; background: transparent; color: var(--muted); padding: 7px 10px; border-radius: 6px;
      font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .seg button.active { background: var(--subtle); color: var(--text); }
    .seg button.active-primary { background: var(--accent); color: #fff; }
    .btn {
      width: 100%; border: 0; border-radius: 8px; padding: 11px 16px; font-size: 14px; font-weight: 600;
      cursor: pointer; background: var(--accent); color: #fff;
    }
    .btn:hover { background: var(--accent-hover); }
    .btn.stop { background: #dc2626; }
    .btn-ghost {
      width: 100%; margin-top: 8px; border: 1px solid var(--border); background: transparent;
      color: var(--muted); border-radius: 8px; padding: 8px 12px; font-size: 13px; cursor: pointer;
    }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; }
    @media (max-width: 760px) { .kpis { grid-template-columns: repeat(2, 1fr); } }
    .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
    .kpi .k-label { font-size: 12px; color: var(--muted); margin-bottom: 4px; }
    .kpi .k-val { font-size: 20px; font-weight: 600; }
    .green { color: var(--green); } .red { color: var(--red); } .amber { color: var(--amber); }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; font-size: 11px; color: var(--muted); font-weight: 500; padding: 8px 10px; border-bottom: 1px solid var(--border); }
    td { padding: 9px 10px; border-bottom: 1px solid var(--border); }
    tbody tr:hover { background: var(--row-hover); }
    .num { text-align: right; }
    .status-line { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); font-size: 12px; color: var(--muted); }
    .log-box { max-height: 220px; overflow-y: auto; font-size: 12px; color: var(--muted); }
    .log-row { padding: 5px 0; border-bottom: 1px solid var(--border); }
    .divider { border-top: 1px solid var(--border); padding-top: 12px; margin-top: 4px; margin-bottom: 12px; }
  </style>
</head>
<body>
  <header>
    <strong style="font-family:'Plus Jakarta Sans',sans-serif;font-size:16px;">SteadyEdge</strong>
    <div class="hdr-right">
      <span class="mono" style="font-size:12px;color:var(--muted);" id="connText">Ready</span>
      <button id="themeBtn" class="theme-btn" type="button">Light Mode</button>
    </div>
  </header>

  <main class="wrap">
    <section class="panel">
      <h2 style="font-size:16px;margin-bottom:14px;">Controls</h2>
      <div class="seg">
        <button id="modePaper" type="button">Paper Dry-Run</button>
        <button id="modeLive" class="active" type="button">Live Trade</button>
      </div>

      <div class="field" style="margin-bottom:6px;">
        <label>Main Trade Strategy</label>
      </div>
      <div class="seg">
        <button id="stratHybrid" class="active-primary" type="button">Differs + Accu</button>
        <button id="stratDiffer" type="button">Differs Only</button>
      </div>

      <div id="liveFields">
        <div class="seg">
          <button id="envDemo" class="active-primary" type="button">Demo Account</button>
          <button id="envReal" type="button">Real Account</button>
        </div>
        <div class="seg">
          <button id="authPat" class="active" type="button">PAT (OTP)</button>
          <button id="authToken" type="button">API Token</button>
        </div>
        <div id="patAcctFields" class="row2">
          <div class="field">
            <label for="demoAccountId">Demo Account ID</label>
            <input id="demoAccountId" type="text" value="" placeholder="DOT93151656" />
          </div>
          <div class="field">
            <label for="realAccountId">Real Account ID</label>
            <input id="realAccountId" type="text" value="" placeholder="ROT91851064" />
          </div>
        </div>
        <div class="field" id="appIdWrap">
          <label for="appId">Deriv App ID</label>
          <input id="appId" type="text" value="34ZPunMz335VLx0Liy0Jy" placeholder="1089" />
        </div>
        <div class="field">
          <label for="token" id="tokenLabel">Personal Access Token (PAT)</label>
          <input id="token" type="password" placeholder="One PAT works for both Demo & Real" />
        </div>
      </div>

      <div class="row2">
        <div class="field">
          <label for="stake">Base Stake (USD)</label>
          <input id="stake" type="number" step="0.05" min="0.35" value="1" />
        </div>
        <div class="field">
          <label for="tp">Take Profit (USD)</label>
          <input id="tp" type="number" step="0.01" min="0.01" value="10" />
        </div>
        <div class="field">
          <label for="sl">Stop Loss (USD)</label>
          <input id="sl" type="number" step="0.5" min="0.35" value="15" />
        </div>
        <div class="field">
          <label for="tpWaitMin">Wait After TP (min / sec)</label>
          <div class="row2" style="gap:6px;">
            <input id="tpWaitMin" class="mono" type="number" step="1" min="0" max="1440" value="38" placeholder="Min" title="Minutes to wait after Take Profit (0 min + 0 sec = stop)" />
            <input id="tpWaitSec" class="mono" type="number" step="1" min="0" max="59" value="0" placeholder="Sec" title="Seconds (0-59) to wait after Take Profit" />
          </div>
        </div>
      </div>

      <div class="divider">
        <div class="field" style="margin-bottom:6px;">
          <label>Recovery Strategy (Vol 25 · 1-Shot Full Recovery)</label>
        </div>
        <div class="seg">
          <button id="recEndsBetween" class="active-primary" type="button">Ends Between</button>
          <button id="recGoesOutside" type="button">Goes Outside</button>
        </div>

        <div id="recEndsBetweenBox">
          <div style="font-size:12px;font-weight:600;margin-bottom:8px;">Vol 25 Ends Between (EXPIRYRANGE)</div>
          <div class="row3" style="margin-bottom:6px;">
            <div class="field" style="margin-bottom:0;">
              <label for="recDuration">Dur (min)</label>
              <input id="recDuration" class="mono" type="number" step="1" min="2" max="60" value="2" />
            </div>
            <div class="field" style="margin-bottom:0;">
              <label for="recHighBarrier">High (+)</label>
              <input id="recHighBarrier" class="mono" type="text" value="+2.000" />
            </div>
            <div class="field" style="margin-bottom:0;">
              <label for="recLowBarrier">Low (-)</label>
              <input id="recLowBarrier" class="mono" type="text" value="-2.000" />
            </div>
          </div>
          <div style="font-size:11px;color:var(--muted);line-height:1.4;">9-layer quiet-range filter blocks trends &amp; spikes and scales one full stake (~18% yield) to clear the loss pool.</div>
        </div>

        <div id="recGoesOutsideBox" style="display:none;">
          <div style="font-size:12px;font-weight:600;margin-bottom:8px;">Vol 25 Goes Outside (UPORDOWN)</div>
          <div class="row3" style="margin-bottom:6px;">
            <div class="field" style="margin-bottom:0;">
              <label for="recOutDuration">Dur (min)</label>
              <input id="recOutDuration" class="mono" type="number" step="1" min="2" max="60" value="2" />
            </div>
            <div class="field" style="margin-bottom:0;">
              <label for="recOutHighBarrier">High (+)</label>
              <input id="recOutHighBarrier" class="mono" type="text" value="+0.900" />
            </div>
            <div class="field" style="margin-bottom:0;">
              <label for="recOutLowBarrier">Low (-)</label>
              <input id="recOutLowBarrier" class="mono" type="text" value="-0.900" />
            </div>
          </div>
          <div style="font-size:11px;color:var(--muted);line-height:1.4;">Waits for aligned upward/downward R_25 breakout (ER15 &ge; 0.22, VR10 &ge; 1.05 &amp; 93% touch rate) and places one full recovery stake (~9.4% yield) with no splitting.</div>
        </div>
        <div id="recRiskNote" style="margin-top:8px;font-size:11px;line-height:1.4;padding:7px 9px;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:var(--muted);"></div>
      </div>

      <button id="startBtn" class="btn" type="button">Start Engine</button>
      <button id="resetBtn" class="btn-ghost" type="button">Reset Session</button>
      <div class="status-line" id="reasonText">Main: Differs + Accu · Loss Recovery: Vol 25 Ends Between (1-shot calm)</div>
    </section>

    <section style="display:flex;flex-direction:column;gap:16px;">
      <div class="kpis">
        <div class="kpi"><div class="k-label">Session P/L</div><div class="k-val mono" id="kPnl">$0.00</div></div>
        <div class="kpi"><div class="k-label">Balance</div><div class="k-val mono" id="kBal">$1000.00</div><div class="mono" id="kBalNote" style="font-size:11px;color:var(--muted);margin-top:2px;display:none;"></div></div>
        <div class="kpi"><div class="k-label">TP / SL</div><div class="k-val mono" id="kTargets">+$10 / -$15</div></div>
        <div class="kpi"><div class="k-label">Recovery Pool</div><div class="k-val mono" id="kStep">Base ($1.00)</div></div>
      </div>

      <div class="panel" id="recPanel" style="display:none;border-color:var(--amber);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <h3 style="font-size:15px;" id="recTitle">Vol 25 Ends Between Recovery (R_25)</h3>
          <span class="mono amber" style="font-size:12px;font-weight:600;" id="recWaitText">Active</span>
        </div>
        <table>
          <thead>
            <tr><th>Contract / Market</th><th class="num">Spot / Stake</th><th class="num">Low Barrier</th><th class="num">High Barrier</th><th>Live Status</th></tr>
          </thead>
          <tbody id="recBody"></tbody>
        </table>
      </div>

      <div class="panel">
        <h3 style="font-size:15px;margin-bottom:10px;" id="matrixTitle">Live Signal Matrix (Differs + Accumulator)</h3>
        <table>
          <thead>
            <tr><th>Index</th><th class="num">Price</th><th class="num">ATR / Calm</th><th class="num">Edge Score</th><th>Strategy / Signal</th></tr>
          </thead>
          <tbody id="marketBody">
            <tr><td colspan="5" style="color:var(--muted);">Start engine to stream live Volatility Indices.</td></tr>
          </tbody>
        </table>
      </div>

      <div class="panel">
        <h3 style="font-size:15px;margin-bottom:10px;">Execution Ledger</h3>
        <table>
          <thead>
            <tr><th>Time</th><th>Market</th><th>Contract</th><th class="num">Stake</th><th class="num">P/L</th><th>Mode</th></tr>
          </thead>
          <tbody id="ledgerBody">
            <tr><td colspan="6" style="color:var(--muted);">No trades executed yet.</td></tr>
          </tbody>
        </table>
      </div>

      <div class="panel">
        <h3 style="font-size:15px;margin-bottom:8px;">Activity Log</h3>
        <div class="log-box" id="logBox"></div>
      </div>
    </section>
  </main>

  <script>
    (function () {
      const MARKETS = [
        { symbol: '1HZ10V', label: 'Vol 10 (1s)', pip: 2, seed: 6420.15 },
        { symbol: 'R_10', label: 'Vol 10', pip: 3, seed: 6312.421 },
        { symbol: '1HZ25V', label: 'Vol 25 (1s)', pip: 2, seed: 21045.80 },
        { symbol: 'R_25', label: 'Vol 25', pip: 3, seed: 1940.512 },
        { symbol: '1HZ50V', label: 'Vol 50 (1s)', pip: 2, seed: 184102.45 },
        { symbol: 'R_50', label: 'Vol 50', pip: 4, seed: 158.4215 },
        { symbol: '1HZ75V', label: 'Vol 75 (1s)', pip: 2, seed: 7240.32 },
        { symbol: 'R_75', label: 'Vol 75', pip: 4, seed: 342910.4821 },
        { symbol: '1HZ100V', label: 'Vol 100 (1s)', pip: 2, seed: 1492.75 },
        { symbol: 'R_100', label: 'Vol 100', pip: 2, seed: 1412.64 }
      ];

      let mode = 'live';
      let accountEnv = 'demo';
      let authMethod = 'pat';
      let mainStrategy = 'differ_accu';
      let recoveryStrategy = 'ends_between';
      let theme = (function () {
        try { return localStorage.getItem('steadyedge_theme') === 'light' ? 'light' : 'dark'; } catch (e) { return 'dark'; }
      })();
      let running = false;
      let tpCooldownTimer = null;
      let tpCooldownTick = null;
      let ws = null;
      let isPat = false;
      let worker = null;
      let simTimer = null;
      let reconnectTimer = null;
      let connecting = false;
      let reqCounter = 100;
      const pending = new Map();
      const waiters = [];
      const buffers = {};
      MARKETS.forEach((m) => { buffers[m.symbol] = { def: m, prices: [], digits: [], sim: m.seed }; });

      let activeRecoveryTrade = null;
      let recoveryGateText = '';
      let lastGateLogTag = '';
      let r25TickSeq = 0;
      let lastAssessedR25Seq = -1;
      let lastAssessedOutSeq = -1;
      let calmStreak = 0;
      let outsideTrendStreak = 0;
      let r25HistorySynced = false;
      let r25SeedPending = false;
      let lastR25SeedAttempt = 0;
      let state = {
        balance: 1000, currency: 'USD', pnl: 0, lossPool: 0,
        step: 0, recRounds: 0, cooldownUntil: 0, busy: false, lastMsg: 0, lastPing: 0, avoidSymbol: null
      };

      const el = (id) => document.getElementById(id);
      const r2 = (n) => {
        if (!Number.isFinite(n)) return 0;
        const v = Math.round((n + Math.sign(n) * Number.EPSILON) * 100) / 100;
        return v === 0 ? 0 : v;
      };
      const cleanAscii = (s) => String(s || '').replace(/[^\\x21-\\x7E]/g, '').trim();

      function applyTheme() {
        document.documentElement.classList.toggle('light', theme === 'light');
        document.documentElement.classList.toggle('dark', theme === 'dark');
        el('themeBtn').textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
        try { localStorage.setItem('steadyedge_theme', theme); } catch (e) {}
      }
      el('themeBtn').onclick = () => { theme = theme === 'dark' ? 'light' : 'dark'; applyTheme(); };
      applyTheme();

      function parseBarrierField(id, fallback) {
        const raw = parseFloat(String(el(id).value || fallback).replace(/[^\\d.-]/g, ''));
        return Number.isFinite(raw) && Math.abs(raw) > 0 ? Math.round(Math.abs(raw) * 1000) / 1000 : fallback;
      }

      function parseBarriers() {
        const hi = parseBarrierField('recHighBarrier', 2.0);
        const lo = parseBarrierField('recLowBarrier', 2.0);
        return {
          hiMag: hi,
          loMag: lo,
          highOffset: hi,
          lowOffset: -lo,
          highStr: '+' + hi.toFixed(3),
          lowStr: '-' + lo.toFixed(3)
        };
      }

      function parseOutsideBarriers() {
        const hi = parseBarrierField('recOutHighBarrier', 0.9);
        const lo = parseBarrierField('recOutLowBarrier', 0.9);
        return {
          hiMag: hi,
          loMag: lo,
          highOffset: hi,
          lowOffset: -lo,
          highStr: '+' + hi.toFixed(3),
          lowStr: '-' + lo.toFixed(3)
        };
      }

      function getRecDurationMin() {
        const d = parseInt(el('recDuration').value, 10);
        return Number.isFinite(d) && d >= 2 ? Math.min(60, d) : 2;
      }

      function getRecOutDurationMin() {
        const d = parseInt(el('recOutDuration').value, 10);
        return Number.isFinite(d) && d >= 2 ? Math.min(60, d) : 2;
      }

      function getTpCooldownSeconds() {
        const mins = Math.max(0, Math.min(1440, Math.round(Number(el('tpWaitMin').value) || 0)));
        const secs = Math.max(0, Math.min(59, Math.round(Number(el('tpWaitSec').value) || 0)));
        return Math.min(86400, mins * 60 + secs);
      }

      function formatWaitDuration(totalSec) {
        const s = Math.max(0, Math.round(totalSec));
        if (s === 0) return '0s';
        const m = Math.floor(s / 60);
        const rem = s % 60;
        if (m === 0) return rem + 's';
        if (rem === 0) return m + 'm';
        return m + 'm ' + rem + 's';
      }

      function log(msg) {
        const box = el('logBox');
        const row = document.createElement('div');
        row.className = 'log-row mono';
        row.textContent = new Date().toLocaleTimeString() + ' · ' + msg;
        box.prepend(row);
        while (box.children.length > 80) box.removeChild(box.lastChild);
      }

      function clearTpCooldown() {
        if (tpCooldownTimer) { clearTimeout(tpCooldownTimer); tpCooldownTimer = null; }
        if (tpCooldownTick) { clearInterval(tpCooldownTick); tpCooldownTick = null; }
      }

      function syncUiControls() {
        el('modePaper').classList.toggle('active', mode === 'paper');
        el('modeLive').classList.toggle('active', mode === 'live');
        el('liveFields').style.display = mode === 'live' ? 'block' : 'none';
        el('stratHybrid').classList.toggle('active-primary', mainStrategy === 'differ_accu');
        el('stratDiffer').classList.toggle('active-primary', mainStrategy === 'differ_only');
        el('recEndsBetween').classList.toggle('active-primary', recoveryStrategy === 'ends_between');
        el('recGoesOutside').classList.toggle('active-primary', recoveryStrategy === 'goes_outside');
        el('recEndsBetweenBox').style.display = recoveryStrategy === 'ends_between' ? 'block' : 'none';
        el('recGoesOutsideBox').style.display = recoveryStrategy === 'goes_outside' ? 'block' : 'none';
        el('envDemo').classList.toggle('active-primary', accountEnv === 'demo');
        el('envReal').classList.toggle('active-primary', accountEnv === 'real');
        el('authPat').classList.toggle('active', authMethod === 'pat');
        el('authToken').classList.toggle('active', authMethod === 'token');
        el('patAcctFields').style.display = authMethod === 'pat' ? 'grid' : 'none';
        el('tokenLabel').textContent = authMethod === 'pat'
          ? 'Personal Access Token (PAT)'
          : (accountEnv === 'real' ? 'Real Deriv API Token' : 'Demo Deriv API Token');
        el('matrixTitle').textContent = mainStrategy === 'differ_only'
          ? 'Live Signal Matrix (Differs Only)'
          : 'Live Signal Matrix (Differs + Accumulator)';
        el('reasonText').textContent =
          'Main: ' + (mainStrategy === 'differ_only' ? 'Differs Only' : 'Differs + Accumulator') +
          ' · Loss Recovery: ' + (recoveryStrategy === 'goes_outside' ? 'Vol 25 Goes Outside (1-shot trend)' : 'Vol 25 Ends Between (1-shot calm)');
        renderRecoveryMonitor();
      }

      el('modePaper').onclick = () => { if (!running) { mode = 'paper'; syncUiControls(); } };
      el('modeLive').onclick = () => { if (!running) { mode = 'live'; syncUiControls(); } };
      el('stratHybrid').onclick = () => { mainStrategy = 'differ_accu'; syncUiControls(); };
      el('stratDiffer').onclick = () => { mainStrategy = 'differ_only'; syncUiControls(); };
      el('recEndsBetween').onclick = () => { recoveryStrategy = 'ends_between'; lastGateLogTag = ''; syncUiControls(); renderKpis(); };
      el('recGoesOutside').onclick = () => { recoveryStrategy = 'goes_outside'; lastGateLogTag = ''; syncUiControls(); renderKpis(); };
      el('envDemo').onclick = () => { if (!running) { accountEnv = 'demo'; syncUiControls(); } };
      el('envReal').onclick = () => { if (!running) { accountEnv = 'real'; syncUiControls(); } };
      el('authPat').onclick = () => {
        if (!running) {
          authMethod = 'pat';
          if (!el('appId').value.trim() || el('appId').value.trim() === '1089') el('appId').value = '34ZPunMz335VLx0Liy0Jy';
          syncUiControls();
        }
      };
      el('authToken').onclick = () => {
        if (!running) {
          authMethod = 'token';
          if (!el('appId').value.trim() || el('appId').value.trim() === '34ZPunMz335VLx0Liy0Jy') el('appId').value = '1089';
          syncUiControls();
        }
      };
      syncUiControls();

      function seedHistory(sym, quotes) {
        const b = buffers[sym];
        if (!b || !Array.isArray(quotes) || quotes.length === 0) return;
        const maxLen = sym === 'R_25' ? 360 : 150;
        const valid = quotes.filter((q) => Number.isFinite(q)).slice(-maxLen);
        if (valid.length === 0) return;
        b.prices = valid;
        b.digits = valid.map((q) => {
          const s = q.toFixed(b.def.pip);
          return parseInt(s[s.length - 1], 10) || 0;
        });
        if (sym === 'R_25') {
          r25TickSeq++;
          calmStreak = 0;
          outsideTrendStreak = 0;
          r25HistorySynced = true;
        }
      }

      function pushTick(sym, quote) {
        const b = buffers[sym];
        if (!b || !Number.isFinite(quote)) return;
        b.prices.push(quote);
        const s = quote.toFixed(b.def.pip);
        b.digits.push(parseInt(s[s.length - 1], 10) || 0);
        const maxLen = sym === 'R_25' ? 360 : 150;
        if (b.prices.length > maxLen) { b.prices.shift(); b.digits.shift(); }
        if (sym === 'R_25') {
          r25TickSeq++;
          if (activeRecoveryTrade) {
            activeRecoveryTrade.spot = quote;
            if (!activeRecoveryTrade.statusText.startsWith('Live P/L')) {
              const outside = quote > activeRecoveryTrade.highLevel || quote < activeRecoveryTrade.lowLevel;
              if (activeRecoveryTrade.contractType === 'UPORDOWN') {
                activeRecoveryTrade.statusText = outside ? 'Barrier touched — Settling win' : 'Tracking breakout trend';
              } else {
                activeRecoveryTrade.statusText = outside ? 'Outside barrier zone' : 'Inside barrier zone';
              }
            }
          }
        }
        waiters.slice().forEach((fn) => fn(sym, quote));
      }

      function evaluateMarket(m) {
        const b = buffers[m.symbol];
        const n = b.prices.length;
        const lastPrice = b.prices[n - 1] || 0;
        if (n < 30) {
          return {
            def: m, price: lastPrice, atr: 1, calm: 40, score: 0,
            contract: null, barrier: null, growthRate: 0, ticks: 1, paperYield: 0, avgDelta: 0,
            target: 'Warming ' + n + '/30'
          };
        }

        const deltas = [];
        for (let i = 1; i < n; i++) deltas.push(Math.abs(b.prices[i] - b.prices[i - 1]));
        const avgDelta = deltas.reduce((a, c) => a + c, 0) / deltas.length || 1;
        const shortDelta = deltas.slice(-10).reduce((a, c) => a + c, 0) / 10;
        const recentMaxJump = Math.max.apply(null, deltas.slice(-8));
        const atr = Number((shortDelta / avgDelta).toFixed(2));
        const calm = Math.round(Math.min(99, Math.max(5, 100 - Math.max(0, (atr - 0.5) * 62))));

        const digs = b.digits;
        const lastD = digs[n - 1];
        const prevD = digs[n - 2];
        const rec12 = digs.slice(-12);
        const rec20 = digs.slice(-20);

        const setups = [];
        const allowAccu = mainStrategy !== 'differ_only';
        const inRecovery = state.lossPool > 0;

        if (allowAccu && atr <= 0.84 && calm >= 64 && recentMaxJump <= avgDelta * 1.65) {
          const growthRate = inRecovery ? 0.03 : 0.02;
          const targetTicks = 3;
          const accuYield = Math.pow(1 + growthRate, targetTicks) - 1;
          const s = Math.round(66 + (0.90 - atr) * 50 + (calm - 60) * 0.3 + (inRecovery ? 5 : 0));
          setups.push({
            contract: 'ACCU', barrier: null, growthRate: growthRate, ticks: targetTicks,
            paperYield: r2(accuYield * 100) / 100, score: s,
            target: 'Accu ' + Math.round(growthRate * 100) + '% · ' + targetTicks + 't'
          });
        }

        let bestAltDigit = -1;
        let bestAltScore = 0;
        for (let d = 0; d <= 9; d++) {
          const cntFull = digs.filter((x) => x === d).length;
          const cnt12 = rec12.filter((x) => x === d).length;
          let gap = 0;
          for (let k = n - 1; k >= 0; k--) {
            if (digs[k] === d) break;
            gap++;
          }
          if (cnt12 >= 3 && atr <= 1.25) {
            const ms = Math.round(64 + cnt12 * 5);
            if (ms > bestAltScore) { bestAltScore = ms; bestAltDigit = d; }
          } else if (n >= 60 && gap >= 26 && cntFull / n <= 0.05 && atr <= 1.2) {
            const ms = Math.round(62 + Math.min(18, (gap - 22) * 1.2));
            if (ms > bestAltScore) { bestAltScore = ms; bestAltDigit = d; }
          }
        }
        if (bestAltDigit >= 0) {
          setups.push({
            contract: 'DIGITDIFF', barrier: String(bestAltDigit), growthRate: 0, ticks: 1,
            paperYield: 0.095, score: bestAltScore,
            target: 'Differs [' + bestAltDigit + '] · 1t'
          });
        }

        if (atr <= 1.20) {
          let bestDiffDigit = -1;
          let bestDiffScore = 0;
          for (let d = 0; d <= 9; d++) {
            if (d === lastD || d === prevD) continue;
            const cntFull = digs.filter((x) => x === d).length / n;
            const cnt20 = rec20.filter((x) => x === d).length;
            let gap = 0;
            for (let k = n - 1; k >= 0; k--) {
              if (digs[k] === d) break;
              gap++;
            }
            if (cnt20 <= 1 && cntFull <= 0.095 && gap >= 4 && gap <= 22) {
              const ds = Math.round(64 + (0.11 - cntFull) * 160 + (cnt20 === 0 ? 7 : 0));
              if (ds > bestDiffScore) { bestDiffScore = ds; bestDiffDigit = d; }
            }
          }
          if (bestDiffDigit >= 0) {
            setups.push({
              contract: 'DIGITDIFF', barrier: String(bestDiffDigit), growthRate: 0, ticks: 1,
              paperYield: 0.095, score: bestDiffScore,
              target: 'Differs [' + bestDiffDigit + '] · 1t'
            });
          }
        }

        setups.sort((a, b) => b.score - a.score);
        const best = setups[0];
        if (!best || best.score < 64) {
          return {
            def: m, price: lastPrice, atr, calm, score: best ? best.score : 40,
            contract: null, barrier: null, growthRate: 0, ticks: 1, paperYield: 0, avgDelta: avgDelta,
            target: atr > 1.30 ? 'Hold / Spike' : 'Waiting Edge'
          };
        }

        return {
          def: m, price: lastPrice, atr, calm, score: Math.min(99, best.score),
          contract: best.contract, barrier: best.barrier, growthRate: best.growthRate,
          ticks: best.ticks, paperYield: best.paperYield, avgDelta: avgDelta, target: best.target
        };
      }

      function renderRecoveryMonitor() {
        const panel = el('recPanel');
        if (state.lossPool <= 0 && !activeRecoveryTrade) {
          panel.style.display = 'none';
          return;
        }
        panel.style.display = 'block';
        const titleEl = el('recTitle');
        if (!activeRecoveryTrade) {
          if (titleEl) {
            titleEl.textContent = recoveryStrategy === 'goes_outside'
              ? 'Vol 25 Goes Outside Recovery (R_25)'
              : 'Vol 25 Ends Between Recovery (R_25)';
          }
          el('recWaitText').textContent = 'Target: $' + state.lossPool.toFixed(2);
          const defaultMsg = recoveryStrategy === 'goes_outside'
            ? ('Scanning R_25 upward/downward trend to recover $' + state.lossPool.toFixed(2) + ' loss...')
            : ('Scanning R_25 quiet range to recover $' + state.lossPool.toFixed(2) + ' loss...');
          const msg = recoveryGateText || defaultMsg;
          el('recBody').innerHTML = '<tr><td colspan="5" style="color:var(--muted);">' + msg + '</td></tr>';
          return;
        }
        const isOut = activeRecoveryTrade.contractType === 'UPORDOWN';
        if (titleEl) {
          titleEl.textContent = isOut
            ? 'Vol 25 Goes Outside Recovery (R_25)'
            : 'Vol 25 Ends Between Recovery (R_25)';
        }
        const contractText = isOut
          ? 'Goes Outside (UPORDOWN)'
          : 'Ends Between (EXPIRYRANGE)';
        const remSec = Math.max(0, Math.ceil((activeRecoveryTrade.endTime - Date.now()) / 1000));
        const remTxt = Math.floor(remSec / 60) + 'm ' + String(remSec % 60).padStart(2, '0') + 's left';
        el('recWaitText').textContent = remTxt;
        el('recBody').innerHTML =
          '<tr>' +
            '<td><strong>Vol 25 (R_25)</strong> · Spot / Entry</td>' +
            '<td class="num mono">' + activeRecoveryTrade.spot.toFixed(3) + ' / ' + activeRecoveryTrade.entrySpot.toFixed(3) + '</td>' +
            '<td class="num mono" style="color:var(--muted);">—</td>' +
            '<td class="num mono" style="color:var(--muted);">—</td>' +
            '<td class="mono">' + remTxt + '</td>' +
          '</tr>' +
          '<tr>' +
            '<td>' + contractText + '</td>' +
            '<td class="num mono">$' + activeRecoveryTrade.stake.toFixed(2) + ' → $' + activeRecoveryTrade.payout.toFixed(2) + '</td>' +
            '<td class="num mono">' + activeRecoveryTrade.lowLevel.toFixed(3) + ' (' + activeRecoveryTrade.lowStr + ')</td>' +
            '<td class="num mono">' + activeRecoveryTrade.highLevel.toFixed(3) + ' (' + activeRecoveryTrade.highStr + ')</td>' +
            '<td class="mono">' + activeRecoveryTrade.statusText + '</td>' +
          '</tr>';
      }

      function evaluateAll() {
        const rows = MARKETS.map(evaluateMarket).sort((a, b) => {
          const aReady = a.contract ? 1 : 0;
          const bReady = b.contract ? 1 : 0;
          if (aReady !== bReady) return bReady - aReady;
          return b.score - a.score;
        });

        el('marketBody').innerHTML = rows.slice(0, 6).map((r) =>
          '<tr><td>' + r.def.label + '</td><td class="num mono">' + (r.price ? r.price.toFixed(r.def.pip) : '—') +
          '</td><td class="num mono">' + r.atr.toFixed(2) + 'x / ' + r.calm +
          '</td><td class="num mono">' + r.score +
          '</td><td>' + r.target + '</td></tr>'
        ).join('');
        renderRecoveryMonitor();
        return rows;
      }

      function renderKpis() {
        const pnlEl = el('kPnl');
        pnlEl.textContent = (state.pnl >= 0 ? '+$' : '-$') + Math.abs(state.pnl).toFixed(2);
        pnlEl.className = 'k-val mono ' + (state.pnl > 0 ? 'green' : state.pnl < 0 ? 'red' : '');
        el('kBal').textContent = '$' + state.balance.toFixed(2);
        const balNoteEl = el('kBalNote');
        if (balNoteEl) {
          if (activeRecoveryTrade && mode === 'live') {
            balNoteEl.style.display = 'block';
            balNoteEl.textContent = 'In trade: $' + activeRecoveryTrade.stake.toFixed(2);
          } else {
            balNoteEl.style.display = 'none';
            balNoteEl.textContent = '';
          }
        }
        const tp = Math.max(0.01, parseFloat(el('tp').value) || 10);
        const sl = Math.max(0.35, parseFloat(el('sl').value) || 15);
        el('kTargets').textContent = '+$' + (tp % 1 === 0 ? tp.toFixed(0) : tp.toFixed(2)) + ' / -$' + (sl % 1 === 0 ? sl.toFixed(0) : sl.toFixed(2));
        const baseStake = Math.max(0.35, parseFloat(el('stake').value) || 1);
        const stepEl = el('kStep');
        stepEl.textContent = state.lossPool > 0
          ? 'Rec $' + state.lossPool.toFixed(2) + ' (S' + state.step + ')'
          : 'Base ($' + baseStake.toFixed(2) + ')';
        stepEl.className = 'k-val mono ' + (state.lossPool > 0 ? 'amber' : '');
        const noteEl = el('recRiskNote');
        if (noteEl) {
          const isOut = recoveryStrategy === 'goes_outside';
          const outBars = parseOutsideBarriers();
          const outMinBar = Math.min(outBars.hiMag, outBars.loMag);
          const outDur = Math.max(2, Math.round(parseFloat(el('recOutDuration').value) || 2));
          const estYield = isOut
            ? (outDur === 2 ? (outMinBar >= 1.1 ? 0.25 : outMinBar >= 1.0 ? 0.165 : 0.094) : 0.094)
            : 0.186;
          const estStake = Math.ceil(Number(((baseStake / estYield) * 100).toFixed(6))) / 100;
          const minSl = r2(baseStake + estStake);
          if (sl < minSl) {
            noteEl.style.borderColor = 'var(--amber)';
            noteEl.style.color = 'var(--amber)';
            const extraHint = isOut && outMinBar < 1.0
              ? ' Raise SL to $' + Math.ceil(minSl).toFixed(2) + '+, widen barriers to ±1.000 (~$' + (Math.ceil(Number(((baseStake / 0.165) * 100).toFixed(6))) / 100).toFixed(2) + '), or use Ends Between.'
              : ' Raise SL to $' + Math.ceil(minSl).toFixed(2) + '+ so stake is not capped.';
            noteEl.textContent = 'SL Warning: 1-shot recovery of a $' + baseStake.toFixed(2) + ' loss needs ~$' + estStake.toFixed(2) + ' stake (Min SL $' + minSl.toFixed(2) + '). Your SL ($' + sl.toFixed(2) + ') caps stake & leaves unrecovered pool.' + extraHint;
          } else {
            noteEl.style.borderColor = 'var(--border)';
            noteEl.style.color = 'var(--muted)';
            noteEl.textContent = 'Est. 1-shot stake per $' + baseStake.toFixed(2) + ' loss: ~$' + estStake.toFixed(2) + ' · Min SL for 1 full recovery: $' + minSl.toFixed(2);
          }
        }
        renderRecoveryMonitor();
      }
      el('tp').addEventListener('input', renderKpis);
      el('sl').addEventListener('input', renderKpis);
      el('stake').addEventListener('input', renderKpis);
      el('recOutHighBarrier').addEventListener('input', renderKpis);
      el('recOutLowBarrier').addEventListener('input', renderKpis);
      el('recOutDuration').addEventListener('input', renderKpis);

      function addLedger(row) {
        const body = el('ledgerBody');
        if (body.children.length === 1 && body.children[0].children.length === 1) body.innerHTML = '';
        const tr = document.createElement('tr');
        tr.innerHTML =
          '<td class="mono">' + new Date().toLocaleTimeString() + '</td>' +
          '<td>' + row.label + '</td>' +
          '<td>' + row.target + '</td>' +
          '<td class="num mono">$' + row.stake.toFixed(2) + '</td>' +
          '<td class="num mono ' + (row.profit >= 0 ? 'green' : 'red') + '">' + (row.profit >= 0 ? '+$' : '-$') + Math.abs(row.profit).toFixed(2) + '</td>' +
          '<td class="mono">' + (row.step === 0 ? 'Main' : 'Recovery S' + row.step) + '</td>';
        body.prepend(tr);
      }

      function sendRpc(payload) {
        return new Promise((resolve, reject) => {
          if (!ws || ws.readyState !== 1) return reject(new Error('Socket closed'));
          const id = ++reqCounter;
          const timer = setTimeout(() => { pending.delete(id); reject(new Error('Timeout')); }, 12000);
          pending.set(id, { resolve, reject, timer });
          ws.send(JSON.stringify(Object.assign({}, payload, { req_id: id })));
        });
      }

      function openWs(url) {
        return new Promise((resolve, reject) => {
          const s = new WebSocket(url);
          const t = setTimeout(() => { try { s.close(); } catch {} reject(new Error('WS timeout')); }, 7000);
          s.onopen = () => { clearTimeout(t); ws = s; state.lastMsg = Date.now(); state.lastPing = Date.now(); resolve(); };
          s.onerror = () => { clearTimeout(t); reject(new Error('WS error')); };
          s.onmessage = (e) => {
            state.lastMsg = Date.now();
            let d; try { d = JSON.parse(e.data); } catch { return; }
            if (d.req_id && pending.has(d.req_id)) {
              const p = pending.get(d.req_id); pending.delete(d.req_id); clearTimeout(p.timer);
              if (d.error) p.reject(new Error(d.error.message || 'API error')); else p.resolve(d);
            }
            if (d.history && Array.isArray(d.history.prices)) {
              const sym = (d.echo_req && d.echo_req.ticks_history) || 'R_25';
              seedHistory(sym, d.history.prices.map(Number));
            }
            if (d.tick) pushTick(d.tick.symbol || d.tick.underlying_symbol, Number(d.tick.quote));
            if (d.balance && d.balance.balance !== undefined) {
              const balVal = Number(d.balance.balance);
              if (Number.isFinite(balVal)) { state.balance = r2(balVal); renderKpis(); }
            }
          };
          s.onclose = () => {
            if (ws === s) ws = null;
            if (running) scheduleReconnect('Socket closed — reconnecting...');
          };
        });
      }

      function waitTicks(symbol, count) {
        return new Promise((resolve, reject) => {
          const got = [];
          let fn;
          const timer = setTimeout(() => {
            const idx = waiters.indexOf(fn);
            if (idx >= 0) waiters.splice(idx, 1);
            reject(new Error('Tick timeout'));
          }, 16000);
          fn = (sym, q) => {
            if (sym !== symbol) return;
            got.push(q);
            if (got.length >= count) {
              clearTimeout(timer);
              const idx = waiters.indexOf(fn);
              if (idx >= 0) waiters.splice(idx, 1);
              resolve(got);
            }
          };
          waiters.push(fn);
        });
      }

      function calcRecoveryStake(lossPool, yieldRate, remainingRisk) {
        if (remainingRisk < 0.35 || !(yieldRate > 0.01)) return 0;
        const needed = lossPool > 0 ? Math.ceil(Number(((lossPool / yieldRate) * 100).toFixed(6))) / 100 : 0.35;
        const target = Math.max(0.35, needed);
        return r2(Math.min(target, remainingRisk));
      }

      async function runOneCycle(candidate) {
        const baseStake = Math.max(0.35, parseFloat(el('stake').value) || 1);
        const tp = Math.max(0.01, parseFloat(el('tp').value) || 10);
        const sl = Math.max(0.35, parseFloat(el('sl').value) || 15);
        const slRemaining = r2(sl + state.pnl);
        if (slRemaining < 0.35 || state.pnl <= -sl) {
          log('Stop Loss reached (-$' + Math.abs(state.pnl).toFixed(2) + '). Engine stopped.');
          stopSession(0);
          return;
        }
        const remainingRisk = (mode === 'live' && state.balance > 0) ? r2(Math.min(slRemaining, state.balance)) : slRemaining;
        if (remainingRisk < 0.35) {
          log('Account balance ($' + state.balance.toFixed(2) + ') below $0.35 minimum stake. Engine stopped.');
          stopSession(0);
          return;
        }

        state.busy = true;
        try {
          let stake = r2(Math.min(baseStake, remainingRisk));
          let profit = 0;

          if (mode === 'paper') {
            if (candidate.contract === 'ACCU') {
              let prevSpot = candidate.price;
              const ticks = await waitTicks(candidate.def.symbol, candidate.ticks);
              const koThreshold = (candidate.growthRate <= 0.02 ? 2.8 : 2.2) * (candidate.avgDelta || 1);
              let knockedOut = false;
              for (let i = 0; i < ticks.length; i++) {
                if (Math.abs(ticks[i] - prevSpot) >= koThreshold) { knockedOut = true; break; }
                prevSpot = ticks[i];
              }
              profit = knockedOut ? -stake : r2(stake * candidate.paperYield);
            } else {
              const ticks = await waitTicks(candidate.def.symbol, 1);
              const digit = parseInt(ticks[0].toFixed(candidate.def.pip).slice(-1), 10);
              const targetDigit = Number(candidate.barrier);
              const win = digit !== targetDigit;
              profit = win ? r2(stake * candidate.paperYield) : -stake;
            }
          } else {
            const symKey = isPat ? 'underlying_symbol' : 'symbol';
            const altKey = isPat ? 'symbol' : 'underlying_symbol';
            const makePayload = (key, amt) => {
              const p = {
                proposal: 1,
                amount: amt,
                basis: 'stake',
                contract_type: candidate.contract,
                currency: state.currency
              };
              if (candidate.contract === 'ACCU') {
                p.growth_rate = candidate.growthRate;
                p.limit_order = { take_profit: r2(Math.max(0.05, amt * (candidate.paperYield + 0.005))) };
              } else {
                p.duration = 1;
                p.duration_unit = 't';
                p.barrier = String(candidate.barrier);
              }
              p[key] = candidate.def.symbol;
              return p;
            };
            const fetchProposal = async (amt) => {
              try {
                return await sendRpc(makePayload(symKey, amt));
              } catch (propErr) {
                const pm = String((propErr && propErr.message) || '').toLowerCase();
                if (pm.includes('symbol') || pm.includes('property') || pm.includes('unexpected') || pm.includes('additional') || pm.includes('required')) {
                  return await sendRpc(makePayload(altKey, amt));
                }
                throw propErr;
              }
            };

            const prop = await fetchProposal(stake);
            if (!prop || !prop.proposal || !prop.proposal.id) throw new Error('Proposal unavailable');
            if (candidate.contract !== 'ACCU' && Number(prop.proposal.payout || 0) <= stake) {
              throw new Error('Proposal missing positive return');
            }

            const preTradeBalance = state.balance;
            const buyPrice = r2(Math.min(remainingRisk, Number(prop.proposal.ask_price || stake)));
            const buy = await sendRpc({ buy: prop.proposal.id, price: buyPrice });
            if (!buy || !buy.buy || !buy.buy.contract_id) throw new Error('Main order buy failed');
            stake = r2(Number(buy.buy.buy_price || buyPrice));
            const cid = buy.buy.contract_id;
            const settled = await new Promise((resolve, reject) => {
              let sellTriggered = false;
              const t = setTimeout(() => {
                if (ws) ws.removeEventListener('message', handler);
                reject(new Error('Settlement timeout'));
              }, 35000);
              const handler = (ev) => {
                let d; try { d = JSON.parse(ev.data); } catch { return; }
                const poc = d.proposal_open_contract;
                if (!poc || Number(poc.contract_id) !== Number(cid)) return;
                if (poc.is_sold === 1 || poc.is_sold === true || (poc.status && poc.status !== 'open')) {
                  clearTimeout(t);
                  if (ws) ws.removeEventListener('message', handler);
                  resolve(poc);
                } else if (
                  candidate.contract === 'ACCU' &&
                  !sellTriggered &&
                  Number(poc.tick_count || 0) >= candidate.ticks &&
                  Number(poc.profit || 0) > 0
                ) {
                  sellTriggered = true;
                  sendRpc({ sell: cid, price: 0 }).catch(() => { sellTriggered = false; });
                }
              };
              if (!ws || ws.readyState !== 1) {
                clearTimeout(t);
                return reject(new Error('Socket closed'));
              }
              ws.addEventListener('message', handler);
              ws.send(JSON.stringify({ proposal_open_contract: 1, contract_id: cid, subscribe: 1 }));
            });
            const settledBuy = Number(settled.buy_price);
            if (Number.isFinite(settledBuy) && settledBuy > 0) {
              stake = r2(settledBuy);
            }
            const rawProfit = Number(settled.profit);
            const rawSell = Number(settled.sell_price);
            profit = Number.isFinite(rawProfit)
              ? r2(rawProfit)
              : (Number.isFinite(rawSell) ? r2(rawSell - stake) : 0);
            const balSnap = await sendRpc({ balance: 1 }).catch(() => null);
            const snapBal = Number(balSnap && balSnap.balance && balSnap.balance.balance);
            state.balance = Number.isFinite(snapBal) ? r2(snapBal) : r2(preTradeBalance + profit);
          }

          if (!running) return;

          const stepUsed = state.step;
          state.pnl = r2(state.pnl + profit);
          if (mode === 'paper') {
            state.balance = r2(state.balance + profit);
          }

          addLedger({ label: candidate.def.label, target: candidate.target, stake, profit, step: stepUsed });

          if (profit >= 0) {
            state.lossPool = Math.max(0, r2(state.lossPool - profit));
            if (state.lossPool === 0) {
              state.step = 0;
            }
            state.avoidSymbol = null;
            state.cooldownUntil = Date.now() + 3000;
            log('WIN ' + candidate.def.label + ' (' + candidate.target + ') +$' + profit.toFixed(2));
          } else {
            state.avoidSymbol = candidate.def.symbol;
            state.lossPool = r2(state.lossPool + Math.abs(profit));
            state.step = Math.max(1, state.step + 1);
            calmStreak = 0;
            outsideTrendStreak = 0;
            state.cooldownUntil = Date.now() + 3000;
            log('LOSS ' + candidate.def.label + ' -$' + Math.abs(profit).toFixed(2) + ' -> Switching to Vol 25 recovery (pool $' + state.lossPool.toFixed(2) + ')');
          }
          renderKpis();

          if (state.pnl >= tp) {
            const waitSecs = getTpCooldownSeconds();
            if (waitSecs > 0) {
              log('Take Profit reached (+$' + state.pnl.toFixed(2) + ' / $' + tp.toFixed(2) + '). Waiting ' + formatWaitDuration(waitSecs) + ' before next round.');
              stopSession(waitSecs);
            } else {
              log('Take Profit reached (+$' + state.pnl.toFixed(2) + ' / $' + tp.toFixed(2) + '). Engine stopped.');
              stopSession(0);
            }
          } else if (state.pnl <= -sl) {
            log('Stop Loss reached (-$' + Math.abs(state.pnl).toFixed(2) + ' / -$' + sl.toFixed(2) + '). Engine stopped.');
            stopSession(0);
          }
        } catch (err) {
          log('Cycle skipped: ' + err.message);
          state.cooldownUntil = Date.now() + 4000;
        } finally {
          state.busy = false;
        }
      }

      function assessR25RecoveryRegime(minBarrier, durMin, peekOnly) {
        const prices = buffers['R_25'].prices;
        const isNewTick = !peekOnly && r25TickSeq !== lastAssessedR25Seq;
        if (!peekOnly) lastAssessedR25Seq = r25TickSeq;

        if (prices.length < 180) {
          calmStreak = 0;
          return {
            ok: false,
            tag: 'warmup',
            summary: 'Loading R_25 range history (' + prices.length + '/180 ticks) before recovery'
          };
        }

        const p = prices.slice(-300);
        const m = p.length;
        const d = [];
        for (let i = 1; i < m; i++) d.push(Math.abs(p[i] - p[i - 1]));

        const er = (w) => {
          const win = Math.min(w, m - 1);
          const path = d.slice(-win).reduce((a, c) => a + c, 0);
          return path > 0 ? Math.abs(p[m - 1] - p[m - 1 - win]) / path : 1;
        };
        const span = (w) => {
          const sl = p.slice(-Math.min(w, m));
          return Math.max.apply(null, sl) - Math.min.apply(null, sl);
        };
        const sma = (w) => {
          const sl = p.slice(-Math.min(w, m));
          return sl.reduce((a, c) => a + c, 0) / sl.length;
        };
        const std = (w) => {
          const sl = p.slice(-Math.min(w, m));
          const avg = sl.reduce((a, c) => a + c, 0) / sl.length;
          return Math.sqrt(sl.reduce((a, c) => a + (c - avg) * (c - avg), 0) / sl.length);
        };
        const slopeProj = (w) => {
          const sl = p.slice(-Math.min(w, m));
          const len = sl.length;
          const mx = (len - 1) / 2;
          const my = sl.reduce((a, c) => a + c, 0) / len;
          let num = 0;
          let den = 0;
          for (let k = 0; k < len; k++) {
            num += (k - mx) * (sl[k] - my);
            den += (k - mx) * (k - mx);
          }
          return Math.abs(num / (den || 1)) * len;
        };

        const r1 = [];
        for (let k = m - 120; k < m; k++) r1.push(p[k] - p[k - 1]);
        const v1 = r1.reduce((a, c) => a + c * c, 0) / r1.length || 1e-6;
        const vr = (q, winLen) => {
          const rq = [];
          const start = Math.max(q, m - winLen);
          for (let k = start; k < m; k++) rq.push(p[k] - p[k - q]);
          const vq = rq.reduce((a, c) => a + c * c, 0) / (rq.length || 1);
          return vq / (q * v1);
        };

        const horizonTicks = Math.min(150, Math.max(30, Math.round((durMin || 2) * 30)));
        let pw = 0;
        let pn = 0;
        const pStart = Math.max(0, m - Math.max(150, horizonTicks + 60));
        for (let k = pStart; k <= m - 1 - horizonTicks; k++) {
          pn++;
          if (Math.abs(p[k + horizonTicks] - p[k]) < minBarrier) pw++;
        }
        const pwr = pn > 0 ? pw / pn : 0;

        const vr10 = vr(10, 120);
        const vr20 = vr(20, 150);
        const vr30 = vr(30, 180);
        const er30 = er(30);
        const er60 = er(60);
        const er180 = er(180);
        const std60 = std(60);
        const sp60 = span(60);
        const sp120 = span(120);
        const slope30 = slopeProj(30);
        const slope60 = slopeProj(60);
        const emaGap = Math.abs(sma(12) - sma(60));
        const emaMacro = Math.abs(sma(30) - sma(150));
        const jump12 = Math.max.apply(null, d.slice(-12));
        const drift6 = Math.abs(p[m - 1] - p[m - 7]);
        const s60 = p.slice(-60);
        const center60 = Math.abs(p[m - 1] - (Math.max.apply(null, s60) + Math.min.apply(null, s60)) / 2);
        const s120 = p.slice(-120);
        const center120 = Math.abs(p[m - 1] - (Math.max.apply(null, s120) + Math.min.apply(null, s120)) / 2);
        const meanDev180 = Math.abs(p[m - 1] - sma(180));

        const metrics = 'VR20 ' + vr20.toFixed(2) + ' · ER60 ' + er60.toFixed(2) + ' · Span ' + sp60.toFixed(2) + ' · Hit ' + Math.round(pwr * 100) + '%';

        if (jump12 > minBarrier * 0.23) {
          calmStreak = 0;
          return { ok: false, tag: 'spike', summary: 'Blocked spike (' + jump12.toFixed(3) + ' > ' + (minBarrier * 0.23).toFixed(3) + ') · ' + metrics };
        }
        if (drift6 > minBarrier * 0.26) {
          calmStreak = 0;
          return { ok: false, tag: 'surge', summary: 'Blocked active 12s surge (' + drift6.toFixed(3) + ') · ' + metrics };
        }
        if (er30 > 0.28 || er60 > 0.22 || er180 > 0.20) {
          calmStreak = 0;
          return { ok: false, tag: 'trend_er', summary: 'Blocked trending R_25 (ER ' + er30.toFixed(2) + '/' + er60.toFixed(2) + '/' + er180.toFixed(2) + ') · ' + metrics };
        }
        if (slope30 > minBarrier * 0.28 || slope60 > minBarrier * 0.33) {
          calmStreak = 0;
          return { ok: false, tag: 'slope', summary: 'Blocked directional slope (' + slope30.toFixed(2) + '/' + slope60.toFixed(2) + ') · ' + metrics };
        }
        if (emaGap > minBarrier * 0.18 || emaMacro > minBarrier * 0.25) {
          calmStreak = 0;
          return { ok: false, tag: 'ema', summary: 'Blocked MA divergence (' + emaGap.toFixed(2) + '/' + emaMacro.toFixed(2) + ') · ' + metrics };
        }
        if (vr10 > 0.70 || vr20 > 0.65 || vr30 > 0.74) {
          calmStreak = 0;
          return { ok: false, tag: 'vr', summary: 'Waiting mean-reverting range (VR ' + vr10.toFixed(2) + '/' + vr20.toFixed(2) + '/' + vr30.toFixed(2) + ') · ' + metrics };
        }
        if (std60 > minBarrier * 0.27 || sp60 > minBarrier * 1.075 || sp120 > minBarrier * 1.525) {
          calmStreak = 0;
          return { ok: false, tag: 'vol', summary: 'Blocked wide volatility (SD ' + std60.toFixed(2) + ', Box ' + sp60.toFixed(2) + '/' + sp120.toFixed(2) + ') · ' + metrics };
        }
        if (pwr < 0.91) {
          calmStreak = 0;
          return { ok: false, tag: 'pwr', summary: 'Waiting recent range stability (Hit ' + Math.round(pwr * 100) + '% < 91%) · ' + metrics };
        }
        if (meanDev180 > minBarrier * 0.45) {
          calmStreak = 0;
          return { ok: false, tag: 'overext', summary: 'Blocked macro overextension (dev ' + meanDev180.toFixed(2) + ') · ' + metrics };
        }
        if (center60 > minBarrier * 0.28 || center120 > minBarrier * 0.425) {
          calmStreak = 0;
          return { ok: false, tag: 'edge', summary: 'Waiting range centering (' + center60.toFixed(2) + '/' + center120.toFixed(2) + ') · ' + metrics };
        }

        if (peekOnly) {
          return { ok: true, tag: 'calm', summary: 'Quiet range verified (' + metrics + ')' };
        }

        if (isNewTick) calmStreak++;
        if (calmStreak < 2) {
          return { ok: false, tag: 'confirm', summary: 'Confirming quiet range (' + calmStreak + '/2 ticks) · ' + metrics };
        }

        return { ok: true, tag: 'calm', summary: 'Quiet range locked (2/2 · ' + metrics + ')' };
      }

      function assessR25TrendOutsideRegime(hiOut, loOut, durMin, peekOnly) {
        const prices = buffers['R_25'].prices;
        const isNewTick = !peekOnly && r25TickSeq !== lastAssessedOutSeq;
        if (!peekOnly) lastAssessedOutSeq = r25TickSeq;

        if (prices.length < 180) {
          outsideTrendStreak = 0;
          return {
            ok: false,
            tag: 'out_warmup',
            summary: 'Loading R_25 trend history (' + prices.length + '/180 ticks)'
          };
        }

        const p = prices.slice(-300);
        const m = p.length;
        const d = [];
        for (let i = 1; i < m; i++) d.push(Math.abs(p[i] - p[i - 1]));

        const er = (w) => {
          const win = Math.min(w, m - 1);
          const path = d.slice(-win).reduce((a, c) => a + c, 0);
          return path > 0 ? Math.abs(p[m - 1] - p[m - 1 - win]) / path : 1;
        };
        const span = (w) => {
          const sl = p.slice(-Math.min(w, m));
          return Math.max.apply(null, sl) - Math.min.apply(null, sl);
        };
        const r1 = [];
        for (let k = m - 120; k < m; k++) r1.push(p[k] - p[k - 1]);
        const v1 = r1.reduce((a, c) => a + c * c, 0) / r1.length || 1e-6;
        const vr = (q, winLen) => {
          const rq = [];
          const start = Math.max(q, m - winLen);
          for (let k = start; k < m; k++) rq.push(p[k] - p[k - q]);
          const vq = rq.reduce((a, c) => a + c * c, 0) / (rq.length || 1);
          return vq / (q * v1);
        };
        const rms = (w) => {
          const sl = d.slice(-Math.min(w, d.length));
          return Math.sqrt(sl.reduce((a, c) => a + c * c, 0) / (sl.length || 1));
        };

        const horizonTicks = Math.min(150, Math.max(30, Math.round((durMin || 2) * 30)));
        let ow = 0;
        let on = 0;
        const pStart = Math.max(0, m - Math.max(105, horizonTicks + 45));
        for (let k = pStart; k <= m - 1 - horizonTicks; k++) {
          on++;
          let touched = false;
          for (let j = k + 1; j <= k + horizonTicks; j++) {
            if (p[j] > p[k] + hiOut || p[j] < p[k] - loOut) {
              touched = true;
              break;
            }
          }
          if (touched) ow++;
        }
        const owr = on > 0 ? ow / on : 0;

        const maxB = Math.max(hiOut, loOut);
        const rms10 = rms(10);
        const rms20 = rms(20);
        const vr10 = vr(10, 120);
        const er15 = er(15);
        const sp60 = span(60);
        const d4 = p[m - 1] - p[m - 5];
        const d10 = p[m - 1] - p[m - 11];
        const d30 = p[m - 1] - p[m - 31];
        const dirAligned = (d10 > 0 && d30 > 0) || (d10 < 0 && d30 < 0);
        const d4Aligned = (d4 > 0 && d30 > 0) || (d4 < 0 && d30 < 0);
        const sl10 = p.slice(-10);
        const pullback = d30 > 0 ? Math.max.apply(null, sl10) - p[m - 1] : p[m - 1] - Math.min.apply(null, sl10);
        const dirLabel = d10 > 0 ? 'UP' : d10 < 0 ? 'DOWN' : 'FLAT';

        const metrics = dirLabel + ' · VR10 ' + vr10.toFixed(2) + ' · ER15 ' + er15.toFixed(2) + ' · RMS10 ' + rms10.toFixed(3) + ' · Touch ' + Math.round(owr * 100) + '%';

        const tol = peekOnly ? 0.90 : 1;
        const maxPullback = maxB * (peekOnly ? 0.34 : 0.28);
        const smoothTrendOk =
          er15 >= 0.40 * tol && rms10 >= maxB * 0.138 * tol && rms20 >= maxB * 0.160 * tol;
        const sharpBreakoutOk =
          er15 >= 0.22 * tol && rms10 >= maxB * 0.189 * tol && rms20 >= maxB * 0.189 * tol;

        if (!dirAligned) {
          if (!peekOnly) outsideTrendStreak = 0;
          return { ok: false, tag: 'out_dir', summary: 'Waiting aligned up/down trend (' + metrics + ')' };
        }
        if (!d4Aligned || pullback > maxPullback) {
          if (!peekOnly) outsideTrendStreak = 0;
          return { ok: false, tag: 'out_pb', summary: 'Blocked exhaustion pullback (' + pullback.toFixed(3) + ' · ' + metrics + ')' };
        }
        if (!smoothTrendOk && !sharpBreakoutOk) {
          if (!peekOnly) outsideTrendStreak = 0;
          if (rms10 >= maxB * 0.189 * tol && rms20 >= maxB * 0.189 * tol && er15 < 0.22 * tol) {
            return { ok: false, tag: 'out_er', summary: 'Waiting crisp trend push ER15 >= 0.22 (' + metrics + ')' };
          }
          return { ok: false, tag: 'out_slow', summary: 'Waiting live breakout velocity (' + metrics + ')' };
        }
        if (vr10 < 1.05 * tol) {
          if (!peekOnly) outsideTrendStreak = 0;
          return { ok: false, tag: 'out_vr', summary: 'Waiting trend continuation VR10 >= 1.05 (' + metrics + ')' };
        }
        if (sp60 < maxB * 1.35 * tol) {
          if (!peekOnly) outsideTrendStreak = 0;
          return { ok: false, tag: 'out_span', summary: 'Waiting wider breakout expansion (' + metrics + ')' };
        }
        if (owr < (peekOnly ? 0.89 : 0.93)) {
          if (!peekOnly) outsideTrendStreak = 0;
          return { ok: false, tag: 'out_hit', summary: 'Waiting >=93% outside touch rate (' + metrics + ')' };
        }

        if (peekOnly) {
          return { ok: true, tag: 'trend', summary: 'Trend breakout verified (' + metrics + ')' };
        }

        if (isNewTick) outsideTrendStreak++;
        if (outsideTrendStreak < 2) {
          return { ok: false, tag: 'out_confirm', summary: 'Confirming trend breakout (' + outsideTrendStreak + '/2) · ' + metrics };
        }

        return { ok: true, tag: 'trend', summary: 'Trend breakout locked (2/2 · ' + metrics + ')' };
      }

      function waitRecoveryEnd(endTime) {
        return new Promise((resolve, reject) => {
          const chk = setInterval(() => {
            if (!running) { clearInterval(chk); return reject(new Error('Stopped')); }
            if (Date.now() >= endTime) {
              clearInterval(chk);
              const p = buffers['R_25'].prices;
              resolve(p[p.length - 1] || 0);
            }
          }, 250);
        });
      }

      function waitOutsideRecoveryEnd(endTime, highLevel, lowLevel) {
        return new Promise((resolve, reject) => {
          let done = false;
          const cleanup = () => {
            clearInterval(chk);
            const idx = waiters.indexOf(onTick);
            if (idx >= 0) waiters.splice(idx, 1);
          };
          const onTick = (sym, q) => {
            if (done || sym !== 'R_25') return;
            if (q > highLevel || q < lowLevel) {
              done = true;
              cleanup();
              resolve(true);
            }
          };
          const chk = setInterval(() => {
            if (done) return;
            if (!running) {
              done = true;
              cleanup();
              reject(new Error('Stopped'));
              return;
            }
            if (Date.now() >= endTime) {
              done = true;
              cleanup();
              resolve(false);
            }
          }, 250);
          waiters.push(onTick);
        });
      }

      function waitContractSettlement(cid, timeoutMs) {
        return new Promise((resolve, reject) => {
          const activeWs = ws;
          if (!activeWs || activeWs.readyState !== 1) return reject(new Error('Socket closed'));
          let done = false;
          const cleanup = () => {
            clearTimeout(t);
            clearInterval(sp);
            activeWs.removeEventListener('message', handler);
          };
          const t = setTimeout(() => { if (!done) { done = true; cleanup(); reject(new Error('Recovery settlement timeout')); } }, timeoutMs);
          const sp = setInterval(() => { if (!running && !done) { done = true; cleanup(); reject(new Error('Stopped')); } }, 350);
          const handler = (ev) => {
            if (!running) return;
            let d; try { d = JSON.parse(ev.data); } catch { return; }
            const poc = d.proposal_open_contract;
            if (!poc || Number(poc.contract_id) !== Number(cid)) return;
            if (activeRecoveryTrade) {
              const es = Number(poc.entry_spot);
              if (Number.isFinite(es) && es > 0) activeRecoveryTrade.entrySpot = es;
              const hb = Number(poc.high_barrier);
              if (Number.isFinite(hb) && hb > 0) activeRecoveryTrade.highLevel = hb;
              const lb = Number(poc.low_barrier);
              if (Number.isFinite(lb) && lb > 0) activeRecoveryTrade.lowLevel = lb;
              const pVal = Number(poc.profit);
              if (Number.isFinite(pVal)) {
                activeRecoveryTrade.statusText = 'Live P/L ' + (pVal >= 0 ? '+$' : '-$') + Math.abs(pVal).toFixed(2);
              }
            }
            if (poc.is_sold === 1 || poc.is_sold === true || (poc.status && poc.status !== 'open')) {
              if (!done) { done = true; cleanup(); resolve(poc); }
            }
          };
          activeWs.addEventListener('message', handler);
          activeWs.send(JSON.stringify({ proposal_open_contract: 1, contract_id: cid, subscribe: 1 }));
        });
      }

      async function runRecoveryCycle() {
        const r25 = buffers['R_25'];
        const currentSpot = r25.prices[r25.prices.length - 1] || 0;
        if (!(currentSpot > 0)) return;

        const tp = Math.max(0.01, parseFloat(el('tp').value) || 10);
        const sl = Math.max(0.35, parseFloat(el('sl').value) || 15);
        const slRemaining = r2(sl + state.pnl);
        if (slRemaining < 0.35 || state.pnl <= -sl) {
          log('Stop Loss limit reached (-$' + Math.abs(state.pnl).toFixed(2) + '). Engine stopped.');
          stopSession(0);
          return;
        }
        const remainingRisk = (mode === 'live' && state.balance > 0) ? r2(Math.min(slRemaining, state.balance)) : slRemaining;
        if (remainingRisk < 0.35) {
          log('Account balance ($' + state.balance.toFixed(2) + ') below $0.35 minimum stake. Engine stopped.');
          stopSession(0);
          return;
        }

        const durBetweenMin = getRecDurationMin();
        const barBetween = parseBarriers();
        const minBetween = Math.min(barBetween.hiMag, barBetween.loMag);

        const durOutMin = getRecOutDurationMin();
        const barOut = parseOutsideBarriers();

        const isOutside = recoveryStrategy === 'goes_outside';
        const selectedContract = isOutside ? 'UPORDOWN' : 'EXPIRYRANGE';
        const activeRegime = isOutside
          ? assessR25TrendOutsideRegime(barOut.hiMag, barOut.loMag, durOutMin)
          : assessR25RecoveryRegime(minBetween, durBetweenMin);
        recoveryGateText = activeRegime.summary;

        if (!activeRegime.ok) {
          if (lastGateLogTag !== activeRegime.tag) {
            lastGateLogTag = activeRegime.tag;
            log(recoveryGateText);
          }
          renderRecoveryMonitor();
          return;
        }
        lastGateLogTag = '';
        calmStreak = 0;
        outsideTrendStreak = 0;

        const durMin = isOutside ? durOutMin : durBetweenMin;
        const bar = isOutside ? barOut : barBetween;
        const targetPoolAmount = r2(state.lossPool);
        const contractLabel = isOutside ? 'Goes Outside' : 'Ends Between';
        const roundNum = state.recRounds + 1;
        const stepUsed = Math.max(1, state.step);

        state.busy = true;
        try {
          let profit = 0;
          let usedStake = 0;
          let expectedPayout = 0;

          if (mode === 'paper') {
            const paperYield = isOutside ? 0.08 : 0.18;
            usedStake = calcRecoveryStake(targetPoolAmount, paperYield, remainingRisk);
            if (usedStake < 0.35) {
              log('Remaining Stop Loss below $0.35 minimum stake. Engine stopped.');
              stopSession(0);
              return;
            }
            while (r2(usedStake * paperYield) < targetPoolAmount && usedStake + 0.01 <= remainingRisk) {
              usedStake = r2(usedStake + 0.01);
            }
            const paperMaxNet = r2(usedStake * paperYield);
            if (paperMaxNet < targetPoolAmount) {
              const fullNeeded = calcRecoveryStake(targetPoolAmount, paperYield, 1e9);
              log('Cap notice: Full 1-shot recovery of $' + targetPoolAmount.toFixed(2) + ' needs $' + fullNeeded.toFixed(2) + ' stake, but Stop Loss ($' + slRemaining.toFixed(2) + ') caps stake at $' + usedStake.toFixed(2) + ' (+$' + paperMaxNet.toFixed(2) + ' max win).');
            }
            expectedPayout = r2(usedStake * (1 + paperYield));

            const entrySpot = currentSpot;
            const highLevel = Number((entrySpot + bar.highOffset).toFixed(r25.def.pip));
            const lowLevel = Number((entrySpot + bar.lowOffset).toFixed(r25.def.pip));
            const endTime = Date.now() + durMin * 60 * 1000;
            activeRecoveryTrade = {
              status: 'OPEN', symbol: 'R_25', contractType: selectedContract,
              spot: entrySpot, entrySpot: entrySpot,
              highLevel: highLevel, lowLevel: lowLevel,
              highStr: bar.highStr, lowStr: bar.lowStr,
              stake: usedStake, payout: expectedPayout,
              endTime: endTime,
              statusText: isOutside ? 'Tracking breakout trend' : 'Inside barrier zone'
            };
            renderKpis();
            log('Recovery #' + roundNum + ' [S' + stepUsed + ' · Pool $' + state.lossPool.toFixed(2) + '] [PAPER] ' + activeRegime.summary + ' -> R_25 ' + contractLabel + ' ($' + usedStake.toFixed(2) + ', ' + bar.lowStr + '/' + bar.highStr + ', ' + durMin + 'm)');

            let won = false;
            if (isOutside) {
              won = await waitOutsideRecoveryEnd(endTime, highLevel, lowLevel);
            } else {
              const exitSpot = await waitRecoveryEnd(endTime);
              won = exitSpot < highLevel && exitSpot > lowLevel;
            }
            profit = won ? r2(usedStake * paperYield) : -usedStake;
          } else {
            const symKey = isPat ? 'underlying_symbol' : 'symbol';
            const altKey = isPat ? 'symbol' : 'underlying_symbol';
            const makePayload = (key, amt) => {
              const p = {
                proposal: 1, amount: amt, basis: 'stake', contract_type: selectedContract,
                currency: state.currency, duration: durMin, duration_unit: 'm',
                barrier: bar.highStr, barrier2: bar.lowStr
              };
              p[key] = 'R_25';
              return p;
            };
            const fetchProposal = async (amt) => {
              try {
                return await sendRpc(makePayload(symKey, amt));
              } catch (propErr) {
                const pm = String((propErr && propErr.message) || '').toLowerCase();
                if (pm.includes('symbol') || pm.includes('property') || pm.includes('unexpected') || pm.includes('additional') || pm.includes('required')) {
                  return await sendRpc(makePayload(altKey, amt));
                }
                throw propErr;
              }
            };

            const probeStake = r2(Math.max(0.35, Math.min(5, remainingRisk)));
            let prop = await fetchProposal(probeStake);
            if (!prop || !prop.proposal || !prop.proposal.id) throw new Error('Vol 25 ' + contractLabel + ' (' + selectedContract + ') proposal unavailable');

            let qAsk = r2(Number(prop.proposal.ask_price || probeStake));
            let qPay = r2(Number(prop.proposal.payout || 0));
            let qYield = qAsk > 0 ? (qPay - qAsk) / qAsk : 0;
            if (!(qYield > 0.01)) {
              throw new Error(selectedContract + ' payout too low (' + (qYield * 100).toFixed(1) + '%)');
            }

            usedStake = calcRecoveryStake(targetPoolAmount, qYield, remainingRisk);
            if (usedStake < 0.35) throw new Error('Remaining Stop Loss / balance below $0.35 minimum stake');

            if (Math.abs(usedStake - qAsk) >= 0.01) {
              prop = await fetchProposal(usedStake);
              if (!prop || !prop.proposal || !prop.proposal.id) throw new Error('Recovery ' + selectedContract + ' proposal unavailable');
            }

            for (let pass = 0; pass < 5; pass++) {
              qAsk = r2(Number(prop.proposal.ask_price || usedStake));
              qPay = r2(Number(prop.proposal.payout || 0));
              const qNet = r2(qPay - qAsk);
              qYield = qAsk > 0 ? (qPay - qAsk) / qAsk : qYield;
              if (qNet >= targetPoolAmount || usedStake >= remainingRisk || !(qYield > 0.01)) {
                break;
              }
              const deficit = r2(targetPoolAmount - qNet);
              const stepUp = Math.max(0.01, Math.ceil(Number(((deficit / qYield) * 100).toFixed(6))) / 100);
              const fromYield = calcRecoveryStake(targetPoolAmount, qYield, remainingRisk);
              const nextStake = r2(Math.min(remainingRisk, Math.max(fromYield, usedStake + stepUp)));
              if (nextStake <= usedStake) break;
              usedStake = nextStake;
              prop = await fetchProposal(usedStake);
              if (!prop || !prop.proposal || !prop.proposal.id) throw new Error('Refined ' + selectedContract + ' proposal unavailable');
            }

            const quotedAsk = r2(Number(prop.proposal.ask_price || usedStake));
            expectedPayout = r2(Number(prop.proposal.payout || 0));
            const expectedNet = r2(expectedPayout - quotedAsk);
            const finalYield = quotedAsk > 0 ? expectedNet / quotedAsk : qYield;
            if (quotedAsk > r2(remainingRisk + 0.02)) {
              throw new Error('Quoted stake ($' + quotedAsk.toFixed(2) + ') exceeds remaining risk ($' + remainingRisk.toFixed(2) + ')');
            }

            if (expectedNet < targetPoolAmount) {
              const fullNeeded = calcRecoveryStake(targetPoolAmount, Math.max(0.015, finalYield), 1e9);
              const capByBalance = mode === 'live' && state.balance > 0 && state.balance < slRemaining;
              const capReason = capByBalance ? ('Balance ($' + state.balance.toFixed(2) + ')') : ('Stop Loss ($' + slRemaining.toFixed(2) + ' remaining)');
              log('Cap notice: Full 1-shot recovery of $' + targetPoolAmount.toFixed(2) + ' needs ~$' + fullNeeded.toFixed(2) + ' stake, but ' + capReason + ' caps stake at $' + quotedAsk.toFixed(2) + ' (+$' + expectedNet.toFixed(2) + ' max win, leaving $' + r2(targetPoolAmount - expectedNet).toFixed(2) + ').');
            }

            const preBuyCheck = isOutside
              ? assessR25TrendOutsideRegime(barOut.hiMag, barOut.loMag, durOutMin, true)
              : assessR25RecoveryRegime(minBetween, durBetweenMin, true);
            if (!preBuyCheck.ok) {
              recoveryGateText = preBuyCheck.summary;
              throw new Error('Market shifted before buy (' + preBuyCheck.summary + ')');
            }

            const pctStr = quotedAsk > 0 ? ((expectedNet / quotedAsk) * 100).toFixed(1) : '0.0';
            log('Recovery #' + roundNum + ' [S' + stepUsed + ' · Pool $' + state.lossPool.toFixed(2) + '] ' + activeRegime.summary + ' -> R_25 ' + selectedContract + ' $' + quotedAsk.toFixed(2) + ' (+$' + expectedNet.toFixed(2) + ' / +' + pctStr + '% · ' + bar.lowStr + '/' + bar.highStr + ' · ' + durMin + 'm)');

            const preTradeBalance = state.balance;
            const buyRes = await sendRpc({ buy: prop.proposal.id, price: quotedAsk });
            if (!buyRes || !buyRes.buy || !buyRes.buy.contract_id) throw new Error(selectedContract + ' buy failed');
            usedStake = r2(Number(buyRes.buy.buy_price || quotedAsk));

            const propSpot = Number(prop.proposal.spot);
            const entrySpot = Number.isFinite(propSpot) && propSpot > 0 ? propSpot : (r25.prices[r25.prices.length - 1] || currentSpot);
            const det = prop.proposal.contract_details || {};
            const detHi = Number(det.high_barrier);
            const detLo = Number(det.low_barrier);
            const highLevel = Number.isFinite(detHi) && detHi > 0 ? detHi : Number((entrySpot + bar.highOffset).toFixed(r25.def.pip));
            const lowLevel = Number.isFinite(detLo) && detLo > 0 ? detLo : Number((entrySpot + bar.lowOffset).toFixed(r25.def.pip));
            const endTime = Date.now() + durMin * 60 * 1000;
            activeRecoveryTrade = {
              status: 'OPEN', symbol: 'R_25', contractType: selectedContract,
              spot: r25.prices[r25.prices.length - 1] || entrySpot, entrySpot: entrySpot,
              highLevel: highLevel, lowLevel: lowLevel,
              highStr: bar.highStr, lowStr: bar.lowStr,
              stake: usedStake, payout: expectedPayout,
              endTime: endTime, statusText: 'Opened #' + buyRes.buy.contract_id
            };
            renderKpis();

            const timeoutMs = Math.max(60000, durMin * 60 * 1000 + 45000);
            const settled = await waitContractSettlement(buyRes.buy.contract_id, timeoutMs);
            const settledBuy = Number(settled.buy_price);
            if (Number.isFinite(settledBuy) && settledBuy > 0) {
              usedStake = r2(settledBuy);
            }
            const rawProfit = Number(settled.profit);
            const rawSell = Number(settled.sell_price);
            profit = Number.isFinite(rawProfit)
              ? r2(rawProfit)
              : (Number.isFinite(rawSell) ? r2(rawSell - usedStake) : 0);
            const balSnap = await sendRpc({ balance: 1 }).catch(() => null);
            const snapBal = Number(balSnap && balSnap.balance && balSnap.balance.balance);
            state.balance = Number.isFinite(snapBal) ? r2(snapBal) : r2(preTradeBalance + profit);
          }

          activeRecoveryTrade = null;
          if (!running) return;

          state.recRounds = roundNum;
          state.pnl = r2(state.pnl + profit);
          if (mode === 'paper') {
            state.balance = r2(state.balance + profit);
          }

          addLedger({ label: 'Vol 25', target: contractLabel + ' (' + bar.lowStr + '/' + bar.highStr + ' · ' + durMin + 'm)', stake: usedStake, profit: profit, step: stepUsed });

          if (profit >= 0) {
            state.lossPool = Math.max(0, r2(state.lossPool - profit));
            calmStreak = 0;
            outsideTrendStreak = 0;
            if (state.lossPool === 0) {
              state.step = 0;
              recoveryGateText = '';
              log('Recovery #' + roundNum + ' WIN (+$' + profit.toFixed(2) + ') -> Loss cleared! Returning to Main Strategy.');
            } else {
              log('Recovery #' + roundNum + ' PARTIAL (+$' + profit.toFixed(2) + ') -> Remaining pool $' + state.lossPool.toFixed(2));
            }
            state.cooldownUntil = Date.now() + 3000;
          } else {
            state.lossPool = r2(state.lossPool + Math.abs(profit));
            state.step = stepUsed + 1;
            calmStreak = 0;
            outsideTrendStreak = 0;
            state.cooldownUntil = Date.now() + (isOutside ? 30000 : 45000);
            log('Recovery #' + roundNum + ' LOSS (-$' + Math.abs(profit).toFixed(2) + ') -> Pool $' + state.lossPool.toFixed(2) + ' (S' + state.step + ') · Cooling ' + (isOutside ? 30 : 45) + 's');
          }

          renderKpis();

          if (state.pnl >= tp) {
            const waitSecs = getTpCooldownSeconds();
            if (waitSecs > 0) {
              log('Take Profit reached (+$' + state.pnl.toFixed(2) + ' / $' + tp.toFixed(2) + '). Waiting ' + formatWaitDuration(waitSecs) + ' before next round.');
              stopSession(waitSecs);
            } else {
              log('Take Profit reached (+$' + state.pnl.toFixed(2) + ' / $' + tp.toFixed(2) + '). Engine stopped.');
              stopSession(0);
            }
          } else if (state.pnl <= -sl) {
            log('Stop Loss reached (-$' + Math.abs(state.pnl).toFixed(2) + ' / -$' + sl.toFixed(2) + '). Engine stopped.');
            stopSession(0);
          }
        } catch (err) {
          activeRecoveryTrade = null;
          if (running) {
            log('Recovery cycle skipped: ' + err.message);
            state.cooldownUntil = Date.now() + 4000;
          }
        } finally {
          activeRecoveryTrade = null;
          state.busy = false;
          renderKpis();
        }
      }

      function clearTransport() {
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
        if (simTimer) { clearInterval(simTimer); simTimer = null; }
        pending.forEach((p) => { clearTimeout(p.timer); p.reject(new Error('Reconnecting')); });
        pending.clear();
        if (ws) {
          const old = ws;
          ws = null;
          try { old.onclose = null; old.close(); } catch {}
        }
      }

      function scheduleReconnect(reason) {
        if (!running || reconnectTimer || connecting) return;
        log(reason);
        el('connText').textContent = 'Reconnecting...';
        clearTransport();
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          if (running) void connectTransport();
        }, 2500);
      }

      async function connectTransport() {
        if (!running || connecting) return;
        connecting = true;
        r25HistorySynced = false;
        r25SeedPending = false;
        lastR25SeedAttempt = 0;
        calmStreak = 0;
        outsideTrendStreak = 0;
        clearTransport();
        try {
          if (mode === 'live') {
            const tok = cleanAscii(el('token').value);
            const acct = cleanAscii(accountEnv === 'real' ? el('realAccountId').value : el('demoAccountId').value);
            const appId = cleanAscii(el('appId').value) || '1089';
            const envTag = accountEnv === 'real' ? 'Real' : 'Demo';
            if (authMethod === 'pat') {
              isPat = true;
              const resp = await fetch('https://api.derivws.com/trading/v1/options/accounts/' + encodeURIComponent(acct) + '/otp', {
                method: 'POST',
                headers: {
                  'Authorization': 'Bearer ' + tok,
                  'Deriv-App-ID': appId,
                  'Content-Type': 'application/json'
                }
              });
              const rawText = await resp.text().catch(() => '');
              let j = null;
              try { j = rawText ? JSON.parse(rawText) : null; } catch {}
              if (!resp.ok) {
                throw new Error('PAT OTP failed (' + resp.status + '): ' + ((j && j.message) || rawText.slice(0, 140) || resp.statusText));
              }
              const wsUrl = (j && j.data && j.data.url) || (j && j.url);
              if (!wsUrl) throw new Error('PAT OTP response missing WebSocket URL.');
              await openWs(wsUrl);
              const bal = await sendRpc({ balance: 1 });
              if (bal.balance) {
                const bVal = Number(bal.balance.balance);
                if (Number.isFinite(bVal)) state.balance = r2(bVal);
                state.currency = bal.balance.currency || 'USD';
              }
              sendRpc({ balance: 1, subscribe: 1 }).catch(() => {});
            } else {
              isPat = false;
              await openWs('wss://ws.derivws.com/websockets/v3?app_id=' + encodeURIComponent(appId));
              const auth = await sendRpc({ authorize: tok });
              const authBal = Number(auth && auth.authorize && auth.authorize.balance);
              if (Number.isFinite(authBal)) state.balance = r2(authBal);
              state.currency = (auth && auth.authorize && auth.authorize.currency) || 'USD';
              sendRpc({ balance: 1, subscribe: 1 }).catch(() => {});
            }
            if (!running || !ws) return;
            MARKETS.forEach((m) => ws.send(JSON.stringify({ ticks: m.symbol, subscribe: 1 })));
            try { ws.send(JSON.stringify({ ticks_history: 'R_25', count: 360, end: 'latest', style: 'ticks' })); } catch {}
            void ensureR25HistorySeed(true);
            el('connText').textContent = 'Live · ' + envTag;
            log(envTag + ' session connected. Streaming Volatility Indices...');
            renderKpis();
          } else {
            try {
              await openWs('wss://api.derivws.com/trading/v1/options/ws/public');
              if (!running || !ws) return;
              MARKETS.forEach((m) => ws.send(JSON.stringify({ ticks: m.symbol, subscribe: 1 })));
              try { ws.send(JSON.stringify({ ticks_history: 'R_25', count: 360, end: 'latest', style: 'ticks' })); } catch {}
              void ensureR25HistorySeed(true);
              el('connText').textContent = 'Paper · Live Deriv Ticks';
              log('Paper Dry-Run connected to Deriv public ticks.');
            } catch {
              if (!running) return;
              el('connText').textContent = 'Paper · Synthetic Sim';
              log('Offline simulator active.');
              MARKETS.forEach((m) => {
                const count = m.symbol === 'R_25' ? 200 : 32;
                const stepFactor = m.symbol === 'R_25' ? 0.00018 : 0.0005;
                for (let i = 0; i < count; i++) {
                  buffers[m.symbol].sim += (Math.random() - 0.5) * m.seed * stepFactor;
                  pushTick(m.symbol, Number(buffers[m.symbol].sim.toFixed(m.pip)));
                }
              });
              simTimer = setInterval(() => {
                MARKETS.forEach((m) => {
                  const stepFactor = m.symbol === 'R_25' ? 0.00018 : 0.0006;
                  buffers[m.symbol].sim += (Math.random() - 0.5) * m.seed * stepFactor;
                  pushTick(m.symbol, Number(buffers[m.symbol].sim.toFixed(m.pip)));
                });
              }, 950);
            }
          }
        } catch (err) {
          connecting = false;
          scheduleReconnect('Connection error (' + err.message + ') — retrying in 2.5s...');
          return;
        }
        connecting = false;
      }

      async function ensureR25HistorySeed(immediate) {
        if (r25SeedPending) return;
        if (!immediate) {
          await new Promise((r) => setTimeout(r, 800));
        }
        if (!running || r25HistorySynced || buffers['R_25'].prices.length >= 180) return;
        r25SeedPending = true;
        lastR25SeedAttempt = Date.now();
        try {
          await new Promise((resolve) => {
            let done = false;
            const pub = new WebSocket('wss://api.derivws.com/trading/v1/options/ws/public');
            const finish = () => {
              if (done) return;
              done = true;
              clearTimeout(t);
              try { pub.close(); } catch {}
              resolve();
            };
            const t = setTimeout(finish, 7500);
            pub.onopen = () => {
              pub.send(JSON.stringify({ req_id: 1, ticks_history: 'R_25', count: 360, end: 'latest', style: 'ticks' }));
            };
            pub.onmessage = (ev) => {
              try {
                const d = JSON.parse(ev.data);
                if (d.history && Array.isArray(d.history.prices) && d.history.prices.length > 0) {
                  if (!r25HistorySynced && buffers['R_25'].prices.length < 360) {
                    seedHistory('R_25', d.history.prices.map(Number));
                  }
                  finish();
                  return;
                }
                if (d.error) finish();
              } catch {}
            };
            pub.onerror = finish;
            pub.onclose = finish;
          });
        } catch {}
        finally {
          r25SeedPending = false;
        }
      }

      async function startSession() {
        clearTpCooldown();
        if (mode === 'live') {
          const tok = cleanAscii(el('token').value);
          const acct = cleanAscii(accountEnv === 'real' ? el('realAccountId').value : el('demoAccountId').value);
          if (!tok) { log('Missing token.'); return; }
          if (authMethod === 'pat' && !acct) {
            log('Missing ' + (accountEnv === 'real' ? 'Real' : 'Demo') + ' Account ID for PAT OTP.');
            return;
          }
        }

        running = true;
        activeRecoveryTrade = null;
        recoveryGateText = '';
        lastGateLogTag = '';
        calmStreak = 0;
        outsideTrendStreak = 0;
        lastAssessedR25Seq = -1;
        lastAssessedOutSeq = -1;
        r25HistorySynced = false;
        MARKETS.forEach((m) => {
          buffers[m.symbol].prices = [];
          buffers[m.symbol].digits = [];
        });
        el('startBtn').textContent = 'Stop Engine';
        el('startBtn').classList.add('stop');

        if (worker) { worker.postMessage('stop'); worker.terminate(); worker = null; }
        const code = 'let i=setInterval(()=>postMessage(1),500);onmessage=e=>{if(e.data==="stop"){clearInterval(i);close();}};';
        worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
        worker.onmessage = () => {
          if (!running) return;
          const now = Date.now();
          if (ws && ws.readyState === 1 && now - state.lastPing > 24000) {
            state.lastPing = now;
            ws.send(JSON.stringify({ ping: 1 }));
          }
          if (mode === 'live' && ws && ws.readyState === 1 && state.lastMsg > 0 && now - state.lastMsg > 45000) {
            scheduleReconnect('Stale socket detected — reconnecting...');
            return;
          }
          if (buffers['R_25'].prices.length < 180 && !r25HistorySynced && !r25SeedPending && now - lastR25SeedAttempt >= 4000) {
            void ensureR25HistorySeed(true);
          }
          const rows = evaluateAll();
          const transportReady = mode === 'paper' || (ws && ws.readyState === 1);
          if (transportReady && !state.busy && now >= state.cooldownUntil) {
            if (state.lossPool > 0) {
              if (buffers['R_25'].prices.length > 0) void runRecoveryCycle();
            } else {
              recoveryGateText = '';
              lastGateLogTag = '';
              calmStreak = 0;
              outsideTrendStreak = 0;
              const pick = rows.find((r) => r.contract && r.def.symbol !== state.avoidSymbol) || rows.find((r) => r.contract);
              if (pick) void runOneCycle(pick);
            }
          }
        };

        await connectTransport();
      }

      function stopSession(repeatSeconds) {
        clearTpCooldown();
        running = false;
        connecting = false;
        activeRecoveryTrade = null;
        recoveryGateText = '';
        lastGateLogTag = '';
        calmStreak = 0;
        outsideTrendStreak = 0;
        if (worker) { worker.postMessage('stop'); worker.terminate(); worker = null; }
        clearTransport();
        while (waiters.length) waiters.pop();

        if (repeatSeconds && repeatSeconds > 0) {
          const targetAt = Date.now() + repeatSeconds * 1000;
          el('startBtn').textContent = 'Cancel TP Wait';
          el('startBtn').classList.add('stop');
          const updateWaitLabel = () => {
            const remSec = Math.max(0, Math.ceil((targetAt - Date.now()) / 1000));
            const mm = Math.floor(remSec / 60);
            const ss = remSec % 60;
            el('connText').textContent = 'TP Wait · ' + mm + 'm ' + String(ss).padStart(2, '0') + 's';
          };
          updateWaitLabel();
          tpCooldownTick = setInterval(updateWaitLabel, 1000);
          tpCooldownTimer = setTimeout(() => {
            clearTpCooldown();
            state.pnl = 0; state.lossPool = 0; state.step = 0; state.recRounds = 0;
            state.avoidSymbol = null; state.cooldownUntil = 0;
            if (mode === 'paper') state.balance = 1000;
            renderKpis();
            log('TP cooldown (' + formatWaitDuration(repeatSeconds) + ') finished — starting next round.');
            void startSession();
          }, repeatSeconds * 1000);
        } else {
          el('startBtn').textContent = 'Start Engine';
          el('startBtn').classList.remove('stop');
          el('connText').textContent = 'Stopped';
          renderKpis();
        }
      }

      el('startBtn').onclick = () => {
        if (running || tpCooldownTimer) stopSession(0);
        else void startSession();
      };
      el('resetBtn').onclick = () => {
        if (running || tpCooldownTimer) stopSession(0);
        state.pnl = 0; state.lossPool = 0; state.step = 0; state.recRounds = 0;
        activeRecoveryTrade = null;
        recoveryGateText = '';
        lastGateLogTag = '';
        calmStreak = 0;
        outsideTrendStreak = 0;
        state.avoidSymbol = null; state.cooldownUntil = 0;
        if (mode === 'paper') state.balance = 1000;
        el('ledgerBody').innerHTML = '<tr><td colspan="6" style="color:var(--muted);">No trades executed yet.</td></tr>';
        el('logBox').innerHTML = '';
        renderKpis();
      };
      renderKpis();
    })();
  </script>
</body>
</html>`;
