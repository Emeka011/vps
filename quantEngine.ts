import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';

export interface QuantMarketDef {
  symbol: string;
  label: string;
  pip: number;
  seed: number;
  tickIntervalSec: number;
  volAnnual: number;
}

export type QuantTradeMode = 'paper' | 'live';
export type QuantAccountEnv = 'demo' | 'real';
export type QuantAuthMethod = 'pat' | 'token';
export type QuantMainStrategy = 'adaptive_quant' | 'digit_safe_18' | 'calm_range' | 'differs_accu';
export type QuantRecoveryStrategy = 'auto_sniper' | 'ends_between' | 'anti_trend_notouch' | 'digit_safe_09';
export type QuantRecoverySplit = 'two_step' | 'one_shot' | 'micro_1shot' | 'micro_2shot';

export interface QuantConfig {
  mode: QuantTradeMode;
  accountEnv: QuantAccountEnv;
  authMethod: QuantAuthMethod;
  appId: string;
  demoAccountId: string;
  realAccountId: string;
  token: string;
  mainStrategy: QuantMainStrategy;
  recoveryStrategy: QuantRecoveryStrategy;
  recoverySplit: QuantRecoverySplit;
  baseStake: number;
  maxRecoveryStake: number;
  takeProfit: number;
  stopLoss: number;
  trailingLockPct: number;
  tpWaitMin: number;
  tpWaitSec: number;
  recDurationMin: number;
  recHighOffset: number;
  recLowOffset: number;
}

export interface QuantMarketMetric {
  symbol: string;
  label: string;
  price: number;
  pip: number;
  count: number;
  hurst: number;
  vr10: number;
  vr20: number;
  er15: number;
  er60: number;
  atrRatio: number;
  zScore: number;
  entropy: number;
  regime: string;
  p95: number;
  avgDelta: number;
  signalText: string;
}

export interface QuantLedgerEntry {
  id: number;
  ts: number;
  symLabel: string;
  contract: string;
  stake: number;
  profit: number;
  phase: string;
}

export interface QuantLogEntry {
  id: number;
  ts: number;
  msg: string;
}

export interface QuantPublicState {
  running: boolean;
  tpNextRunAt: number | null;
  connStatus: string;
  pnl: number;
  peakPnl: number;
  balance: number;
  currency: string;
  lossPool: number;
  recoveryStep: number;
  mainWins: number;
  mainLosses: number;
  recWins: number;
  recLosses: number;
  recMonitorText: string;
  metrics: QuantMarketMetric[];
  ledger: QuantLedgerEntry[];
  logs: QuantLogEntry[];
  config: {
    mode: QuantTradeMode;
    accountEnv: QuantAccountEnv;
    authMethod: QuantAuthMethod;
    appId: string;
    demoAccountId: string;
    realAccountId: string;
    hasToken: boolean;
    mainStrategy: QuantMainStrategy;
    recoveryStrategy: QuantRecoveryStrategy;
    recoverySplit: QuantRecoverySplit;
    baseStake: number;
    maxRecoveryStake: number;
    takeProfit: number;
    stopLoss: number;
    trailingLockPct: number;
    tpWaitMin: number;
    tpWaitSec: number;
    recDurationMin: number;
    recHighOffset: number;
    recLowOffset: number;
  };
}

interface MarketBuffer {
  def: QuantMarketDef;
  prices: number[];
  digits: number[];
  sim: number;
}

interface MainCandidate {
  symbol: string;
  label: string;
  price: number;
  pip: number;
  contract: string;
  barrier: string;
  barrier2?: string;
  duration: number;
  unit: 't' | 'm';
  expectedYield: number;
  score: number;
  tag: string;
}

interface RecoveryCandidate {
  symbol: string;
  label: string;
  price: number;
  pip: number;
  contract: string;
  barrier: string;
  barrier2?: string;
  duration: number;
  unit: 't' | 'm';
  expectedYield: number;
  empRate: number;
  score: number;
  modeLabel: string;
  isHighYieldDouble?: boolean;
}

interface PendingRpc {
  resolve: (data: any) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface EngineDeps {
  dataDir: string;
  encryptSecret: (plain: string) => string;
  decryptSecret: (blob: string) => string;
}

const MARKETS: QuantMarketDef[] = [
  { symbol: '1HZ10V', label: 'Vol 10 (1s)', pip: 2, seed: 6420.15, tickIntervalSec: 1, volAnnual: 0.1 },
  { symbol: 'R_10', label: 'Vol 10', pip: 3, seed: 6312.421, tickIntervalSec: 2, volAnnual: 0.1 },
  { symbol: '1HZ25V', label: 'Vol 25 (1s)', pip: 2, seed: 21045.8, tickIntervalSec: 1, volAnnual: 0.25 },
  { symbol: 'R_25', label: 'Vol 25', pip: 3, seed: 1940.512, tickIntervalSec: 2, volAnnual: 0.25 },
  { symbol: '1HZ50V', label: 'Vol 50 (1s)', pip: 2, seed: 184102.45, tickIntervalSec: 1, volAnnual: 0.5 },
  { symbol: 'R_50', label: 'Vol 50', pip: 4, seed: 158.4215, tickIntervalSec: 2, volAnnual: 0.5 },
  { symbol: '1HZ75V', label: 'Vol 75 (1s)', pip: 2, seed: 7240.32, tickIntervalSec: 1, volAnnual: 0.75 },
  { symbol: 'R_75', label: 'Vol 75', pip: 4, seed: 342910.4821, tickIntervalSec: 2, volAnnual: 0.75 },
  { symbol: '1HZ100V', label: 'Vol 100 (1s)', pip: 2, seed: 1492.75, tickIntervalSec: 1, volAnnual: 1 },
  { symbol: 'R_100', label: 'Vol 100', pip: 2, seed: 1412.64, tickIntervalSec: 2, volAnnual: 1 },
];

const round2 = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  const v = Math.round((n + Math.sign(n) * Number.EPSILON) * 100) / 100;
  return v === 0 ? 0 : v;
};

const cleanAscii = (s: unknown): string => String(s || '').replace(/[^\x21-\x7E]/g, '').trim();

const mean = (a: number[]): number => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

const stdDev = (a: number[]): number => {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
};

function computeHurst(prices: number[]): number {
  if (prices.length < 70) return 0.5;
  const ret: number[] = [];
  for (let i = 1; i < prices.length; i++) ret.push(prices[i] - prices[i - 1]);
  const lags = [8, 16, 32, 64].filter((w) => w <= Math.floor(ret.length / 2));
  if (lags.length < 2) return 0.5;
  const lx: number[] = [];
  const ly: number[] = [];
  for (const w of lags) {
    const blocks = Math.floor(ret.length / w);
    let rs = 0;
    let v = 0;
    for (let b = 0; b < blocks; b++) {
      const seg = ret.slice(b * w, (b + 1) * w);
      const m = mean(seg);
      const s = stdDev(seg);
      let c = 0;
      let mx = -Infinity;
      let mn = Infinity;
      for (const x of seg) {
        c += x - m;
        if (c > mx) mx = c;
        if (c < mn) mn = c;
      }
      if (s > 1e-9) {
        rs += (mx - mn) / s;
        v++;
      }
    }
    if (v > 0 && rs > 0) {
      lx.push(Math.log(w));
      ly.push(Math.log(rs / v));
    }
  }
  if (lx.length < 2) return 0.5;
  const mx = mean(lx);
  const my = mean(ly);
  let num = 0;
  let den = 0;
  for (let i = 0; i < lx.length; i++) {
    num += (lx[i] - mx) * (ly[i] - my);
    den += (lx[i] - mx) ** 2;
  }
  return Math.max(0.18, Math.min(0.85, Number((den > 0 ? num / den : 0.5).toFixed(2))));
}

function computeVR(prices: number[], q: number, win = 160): number {
  if (prices.length < q + 25) return 1;
  const sl = prices.slice(-Math.min(prices.length, win));
  let v1 = 0;
  for (let i = 1; i < sl.length; i++) v1 += (sl[i] - sl[i - 1]) ** 2;
  v1 /= sl.length - 1;
  if (v1 <= 1e-12) return 1;
  let vq = 0;
  let cnt = 0;
  for (let i = q; i < sl.length; i++) {
    vq += (sl[i] - sl[i - q]) ** 2;
    cnt++;
  }
  return Number((vq / (cnt || 1) / (q * v1)).toFixed(2));
}

function computeER(prices: number[], w: number): number {
  if (prices.length <= w) return 0;
  const sl = prices.slice(-(w + 1));
  let p = 0;
  for (let i = 1; i < sl.length; i++) p += Math.abs(sl[i] - sl[i - 1]);
  return p > 1e-12 ? Number((Math.abs(sl[sl.length - 1] - sl[0]) / p).toFixed(2)) : 0;
}

function computeEntropy(digits: number[]): number {
  if (digits.length < 20) return 1;
  const c = new Array<number>(10).fill(0);
  for (const d of digits) {
    if (d >= 0 && d <= 9) c[d]++;
  }
  let h = 0;
  for (let d = 0; d <= 9; d++) {
    if (c[d] > 0) {
      const p = c[d] / digits.length;
      h -= p * Math.log2(p);
    }
  }
  return Number((h / Math.log2(10)).toFixed(3));
}

