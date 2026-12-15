export const STANDALONE_BOT_HTML = `<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SteadyEdge — Differs/Accu + Vol 25 Dual Recovery (Standalone)</title>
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
    body {
      margin: 0; background: var(--bg); color: var(--text);
      font-family: "DM Sans", system-ui, sans-serif; line-height: 1.5;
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
          <input id="tp" type="number" step="0.5" min="0.5" value="10" />
        </div>
        <div class="field">
          <label for="sl">Stop Loss (USD)</label>
          <input id="sl" type="number" step="0.5" min="0.35" value="15" />
        </div>
        <div class="field">
          <label for="tpCooldown">Wait After TP (min)</label>
          <input id="tpCooldown" type="number" step="1" min="0" max="1440" value="38" />
        </div>
      </div>

      <div class="divider">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <span style="font-size:12px;font-weight:600;">Recovery · Vol 25 Dual Range/Ends</span>
          <div style="display:flex;align-items:center;gap:6px;">
            <label for="recDuration" style="font-size:11px;color:var(--muted);">Dur (min)</label>
            <input id="recDuration" type="number" step="1" min="1" max="60" value="2" style="width:54px;background:var(--bg);color:var(--text);border:1px solid var(--input-border);border-radius:8px;padding:4px 6px;font-size:12px;text-align:right;font-family:'JetBrains Mono',monospace;" />
          </div>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;font-weight:500;">Stays Between (RANGE)</div>
        <div class="row2" style="margin-bottom:8px;">
          <div class="field" style="margin-bottom:0;">
            <label for="recRangeHigh">High (+)</label>
            <input id="recRangeHigh" class="mono" type="text" value="+0.900" />
          </div>
          <div class="field" style="margin-bottom:0;">
            <label for="recRangeLow">Low (-)</label>
            <input id="recRangeLow" class="mono" type="text" value="-0.900" />
          </div>
        </div>
        <div style="font-size:11px;color:var(--muted);margin-bottom:4px;font-weight:500;">Ends Outside (EXPIRYMISS)</div>
        <div class="row2">
          <div class="field" style="margin-bottom:0;">
            <label for="recMissHigh">High (+)</label>
            <input id="recMissHigh" class="mono" type="text" value="+2.000" />
          </div>
          <div class="field" style="margin-bottom:0;">
            <label for="recMissLow">Low (-)</label>
            <input id="recMissLow" class="mono" type="text" value="-2.000" />
          </div>
        </div>
      </div>

      <button id="startBtn" class="btn" type="button">Start Engine</button>
      <button id="resetBtn" class="btn-ghost" type="button">Reset Session</button>
      <div class="status-line" id="reasonText">Main: Differs + Accu · Loss Recovery: Vol 25 Dual Range/Ends (stake scales to recover loss only)</div>
    </section>

    <section style="display:flex;flex-direction:column;gap:16px;">
      <div class="kpis">
        <div class="kpi"><div class="k-label">Session P/L</div><div class="k-val mono" id="kPnl">$0.00</div></div>
        <div class="kpi"><div class="k-label">Balance</div><div class="k-val mono" id="kBal">$1000.00</div></div>
        <div class="kpi"><div class="k-label">TP / SL</div><div class="k-val mono" id="kTargets">+$10 / -$15</div></div>
        <div class="kpi"><div class="k-label">Recovery Pool</div><div class="k-val mono" id="kStep">Base ($1.00)</div></div>
      </div>

      <div class="panel" id="recPanel" style="display:none;border-color:var(--amber);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <h3 style="font-size:15px;">Vol 25 Dual Recovery Monitor (R_25)</h3>
          <span class="mono amber" style="font-size:12px;font-weight:600;" id="recWaitText">Active</span>
        </div>
        <table>
          <thead>
            <tr><th>Leg / Market</th><th class="num">Spot / Stake</th><th class="num">Low Barrier</th><th class="num">High Barrier</th><th>Live Status</th></tr>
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

      let activeRecoveryPair = null;
      let state = {
        balance: 1000, currency: 'USD', pnl: 0, lossPool: 0,
        step: 0, recRounds: 0, cooldownUntil: 0, busy: false, lastMsg: 0, lastPing: 0, avoidSymbol: null
      };

      const el = (id) => document.getElementById(id);
      const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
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
        const rHi = parseBarrierField('recRangeHigh', 0.9);
        const rLo = parseBarrierField('recRangeLow', 0.9);
        const mHi = parseBarrierField('recMissHigh', 2.0);
        const mLo = parseBarrierField('recMissLow', 2.0);
        return {
          rangeHighOffset: rHi,
          rangeLowOffset: -rLo,
          rangeHighStr: '+' + rHi.toFixed(3),
          rangeLowStr: '-' + rLo.toFixed(3),
          missHighOffset: mHi,
          missLowOffset: -mLo,
          missHighStr: '+' + mHi.toFixed(3),
          missLowStr: '-' + mLo.toFixed(3)
        };
      }

      function getRecDurationMin() {
        const d = parseInt(el('recDuration').value, 10);
        return Number.isFinite(d) && d >= 1 ? Math.min(60, d) : 2;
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
          ' · Loss Recovery: Vol 25 Dual Range/Ends (stake scales to recover loss only)';
      }

      el('modePaper').onclick = () => { if (!running) { mode = 'paper'; syncUiControls(); } };
      el('modeLive').onclick = () => { if (!running) { mode = 'live'; syncUiControls(); } };
      el('stratHybrid').onclick = () => { mainStrategy = 'differ_accu'; syncUiControls(); };
      el('stratDiffer').onclick = () => { mainStrategy = 'differ_only'; syncUiControls(); };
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

      function pushTick(sym, quote) {
        const b = buffers[sym];
        if (!b || !Number.isFinite(quote)) return;
        b.prices.push(quote);
        const s = quote.toFixed(b.def.pip);
        b.digits.push(parseInt(s[s.length - 1], 10) || 0);
        if (b.prices.length > 100) { b.prices.shift(); b.digits.shift(); }
        if (activeRecoveryPair && sym === 'R_25') {
          activeRecoveryPair.spot = quote;
          if (quote >= activeRecoveryPair.rangeHighLevel || quote <= activeRecoveryPair.rangeLowLevel) {
            activeRecoveryPair.touchedOutside = true;
          }
          if (!activeRecoveryPair.rangeText.startsWith('Live P/L') && !activeRecoveryPair.rangeText.startsWith('Opened #')) {
            activeRecoveryPair.rangeText = activeRecoveryPair.touchedOutside ? 'Touched barrier' : 'Inside barrier';
          }
          if (!activeRecoveryPair.missText.startsWith('Live P/L') && !activeRecoveryPair.missText.startsWith('Opened #')) {
            const isOut = quote > activeRecoveryPair.missHighLevel || quote < activeRecoveryPair.missLowLevel;
            activeRecoveryPair.missText = isOut ? 'Currently outside' : 'Currently inside';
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
        if (state.lossPool <= 0 && !activeRecoveryPair) {
          panel.style.display = 'none';
          return;
        }
        panel.style.display = 'block';
        if (!activeRecoveryPair) {
          el('recWaitText').textContent = 'Target: $' + state.lossPool.toFixed(2);
          el('recBody').innerHTML = '<tr><td colspan="5" style="color:var(--muted);">Preparing Vol 25 Dual Range/Ends recovery pair to clear $' + state.lossPool.toFixed(2) + ' loss...</td></tr>';
          return;
        }
        const remSec = Math.max(0, Math.ceil((activeRecoveryPair.endTime - Date.now()) / 1000));
        const remTxt = Math.floor(remSec / 60) + 'm ' + String(remSec % 60).padStart(2, '0') + 's left';
        el('recWaitText').textContent = remTxt;
        el('recBody').innerHTML =
          '<tr>' +
            '<td><strong>Vol 25 (R_25)</strong> · Spot / Entry</td>' +
            '<td class="num mono">' + activeRecoveryPair.spot.toFixed(3) + ' / ' + activeRecoveryPair.entrySpot.toFixed(3) + '</td>' +
            '<td class="num mono" style="color:var(--muted);">—</td>' +
            '<td class="num mono" style="color:var(--muted);">—</td>' +
            '<td class="mono">' + remTxt + '</td>' +
          '</tr>' +
          '<tr>' +
            '<td>Leg 1 · Stays Between (RANGE)</td>' +
            '<td class="num mono">$' + activeRecoveryPair.stakeRange.toFixed(2) + '</td>' +
            '<td class="num mono">' + activeRecoveryPair.rangeLowLevel.toFixed(3) + ' (' + activeRecoveryPair.rangeLowStr + ')</td>' +
            '<td class="num mono">' + activeRecoveryPair.rangeHighLevel.toFixed(3) + ' (' + activeRecoveryPair.rangeHighStr + ')</td>' +
            '<td class="mono">' + activeRecoveryPair.rangeText + '</td>' +
          '</tr>' +
          '<tr>' +
            '<td>Leg 2 · Ends Outside (EXPIRYMISS)</td>' +
            '<td class="num mono">$' + activeRecoveryPair.stakeMiss.toFixed(2) + '</td>' +
            '<td class="num mono">' + activeRecoveryPair.missLowLevel.toFixed(3) + ' (' + activeRecoveryPair.missLowStr + ')</td>' +
            '<td class="num mono">' + activeRecoveryPair.missHighLevel.toFixed(3) + ' (' + activeRecoveryPair.missHighStr + ')</td>' +
            '<td class="mono">' + activeRecoveryPair.missText + '</td>' +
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
        const tp = Math.max(0.5, parseFloat(el('tp').value) || 10);
        const sl = Math.max(0.35, parseFloat(el('sl').value) || 15);
        el('kTargets').textContent = '+$' + (tp % 1 === 0 ? tp.toFixed(0) : tp.toFixed(2)) + ' / -$' + (sl % 1 === 0 ? sl.toFixed(0) : sl.toFixed(2));
        const baseStake = Math.max(0.35, parseFloat(el('stake').value) || 1);
        const stepEl = el('kStep');
        stepEl.textContent = state.lossPool > 0
          ? 'Rec $' + state.lossPool.toFixed(2) + ' (S' + state.step + ')'
          : 'Base ($' + baseStake.toFixed(2) + ')';
        stepEl.className = 'k-val mono ' + (state.lossPool > 0 ? 'amber' : '');
        renderRecoveryMonitor();
      }
      el('tp').addEventListener('input', renderKpis);
      el('sl').addEventListener('input', renderKpis);
      el('stake').addEventListener('input', renderKpis);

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
            if (d.tick) pushTick(d.tick.symbol || d.tick.underlying_symbol, Number(d.tick.quote));
            if (d.balance && typeof d.balance.balance === 'number') { state.balance = d.balance.balance; renderKpis(); }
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

      function calcDualRecoveryStakes(lossPool, multRange, multMiss, remainingRisk) {
        if (remainingRisk < 0.70) {
          return { ok: false, reason: 'Remaining Stop Loss risk below $0.70 minimum dual recovery pair' };
        }
        if (!(multRange > 1.01 && multMiss > 1.01)) {
          return { ok: false, reason: 'Payout multipliers too low (RANGE ' + multRange.toFixed(2) + 'x, MISS ' + multMiss.toFixed(2) + 'x)' };
        }
        const invSum = (1 / multRange) + (1 / multMiss);
        if (!(invSum > 0 && invSum < 0.99)) {
          return { ok: false, reason: 'Payouts too low to cover opposite leg (RANGE ' + multRange.toFixed(2) + 'x, MISS ' + multMiss.toFixed(2) + 'x)' };
        }

        const maxPair = r2(remainingRisk);
        const pairNetYield = (1 / invSum) - 1;
        const wRange = (1 / multRange) / invSum;
        const wMiss = (1 / multMiss) / invSum;

        const minTotalForLegs = Math.max(
          Math.ceil((0.35 / wRange) * 100) / 100,
          Math.ceil((0.35 / wMiss) * 100) / 100
        );
        const neededForLoss = lossPool > 0 ? Math.ceil((lossPool / pairNetYield) * 100) / 100 : minTotalForLegs;
        let targetTotal = Math.max(minTotalForLegs, neededForLoss);
        if (targetTotal > maxPair) targetTotal = maxPair;

        let sRange = Math.max(0.35, Math.floor((targetTotal * wRange) * 100) / 100);
        let sMiss = Math.max(0.35, Math.floor((targetTotal * wMiss) * 100) / 100);

        if (lossPool > 0) {
          const targetNet = Math.min(lossPool, r2(maxPair * pairNetYield));
          for (let guard = 0; guard < 500; guard++) {
            const total = r2(sRange + sMiss);
            const netR = r2(sRange * multRange - total);
            const netM = r2(sMiss * multMiss - total);
            if (netR >= targetNet && netM >= targetNet) break;
            if (r2(total + 0.01) > maxPair) break;
            if (netR <= netM) sRange = r2(sRange + 0.01);
            else sMiss = r2(sMiss + 0.01);
          }
        }

        if (r2(sRange + sMiss) > maxPair) {
          const scale = maxPair / (sRange + sMiss);
          sRange = Math.floor(sRange * scale * 100) / 100;
          sMiss = Math.floor(sMiss * scale * 100) / 100;
        }

        if (sRange < 0.35 || sMiss < 0.35 || r2(sRange + sMiss) > maxPair) {
          return { ok: false, reason: 'Remaining Stop Loss risk too small for dual recovery legs ($0.35 min each)' };
        }
        return { ok: true, stakeRange: r2(sRange), stakeMiss: r2(sMiss), pairNetYield: pairNetYield };
      }

      async function runOneCycle(candidate) {
        const baseStake = Math.max(0.35, parseFloat(el('stake').value) || 1);
        const tp = Math.max(0.5, parseFloat(el('tp').value) || 10);
        const sl = Math.max(0.35, parseFloat(el('sl').value) || 15);
        const remainingRisk = r2(sl + state.pnl);
        if (remainingRisk < 0.35 || state.pnl <= -sl) {
          log('Stop Loss reached (-$' + Math.abs(state.pnl).toFixed(2) + '). Engine stopped.');
          stopSession(0);
          return;
        }

        state.busy = true;
        try {
          const stake = r2(Math.min(baseStake, remainingRisk));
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
                if (pm.includes('symbol') || pm.includes('property') || pm.includes('invalid')) {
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

            const buy = await sendRpc({ buy: prop.proposal.id, price: stake });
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
            profit = r2(Number(settled.profit));
          }

          if (!running) return;

          const stepUsed = state.step;
          state.pnl = r2(state.pnl + profit);
          state.balance = r2(state.balance + profit);

          addLedger({ label: candidate.def.label, target: candidate.target, stake, profit, step: stepUsed });

          if (profit >= 0) {
            state.lossPool = Math.max(0, r2(state.lossPool - profit));
            if (state.lossPool === 0) state.step = 0;
            state.avoidSymbol = null;
            state.cooldownUntil = Date.now() + 3000;
            log('WIN ' + candidate.def.label + ' (' + candidate.target + ') +$' + profit.toFixed(2));
          } else {
            state.avoidSymbol = candidate.def.symbol;
            state.lossPool = r2(state.lossPool + Math.abs(profit));
            state.step = Math.max(1, state.step + 1);
            state.cooldownUntil = Date.now() + 3000;
            log('LOSS ' + candidate.def.label + ' -$' + Math.abs(profit).toFixed(2) + ' -> Entering Vol 25 Dual Recovery (pool $' + state.lossPool.toFixed(2) + ') in 3s');
          }
          renderKpis();

          if (state.pnl >= tp) {
            const waitMins = Math.max(0, Math.min(1440, Math.round(Number(el('tpCooldown').value) || 0)));
            if (waitMins > 0) {
              log('Take Profit reached (+$' + state.pnl.toFixed(2) + ' / $' + tp.toFixed(2) + '). Waiting ' + waitMins + ' min before next round.');
              stopSession(waitMins);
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

      function waitRecoverySettlement(cid, labelKey, timeoutMs) {
        return new Promise((resolve, reject) => {
          const activeWs = ws;
          if (!activeWs || activeWs.readyState !== 1) return reject(new Error('Socket closed'));
          let done = false;
          const cleanup = () => {
            clearTimeout(t);
            clearInterval(sp);
            activeWs.removeEventListener('message', handler);
          };
          const t = setTimeout(() => { if (!done) { done = true; cleanup(); reject(new Error(labelKey + ' settlement timeout')); } }, timeoutMs);
          const sp = setInterval(() => { if (!running && !done) { done = true; cleanup(); reject(new Error('Stopped')); } }, 350);
          const handler = (ev) => {
            if (!running) return;
            let d; try { d = JSON.parse(ev.data); } catch { return; }
            const poc = d.proposal_open_contract;
            if (!poc || Number(poc.contract_id) !== Number(cid)) return;
            if (activeRecoveryPair) {
              const pVal = Number(poc.profit);
              if (Number.isFinite(pVal)) {
                const txt = (pVal >= 0 ? '+$' : '-$') + Math.abs(pVal).toFixed(2);
                if (labelKey === 'RANGE') activeRecoveryPair.rangeText = 'Live P/L ' + txt;
                else activeRecoveryPair.missText = 'Live P/L ' + txt;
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

      async function runDualRecoveryCycle() {
        const r25 = buffers['R_25'];
        const currentSpot = r25.prices[r25.prices.length - 1] || 0;
        if (!(currentSpot > 0)) return;

        const tp = Math.max(0.5, parseFloat(el('tp').value) || 10);
        const sl = Math.max(0.35, parseFloat(el('sl').value) || 15);
        const remainingRisk = r2(sl + state.pnl);
        if (remainingRisk < 0.70 || state.pnl <= -sl) {
          log('Stop Loss limit reached (-$' + Math.abs(state.pnl).toFixed(2) + '). Engine stopped.');
          stopSession(0);
          return;
        }

        const durMin = getRecDurationMin();
        const bar = parseBarriers();
        const roundNum = state.recRounds + 1;
        const stepUsed = Math.max(1, state.step);

        state.busy = true;
        try {
          let profitRange = 0;
          let profitMiss = 0;
          let usedStakeRange = 0;
          let usedStakeMiss = 0;

          if (mode === 'paper') {
            const sizing = calcDualRecoveryStakes(state.lossPool, 3.0, 2.4, remainingRisk);
            if (!sizing.ok) {
              log(sizing.reason + '. Engine stopped.');
              stopSession(0);
              return;
            }
            usedStakeRange = sizing.stakeRange;
            usedStakeMiss = sizing.stakeMiss;

            const entrySpot = currentSpot;
            const rangeHighLevel = Number((entrySpot + bar.rangeHighOffset).toFixed(r25.def.pip));
            const rangeLowLevel = Number((entrySpot + bar.rangeLowOffset).toFixed(r25.def.pip));
            const missHighLevel = Number((entrySpot + bar.missHighOffset).toFixed(r25.def.pip));
            const missLowLevel = Number((entrySpot + bar.missLowOffset).toFixed(r25.def.pip));
            const endTime = Date.now() + durMin * 60 * 1000;
            activeRecoveryPair = {
              status: 'OPEN', spot: entrySpot, entrySpot: entrySpot,
              rangeHighLevel: rangeHighLevel, rangeLowLevel: rangeLowLevel,
              missHighLevel: missHighLevel, missLowLevel: missLowLevel,
              rangeHighStr: bar.rangeHighStr, rangeLowStr: bar.rangeLowStr,
              missHighStr: bar.missHighStr, missLowStr: bar.missLowStr,
              stakeRange: usedStakeRange, stakeMiss: usedStakeMiss,
              endTime: endTime, touchedOutside: false, rangeText: 'Inside barrier', missText: 'Ends outside check'
            };
            renderKpis();
            log('Recovery #' + roundNum + ' [S' + stepUsed + ' · Pool $' + state.lossPool.toFixed(2) + '] [PAPER] Opened R_25 RANGE ($' + usedStakeRange.toFixed(2) + ', ' + bar.rangeLowStr + '/' + bar.rangeHighStr + ') + EXPIRYMISS ($' + usedStakeMiss.toFixed(2) + ', ' + bar.missLowStr + '/' + bar.missHighStr + ') @ ' + entrySpot.toFixed(r25.def.pip));

            const exitSpot = await waitRecoveryEnd(endTime);
            const rangeWon = !activeRecoveryPair.touchedOutside && exitSpot < rangeHighLevel && exitSpot > rangeLowLevel;
            const missWon = exitSpot > missHighLevel || exitSpot < missLowLevel;
            profitRange = rangeWon ? r2(usedStakeRange * 2.0) : -usedStakeRange;
            profitMiss = missWon ? r2(usedStakeMiss * 1.4) : -usedStakeMiss;
          } else {
            const symKey = isPat ? 'underlying_symbol' : 'symbol';
            const altKey = isPat ? 'symbol' : 'underlying_symbol';
            const makePayload = (key, contractType, amt) => {
              const p = {
                proposal: 1, amount: amt, basis: 'stake', contract_type: contractType,
                currency: state.currency, duration: durMin, duration_unit: 'm',
                barrier: contractType === 'RANGE' ? bar.rangeHighStr : bar.missHighStr,
                barrier2: contractType === 'RANGE' ? bar.rangeLowStr : bar.missLowStr
              };
              p[key] = 'R_25';
              return p;
            };
            const fetchProposal = async (contractType, amt) => {
              try {
                return await sendRpc(makePayload(symKey, contractType, amt));
              } catch (propErr) {
                const pm = String((propErr && propErr.message) || '').toLowerCase();
                if (pm.includes('symbol') || pm.includes('property') || pm.includes('invalid')) {
                  return await sendRpc(makePayload(altKey, contractType, amt));
                }
                throw propErr;
              }
            };

            const probeStake = r2(Math.max(0.35, Math.min(1, Math.floor((remainingRisk / 2) * 100) / 100)));
            let [propRange, propMiss] = await Promise.all([
              fetchProposal('RANGE', probeStake),
              fetchProposal('EXPIRYMISS', probeStake)
            ]);
            if (!propRange || !propRange.proposal || !propRange.proposal.id) throw new Error('Vol 25 RANGE proposal unavailable');
            if (!propMiss || !propMiss.proposal || !propMiss.proposal.id) throw new Error('Vol 25 EXPIRYMISS proposal unavailable');

            const probeAskRange = Number(propRange.proposal.ask_price || probeStake);
            const probeAskMiss = Number(propMiss.proposal.ask_price || probeStake);
            const multRange = probeAskRange > 0 ? Number(propRange.proposal.payout || 0) / probeAskRange : 0;
            const multMiss = probeAskMiss > 0 ? Number(propMiss.proposal.payout || 0) / probeAskMiss : 0;

            const sizing = calcDualRecoveryStakes(state.lossPool, multRange, multMiss, remainingRisk);
            if (!sizing.ok) throw new Error(sizing.reason);
            usedStakeRange = sizing.stakeRange;
            usedStakeMiss = sizing.stakeMiss;

            if (Math.abs(usedStakeRange - probeStake) >= 0.01 || Math.abs(usedStakeMiss - probeStake) >= 0.01) {
              [propRange, propMiss] = await Promise.all([
                fetchProposal('RANGE', usedStakeRange),
                fetchProposal('EXPIRYMISS', usedStakeMiss)
              ]);
              if (!propRange || !propRange.proposal || !propRange.proposal.id) throw new Error('Recovery RANGE proposal unavailable');
              if (!propMiss || !propMiss.proposal || !propMiss.proposal.id) throw new Error('Recovery EXPIRYMISS proposal unavailable');

              const askR2 = Number(propRange.proposal.ask_price || usedStakeRange);
              const payR2 = Number(propRange.proposal.payout || 0);
              const askM2 = Number(propMiss.proposal.ask_price || usedStakeMiss);
              const payM2 = Number(propMiss.proposal.payout || 0);
              const mR2 = askR2 > 0 ? payR2 / askR2 : 0;
              const mM2 = askM2 > 0 ? payM2 / askM2 : 0;
              const totalQuoted = r2(askR2 + askM2);
              const actualNetR = r2(payR2 - totalQuoted);
              const actualNetM = r2(payM2 - totalQuoted);
              const expectedTargetNet = sizing.pairNetYield
                ? Math.min(state.lossPool, r2(remainingRisk * sizing.pairNetYield))
                : state.lossPool;

              if (totalQuoted > remainingRisk || actualNetR < expectedTargetNet || actualNetM < expectedTargetNet) {
                const refined = calcDualRecoveryStakes(state.lossPool, mR2, mM2, remainingRisk);
                if (refined.ok && (Math.abs(refined.stakeRange - usedStakeRange) >= 0.01 || Math.abs(refined.stakeMiss - usedStakeMiss) >= 0.01)) {
                  usedStakeRange = refined.stakeRange;
                  usedStakeMiss = refined.stakeMiss;
                  [propRange, propMiss] = await Promise.all([
                    fetchProposal('RANGE', usedStakeRange),
                    fetchProposal('EXPIRYMISS', usedStakeMiss)
                  ]);
                  if (!propRange || !propRange.proposal || !propRange.proposal.id) throw new Error('Refined recovery RANGE proposal unavailable');
                  if (!propMiss || !propMiss.proposal || !propMiss.proposal.id) throw new Error('Refined recovery EXPIRYMISS proposal unavailable');
                }
              }
            }

            const quotedTotal = r2(
              Number(propRange.proposal.ask_price || usedStakeRange) +
              Number(propMiss.proposal.ask_price || usedStakeMiss)
            );
            if (quotedTotal > r2(remainingRisk + 0.02)) {
              throw new Error('Quoted recovery pair ($' + quotedTotal.toFixed(2) + ') exceeds remaining Stop Loss ($' + remainingRisk.toFixed(2) + ')');
            }

            const [buyRangeRes, buyMissRes] = await Promise.allSettled([
              sendRpc({ buy: propRange.proposal.id, price: usedStakeRange }),
              sendRpc({ buy: propMiss.proposal.id, price: usedStakeMiss })
            ]);
            const rangeOk = buyRangeRes.status === 'fulfilled' && buyRangeRes.value && buyRangeRes.value.buy;
            const missOk = buyMissRes.status === 'fulfilled' && buyMissRes.value && buyMissRes.value.buy;
            if (!rangeOk && !missOk) throw new Error('Both recovery leg buys failed');

            if (rangeOk) usedStakeRange = r2(Number(buyRangeRes.value.buy.buy_price || usedStakeRange));
            if (missOk) usedStakeMiss = r2(Number(buyMissRes.value.buy.buy_price || usedStakeMiss));

            const entrySpot = r25.prices[r25.prices.length - 1] || currentSpot;
            const rangeHighLevel = Number((entrySpot + bar.rangeHighOffset).toFixed(r25.def.pip));
            const rangeLowLevel = Number((entrySpot + bar.rangeLowOffset).toFixed(r25.def.pip));
            const missHighLevel = Number((entrySpot + bar.missHighOffset).toFixed(r25.def.pip));
            const missLowLevel = Number((entrySpot + bar.missLowOffset).toFixed(r25.def.pip));
            const endTime = Date.now() + durMin * 60 * 1000;
            activeRecoveryPair = {
              status: 'OPEN', spot: entrySpot, entrySpot: entrySpot,
              rangeHighLevel: rangeHighLevel, rangeLowLevel: rangeLowLevel,
              missHighLevel: missHighLevel, missLowLevel: missLowLevel,
              rangeHighStr: bar.rangeHighStr, rangeLowStr: bar.rangeLowStr,
              missHighStr: bar.missHighStr, missLowStr: bar.missLowStr,
              stakeRange: rangeOk ? usedStakeRange : 0, stakeMiss: missOk ? usedStakeMiss : 0,
              endTime: endTime, touchedOutside: false,
              rangeText: rangeOk ? 'Opened #' + buyRangeRes.value.buy.contract_id : 'Buy failed',
              missText: missOk ? 'Opened #' + buyMissRes.value.buy.contract_id : 'Buy failed'
            };
            renderKpis();

            const timeoutMs = Math.max(60000, durMin * 60 * 1000 + 45000);
            const settlePromises = [];
            if (rangeOk) settlePromises.push(waitRecoverySettlement(buyRangeRes.value.buy.contract_id, 'RANGE', timeoutMs));
            else usedStakeRange = 0;
            if (missOk) settlePromises.push(waitRecoverySettlement(buyMissRes.value.buy.contract_id, 'EXPIRYMISS', timeoutMs));
            else usedStakeMiss = 0;

            const settledList = await Promise.all(settlePromises);
            let idx = 0;
            if (rangeOk) profitRange = r2(Number(settledList[idx++].profit));
            if (missOk) profitMiss = r2(Number(settledList[idx++].profit));
          }

          activeRecoveryPair = null;
          if (!running) return;

          state.recRounds = roundNum;
          const totalStake = r2(usedStakeRange + usedStakeMiss);
          const pairProfit = r2(profitRange + profitMiss);
          state.pnl = r2(state.pnl + pairProfit);
          state.balance = r2(state.balance + pairProfit);

          if (usedStakeRange > 0) addLedger({ label: 'Vol 25', target: 'Rec RANGE (' + bar.rangeLowStr + '/' + bar.rangeHighStr + ')', stake: usedStakeRange, profit: profitRange, step: stepUsed });
          if (usedStakeMiss > 0) addLedger({ label: 'Vol 25', target: 'Rec EXPIRYMISS (' + bar.missLowStr + '/' + bar.missHighStr + ')', stake: usedStakeMiss, profit: profitMiss, step: stepUsed });
          addLedger({ label: 'Vol 25 Pair', target: 'Recovery Net (' + durMin + 'm)', stake: totalStake, profit: pairProfit, step: stepUsed });

          if (pairProfit >= 0) {
            state.lossPool = Math.max(0, r2(state.lossPool - pairProfit));
            if (state.lossPool === 0) {
              state.step = 0;
              log('Recovery #' + roundNum + ' WIN (+$' + pairProfit.toFixed(2) + ') -> Loss cleared! Returning to Main Strategy.');
            } else {
              log('Recovery #' + roundNum + ' PARTIAL (+$' + pairProfit.toFixed(2) + ') -> Remaining pool $' + state.lossPool.toFixed(2));
            }
          } else {
            state.lossPool = r2(state.lossPool + Math.abs(pairProfit));
            state.step = stepUsed + 1;
            log('Recovery #' + roundNum + ' LOSS (-$' + Math.abs(pairProfit).toFixed(2) + ') -> Pool increased to $' + state.lossPool.toFixed(2));
          }

          state.cooldownUntil = Date.now() + 3000;
          renderKpis();

          if (state.pnl >= tp) {
            const waitMins = Math.max(0, Math.min(1440, Math.round(Number(el('tpCooldown').value) || 0)));
            if (waitMins > 0) {
              log('Take Profit reached (+$' + state.pnl.toFixed(2) + ' / $' + tp.toFixed(2) + '). Waiting ' + waitMins + ' min before next round.');
              stopSession(waitMins);
            } else {
              log('Take Profit reached (+$' + state.pnl.toFixed(2) + ' / $' + tp.toFixed(2) + '). Engine stopped.');
              stopSession(0);
            }
          } else if (state.pnl <= -sl) {
            log('Stop Loss reached (-$' + Math.abs(state.pnl).toFixed(2) + ' / -$' + sl.toFixed(2) + '). Engine stopped.');
            stopSession(0);
          }
        } catch (err) {
          activeRecoveryPair = null;
          if (running) {
            log('Recovery cycle skipped: ' + err.message);
            state.cooldownUntil = Date.now() + 4000;
          }
        } finally {
          activeRecoveryPair = null;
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
              if (bal.balance) { state.balance = bal.balance.balance; state.currency = bal.balance.currency || 'USD'; }
              sendRpc({ balance: 1, subscribe: 1 }).catch(() => {});
            } else {
              isPat = false;
              await openWs('wss://ws.derivws.com/websockets/v3?app_id=' + encodeURIComponent(appId));
              const auth = await sendRpc({ authorize: tok });
              state.balance = auth.authorize.balance; state.currency = auth.authorize.currency || 'USD';
            }
            if (!running || !ws) return;
            MARKETS.forEach((m) => ws.send(JSON.stringify({ ticks: m.symbol, subscribe: 1 })));
            el('connText').textContent = 'Live · ' + envTag;
            log(envTag + ' session connected. Streaming Volatility Indices...');
            renderKpis();
          } else {
            try {
              await openWs('wss://api.derivws.com/trading/v1/options/ws/public');
              if (!running || !ws) return;
              MARKETS.forEach((m) => ws.send(JSON.stringify({ ticks: m.symbol, subscribe: 1 })));
              el('connText').textContent = 'Paper · Live Deriv Ticks';
              log('Paper Dry-Run connected to Deriv public ticks.');
            } catch {
              if (!running) return;
              el('connText').textContent = 'Paper · Synthetic Sim';
              log('Offline simulator active.');
              MARKETS.forEach((m) => {
                for (let i = 0; i < 32; i++) {
                  buffers[m.symbol].sim += (Math.random() - 0.5) * m.seed * 0.0005;
                  pushTick(m.symbol, Number(buffers[m.symbol].sim.toFixed(m.pip)));
                }
              });
              simTimer = setInterval(() => {
                MARKETS.forEach((m) => {
                  buffers[m.symbol].sim += (Math.random() - 0.5) * m.seed * 0.0006;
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
        activeRecoveryPair = null;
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
          const rows = evaluateAll();
          const transportReady = mode === 'paper' || (ws && ws.readyState === 1);
          if (transportReady && !state.busy && now >= state.cooldownUntil) {
            if (state.lossPool > 0) {
              if (buffers['R_25'].prices.length > 0) void runDualRecoveryCycle();
            } else {
              const pick = rows.find((r) => r.contract && r.def.symbol !== state.avoidSymbol) || rows.find((r) => r.contract);
              if (pick) void runOneCycle(pick);
            }
          }
        };

        await connectTransport();
      }

      function stopSession(repeatMinutes) {
        clearTpCooldown();
        running = false;
        connecting = false;
        activeRecoveryPair = null;
        if (worker) { worker.postMessage('stop'); worker.terminate(); worker = null; }
        clearTransport();
        while (waiters.length) waiters.pop();

        if (repeatMinutes && repeatMinutes > 0) {
          const targetAt = Date.now() + repeatMinutes * 60 * 1000;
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
            log('TP cooldown (' + repeatMinutes + 'm) finished — starting next round.');
            void startSession();
          }, repeatMinutes * 60 * 1000);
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
        activeRecoveryPair = null;
        state.avoidSymbol = null; state.cooldownUntil = 0;
        if (mode === 'paper') state.balance = 1000;
        el('ledgerBody').innerHTML = '<tr><td colspan="6" style="color:var(--muted);">No trades executed yet.</td></tr>';
        renderKpis();
      };
      renderKpis();
    })();
  </script>
</body>
</html>`;
