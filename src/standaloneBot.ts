export const STANDALONE_BOT_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SteadyEdge — Differs & Accumulator Bot (Standalone)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #0b1120; --surface: #111827; --subtle: #1e293b; --border: #1e293b;
      --text: #f8fafc; --muted: #94a3b8; --accent: #2563eb; --accent-hover: #3b82f6;
      --green: #16a34a; --amber: #d97706; --red: #dc2626;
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
      background: var(--surface); display: flex; align-items: center; justify-content: space-between;
    }
    .wrap { max-width: 1380px; margin: 0 auto; padding: 24px; display: grid; grid-template-columns: 330px 1fr; gap: 24px; }
    @media (max-width: 980px) { .wrap { grid-template-columns: 1fr; } }
    .panel {
      background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 20px;
    }
    .field { margin-bottom: 14px; }
    .field label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 6px; font-weight: 500; }
    .field input {
      width: 100%; background: var(--bg); color: var(--text); border: 1px solid #334155;
      border-radius: 8px; padding: 9px 11px; font-size: 14px; font-family: inherit;
    }
    .field input:focus { outline: 2px solid var(--accent); border-color: transparent; }
    .seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; background: var(--bg); padding: 4px; border-radius: 8px; border: 1px solid var(--border); margin-bottom: 14px; }
    .seg button {
      border: 0; background: transparent; color: var(--muted); padding: 7px 10px; border-radius: 6px;
      font-size: 13px; font-weight: 600; cursor: pointer;
    }
    .seg button.active { background: var(--subtle); color: var(--text); }
    .btn {
      width: 100%; border: 0; border-radius: 8px; padding: 11px 16px; font-size: 14px; font-weight: 600;
      cursor: pointer; background: var(--accent); color: #fff;
    }
    .btn:hover { background: var(--accent-hover); }
    .btn.stop { background: var(--red); }
    .btn-ghost {
      width: 100%; margin-top: 8px; border: 1px solid var(--border); background: transparent;
      color: var(--muted); border-radius: 8px; padding: 8px 12px; font-size: 13px; cursor: pointer;
    }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; }
    @media (max-width: 760px) { .kpis { grid-template-columns: repeat(2, 1fr); } }
    .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
    .kpi .k-label { font-size: 12px; color: var(--muted); margin-bottom: 4px; }
    .kpi .k-val { font-size: 20px; font-weight: 600; }
    .green { color: #22c55e; } .red { color: #ef4444; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; font-size: 11px; color: var(--muted); font-weight: 500; padding: 8px 10px; border-bottom: 1px solid var(--border); }
    td { padding: 9px 10px; border-bottom: 1px solid var(--border); }
    .num { text-align: right; }
    .status-line { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); font-size: 12px; color: var(--muted); }
    .log-box { max-height: 220px; overflow-y: auto; font-size: 12px; color: var(--muted); }
    .log-row { padding: 5px 0; border-bottom: 1px solid rgba(255,255,255,0.04); }
  </style>