function empiricalExcursions(
  prices: number[],
  horizon: number,
  hi: number,
  lo: number
): { inRange: number; noTouchHi: number; noTouchLo: number } {
  const n = prices.length;
  if (n < horizon + 25) return { inRange: 0, noTouchHi: 0, noTouchLo: 0 };
  let inR = 0;
  let nth = 0;
  let ntl = 0;
  let tot = 0;
  const start = Math.max(0, n - Math.max(170, horizon + 90));
  for (let i = start; i <= n - 1 - horizon; i++) {
    tot++;
    const e = prices[i];
    const ex = prices[i + horizon];
    if (ex < e + hi && ex > e - lo) inR++;
    let th = false;
    let tl = false;
    for (let j = i + 1; j <= i + horizon; j++) {
      if (prices[j] >= e + hi) th = true;
      if (prices[j] <= e - lo) tl = true;
      if (th && tl) break;
    }
    if (!th) nth++;
    if (!tl) ntl++;
  }
  return {
    inRange: tot ? inR / tot : 0,
    noTouchHi: tot ? nth / tot : 0,
    noTouchLo: tot ? ntl / tot : 0,
  };
}

export class QuantBotEngine {
  private deps: EngineDeps;
  private configFile: string;
  config: QuantConfig;

  running = false;
  private busy = false;
  private connecting = false;
  private lastMsg = 0;
  private reconnectAttempts = 0;
  private ws: WebSocket | null = null;
  private isPat = false;
  private reqId = 100;
  private pending = new Map<number, PendingRpc>();
  private listeners = new Set<(sym: string, q: number) => void>();
  private simTimer: ReturnType<typeof setInterval> | null = null;
  private loopTimer: ReturnType<typeof setInterval> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private tpTimeout: ReturnType<typeof setTimeout> | null = null;
  private tpNextRunAt: number | null = null;
  private historyTimers: Array<ReturnType<typeof setTimeout>> = [];

  private cooldownUntil = 0;
  private weakRangeUntil = 0;
  private weakNoTouchUntil = 0;
  private recoveryEnteredAt = 0;
  private avoidSymbol: string | null = null;
  private confirmKey = '';
  private confirmCount = 0;

  private connStatus = 'Ready';
  private balance = 1000;
  private liveBalanceSynced = false;
  private currency = 'USD';
  private pnl = 0;
  private peakPnl = 0;
  private lossPool = 0;
  private recoveryStep = 0;
  private mainWins = 0;
  private mainLosses = 0;
  private recWins = 0;
  private recLosses = 0;
  private recMonitorText = '';

  private buffers: Record<string, MarketBuffer> = {};
  private metrics: QuantMarketMetric[] = [];
  private ledger: QuantLedgerEntry[] = [];
  private logs: QuantLogEntry[] = [];
  private nextId = 1;

  constructor(deps: EngineDeps) {
    this.deps = deps;
    this.configFile = path.resolve(deps.dataDir, 'quant-config.json');
    this.config = this.loadConfig();
    this.initBuffers();
  }

  private initBuffers(): void {
    this.buffers = {};
    for (const m of MARKETS) {
      this.buffers[m.symbol] = { def: m, prices: [], digits: [], sim: m.seed };
    }
  }

  private loadConfig(): QuantConfig {
    const envDemoId = cleanAscii(process.env.DERIV_DEMO_ACCOUNT_ID || process.env.DERIV_ACCOUNT_ID || '');
    const envRealId = cleanAscii(process.env.DERIV_REAL_ACCOUNT_ID || '');
    const envToken = cleanAscii(process.env.DERIV_API_TOKEN || '');
    const envAppId = cleanAscii(process.env.DERIV_APP_ID || '');

    const defaults: QuantConfig = {
      mode: envToken ? 'live' : 'paper',
      accountEnv: 'demo',
      authMethod: 'pat',
      appId: envAppId || '34ZPunMz335VLx0Liy0Jy',
      demoAccountId: envDemoId,
      realAccountId: envRealId,
      token: envToken,
      mainStrategy: 'adaptive_quant',
      recoveryStrategy: 'auto_sniper',
      recoverySplit: 'micro_1shot',
      baseStake: 0.5,
      maxRecoveryStake: 13,
      takeProfit: 1.5,
      stopLoss: 15,
      trailingLockPct: 75,
      tpWaitMin: 2,
      tpWaitSec: 0,
      recDurationMin: 2,
      recHighOffset: 2,
      recLowOffset: 2,
    };

    try {
      if (!fs.existsSync(this.configFile)) return defaults;
      const saved = JSON.parse(fs.readFileSync(this.configFile, 'utf8'));
      const savedToken =
        typeof saved.encToken === 'string' ? this.deps.decryptSecret(saved.encToken) : '';
      return {
        mode: saved.mode === 'live' ? 'live' : 'paper',
        accountEnv: saved.accountEnv === 'real' ? 'real' : 'demo',
        authMethod: saved.authMethod === 'token' ? 'token' : 'pat',
        appId: cleanAscii(saved.appId) || defaults.appId,
        demoAccountId: cleanAscii(saved.demoAccountId) || defaults.demoAccountId,
        realAccountId: cleanAscii(saved.realAccountId) || defaults.realAccountId,
        token: savedToken || defaults.token,
        mainStrategy:
          saved.mainStrategy === 'digit_safe_18' ||
          saved.mainStrategy === 'calm_range' ||
          saved.mainStrategy === 'differs_accu'
            ? saved.mainStrategy
            : 'adaptive_quant',
        recoveryStrategy:
          saved.recoveryStrategy === 'ends_between' ||
          saved.recoveryStrategy === 'anti_trend_notouch' ||
          saved.recoveryStrategy === 'digit_safe_09'
            ? saved.recoveryStrategy
            : 'auto_sniper',
        recoverySplit:
          saved.recoverySplit === 'two_step' ||
          saved.recoverySplit === 'one_shot' ||
          saved.recoverySplit === 'micro_1shot' ||
          saved.recoverySplit === 'micro_2shot'
            ? saved.recoverySplit
            : defaults.recoverySplit,
        baseStake: Math.max(0.35, Number(saved.baseStake) || defaults.baseStake),
        maxRecoveryStake: Math.max(1, Number(saved.maxRecoveryStake) || defaults.maxRecoveryStake),
        takeProfit: Math.max(0.5, Number(saved.takeProfit) || defaults.takeProfit),
        stopLoss: Math.max(1, Number(saved.stopLoss) || defaults.stopLoss),
        trailingLockPct: Math.min(90, Math.max(0, Number(saved.trailingLockPct ?? defaults.trailingLockPct))),
        tpWaitMin: Math.max(0, Math.min(1440, Math.round(Number(saved.tpWaitMin ?? defaults.tpWaitMin)))),
        tpWaitSec: Math.min(59, Math.max(0, Math.round(Number(saved.tpWaitSec ?? defaults.tpWaitSec)))),
        recDurationMin: Math.max(2, Math.min(60, Math.round(Number(saved.recDurationMin || defaults.recDurationMin)))),
        recHighOffset: Math.max(0.5, Number(saved.recHighOffset) || defaults.recHighOffset),
        recLowOffset: Math.max(0.5, Number(saved.recLowOffset) || defaults.recLowOffset),
      };
    } catch {
      return defaults;
    }
  }

  private persistConfig(): void {
    if (!fs.existsSync(this.deps.dataDir)) {
      fs.mkdirSync(this.deps.dataDir, { recursive: true });
    }
    const payload = {
      ...this.config,
      token: undefined,
      encToken: this.config.token ? this.deps.encryptSecret(this.config.token) : '',
    };
    fs.writeFileSync(this.configFile, JSON.stringify(payload, null, 2), 'utf8');
  }

  private log(msg: string): void {
    this.logs.unshift({ id: this.nextId++, ts: Date.now(), msg });
    if (this.logs.length > 90) this.logs.length = 90;
  }

  private addLedgerRow(symLabel: string, contract: string, stake: number, profit: number, phase: string): void {
    this.ledger.unshift({
      id: this.nextId++,
      ts: Date.now(),
      symLabel,
      contract,
      stake,
      profit,
      phase,
    });
    if (this.ledger.length > 80) this.ledger.length = 80;
  }

  updateConfig(patch: Partial<QuantConfig> & { clearToken?: boolean }): { ok: boolean; error?: string } {
    const nextMode = patch.mode === 'live' ? 'live' : patch.mode === 'paper' ? 'paper' : this.config.mode;
    const nextEnv =
      patch.accountEnv === 'real' ? 'real' : patch.accountEnv === 'demo' ? 'demo' : this.config.accountEnv;
    const nextAuth =
      patch.authMethod === 'token' ? 'token' : patch.authMethod === 'pat' ? 'pat' : this.config.authMethod;

    const nextAppId = patch.appId !== undefined ? cleanAscii(patch.appId) || '1089' : this.config.appId;
    const nextDemoId =
      patch.demoAccountId !== undefined ? cleanAscii(patch.demoAccountId) : this.config.demoAccountId;
    const nextRealId =
      patch.realAccountId !== undefined ? cleanAscii(patch.realAccountId) : this.config.realAccountId;

    let nextToken = this.config.token;
    if (patch.clearToken) nextToken = '';
    else if (typeof patch.token === 'string' && patch.token.trim().length > 0) {
      nextToken = cleanAscii(patch.token);
    }

    const nextMain: QuantMainStrategy =
      patch.mainStrategy === 'adaptive_quant' ||
      patch.mainStrategy === 'digit_safe_18' ||
      patch.mainStrategy === 'calm_range' ||
      patch.mainStrategy === 'differs_accu'
        ? patch.mainStrategy
        : this.config.mainStrategy;

    const nextRec: QuantRecoveryStrategy =
      patch.recoveryStrategy === 'auto_sniper' ||
      patch.recoveryStrategy === 'ends_between' ||
      patch.recoveryStrategy === 'anti_trend_notouch' ||
      patch.recoveryStrategy === 'digit_safe_09'
        ? patch.recoveryStrategy
        : this.config.recoveryStrategy;

    const nextSplit: QuantRecoverySplit =
      patch.recoverySplit === 'one_shot' ||
      patch.recoverySplit === 'two_step' ||
      patch.recoverySplit === 'micro_1shot' ||
      patch.recoverySplit === 'micro_2shot'
        ? patch.recoverySplit
        : this.config.recoverySplit;

    const nextBaseStake =
      patch.baseStake !== undefined && Number.isFinite(Number(patch.baseStake))
        ? Math.max(0.35, Number(patch.baseStake))
        : this.config.baseStake;

    const nextMaxRec =
      patch.maxRecoveryStake !== undefined && Number.isFinite(Number(patch.maxRecoveryStake))
        ? Math.max(1, Number(patch.maxRecoveryStake))
        : this.config.maxRecoveryStake;

    const nextTp =
      patch.takeProfit !== undefined && Number.isFinite(Number(patch.takeProfit))
        ? Math.max(0.5, Number(patch.takeProfit))
        : this.config.takeProfit;

    const nextSl =
      patch.stopLoss !== undefined && Number.isFinite(Number(patch.stopLoss))
        ? Math.max(1, Number(patch.stopLoss))
        : this.config.stopLoss;

    const nextLock =
      patch.trailingLockPct !== undefined && Number.isFinite(Number(patch.trailingLockPct))
        ? Math.min(90, Math.max(0, Number(patch.trailingLockPct)))
        : this.config.trailingLockPct;

    const nextWaitMin =
      patch.tpWaitMin !== undefined && Number.isFinite(Number(patch.tpWaitMin))
        ? Math.max(0, Math.min(1440, Math.round(Number(patch.tpWaitMin))))
        : this.config.tpWaitMin;

    const nextWaitSec =
      patch.tpWaitSec !== undefined && Number.isFinite(Number(patch.tpWaitSec))
        ? Math.min(59, Math.max(0, Math.round(Number(patch.tpWaitSec))))
        : this.config.tpWaitSec;

    const nextRecDur =
      patch.recDurationMin !== undefined && Number.isFinite(Number(patch.recDurationMin))
        ? Math.max(2, Math.min(60, Math.round(Number(patch.recDurationMin))))
        : this.config.recDurationMin;

    const nextHighOff =
      patch.recHighOffset !== undefined && Number.isFinite(Number(patch.recHighOffset))
        ? Math.max(0.5, Number(patch.recHighOffset))
        : this.config.recHighOffset;

    const nextLowOff =
      patch.recLowOffset !== undefined && Number.isFinite(Number(patch.recLowOffset))
        ? Math.max(0.5, Number(patch.recLowOffset))
        : this.config.recLowOffset;

    if (this.running && nextMode !== this.config.mode) {
      return { ok: false, error: 'Stop QuantEdge before switching Paper/Live mode.' };
    }

    this.config = {
      mode: nextMode,
      accountEnv: nextEnv,
      authMethod: nextAuth,
      appId: nextAppId,
      demoAccountId: nextDemoId,
      realAccountId: nextRealId,
      token: nextToken,
      mainStrategy: nextMain,
      recoveryStrategy: nextRec,
      recoverySplit: nextSplit,
      baseStake: nextBaseStake,
      maxRecoveryStake: nextMaxRec,
      takeProfit: nextTp,
      stopLoss: nextSl,
      trailingLockPct: nextLock,
      tpWaitMin: nextWaitMin,
      tpWaitSec: nextWaitSec,
      recDurationMin: nextRecDur,
      recHighOffset: nextHighOff,
      recLowOffset: nextLowOff,
    };

    this.persistConfig();
    if (!this.running && this.config.mode === 'paper' && this.pnl === 0) {
      this.balance = 1000;
      this.currency = 'USD';
    }
    return { ok: true };
  }

  private analyzeBuffer(b: MarketBuffer, c: QuantConfig): QuantMarketMetric {
    const p = b.prices;
    const d = b.digits;
    const n = p.length;
    const def = b.def;
    if (n < 40) {
      return {
        symbol: def.symbol,
        label: def.label,
        price: p[n - 1] || 0,
        pip: def.pip,
        count: n,
        hurst: 0.5,
        vr10: 1,
        vr20: 1,
        er15: 0,
        er60: 0,
        atrRatio: 1,
        zScore: 0,
        entropy: 1,
        regime: 'Warmup',
        p95: 0,
        avgDelta: 1e-4,
        signalText: 'Wait',
      };
    }

    const deltas: number[] = [];
    for (let i = 1; i < n; i++) deltas.push(Math.abs(p[i] - p[i - 1]));
    const baseD = mean(deltas.slice(-140)) || 1e-6;
    const shortD = mean(deltas.slice(-10));
    const sd = stdDev(deltas.slice(-140)) || baseD;
    const maxD = Math.max(...deltas.slice(-6));
    const atrRatio = Number((shortD / baseD).toFixed(2));
    const zScore = Number(((maxD - baseD) / sd).toFixed(2));
    const hurst = computeHurst(p.slice(-220));
    const vr10 = computeVR(p, 10, 140);
    const vr20 = computeVR(p, 20, 180);
    const er15 = computeER(p, 15);
    const er60 = computeER(p, Math.min(60, n - 2));
    const entropy = computeEntropy(d.slice(-100));
    const hTicks = Math.min(140, Math.max(25, Math.round((c.recDurationMin * 60) / def.tickIntervalSec)));
    const bar = Math.max(Math.pow(10, -def.pip) * 15, baseD * Math.sqrt(hTicks) * 1.95);
    const exc = empiricalExcursions(p, hTicks, bar, bar);

    let regime = 'Balanced';
    if (zScore >= 2.2 || atrRatio >= 1.38) regime = 'Spike / Volatile';
    else if (er15 >= 0.42 && vr10 >= 1.12 && hurst >= 0.54) regime = 'Clean Trend';
    else if (vr20 <= 0.72 && er60 <= 0.24 && hurst <= 0.46 && atrRatio <= 0.98) regime = 'Calm Range';

    return {
      symbol: def.symbol,
      label: def.label,
      price: p[n - 1],
      pip: def.pip,
      count: n,
      hurst,
      vr10,
      vr20,
      er15,
      er60,
      atrRatio,
      zScore,
      entropy,
      regime,
      p95: Number((exc.inRange * 100).toFixed(1)),
      avgDelta: baseD,
      signalText: 'Wait',
    };
  }