</head>
<body>
  <header>
    <strong style="font-family:'Plus Jakarta Sans',sans-serif;font-size:16px;">SteadyEdge</strong>
    <span class="mono" style="font-size:12px;color:var(--muted);" id="connText">Ready</span>
  </header>

  <main class="wrap">
    <section class="panel">
      <h2 style="font-size:16px;margin-bottom:14px;">Controls</h2>
      <div class="seg">
        <button id="modePaper" type="button">Paper Dry-Run</button>
        <button id="modeLive" class="active" type="button">Live Trade</button>
      </div>

      <div id="liveFields">
        <div class="seg">
          <button id="envDemo" class="active" type="button">Demo Account</button>
          <button id="envReal" type="button">Real Account</button>
        </div>
        <div class="seg">
          <button id="authPat" class="active" type="button">PAT (OTP)</button>
          <button id="authToken" type="button">API Token</button>
        </div>
        <div id="patAcctFields">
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

      <div class="field">
        <label for="stake">Base Stake (USD, min 0.35)</label>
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
        <label for="tpCooldown">Wait After TP (min, 0 = stop)</label>
        <input id="tpCooldown" type="number" step="1" min="0" max="1440" value="38" />
      </div>

      <button id="startBtn" class="btn" type="button">Start Engine</button>
      <button id="resetBtn" class="btn-ghost" type="button">Reset Session</button>
      <div class="status-line" id="reasonText">Differs · Accumulator Hybrid · Stake increases to recover loss only</div>
    </section>

    <section style="display:flex;flex-direction:column;gap:16px;">
      <div class="kpis">
        <div class="kpi"><div class="k-label">Session P/L</div><div class="k-val mono" id="kPnl">$0.00</div></div>
        <div class="kpi"><div class="k-label">Balance</div><div class="k-val mono" id="kBal">$1000.00</div></div>
        <div class="kpi"><div class="k-label">TP / SL</div><div class="k-val mono" id="kTargets">+$10 / -$15</div></div>
        <div class="kpi"><div class="k-label">Recovery Pool</div><div class="k-val mono" id="kStep">Base ($1.00)</div></div>
      </div>

      <div class="panel">
        <h3 style="font-size:15px;margin-bottom:10px;">Live Signal Matrix (Differs · Accumulator)</h3>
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

      let state = {
        balance: 1000, currency: 'USD', pnl: 0, lossPool: 0,
        step: 0, cooldownUntil: 0, busy: false, lastMsg: 0, lastPing: 0, avoidSymbol: null
      };

      const el = (id) => document.getElementById(id);
      const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
      const cleanAscii = (s) => String(s || '').replace(/[^\\x21-\\x7E]/g, '').trim();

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
        el('envDemo').classList.toggle('active', accountEnv === 'demo');
        el('envReal').classList.toggle('active', accountEnv === 'real');
        el('authPat').classList.toggle('active', authMethod === 'pat');
        el('authToken').classList.toggle('active', authMethod === 'token');
        el('patAcctFields').style.display = authMethod === 'pat' ? 'block' : 'none';
        el('tokenLabel').textContent = authMethod === 'pat'
          ? 'Personal Access Token (PAT)'
          : (accountEnv === 'real' ? 'Real Deriv API Token' : 'Demo Deriv API Token');
      }

      el('modePaper').onclick = () => { if (!running) { mode = 'paper'; syncUiControls(); } };
      el('modeLive').onclick = () => { if (!running) { mode = 'live'; syncUiControls(); } };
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
        const sl = Math.max(0.35, parseFloat(el('sl').value) || 15);
        const remainingRisk = r2(sl + state.pnl);
        const inRecovery = state.lossPool > 0;

        if (atr <= 0.84 && calm >= 64 && recentMaxJump <= avgDelta * 1.65) {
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
        return rows;
      }

      function renderKpis() {
        const pnlEl = el('kPnl');
        pnlEl.textContent = (state.pnl >= 0 ? '+$' : '-$') + Math.abs(state.pnl).toFixed(2);
        pnlEl.className = 'k-val mono ' + (state.pnl > 0 ? 'green' : state.pnl < 0 ? 'red' : '');
        el('kBal').textContent = '$' + state.balance.toFixed(2);
        const tp = Math.max(0.5, parseFloat(el('tp').value) || 10);
        const sl = Math.max(0.35, parseFloat(el('sl').value) || 15);
        el('kTargets').textContent = '+$' + tp.toFixed(0) + ' / -$' + sl.toFixed(0);
        const baseStake = Math.max(0.35, parseFloat(el('stake').value) || 1);
        el('kStep').textContent = state.lossPool > 0
          ? 'Recover $' + state.lossPool.toFixed(2) + ' (S' + state.step + ')'
          : 'Base ($' + baseStake.toFixed(2) + ')';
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
          '<td class="mono">' + (row.step === 0 ? 'Base' : 'Rec ' + row.step) + '</td>';
        body.prepend(tr);
      }

      function sendRpc(payload) {
        return new Promise((resolve, reject) => {
          if (!ws || ws.readyState !== 1) return reject(new Error('Socket closed'));
          const id = ++reqCounter;
          const timer = setTimeout(() => { pending.delete(id); reject(new Error('Timeout')); }, 10000);
          pending.set(id, { resolve, reject, timer });
          ws.send(JSON.stringify(Object.assign({}, payload, { req_id: id })));
        });
      }

      function openWs(url) {
        return new Promise((resolve, reject) => {
          const s = new WebSocket(url);
          const t = setTimeout(() => { try { s.close(); } catch {} reject(new Error('WS timeout')); }, 6000);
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

      function calcStake(baseStake, lossPool, yieldRate, remainingRisk) {
        if (remainingRisk < 0.35) return 0;
        let targetStake = baseStake;
        if (lossPool > 0 && yieldRate > 0) {
          const needed = Math.ceil((lossPool / yieldRate) * 100) / 100;
          targetStake = Math.max(baseStake, needed);
        }
        return r2(Math.min(targetStake, remainingRisk));
      }

      async function runOneCycle(candidate) {
        const baseStake = Math.max(0.35, parseFloat(el('stake').value) || 1);
        const tp = Math.max(0.5, parseFloat(el('tp').value) || 10);
        const sl = Math.max(0.35, parseFloat(el('sl').value) || 15);
        const remainingRisk = r2(sl + state.pnl);
        if (remainingRisk < 0.35 || state.pnl <= -sl) {
          log('Stop Loss reached (-$' + Math.abs(state.pnl).toFixed(2) + '). Engine stopped.');
          stopSession();
          return;
        }

        state.busy = true;
        try {
          let stake = r2(Math.min(baseStake, remainingRisk));
          let profit = 0;

          if (mode === 'paper') {
            stake = calcStake(baseStake, state.lossPool, candidate.paperYield, remainingRisk);
            if (stake < 0.35) {
              log('Stop Loss limit reached. Engine stopped.');
              stopSession();
              return;
            }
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
              const win = candidate.contract === 'DIGITMATCH' ? digit === targetDigit : digit !== targetDigit;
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

            const probeStake = r2(Math.min(baseStake, remainingRisk));
            let prop = await fetchProposal(probeStake);
            if (!prop || !prop.proposal || !prop.proposal.id) {
              throw new Error('Proposal unavailable');
            }

            if (candidate.contract !== 'ACCU') {
              if (Number(prop.proposal.payout || 0) <= probeStake) {
                throw new Error('Proposal missing positive return');
              }
              if (state.lossPool > 0) {
                const probeCost = Number(prop.proposal.ask_price || probeStake);
                const liveYield = probeCost > 0 ? (Number(prop.proposal.payout) - probeCost) / probeCost : 0;
                if (liveYield <= 0) throw new Error('Proposal missing positive return');
                stake = calcStake(baseStake, state.lossPool, liveYield, remainingRisk);
                if (Math.abs(stake - probeStake) >= 0.01) {
                  prop = await fetchProposal(stake);
                  if (!prop || !prop.proposal || !prop.proposal.id || Number(prop.proposal.payout || 0) <= stake) {
                    throw new Error('Recovery proposal missing positive return');
                  }
                }
              }
            } else if (state.lossPool > 0) {
              stake = calcStake(baseStake, state.lossPool, candidate.paperYield, remainingRisk);
              if (Math.abs(stake - probeStake) >= 0.01) {
                prop = await fetchProposal(stake);
                if (!prop || !prop.proposal || !prop.proposal.id) {
                  throw new Error('Recovery ACCU proposal unavailable');
                }
              }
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
            state.step += 1;
            const waitMs = state.step === 1 ? 10000 : 15000;
            state.cooldownUntil = Date.now() + waitMs;
            log('LOSS ' + candidate.def.label + ' -$' + Math.abs(profit).toFixed(2) + ' -> Recovery pool $' + state.lossPool.toFixed(2) + ' in ' + (waitMs / 1000) + 's');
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
            log(envTag + ' session connected. Warming 30 ticks for Differs / Accumulator...');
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
            const pick = rows.find((r) => r.contract && r.def.symbol !== state.avoidSymbol) || rows.find((r) => r.contract);
            if (pick) void runOneCycle(pick);
          }
        };

        await connectTransport();
      }

      function stopSession(repeatMinutes) {
        clearTpCooldown();
        running = false;
        connecting = false;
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
            state.pnl = 0; state.lossPool = 0; state.step = 0;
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
        }
      }

      el('startBtn').onclick = () => {
        if (running || tpCooldownTimer) stopSession(0);
        else void startSession();
      };
      el('resetBtn').onclick = () => {
        if (running || tpCooldownTimer) stopSession(0);
        state.pnl = 0; state.lossPool = 0; state.step = 0;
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