  private evaluateMain(c: QuantConfig): {
    metrics: QuantMarketMetric[];
    cands: MainCandidate[];
    best: MainCandidate | null;
  } {
    const metrics: QuantMarketMetric[] = [];
    const cands: MainCandidate[] = [];

    for (const def of MARKETS) {
      const b = this.buffers[def.symbol];
      const m = this.analyzeBuffer(b, c);
      metrics.push(m);
      if (m.count < 60) continue;
      const p = b.prices;
      const d = b.digits;
      const n = p.length;

      if (
        (c.mainStrategy === 'adaptive_quant' || c.mainStrategy === 'calm_range') &&
        m.count >= 120 &&
        m.vr20 <= 0.74 &&
        m.er60 <= 0.25 &&
        m.zScore <= 1.7 &&
        m.atrRatio <= 1.02
      ) {
        const hT = Math.min(120, Math.round(120 / def.tickIntervalSec));
        const bar = Number(Math.max(m.avgDelta * Math.sqrt(hT) * 1.75, Math.pow(10, -def.pip) * 15).toFixed(def.pip));
        const exc = empiricalExcursions(p, hT, bar, bar);
        if (exc.inRange >= 0.85) {
          cands.push({
            symbol: def.symbol,
            label: def.label,
            price: m.price,
            pip: def.pip,
            contract: 'EXPIRYRANGE',
            barrier: '+' + bar.toFixed(def.pip),
            barrier2: '-' + bar.toFixed(def.pip),
            duration: 2,
            unit: 'm',
            expectedYield: 0.21,
            score: Math.round(70 + (exc.inRange - 0.84) * 130),
            tag: 'Calm Range (2m)',
          });
        }
      }

      if ((c.mainStrategy === 'adaptive_quant' || c.mainStrategy === 'digit_safe_18') && m.entropy >= 0.90 && m.zScore <= 2.1) {
        const l4 = d.slice(-4);
        const l20 = d.slice(-20);
        const d80 = d.slice(-80);
        const o1 = d80.filter((x) => x > 1).length / d80.length;
        const u8 = d80.filter((x) => x < 8).length / d80.length;
        if (!l4.some((x) => x <= 1) && l20.filter((x) => x <= 1).length <= 3 && o1 >= 0.80) {
          cands.push({
            symbol: def.symbol,
            label: def.label,
            price: m.price,
            pip: def.pip,
            contract: 'DIGITOVER',
            barrier: '1',
            duration: 1,
            unit: 't',
            expectedYield: 0.235,
            score: Math.round(68 + (o1 - 0.78) * 90),
            tag: 'Digit Over [1]',
          });
        }
        if (!l4.some((x) => x >= 8) && l20.filter((x) => x >= 8).length <= 3 && u8 >= 0.80) {
          cands.push({
            symbol: def.symbol,
            label: def.label,
            price: m.price,
            pip: def.pip,
            contract: 'DIGITUNDER',
            barrier: '8',
            duration: 1,
            unit: 't',
            expectedYield: 0.235,
            score: Math.round(68 + (u8 - 0.78) * 90),
            tag: 'Digit Under [8]',
          });
        }
      }

      if (c.mainStrategy === 'adaptive_quant' && m.count >= 120 && m.er15 >= 0.48 && m.vr10 >= 1.15 && m.hurst >= 0.56) {
        const s15 = p[n - 1] - p[n - 16];
        const s5 = p[n - 1] - p[n - 6];
        if ((s15 > 0 && s5 > 0) || (s15 < 0 && s5 < 0)) {
          const dir = s15 > 0 ? 1 : -1;
          const hT = Math.min(100, Math.round(120 / def.tickIntervalSec));
          const tBar = Number(Math.max(m.avgDelta * Math.sqrt(hT) * 0.48, Math.pow(10, -def.pip) * 8).toFixed(def.pip));
          const exc = empiricalExcursions(p, hT, tBar, tBar);
          const rate = dir > 0 ? 1 - exc.noTouchHi : 1 - exc.noTouchLo;
          if (rate >= 0.84) {
            cands.push({
              symbol: def.symbol,
              label: def.label,
              price: m.price,
              pip: def.pip,
              contract: 'ONETOUCH',
              barrier: (dir > 0 ? '+' : '-') + tBar.toFixed(def.pip),
              duration: 2,
              unit: 'm',
              expectedYield: 0.22,
              score: Math.round(70 + (rate - 0.82) * 110),
              tag: 'Momentum Touch',
            });
          }
        }
      }

      if (c.mainStrategy === 'differs_accu' && m.entropy >= 0.91 && m.atrRatio <= 1.15) {
        const ld = d[n - 1];
        const pd = d[n - 2];
        const r20 = d.slice(-20);
        for (let dg = 0; dg <= 9; dg++) {
          if (dg === ld || dg === pd) continue;
          const freq = d.filter((x) => x === dg).length / n;
          if (freq <= 0.095 && r20.filter((x) => x === dg).length <= 1) {
            cands.push({
              symbol: def.symbol,
              label: def.label,
              price: m.price,
              pip: def.pip,
              contract: 'DIGITDIFF',
              barrier: String(dg),
              duration: 1,
              unit: 't',
              expectedYield: 0.095,
              score: Math.round(66 + (0.11 - freq) * 140),
              tag: 'Differs [' + dg + ']',
            });
          }
        }
      }
    }

    cands.sort(
      (a, b) =>
        (a.symbol === this.avoidSymbol ? 1 : 0) - (b.symbol === this.avoidSymbol ? 1 : 0) || b.score - a.score
    );

    const cmap = new Map<string, MainCandidate>();
    for (const x of cands) {
      if (!cmap.has(x.symbol)) cmap.set(x.symbol, x);
    }
    for (const m of metrics) {
      const sig = cmap.get(m.symbol);
      m.signalText = sig ? `${sig.tag} (${sig.score})` : 'Wait';
    }

    return { metrics, cands, best: cands[0] || null };
  }

  private evaluateRecovery(c: QuantConfig, riskCap = Infinity): RecoveryCandidate | null {
    const cands: RecoveryCandidate[] = [];
    const effectiveCap = Number.isFinite(riskCap) ? Math.min(riskCap, c.maxRecoveryStake) : c.maxRecoveryStake;
    const isMicro = c.recoverySplit === 'micro_1shot' || c.recoverySplit === 'micro_2shot';
    const needHighYieldDouble =
      c.recoverySplit === 'micro_1shot' &&
      this.recoveryStep >= 2 &&
      Number.isFinite(effectiveCap) &&
      this.lossPool * 1.02 > effectiveCap * 0.14;
    const now = Date.now();
    const waitElapsedMs = this.recoveryEnteredAt > 0 ? now - this.recoveryEnteredAt : 75000;

    for (const def of MARKETS) {
      const b = this.buffers[def.symbol];
      if (!b || b.prices.length < 180) continue;
      const m = this.analyzeBuffer(b, c);
      const p = b.prices.slice(-300);
      const n = p.length;

      if (needHighYieldDouble) {
        if (now >= this.weakNoTouchUntil) {
          const hT = Math.min(120, Math.round(120 / def.tickIntervalSec));
          const s10 = p[n - 1] - p[n - 11];
          const s30 = p[n - 1] - p[n - 31];
          if (
            ((s10 > 0 && s30 > 0) || (s10 < 0 && s30 < 0)) &&
            m.er15 >= 0.25 &&
            m.vr10 >= 0.90 &&
            m.hurst >= 0.45 &&
            m.zScore <= 2.3
          ) {
            const up = s30 > 0;
            const tBar = Number(
              Math.max(m.avgDelta * Math.sqrt(hT) * 1.42, Math.pow(10, -def.pip) * 12).toFixed(def.pip)
            );
            const exc = empiricalExcursions(p, hT, tBar, tBar);
            const surv = up ? exc.noTouchLo : exc.noTouchHi;
            if (surv >= 0.92) {
              cands.push({
                symbol: def.symbol,
                label: def.label,
                price: m.price,
                pip: def.pip,
                contract: 'NOTOUCH',
                barrier: (up ? '-' : '+') + tBar.toFixed(def.pip),
                duration: 2,
                unit: 'm',
                expectedYield: 0.25,
                empRate: surv,
                score: Math.round(88 + (surv - 0.9) * 140),
                modeLabel: 'Double-Loss 1-Shot No-Touch',
                isHighYieldDouble: true,
              });
            }
          }
        }
        if (now >= this.weakRangeUntil) {
          const dur = Math.max(2, c.recDurationMin);
          const hT = Math.min(120, Math.round((dur * 60) / def.tickIntervalSec));
          const tBar = Number(
            Math.max(m.avgDelta * Math.sqrt(hT) * 1.48, Math.pow(10, -def.pip) * 12).toFixed(def.pip)
          );
          const s60 = p.slice(-60);
          const center = Math.abs(p[n - 1] - (Math.max(...s60) + Math.min(...s60)) / 2);
          const exc = empiricalExcursions(p, hT, tBar, tBar);
          if (
            m.vr10 <= 1.05 &&
            m.vr20 <= 1.05 &&
            m.er60 <= 0.28 &&
            m.hurst <= 0.58 &&
            m.zScore <= 1.8 &&
            center <= tBar * 0.4 &&
            exc.inRange >= 0.92
          ) {
            cands.push({
              symbol: def.symbol,
              label: def.label,
              price: m.price,
              pip: def.pip,
              contract: 'EXPIRYRANGE',
              barrier: '+' + tBar.toFixed(def.pip),
              barrier2: '-' + tBar.toFixed(def.pip),
              duration: dur,
              unit: 'm',
              expectedYield: 0.24,
              empRate: exc.inRange,
              score: Math.round(86 + (exc.inRange - 0.9) * 140),
              modeLabel: 'Double-Loss 1-Shot Range',
              isHighYieldDouble: true,
            });
          }
        }
        continue;
      }

      if (c.recoveryStrategy === 'auto_sniper' || c.recoveryStrategy === 'ends_between') {
        const dur = Math.max(2, c.recDurationMin);
        const hT = Math.min(140, Math.round((dur * 60) / def.tickIntervalSec));
        const useR25 = def.symbol === 'R_25' && c.recoveryStrategy === 'ends_between';
        const hi = useR25
          ? c.recHighOffset
          : Number(Math.max(m.avgDelta * Math.sqrt(hT) * 1.78, Math.pow(10, -def.pip) * 16).toFixed(def.pip));
        const lo = useR25
          ? c.recLowOffset
          : Number(Math.max(m.avgDelta * Math.sqrt(hT) * 1.78, Math.pow(10, -def.pip) * 16).toFixed(def.pip));
        const s60 = p.slice(-60);
        const center = Math.abs(p[n - 1] - (Math.max(...s60) + Math.min(...s60)) / 2);
        const exc = empiricalExcursions(p, hT, hi, lo);
        if (
          m.vr10 <= 1.05 &&
          m.vr20 <= 1.05 &&
          m.er15 <= 0.38 &&
          m.er60 <= 0.28 &&
          m.hurst <= 0.58 &&
          m.zScore <= 1.8 &&
          center <= Math.min(hi, lo) * 0.42 &&
          exc.inRange >= 0.945
        ) {
          cands.push({
            symbol: def.symbol,
            label: def.label,
            price: m.price,
            pip: def.pip,
            contract: 'EXPIRYRANGE',
            barrier: '+' + hi.toFixed(def.pip),
            barrier2: '-' + lo.toFixed(def.pip),
            duration: dur,
            unit: 'm',
            expectedYield: 0.145,
            empRate: exc.inRange,
            score: Math.round(83 + (exc.inRange - 0.94) * 240),
            modeLabel: 'Sniper Ends Between',
          });
        }
      }

      if (c.recoveryStrategy === 'auto_sniper' || c.recoveryStrategy === 'anti_trend_notouch') {
        const hT = Math.min(120, Math.round(120 / def.tickIntervalSec));
        const s10 = p[n - 1] - p[n - 11];
        const s30 = p[n - 1] - p[n - 31];
        if (
          ((s10 > 0 && s30 > 0) || (s10 < 0 && s30 < 0)) &&
          m.er15 >= 0.28 &&
          m.vr10 >= 0.94 &&
          m.hurst >= 0.47 &&
          m.zScore <= 2.3
        ) {
          const up = s30 > 0;
          const bar = Number(Math.max(m.avgDelta * Math.sqrt(hT) * 1.65, Math.pow(10, -def.pip) * 15).toFixed(def.pip));
          const exc = empiricalExcursions(p, hT, bar, bar);
          const surv = up ? exc.noTouchLo : exc.noTouchHi;
          if (surv >= 0.945) {
            cands.push({
              symbol: def.symbol,
              label: def.label,
              price: m.price,
              pip: def.pip,
              contract: 'NOTOUCH',
              barrier: (up ? '-' : '+') + bar.toFixed(def.pip),
              duration: 2,
              unit: 'm',
              expectedYield: 0.165,
              empRate: surv,
              score: Math.round(85 + (surv - 0.94) * 240),
              modeLabel: 'Anti-Trend No-Touch',
            });
          }
        }
      }
    }

    // Only use O2/U7 high-risk digit exit in Double-Loss mode if 25% No-Touch/Range can't clear pool in 1 shot AND 20s scanned clean
    if (
      needHighYieldDouble &&
      cands.length === 0 &&
      waitElapsedMs >= 20000 &&
      this.lossPool * 1.02 > effectiveCap * 0.25
    ) {
      for (const def of MARKETS) {
        const b = this.buffers[def.symbol];
        if (!b || b.prices.length < 180) continue;
        const m = this.analyzeBuffer(b, c);
        const d = b.digits;
        if (m.entropy >= 0.92 && m.zScore <= 1.7) {
          const l4 = d.slice(-4);
          const l20 = d.slice(-20);
          const d80 = d.slice(-80);
          const o2 = d80.filter((x) => x > 2).length / d80.length;
          const u7 = d80.filter((x) => x < 7).length / d80.length;
          if (!l4.some((x) => x <= 2) && l20.filter((x) => x <= 2).length <= 5 && o2 >= 0.74) {
            cands.push({
              symbol: def.symbol,
              label: def.label,
              price: m.price,
              pip: def.pip,
              contract: 'DIGITOVER',
              barrier: '2',
              duration: 1,
              unit: 't',
              expectedYield: 0.4,
              empRate: o2,
              score: Math.round(74 + (o2 - 0.7) * 100),
              modeLabel: 'Double-Loss 1-Shot O2',
              isHighYieldDouble: true,
            });
          } else if (!l4.some((x) => x >= 7) && l20.filter((x) => x >= 7).length <= 5 && u7 >= 0.74) {
            cands.push({
              symbol: def.symbol,
              label: def.label,
              price: m.price,
              pip: def.pip,
              contract: 'DIGITUNDER',
              barrier: '7',
              duration: 1,
              unit: 't',
              expectedYield: 0.4,
              empRate: u7,
              score: Math.round(74 + (u7 - 0.7) * 100),
              modeLabel: 'Double-Loss 1-Shot U7',
              isHighYieldDouble: true,
            });
          }
        }
      }
    }

    // Only consider digit fallback AFTER scanning all 10 indices for No-Touch / Ends Between,
    // and in auto_sniper wait at least 75s before falling back to micro-capped O1/U8.
    const allowDigitFallback =
      !needHighYieldDouble &&
      (c.recoveryStrategy === 'digit_safe_09' ||
        (c.recoveryStrategy === 'auto_sniper' && cands.length === 0 && waitElapsedMs >= 75000));

    if (allowDigitFallback) {
      for (const def of MARKETS) {
        const b = this.buffers[def.symbol];
        if (!b || b.prices.length < 180) continue;
        const m = this.analyzeBuffer(b, c);
        const d = b.digits;

        if (c.recoveryStrategy === 'digit_safe_09' && !isMicro) {
          if (m.entropy >= 0.92 && m.zScore <= 1.8) {
            const l5 = d.slice(-5);
            const d120 = d.slice(-120);
            const zr = d120.filter((x) => x > 0).length / d120.length;
            const nr = d120.filter((x) => x < 9).length / d120.length;
            if (!l5.includes(0) && zr >= 0.90) {
              cands.push({
                symbol: def.symbol,
                label: def.label,
                price: m.price,
                pip: def.pip,
                contract: 'DIGITOVER',
                barrier: '0',
                duration: 1,
                unit: 't',
                expectedYield: 0.098,
                empRate: zr,
                score: 78,
                modeLabel: 'Sniper Digit O0',
              });
            } else if (!l5.includes(9) && nr >= 0.90) {
              cands.push({
                symbol: def.symbol,
                label: def.label,
                price: m.price,
                pip: def.pip,
                contract: 'DIGITUNDER',
                barrier: '9',
                duration: 1,
                unit: 't',
                expectedYield: 0.098,
                empRate: nr,
                score: 78,
                modeLabel: 'Sniper Digit U9',
              });
            }
          }
        } else if (m.entropy >= 0.92 && m.zScore <= 1.7) {
          const l4 = d.slice(-4);
          const l20 = d.slice(-20);
          const d100 = d.slice(-100);
          const o1 = d100.filter((x) => x > 1).length / d100.length;
          const u8 = d100.filter((x) => x < 8).length / d100.length;
          if (!l4.some((x) => x <= 1) && l20.filter((x) => x <= 1).length <= 3 && o1 >= 0.81) {
            cands.push({
              symbol: def.symbol,
              label: def.label,
              price: m.price,
              pip: def.pip,
              contract: 'DIGITOVER',
              barrier: '1',
              duration: 1,
              unit: 't',
              expectedYield: 0.235,
              empRate: o1,
              score: Math.round(79 + (o1 - 0.8) * 140),
              modeLabel: 'Ladder Sniper O1',
            });
          } else if (!l4.some((x) => x >= 8) && l20.filter((x) => x >= 8).length <= 3 && u8 >= 0.81) {
            cands.push({
              symbol: def.symbol,
              label: def.label,
              price: m.price,
              pip: def.pip,
              contract: 'DIGITUNDER',
              barrier: '8',
              duration: 1,
              unit: 't',
              expectedYield: 0.235,
              empRate: u8,
              score: Math.round(79 + (u8 - 0.8) * 140),
              modeLabel: 'Ladder Sniper U8',
            });
          }
        }
      }
    }

    cands.sort(
      (a, b) =>
        (a.symbol === this.avoidSymbol ? 1 : 0) - (b.symbol === this.avoidSymbol ? 1 : 0) || b.score - a.score
    );
    return cands[0] || null;
  }

  private sendRpc(payload: Record<string, unknown>): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket closed'));
        return;
      }
      const id = ++this.reqId;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('RPC timeout'));
      }, 12000);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ ...payload, req_id: id }));
    });
  }

  private openWs(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const s = new WebSocket(url);
      const t = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            s.close();
          } catch {
            // ignore
          }
          reject(new Error('Timeout'));
        }
      }, 10000);

      s.on('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(t);
        this.lastMsg = Date.now();
        this.ws = s;
        resolve();
      });

      s.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(t);
          reject(new Error(err?.message || 'WS error'));
        }
      });

      s.on('message', (raw) => {
        this.lastMsg = Date.now();
        let d: any;
        try {
          d = JSON.parse(raw.toString());
        } catch {
          return;
        }
        if (d.req_id && this.pending.has(d.req_id)) {
          const p = this.pending.get(d.req_id)!;
          this.pending.delete(d.req_id);
          clearTimeout(p.timer);
          if (d.error) p.reject(new Error(d.error.message || 'API error'));
          else p.resolve(d);
        }
        if (d.history && Array.isArray(d.history.prices)) {
          const sym = d.echo_req && d.echo_req.ticks_history;
          const b = sym ? this.buffers[sym] : undefined;
          if (b) {
            b.prices = d.history.prices.map(Number).slice(-320);
            b.digits = b.prices.map((q) => parseInt(q.toFixed(b.def.pip).slice(-1), 10) || 0);
          }
        }
        if (d.tick) {
          const sym = d.tick.symbol || d.tick.underlying_symbol;
          const b = sym ? this.buffers[sym] : undefined;
          const q = Number(d.tick.quote);
          if (b && Number.isFinite(q)) {
            b.prices.push(q);
            b.digits.push(parseInt(q.toFixed(b.def.pip).slice(-1), 10) || 0);
            if (b.prices.length > 320) {
              b.prices.shift();
              b.digits.shift();
            }
            for (const fn of this.listeners) fn(sym, q);
          }
        }
        if (d.balance && d.balance.balance !== undefined) {
          this.balance = round2(Number(d.balance.balance));
          this.liveBalanceSynced = true;
          this.currency = d.balance.currency || this.currency;
        }
      });

      s.on('close', () => {
        if (this.ws === s) {
          this.ws = null;
          if (this.running) {
            this.scheduleReconnect('WebSocket closed — reconnecting...');
          }
        }
      });
    });
  }

  private waitTicks(sym: string, cnt: number): Promise<number[]> {
    return new Promise((resolve, reject) => {
      const got: number[] = [];
      const fn = (s: string, q: number) => {
        if (s !== sym) return;
        got.push(q);
        if (got.length >= cnt) {
          clearTimeout(t);
          this.listeners.delete(fn);
          resolve(got);
        }
      };
      const t = setTimeout(() => {
        this.listeners.delete(fn);
        reject(new Error('Tick timeout'));
      }, 18000);
      this.listeners.add(fn);
    });
  }

  private waitMinutes(
    sym: string,
    mins: number,
    earlyFn: ((q: number) => string | null) | null
  ): Promise<{ early: string | null; spot: number }> {
    return new Promise((resolve, reject) => {
      const end = Date.now() + mins * 60000;
      let done = false;
      const fn = (s: string, q: number) => {
        if (done || s !== sym || !earlyFn) return;
        const r = earlyFn(q);
        if (r) {
          done = true;
          clearInterval(chk);
          this.listeners.delete(fn);
          resolve({ early: r, spot: q });
        }
      };
      const chk = setInterval(() => {
        if (!this.running) {
          done = true;
          clearInterval(chk);
          this.listeners.delete(fn);
          reject(new Error('Stopped'));
        } else if (Date.now() >= end) {
          done = true;
          clearInterval(chk);
          this.listeners.delete(fn);
          const p = this.buffers[sym]?.prices || [];
          resolve({ early: null, spot: p[p.length - 1] || 0 });
        }
      }, 250);
      this.listeners.add(fn);
    });
  }

  private async fetchProposal(
    p: {
      symbol: string;
      contract: string;
      amount: number;
      duration: number;
      unit: string;
      barrier?: string;
      barrier2?: string;
    }
  ): Promise<{ id: string; ask: number; payout: number; spot: number }> {
    const k1 = this.isPat ? 'underlying_symbol' : 'symbol';
    const k2 = this.isPat ? 'symbol' : 'underlying_symbol';
    const make = (k: string) => {
      const o: Record<string, unknown> = {
        proposal: 1,
        amount: p.amount,
        basis: 'stake',
        contract_type: p.contract,
        currency: this.currency,
        duration: p.duration,
        duration_unit: p.unit,
      };
      if (p.barrier !== undefined) o.barrier = p.barrier;
      if (p.barrier2 !== undefined) o.barrier2 = p.barrier2;
      o[k] = p.symbol;
      return o;
    };
    let r: any;
    try {
      r = await this.sendRpc(make(k1));
    } catch {
      r = await this.sendRpc(make(k2));
    }
    return {
      id: r.proposal.id,
      ask: round2(Number(r.proposal.ask_price)),
      payout: round2(Number(r.proposal.payout)),
      spot: Number(r.proposal.spot || 0),
    };
  }

  private async buyAndSettle(
    id: string,
    ask: number,
    timeoutMs: number
  ): Promise<{ stake: number; profit: number }> {
    const b = await this.sendRpc({ buy: id, price: ask });
    const cid = b.buy.contract_id;
    const bp = round2(Number(b.buy.buy_price || ask));
    return new Promise((resolve, reject) => {
      const s = this.ws;
      if (!s || s.readyState !== WebSocket.OPEN) {
        reject(new Error('WebSocket closed'));
        return;
      }
      const timer = setTimeout(() => {
        s.off('message', h);
        reject(new Error('Settlement timeout'));
      }, timeoutMs);
      const h = (raw: WebSocket.RawData) => {
        let d: any;
        try {
          d = JSON.parse(raw.toString());
        } catch {
          return;
        }
        const poc = d.proposal_open_contract;
        if (!poc || Number(poc.contract_id) !== Number(cid)) return;
        if (poc.is_sold || (poc.status && poc.status !== 'open')) {
          clearTimeout(timer);
          s.off('message', h);
          resolve({
            stake: Number(poc.buy_price) > 0 ? round2(Number(poc.buy_price)) : bp,
            profit: round2(Number(poc.profit)),
          });
        }
      };
      s.on('message', h);
      s.send(JSON.stringify({ proposal_open_contract: 1, contract_id: cid, subscribe: 1 }));
    });
  }

  private checkBounds(c: QuantConfig): boolean {
    const floor =
      c.trailingLockPct > 0 && this.peakPnl >= c.takeProfit * 0.55
        ? round2(this.peakPnl * (c.trailingLockPct / 100))
        : null;
    if (this.pnl >= c.takeProfit || (floor !== null && this.pnl <= floor && this.lossPool === 0)) {
      const w = c.tpWaitMin * 60 + c.tpWaitSec;
      this.log(
        `Session TP / Trailing Lock hit (+$${this.pnl.toFixed(2)}). ${w > 0 ? `Waiting ${w}s...` : 'Stopped.'}`
      );
      this.stop(w);
      return true;
    }
    if (this.pnl <= -c.stopLoss) {
      this.log(`Stop Loss reached (-$${Math.abs(this.pnl).toFixed(2)}). Stopped.`);
      this.stop(0);
      return true;
    }
    if (c.mode === 'live' && this.liveBalanceSynced && this.balance < 0.35) {
      this.log(`Balance below $0.35 minimum ($${this.balance.toFixed(2)}). Stopped.`);
      this.stop(0);
      return true;
    }
    return false;
  }

  private recordTrade(
    phase: 'Main' | 'Recovery',
    symbol: string,
    label: string,
    tag: string,
    stake: number,
    profit: number
  ): void {
    const c = this.config;
    this.pnl = round2(this.pnl + profit);
    if (this.pnl > this.peakPnl) this.peakPnl = this.pnl;
    if (c.mode === 'paper') this.balance = round2(this.balance + profit);
    if (phase === 'Main') {
      if (profit >= 0) this.mainWins++;
      else this.mainLosses++;
    } else {
      if (profit >= 0) this.recWins++;
      else this.recLosses++;
    }
    let loggedRecStep = this.recoveryStep;
    if (profit >= 0) {
      this.lossPool = Math.max(0, round2(this.lossPool - profit));
      if (this.lossPool === 0) {
        this.recoveryStep = 0;
        this.recoveryEnteredAt = 0;
        this.recMonitorText = '';
      }
      this.avoidSymbol = null;
      this.cooldownUntil = Date.now() + 2500;
      this.log(`${phase} WIN ${label} (${tag}) +$${profit.toFixed(2)}`);
    } else {
      this.avoidSymbol = symbol;
      this.recoveryEnteredAt = Date.now();
      this.lossPool = round2(this.lossPool + Math.abs(profit));
      this.recoveryStep++;
      loggedRecStep = this.recoveryStep;
      this.cooldownUntil = Date.now() + (phase === 'Recovery' ? 18000 : 2500);
      this.log(`${phase} LOSS ${label} (${tag}) -$${Math.abs(profit).toFixed(2)} -> Pool $${this.lossPool.toFixed(2)}`);
    }
    this.addLedgerRow(label, tag, stake, profit, phase === 'Main' ? 'Main' : `Rec S${loggedRecStep}`);
    this.checkBounds(c);
  }

  private async execMain(cand: MainCandidate): Promise<void> {
    const c = this.config;
    const slRem = round2(c.stopLoss + this.pnl);
    const risk = c.mode === 'live' && this.liveBalanceSynced ? Math.min(slRem, this.balance) : slRem;
    if (risk < 0.35) {
      if (!this.checkBounds(c)) {
        this.log(`Available risk below $0.35 ($${Math.max(0, risk).toFixed(2)}). Stopped.`);
        this.stop(0);
      }
      return;
    }
    this.busy = true;
    try {
      let stake = round2(Math.min(c.baseStake, risk));
      let profit = 0;
      if (c.mode === 'paper') {
        if (cand.unit === 't') {
          const ts = await this.waitTicks(cand.symbol, 1);
          const dg = parseInt(ts[0].toFixed(cand.pip).slice(-1), 10);
          const bar = Number(cand.barrier);
          const win =
            cand.contract === 'DIGITOVER' ? dg > bar : cand.contract === 'DIGITUNDER' ? dg < bar : dg !== bar;
          profit = win ? round2(stake * cand.expectedYield) : -stake;
        } else {
          const entry = cand.price;
          const hi = Math.abs(parseFloat(cand.barrier));
          const lo = cand.barrier2 ? Math.abs(parseFloat(cand.barrier2)) : hi;
          const isUp = cand.barrier.startsWith('+');
          const tgt = entry + (isUp ? hi : -hi);
          const r = await this.waitMinutes(
            cand.symbol,
            cand.duration,
            cand.contract === 'ONETOUCH' ? (q) => ((isUp && q >= tgt) || (!isUp && q <= tgt) ? 'win' : null) : null
          );
          const win = cand.contract === 'ONETOUCH' ? r.early === 'win' : r.spot < entry + hi && r.spot > entry - lo;
          profit = win ? round2(stake * cand.expectedYield) : -stake;
        }
      } else {
        const pr = await this.fetchProposal({ ...cand, amount: stake });
        const st = await this.buyAndSettle(
          pr.id,
          Math.min(risk, pr.ask),
          cand.unit === 'm' ? 160000 : 35000
        );
        stake = st.stake;
        profit = st.profit;
      }
      if (this.running) this.recordTrade('Main', cand.symbol, cand.label, cand.tag, stake, profit);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/insufficient/i.test(msg)) {
        this.log(`Main stopped: ${msg}`);
        this.stop(0);
        return;
      }
      this.log(`Main skipped: ${msg}`);
      this.cooldownUntil = Date.now() + 3000;
    } finally {
      this.busy = false;
    }
  }

  private async execRecovery(cand: RecoveryCandidate): Promise<void> {
    const c = this.config;
    const slRem = round2(c.stopLoss + this.pnl);
    const risk = c.mode === 'live' && this.liveBalanceSynced ? Math.min(slRem, this.balance) : slRem;
    if (risk < 0.35) {
      if (!this.checkBounds(c)) {
        this.log(`Available risk below $0.35 ($${Math.max(0, risk).toFixed(2)}). Stopped.`);
        this.stop(0);
      }
      return;
    }
    this.busy = true;
    try {
      const cap = Math.min(risk, c.maxRecoveryStake);
      const isMicro = c.recoverySplit === 'micro_1shot' || c.recoverySplit === 'micro_2shot';
      const isMicroStep1 = isMicro && this.recoveryStep <= 1;
      const target =
        (c.recoverySplit === 'two_step' || c.recoverySplit === 'micro_2shot') && this.lossPool > c.baseStake * 1.35
          ? round2(this.lossPool * 0.55)
          : round2(this.lossPool * 1.02);
      const calcStake = (yieldRate: number): number => {
        const needed = Math.ceil((target / yieldRate) * 100) / 100;
        let limit = isMicroStep1 ? Math.min(cap, c.baseStake * 2.5) : cap;
        // Never stake big sums on 1-tick digit fallback (O1/U8/O0/U9); cap them safely at 3.5x base stake
        if (!cand.isHighYieldDouble && cand.unit === 't') {
          limit = Math.min(limit, c.baseStake * 3.5);
        }
        return round2(Math.max(0.35, Math.min(needed, limit)));
      };

      let stake = 0;
      let profit = 0;

      if (c.mode === 'paper') {
        stake = calcStake(cand.expectedYield);
        const stepTag = cand.isHighYieldDouble
          ? 'Double-Loss 1-Shot'
          : isMicroStep1
          ? '$15 Step 1 (2.5x Cap)'
          : cand.modeLabel;
        this.recMonitorText = `${cand.label} · ${stepTag} · Stake $${stake.toFixed(2)} · Emp ${Math.round(cand.empRate * 100)}%`;
        if (cand.unit === 't') {
          const ts = await this.waitTicks(cand.symbol, 1);
          const dg = parseInt(ts[0].toFixed(cand.pip).slice(-1), 10);
          const bar = Number(cand.barrier);
          const win = cand.contract === 'DIGITOVER' ? dg > bar : dg < bar;
          profit = win ? round2(stake * cand.expectedYield) : -stake;
        } else {
          const entry = cand.price;
          const hi = Math.abs(parseFloat(cand.barrier));
          const lo = cand.barrier2 ? Math.abs(parseFloat(cand.barrier2)) : hi;
          const isHi = cand.barrier.startsWith('+');
          const hiL = cand.contract === 'EXPIRYRANGE' || isHi ? entry + hi : undefined;
          const loL = cand.contract === 'EXPIRYRANGE' || !isHi ? entry - lo : undefined;
          const r = await this.waitMinutes(
            cand.symbol,
            cand.duration,
            cand.contract === 'NOTOUCH'
              ? (q) => ((hiL !== undefined && q >= hiL) || (loL !== undefined && q <= loL) ? 'loss' : null)
              : null
          );
          const win =
            cand.contract === 'NOTOUCH'
              ? r.early !== 'loss'
              : hiL !== undefined && loL !== undefined && r.spot < hiL && r.spot > loL;
          profit = win ? round2(stake * cand.expectedYield) : -stake;
        }
      } else {
        let pr = await this.fetchProposal({
          ...cand,
          amount: round2(Math.max(0.35, Math.min(4, risk))),
        });
        const y = pr.ask > 0 ? (pr.payout - pr.ask) / pr.ask : 0;
        if (cand.isHighYieldDouble) {
          const minY = cand.unit === 't' ? 0.34 : 0.19;
          if (y < minY) {
            if (cand.contract === 'EXPIRYRANGE') this.weakRangeUntil = Date.now() + 20000;
            if (cand.contract === 'NOTOUCH') this.weakNoTouchUntil = Date.now() + 20000;
            throw new Error(`Double-loss live yield ${(y * 100).toFixed(1)}% below ${(minY * 100).toFixed(0)}% floor`);
          }
        } else if (cand.unit === 'm' && y < 0.085) {
          throw new Error(`Structural live yield ${(y * 100).toFixed(1)}% below 8.5% floor`);
        } else if (cand.unit === 't' && cand.expectedYield >= 0.2 && y < 0.16) {
          throw new Error(`Digit fallback live yield ${(y * 100).toFixed(1)}% below 16% floor`);
        } else if (!(y > 0.015)) {
          throw new Error('Yield too low');
        }
        stake = calcStake(y);
        if (Math.abs(stake - pr.ask) >= 0.01) pr = await this.fetchProposal({ ...cand, amount: stake });
        this.recMonitorText = `${cand.label} · ${cand.modeLabel} (${(y * 100).toFixed(1)}%) · Stake $${pr.ask.toFixed(2)}`;
        const st = await this.buyAndSettle(
          pr.id,
          Math.min(risk, pr.ask),
          cand.unit === 'm' ? cand.duration * 60000 + 40000 : 35000
        );
        stake = st.stake;
        profit = st.profit;
      }
      if (this.running) this.recordTrade('Recovery', cand.symbol, cand.label, cand.modeLabel, stake, profit);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/insufficient/i.test(msg)) {
        this.log(`Recovery stopped: ${msg}`);
        this.stop(0);
        return;
      }
      this.log(`Recovery skipped: ${msg}`);
      this.cooldownUntil = Date.now() + 3500;
    } finally {
      this.busy = false;
    }
  }

  private clearTransport(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.simTimer) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    for (const ht of this.historyTimers) clearTimeout(ht);
    this.historyTimers = [];

    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(new Error('Disconnected'));
    }
    this.pending.clear();

    if (this.ws) {
      try {
        this.ws.removeAllListeners('close');
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  private scheduleReconnect(reason: string): void {
    if (!this.running || this.reconnectTimer) return;
    this.clearTransport();
    this.reconnectAttempts++;
    const delayMs = Math.min(15000, 3000 + Math.min(this.reconnectAttempts - 1, 4) * 3000);
    this.connStatus = 'Reconnecting...';
    this.log(`${reason} (retry in ${Math.round(delayMs / 1000)}s)`);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.running) void this.connectTransport();
    }, delayMs);
  }

  private async connectTransport(): Promise<{ ok: boolean; error?: string; fatal?: boolean }> {
    if (!this.running || this.connecting) return { ok: true };
    this.connecting = true;
    this.clearTransport();
    const c = this.config;
    this.connStatus = 'Connecting...';

    try {
      if (c.mode === 'live') {
        if (!c.token) throw Object.assign(new Error('Paste your PAT or API Token first.'), { fatal: true });
        if (c.authMethod === 'pat') {
          const acct = c.accountEnv === 'real' ? c.realAccountId : c.demoAccountId;
          if (!acct) throw Object.assign(new Error('Enter Account ID for PAT OTP.'), { fatal: true });
          this.isPat = true;
          const resp = await fetch(
            `https://api.derivws.com/trading/v1/options/accounts/${encodeURIComponent(acct)}/otp`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${c.token}`,
                'Deriv-App-ID': c.appId,
                'Content-Type': 'application/json',
              },
              signal: AbortSignal.timeout(12000),
            }
          );
          const rawText = await resp.text().catch(() => '');
          let j: any = null;
          try {
            j = rawText ? JSON.parse(rawText) : null;
          } catch {
            // ignore non-JSON body
          }
          const url = j?.data?.url || j?.url;
          if (!resp.ok || !url) {
            const detail = j?.message || rawText.slice(0, 120) || resp.statusText || 'HTTP error';
            const errMsg = `PAT OTP failed (${resp.status}): ${detail}`;
            if (resp.status === 401 || resp.status === 403) {
              throw Object.assign(new Error(errMsg), { fatal: true });
            }
            throw new Error(errMsg);
          }
          await this.openWs(url);
          const b = await this.sendRpc({ balance: 1 });
          if (b.balance) {
            this.balance = round2(Number(b.balance.balance));
            this.liveBalanceSynced = true;
            this.currency = b.balance.currency || 'USD';
          }
        } else {
          this.isPat = false;
          await this.openWs(`wss://ws.derivws.com/websockets/v3?app_id=${encodeURIComponent(c.appId)}`);
          const auth = await this.sendRpc({ authorize: c.token }).catch((e) => {
            const msg = e instanceof Error ? e.message : String(e);
            if (/InvalidToken|Unauthorized/i.test(msg)) {
              throw Object.assign(new Error(msg), { fatal: true });
            }
            throw e;
          });
          if (auth.authorize) {
            this.balance = round2(Number(auth.authorize.balance));
            this.liveBalanceSynced = true;
            this.currency = auth.authorize.currency || 'USD';
          }
        }
        if (!this.running || !this.ws) {
          this.connecting = false;
          return { ok: true };
        }
        this.sendRpc({ balance: 1, subscribe: 1 }).catch(() => {});
        this.connStatus = `Live · ${c.accountEnv.toUpperCase()}`;
      } else {
        try {
          this.isPat = false;
          await this.openWs('wss://api.derivws.com/trading/v1/options/ws/public');
          this.connStatus = 'Paper · Live Deriv Ticks';
        } catch {
          this.connStatus = 'Paper · Local Sim';
          for (const m of MARKETS) {
            let p = m.seed;
            const sc = m.seed * 0.00022 * (0.6 + m.volAnnual * 0.8);
            for (let i = 0; i < 240; i++) {
              p += (Math.random() - 0.5) * sc * 2;
              const q = Number(p.toFixed(m.pip));
              this.buffers[m.symbol].prices.push(q);
              this.buffers[m.symbol].digits.push(parseInt(q.toFixed(m.pip).slice(-1), 10) || 0);
            }
            this.buffers[m.symbol].sim = p;
          }
          this.simTimer = setInterval(() => {
            for (const m of MARKETS) {
              const b = this.buffers[m.symbol];
              const sc = m.seed * 0.00022 * (0.6 + m.volAnnual * 0.8);
              b.sim += (Math.random() - 0.5) * sc * 2;
              const q = Number(b.sim.toFixed(m.pip));
              b.prices.push(q);
              b.digits.push(parseInt(q.toFixed(m.pip).slice(-1), 10) || 0);
              if (b.prices.length > 320) {
                b.prices.shift();
                b.digits.shift();
              }
              for (const fn of this.listeners) fn(m.symbol, q);
            }
          }, 850);
        }
      }

      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        MARKETS.forEach((m, idx) => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ ticks: m.symbol, subscribe: 1 }));
          }
          const ht = setTimeout(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
              this.ws.send(
                JSON.stringify({ ticks_history: m.symbol, count: 280, end: 'latest', style: 'ticks' })
              );
            }
          }, idx * 90);
          this.historyTimers.push(ht);
        });
        this.pingTimer = setInterval(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({ ping: 1 }));
          }
        }, 24000);
      }

      this.reconnectAttempts = 0;
      this.connecting = false;
      this.log(
        this.buffers['R_25'].prices.length > 0
          ? 'Reconnected across all 10 Volatility Indices.'
          : 'Engine started across all 10 Volatility Indices.'
      );
      return { ok: true };
    } catch (err: any) {
      this.connecting = false;
      const msg = err instanceof Error ? err.message : String(err);
      if (err?.fatal) {
        this.log(`Start failed: ${msg}`);
        this.stop(0);
        return { ok: false, error: msg, fatal: true };
      }
      if (this.running) {
        this.scheduleReconnect(`Connection error: ${msg}`);
      }
      return { ok: false, error: msg };
    }
  }

  stop(waitSec = 0): void {
    if (this.tpTimeout) {
      clearTimeout(this.tpTimeout);
      this.tpTimeout = null;
    }
    this.tpNextRunAt = null;
    this.running = false;
    this.busy = false;
    this.connecting = false;
    this.reconnectAttempts = 0;
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.listeners.clear();
    this.clearTransport();

    if (waitSec > 0) {
      this.tpNextRunAt = Date.now() + waitSec * 1000;
      this.connStatus = 'TP Cooldown';
      this.tpTimeout = setTimeout(() => {
        this.tpTimeout = null;
        this.tpNextRunAt = null;
        this.pnl = 0;
        this.peakPnl = 0;
        this.lossPool = 0;
        this.recoveryStep = 0;
        this.recoveryEnteredAt = 0;
        this.recMonitorText = '';
        if (this.config.mode === 'paper') this.balance = 1000;
        void this.start();
      }, waitSec * 1000);
    } else {
      this.connStatus = 'Stopped';
    }
  }

  async start(): Promise<{ ok: boolean; error?: string }> {
    if (this.tpTimeout) {
      clearTimeout(this.tpTimeout);
      this.tpTimeout = null;
    }
    this.tpNextRunAt = null;

    const c = this.config;
    if (c.mode === 'live') {
      if (!c.token) {
        const msg = 'Paste your PAT or API Token first.';
        this.log(`Start failed: ${msg}`);
        return { ok: false, error: msg };
      }
      if (c.authMethod === 'pat') {
        const acct = c.accountEnv === 'real' ? c.realAccountId : c.demoAccountId;
        if (!acct) {
          const msg = 'Enter Account ID for PAT OTP.';
          this.log(`Start failed: ${msg}`);
          return { ok: false, error: msg };
        }
      }
    }

    this.initBuffers();
    this.running = true;
    this.busy = false;
    this.connecting = false;
    this.liveBalanceSynced = false;
    this.reconnectAttempts = 0;
    this.lastMsg = 0;
    this.cooldownUntil = 0;
    this.confirmKey = '';
    this.confirmCount = 0;
    this.connStatus = 'Connecting...';

    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.loopTimer = setInterval(() => {
      if (!this.running) return;
      const now = Date.now();
      const cNow = this.config;
      if (
        cNow.mode === 'live' &&
        !this.connecting &&
        this.ws &&
        this.ws.readyState === WebSocket.OPEN &&
        this.lastMsg > 0 &&
        now - this.lastMsg > 45000
      ) {
        this.scheduleReconnect('Stale socket detected — reconnecting...');
        return;
      }
      const evalRes = this.evaluateMain(cNow);
      this.metrics = evalRes.metrics;
      const transportReady =
        cNow.mode === 'paper' || (this.ws && this.ws.readyState === WebSocket.OPEN);
      if (!transportReady || this.busy || now < this.cooldownUntil) return;
      if (this.lossPool > 0) {
        const slR = round2(cNow.stopLoss + this.pnl);
        const rCap = cNow.mode === 'live' && this.liveBalanceSynced ? Math.min(slR, this.balance) : slR;
        const rec = this.evaluateRecovery(cNow, rCap);
        if (!rec) {
          this.confirmKey = '';
          this.confirmCount = 0;
          const capEst = Math.min(rCap, cNow.maxRecoveryStake);
          const doubleMode =
            cNow.recoverySplit === 'micro_1shot' &&
            this.recoveryStep >= 2 &&
            this.lossPool * 1.02 > capEst * 0.14;
          const remWait =
            cNow.recoveryStrategy === 'auto_sniper' && this.recoveryEnteredAt > 0
              ? Math.max(0, Math.ceil((75000 - (now - this.recoveryEnteredAt)) / 1000))
              : 0;
          this.recMonitorText = doubleMode
            ? `Double-Loss 1-Shot: scanning 10 indices for No-Touch / Range exit (Pool $${this.lossPool.toFixed(2)})...`
            : remWait > 0
            ? `Hunting No-Touch / Ends Between (>=94.5%) across 10 indices · digit fallback locked ${remWait}s`
            : 'Scanning all 10 indices for >=94.5% sniper gate...';
          return;
        }
        const k = `${rec.symbol}:${rec.contract}:${rec.barrier}`;
        this.confirmCount = this.confirmKey === k ? this.confirmCount + 1 : 1;
        this.confirmKey = k;
        if (this.confirmCount < 2) return;
        this.confirmKey = '';
        this.confirmCount = 0;
        void this.execRecovery(rec);
      } else if (evalRes.best) {
        void this.execMain(evalRes.best);
      }
    }, 650);

    const connRes = await this.connectTransport();
    if (!connRes.ok && connRes.fatal) {
      return { ok: false, error: connRes.error };
    }
    return { ok: true };
  }

  reset(): void {
    this.stop(0);
    this.pnl = 0;
    this.peakPnl = 0;
    this.lossPool = 0;
    this.recoveryStep = 0;
    this.recoveryEnteredAt = 0;
    this.weakRangeUntil = 0;
    this.weakNoTouchUntil = 0;
    this.mainWins = 0;
    this.mainLosses = 0;
    this.recWins = 0;
    this.recLosses = 0;
    this.avoidSymbol = null;
    this.confirmKey = '';
    this.confirmCount = 0;
    this.cooldownUntil = 0;
    this.weakRangeUntil = 0;
    this.recMonitorText = '';
    if (this.config.mode === 'paper') {
      this.balance = 1000;
      this.currency = 'USD';
    }
    this.ledger = [];
    this.logs = [];
  }

  getPublicState(): QuantPublicState {
    return {
      running: this.running,
      tpNextRunAt: this.tpNextRunAt,
      connStatus: this.connStatus,
      pnl: this.pnl,
      peakPnl: this.peakPnl,
      balance: this.balance,
      currency: this.currency,
      lossPool: this.lossPool,
      recoveryStep: this.recoveryStep,
      mainWins: this.mainWins,
      mainLosses: this.mainLosses,
      recWins: this.recWins,
      recLosses: this.recLosses,
      recMonitorText: this.recMonitorText,
      metrics: this.metrics,
      ledger: this.ledger,
      logs: this.logs,
      config: {
        mode: this.config.mode,
        accountEnv: this.config.accountEnv,
        authMethod: this.config.authMethod,
        appId: this.config.appId,
        demoAccountId: this.config.demoAccountId,
        realAccountId: this.config.realAccountId,
        hasToken: Boolean(this.config.token),
        mainStrategy: this.config.mainStrategy,
        recoveryStrategy: this.config.recoveryStrategy,
        recoverySplit: this.config.recoverySplit,
        baseStake: this.config.baseStake,
        maxRecoveryStake: this.config.maxRecoveryStake,
        takeProfit: this.config.takeProfit,
        stopLoss: this.config.stopLoss,
        trailingLockPct: this.config.trailingLockPct,
        tpWaitMin: this.config.tpWaitMin,
        tpWaitSec: this.config.tpWaitSec,
        recDurationMin: this.config.recDurationMin,
        recHighOffset: this.config.recHighOffset,
        recLowOffset: this.config.recLowOffset,
      },
    };
  }
}
