import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';

interface MarketDef {
  symbol: string;
  label: string;
  pip: number;
  seed: number;
}

type TradeMode = 'paper' | 'live';
type AccountEnv = 'demo' | 'real';
type AuthMethod = 'pat' | 'token';
type MainStrategy = 'differ_accu' | 'differ_only';
type ContractKind = 'ACCU' | 'DIGITDIFF' | null;

interface ScheduleConfig {
  enabled: boolean;
  startTime: string;
  stopTime: string;
  timeZone: string;
}

interface BotConfig {
  mode: TradeMode;
  accountEnv: AccountEnv;
  authMethod: AuthMethod;
  mainStrategy: MainStrategy;
  demoAccountId: string;
  realAccountId: string;
  appId: string;
  token: string;
  demoToken: string;
  realToken: string;
  stake: number;
  tp: number;
  sl: number;
  tpCooldownMinutes: number;
  recoveryDurationMin: number;
  recoveryRangeHighBarrier: number;
  recoveryRangeLowBarrier: number;
  recoveryMissHighBarrier: number;
  recoveryMissLowBarrier: number;
  schedule: ScheduleConfig;
}

interface ActiveRecoveryPair {
  status: 'OPEN';
  symbol: string;
  spot: number;
  entrySpot: number;
  rangeHighLevel: number;
  rangeLowLevel: number;
  missHighLevel: number;
  missLowLevel: number;
  rangeHighStr: string;
  rangeLowStr: string;
  missHighStr: string;
  missLowStr: string;
  stakeRange: number;
  stakeMiss: number;
  endTime: number;
  touchedOutside: boolean;
  rangeText: string;
  missText: string;
}

interface MarketRow {
  def: MarketDef;
  price: number;
  atr: number;
  calm: number;
  score: number;
  contract: ContractKind;
  barrier: string | null;
  growthRate: number;
  ticks: number;
  paperYield: number;
  avgDelta: number;
  target: string;
}

interface LedgerEntry {
  id: number;
  time: string;
  label: string;
  target: string;
  stake: number;
  profit: number;
  step: number;
}

interface MarketBuffer {
  def: MarketDef;
  prices: number[];
  digits: number[];
  sim: number;
}

interface PendingRpc {
  resolve: (data: any) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface StoredAuthRecord {
  salt: string;
  hash: string;
}

const MARKETS: MarketDef[] = [
  { symbol: '1HZ10V', label: 'Vol 10 (1s)', pip: 2, seed: 6420.15 },
  { symbol: 'R_10', label: 'Vol 10', pip: 3, seed: 6312.421 },
  { symbol: '1HZ25V', label: 'Vol 25 (1s)', pip: 2, seed: 21045.8 },
  { symbol: 'R_25', label: 'Vol 25', pip: 3, seed: 1940.512 },
  { symbol: '1HZ50V', label: 'Vol 50 (1s)', pip: 2, seed: 184102.45 },
  { symbol: 'R_50', label: 'Vol 50', pip: 4, seed: 158.4215 },
  { symbol: '1HZ75V', label: 'Vol 75 (1s)', pip: 2, seed: 7240.32 },
  { symbol: 'R_75', label: 'Vol 75', pip: 4, seed: 342910.4821 },
  { symbol: '1HZ100V', label: 'Vol 100 (1s)', pip: 2, seed: 1492.75 },
  { symbol: 'R_100', label: 'Vol 100', pip: 2, seed: 1412.64 },
];

const DATA_DIR = path.resolve(process.cwd(), 'data');
const AUTH_FILE = resolveInsideData('auth.json');
const CONFIG_FILE = resolveInsideData('config.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const revokedTokens = new Set<string>();
const bootTime = Date.now();

function resolveInsideData(filename: string): string {
  const safeName = path.basename(filename);
  const resolved = path.resolve(DATA_DIR, safeName);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid data path');
  }
  return resolved;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

const r2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;
const cleanAscii = (s: string): string => String(s || '').replace(/[^\x21-\x7E]/g, '').trim();

function isValidTimeHHMM(val: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(val);
}

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat('en-GB', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function getCurrentTimeHHMM(tz: string): { hhmm: string; dateKey: string } {
  const safeTz = isValidTimeZone(tz) ? tz : 'UTC';
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return {
    hhmm: `${hour}:${get('minute')}`,
    dateKey: `${get('year')}-${get('month')}-${get('day')}`,
  };
}

function isWithinScheduleWindow(hhmm: string, start: string, stop: string): boolean {
  if (start === stop) return true;
  if (start < stop) return hhmm >= start && hhmm < stop;
  return hhmm >= start || hhmm < stop;
}

function calcStake(
  baseStake: number,
  lossPool: number,
  yieldRate: number,
  remainingRisk: number
): number {
  if (remainingRisk < 0.35) return 0;
  let targetStake = baseStake;
  if (lossPool > 0 && yieldRate > 0) {
    const needed = Math.ceil((lossPool / yieldRate) * 100) / 100;
    targetStake = Math.max(baseStake, needed);
  }
  return r2(Math.min(targetStake, remainingRisk));
}

interface DualStakeResult {
  ok: boolean;
  reason?: string;
  stakeRange: number;
  stakeMiss: number;
  pairNetYield?: number;
}

function parseBarrierMagnitude(val: unknown, fallback: number): number {
  const parsed = parseFloat(String(val ?? '').replace(/[^\d.-]/g, ''));
  if (Number.isFinite(parsed) && Math.abs(parsed) > 0) {
    return Math.round(Math.abs(parsed) * 1000) / 1000;
  }
  return fallback;
}

function calcDualRecoveryStakes(
  lossPool: number,
  multRange: number,
  multMiss: number,
  remainingRisk: number
): DualStakeResult {
  if (remainingRisk < 0.7) {
    return {
      ok: false,
      reason: 'Remaining Stop Loss risk below $0.70 minimum dual recovery pair',
      stakeRange: 0,
      stakeMiss: 0,
    };
  }
  if (!(multRange > 1.01 && multMiss > 1.01)) {
    return {
      ok: false,
      reason: `Payout multipliers too low (RANGE ${multRange.toFixed(2)}x, MISS ${multMiss.toFixed(2)}x)`,
      stakeRange: 0,
      stakeMiss: 0,
    };
  }
  const invSum = 1 / multRange + 1 / multMiss;
  if (!(invSum > 0 && invSum < 0.99)) {
    return {
      ok: false,
      reason: `Payouts too low to cover opposite leg (RANGE ${multRange.toFixed(2)}x, MISS ${multMiss.toFixed(2)}x)`,
      stakeRange: 0,
      stakeMiss: 0,
    };
  }

  const maxPair = r2(remainingRisk);
  const pairNetYield = 1 / invSum - 1;
  const wRange = 1 / multRange / invSum;
  const wMiss = 1 / multMiss / invSum;

  const minTotalForLegs = Math.max(
    Math.ceil((0.35 / wRange) * 100) / 100,
    Math.ceil((0.35 / wMiss) * 100) / 100
  );

  const neededForLoss =
    lossPool > 0 ? Math.ceil((lossPool / pairNetYield) * 100) / 100 : minTotalForLegs;
  let targetTotal = Math.max(minTotalForLegs, neededForLoss);
  if (targetTotal > maxPair) targetTotal = maxPair;

  let sRange = Math.max(0.35, Math.floor(targetTotal * wRange * 100) / 100);
  let sMiss = Math.max(0.35, Math.floor(targetTotal * wMiss * 100) / 100);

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
    return {
      ok: false,
      reason: 'Remaining Stop Loss risk too small for dual recovery legs ($0.35 min each)',
      stakeRange: 0,
      stakeMiss: 0,
    };
  }

  return {
    ok: true,
    stakeRange: r2(sRange),
    stakeMiss: r2(sMiss),
    pairNetYield,
  };
}

function readAuthRecord(): StoredAuthRecord | null {
  try {
    if (!fs.existsSync(AUTH_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
    if (typeof raw?.salt === 'string' && typeof raw?.hash === 'string') {
      return { salt: raw.salt, hash: raw.hash };
    }
    return null;
  } catch {
    return null;
  }
}

function writeAuthRecord(password: string): void {
  ensureDataDir();
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  fs.writeFileSync(AUTH_FILE, JSON.stringify({ salt, hash }), 'utf8');
}

function verifyPassword(password: string): boolean {
  const envPass = process.env.BOT_ADMIN_PASSWORD?.trim();
  if (envPass) {
    const a = crypto.createHash('sha256').update(password).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const rec = readAuthRecord();
  if (!rec) return false;
  const candidate = crypto.scryptSync(password, rec.salt, 64);
  const stored = Buffer.from(rec.hash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

function isAuthConfigured(): boolean {
  return Boolean(process.env.BOT_ADMIN_PASSWORD?.trim()) || readAuthRecord() !== null;
}

function signSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      iat: Date.now(),
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      jti: crypto.randomBytes(12).toString('hex'),
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): boolean {
  if (!token || revokedTokens.has(token)) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function encryptSecret(plain: string): string {
  if (!plain) return '';
  const key = crypto.createHash('sha256').update(SESSION_SECRET).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptSecret(blob: string): string {
  if (!blob) return '';
  try {
    const [ivHex, tagHex, dataHex] = blob.split(':');
    if (!ivHex || !tagHex || !dataHex) return '';
    const key = crypto.createHash('sha256').update(SESSION_SECRET).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

function loadInitialConfig(): BotConfig {
  const envDemoId = cleanAscii(process.env.DERIV_DEMO_ACCOUNT_ID || process.env.DERIV_ACCOUNT_ID || '');
  const envRealId = cleanAscii(process.env.DERIV_REAL_ACCOUNT_ID || '');
  const envToken = cleanAscii(process.env.DERIV_API_TOKEN || '');
  const envDemoToken = cleanAscii(process.env.DERIV_DEMO_TOKEN || '');
  const envRealToken = cleanAscii(process.env.DERIV_REAL_TOKEN || '');
  const hasAnyLiveCred = Boolean(envToken || envDemoToken || envRealToken);
  const defaultAuthMethod: AuthMethod =
    envDemoToken || envRealToken ? 'token' : 'pat';

  const defaults: BotConfig = {
    mode: hasAnyLiveCred ? 'live' : 'paper',
    accountEnv: envRealToken && !envDemoToken ? 'real' : 'demo',
    authMethod: defaultAuthMethod,
    mainStrategy: 'differ_accu',
    demoAccountId: envDemoId,
    realAccountId: envRealId,
    appId:
      cleanAscii(
        process.env.DERIV_APP_ID || (defaultAuthMethod === 'pat' ? '34ZPunMz335VLx0Liy0Jy' : '1089')
      ) || '34ZPunMz335VLx0Liy0Jy',
    token: envToken,
    demoToken: envDemoToken,
    realToken: envRealToken,
    stake: Math.max(0.35, Number(process.env.BOT_BASE_STAKE) || 1),
    tp: Math.max(0.5, Number(process.env.BOT_TP) || 10),
    sl: Math.max(0.35, Number(process.env.BOT_SL) || 15),
    tpCooldownMinutes:
      process.env.BOT_TP_COOLDOWN_MINUTES !== undefined
        ? Math.max(0, Math.round(Number(process.env.BOT_TP_COOLDOWN_MINUTES) || 0))
        : 38,
    recoveryDurationMin: 2,
    recoveryRangeHighBarrier: 0.9,
    recoveryRangeLowBarrier: 0.9,
    recoveryMissHighBarrier: 2.0,
    recoveryMissLowBarrier: 2.0,
    schedule: {
      enabled: false,
      startTime: '08:00',
      stopTime: '22:00',
      timeZone: 'UTC',
    },
  };

  try {
    if (!fs.existsSync(CONFIG_FILE)) return defaults;
    const saved = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    const savedToken = typeof saved.encToken === 'string' ? decryptSecret(saved.encToken) : '';
    const savedDemoToken =
      typeof saved.encDemoToken === 'string' ? decryptSecret(saved.encDemoToken) : '';
    const savedRealToken =
      typeof saved.encRealToken === 'string' ? decryptSecret(saved.encRealToken) : '';
    const legacyAccountId = cleanAscii(saved.accountId || '');
    const defaultDemoFromLegacy =
      legacyAccountId && !legacyAccountId.toUpperCase().startsWith('ROT') && !legacyAccountId.toUpperCase().startsWith('CR')
        ? legacyAccountId
        : '';
    const defaultRealFromLegacy =
      legacyAccountId && (legacyAccountId.toUpperCase().startsWith('ROT') || legacyAccountId.toUpperCase().startsWith('CR'))
        ? legacyAccountId
        : '';

    return {
      mode: saved.mode === 'live' ? 'live' : 'paper',
      accountEnv: saved.accountEnv === 'real' ? 'real' : 'demo',
      authMethod: saved.authMethod === 'token' ? 'token' : 'pat',
      mainStrategy: saved.mainStrategy === 'differ_only' ? 'differ_only' : 'differ_accu',
      demoAccountId: cleanAscii(saved.demoAccountId || defaultDemoFromLegacy || defaults.demoAccountId),
      realAccountId: cleanAscii(saved.realAccountId || defaultRealFromLegacy || defaults.realAccountId),
      appId: cleanAscii(saved.appId || defaults.appId) || defaults.appId,
      token: savedToken || defaults.token,
      demoToken: savedDemoToken || defaults.demoToken,
      realToken: savedRealToken || defaults.realToken,
      stake: Math.max(0.35, Number(saved.stake) || defaults.stake),
      tp: Math.max(0.5, Number(saved.tp) || defaults.tp),
      sl: Math.max(0.35, Number(saved.sl) || defaults.sl),
      tpCooldownMinutes:
        typeof saved.tpCooldownMinutes === 'number' && Number.isFinite(saved.tpCooldownMinutes)
          ? Math.max(0, Math.min(1440, Math.round(saved.tpCooldownMinutes)))
          : defaults.tpCooldownMinutes,
      recoveryDurationMin:
        typeof saved.recoveryDurationMin === 'number' && Number.isFinite(saved.recoveryDurationMin)
          ? Math.max(1, Math.min(60, Math.round(saved.recoveryDurationMin)))
          : defaults.recoveryDurationMin,
      recoveryRangeHighBarrier: parseBarrierMagnitude(
        saved.recoveryRangeHighBarrier,
        defaults.recoveryRangeHighBarrier
      ),
      recoveryRangeLowBarrier: parseBarrierMagnitude(
        saved.recoveryRangeLowBarrier,
        defaults.recoveryRangeLowBarrier
      ),
      recoveryMissHighBarrier: parseBarrierMagnitude(
        saved.recoveryMissHighBarrier,
        defaults.recoveryMissHighBarrier
      ),
      recoveryMissLowBarrier: parseBarrierMagnitude(
        saved.recoveryMissLowBarrier,
        defaults.recoveryMissLowBarrier
      ),
      schedule: {
        enabled: Boolean(saved.schedule?.enabled),
        startTime: isValidTimeHHMM(saved.schedule?.startTime) ? saved.schedule.startTime : '08:00',
        stopTime: isValidTimeHHMM(saved.schedule?.stopTime) ? saved.schedule.stopTime : '22:00',
        timeZone: isValidTimeZone(saved.schedule?.timeZone) ? saved.schedule.timeZone : 'UTC',
      },
    };
  } catch {
    return defaults;
  }
}

function persistConfig(cfg: BotConfig): void {
  ensureDataDir();
  const payload = {
    mode: cfg.mode,
    accountEnv: cfg.accountEnv,
    authMethod: cfg.authMethod,
    mainStrategy: cfg.mainStrategy,
    demoAccountId: cfg.demoAccountId,
    realAccountId: cfg.realAccountId,
    appId: cfg.appId,
    encToken: cfg.token ? encryptSecret(cfg.token) : '',
    encDemoToken: cfg.demoToken ? encryptSecret(cfg.demoToken) : '',
    encRealToken: cfg.realToken ? encryptSecret(cfg.realToken) : '',
    stake: cfg.stake,
    tp: cfg.tp,
    sl: cfg.sl,
    tpCooldownMinutes: cfg.tpCooldownMinutes,
    recoveryDurationMin: cfg.recoveryDurationMin,
    recoveryRangeHighBarrier: cfg.recoveryRangeHighBarrier,
    recoveryRangeLowBarrier: cfg.recoveryRangeLowBarrier,
    recoveryMissHighBarrier: cfg.recoveryMissHighBarrier,
    recoveryMissLowBarrier: cfg.recoveryMissLowBarrier,
    schedule: cfg.schedule,
  };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(payload, null, 2), 'utf8');
}

class CloudBotEngine {
  config: BotConfig;
  running = false;
  connText = 'Ready';
  balance = 1000;
  currency = 'USD';
  pnl = 0;
  lossPool = 0;
  step = 0;
  marketRows: MarketRow[] = [];
  ledger: LedgerEntry[] = [];
  logs: Array<{ id: number; text: string }> = [];

  private ws: WebSocket | null = null;
  private isPat = false;
  private loopTimer: ReturnType<typeof setInterval> | null = null;
  private simTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connecting = false;
  private reqCounter = 100;
  private pending = new Map<number, PendingRpc>();
  private waiters: Array<(sym: string, quote: number) => void> = [];
  private buffers: Record<string, MarketBuffer>;
  private cooldownUntil = 0;
  private busy = false;
  private lastMsg = 0;
  private lastPing = 0;
  private avoidSymbol: string | null = null;
  private seqId = 0;
  private completedScheduleWindowKey: string | null = null;
  private wasInScheduleWindow = false;
  private recoveryRoundCount = 0;
  tpNextRunAt: number | null = null;
  activeRecoveryPair: ActiveRecoveryPair | null = null;

  constructor() {
    this.config = loadInitialConfig();
    this.buffers = Object.fromEntries(
      MARKETS.map((m) => [m.symbol, { def: m, prices: [], digits: [], sim: m.seed }])
    );
    setInterval(() => this.checkTimers(), 1000);
  }

  private log(msg: string): void {
    const id = ++this.seqId;
    const text = `${new Date().toLocaleTimeString()} · ${msg}`;
    this.logs = [{ id, text }, ...this.logs].slice(0, 80);
  }

  private getActiveAccountId(): string {
    return this.config.accountEnv === 'real' ? this.config.realAccountId : this.config.demoAccountId;
  }

  private getActiveToken(): string {
    if (this.config.authMethod === 'pat') {
      if (this.config.token) return this.config.token;
      return this.config.accountEnv === 'real' ? this.config.realToken : this.config.demoToken;
    }
    const envSpecific =
      this.config.accountEnv === 'real' ? this.config.realToken : this.config.demoToken;
    if (envSpecific) return envSpecific;
    if (!this.config.demoToken && !this.config.realToken) {
      return this.config.token;
    }
    return '';
  }

  getPublicState() {
    return {
      running: this.running,
      tpNextRunAt: this.tpNextRunAt,
      connText: this.connText,
      pnl: this.pnl,
      balance: this.balance,
      currency: this.currency,
      lossPool: this.lossPool,
      step: this.step,
      activeRecoveryPair: this.activeRecoveryPair,
      marketRows: this.marketRows,
      ledger: this.ledger,
      logs: this.logs,
      config: {
        mode: this.config.mode,
        accountEnv: this.config.accountEnv,
        authMethod: this.config.authMethod,
        mainStrategy: this.config.mainStrategy,
        demoAccountId: this.config.demoAccountId,
        realAccountId: this.config.realAccountId,
        appId: this.config.appId,
        hasToken: Boolean(this.config.token),
        hasDemoToken: Boolean(this.config.demoToken),
        hasRealToken: Boolean(this.config.realToken),
        stake: this.config.stake,
        tp: this.config.tp,
        sl: this.config.sl,
        tpCooldownMinutes: this.config.tpCooldownMinutes,
        recoveryDurationMin: this.config.recoveryDurationMin,
        recoveryRangeHighBarrier: this.config.recoveryRangeHighBarrier,
        recoveryRangeLowBarrier: this.config.recoveryRangeLowBarrier,
        recoveryMissHighBarrier: this.config.recoveryMissHighBarrier,
        recoveryMissLowBarrier: this.config.recoveryMissLowBarrier,
        schedule: this.config.schedule,
      },
    };
  }

  updateConfig(
    patch: Partial<BotConfig> & {
      clearToken?: boolean;
      clearDemoToken?: boolean;
      clearRealToken?: boolean;
    }
  ): { ok: boolean; error?: string } {
    const switchingModeOrEnv =
      (patch.mode && patch.mode !== this.config.mode) ||
      (patch.accountEnv && patch.accountEnv !== this.config.accountEnv) ||
      (patch.authMethod && patch.authMethod !== this.config.authMethod);

    if (this.running && switchingModeOrEnv) {
      return {
        ok: false,
        error: 'Stop the engine before switching mode, account (Demo/Real), or auth method.',
      };
    }

    if (patch.mode === 'paper' || patch.mode === 'live') {
      this.config.mode = patch.mode;
    }
    if (patch.accountEnv === 'demo' || patch.accountEnv === 'real') {
      this.config.accountEnv = patch.accountEnv;
    }
    if (patch.authMethod === 'pat' || patch.authMethod === 'token') {
      this.config.authMethod = patch.authMethod;
    }
    if (patch.mainStrategy === 'differ_accu' || patch.mainStrategy === 'differ_only') {
      this.config.mainStrategy = patch.mainStrategy;
    }
    if (typeof patch.demoAccountId === 'string') {
      this.config.demoAccountId = cleanAscii(patch.demoAccountId);
    }
    if (typeof patch.realAccountId === 'string') {
      this.config.realAccountId = cleanAscii(patch.realAccountId);
    }
    if (typeof patch.appId === 'string' && cleanAscii(patch.appId)) {
      this.config.appId = cleanAscii(patch.appId);
    }
    if (patch.clearToken) {
      this.config.token = '';
    } else if (typeof patch.token === 'string' && cleanAscii(patch.token)) {
      this.config.token = cleanAscii(patch.token);
    }
    if (patch.clearDemoToken) {
      this.config.demoToken = '';
    } else if (typeof patch.demoToken === 'string' && cleanAscii(patch.demoToken)) {
      this.config.demoToken = cleanAscii(patch.demoToken);
    }
    if (patch.clearRealToken) {
      this.config.realToken = '';
    } else if (typeof patch.realToken === 'string' && cleanAscii(patch.realToken)) {
      this.config.realToken = cleanAscii(patch.realToken);
    }
    if (typeof patch.stake === 'number' && Number.isFinite(patch.stake)) {
      this.config.stake = Math.max(0.35, r2(patch.stake));
    }
    if (typeof patch.tp === 'number' && Number.isFinite(patch.tp)) {
      this.config.tp = Math.max(0.5, r2(patch.tp));
    }
    if (typeof patch.sl === 'number' && Number.isFinite(patch.sl)) {
      this.config.sl = Math.max(0.35, r2(patch.sl));
    }
    if (typeof patch.tpCooldownMinutes === 'number' && Number.isFinite(patch.tpCooldownMinutes)) {
      this.config.tpCooldownMinutes = Math.max(0, Math.min(1440, Math.round(patch.tpCooldownMinutes)));
      if (this.config.tpCooldownMinutes === 0 && this.tpNextRunAt !== null) {
        this.tpNextRunAt = null;
        if (!this.running) this.connText = 'Stopped';
      }
    }
    if (typeof patch.recoveryDurationMin === 'number' && Number.isFinite(patch.recoveryDurationMin)) {
      this.config.recoveryDurationMin = Math.max(1, Math.min(60, Math.round(patch.recoveryDurationMin)));
    }
    if (patch.recoveryRangeHighBarrier !== undefined) {
      this.config.recoveryRangeHighBarrier = parseBarrierMagnitude(
        patch.recoveryRangeHighBarrier,
        this.config.recoveryRangeHighBarrier
      );
    }
    if (patch.recoveryRangeLowBarrier !== undefined) {
      this.config.recoveryRangeLowBarrier = parseBarrierMagnitude(
        patch.recoveryRangeLowBarrier,
        this.config.recoveryRangeLowBarrier
      );
    }
    if (patch.recoveryMissHighBarrier !== undefined) {
      this.config.recoveryMissHighBarrier = parseBarrierMagnitude(
        patch.recoveryMissHighBarrier,
        this.config.recoveryMissHighBarrier
      );
    }
    if (patch.recoveryMissLowBarrier !== undefined) {
      this.config.recoveryMissLowBarrier = parseBarrierMagnitude(
        patch.recoveryMissLowBarrier,
        this.config.recoveryMissLowBarrier
      );
    }
    if (patch.schedule && typeof patch.schedule === 'object') {
      this.config.schedule = {
        enabled: Boolean(patch.schedule.enabled),
        startTime: isValidTimeHHMM(patch.schedule.startTime)
          ? patch.schedule.startTime
          : this.config.schedule.startTime,
        stopTime: isValidTimeHHMM(patch.schedule.stopTime)
          ? patch.schedule.stopTime
          : this.config.schedule.stopTime,
        timeZone: isValidTimeZone(patch.schedule.timeZone)
          ? patch.schedule.timeZone
          : this.config.schedule.timeZone,
      };
      this.completedScheduleWindowKey = null;
    }
    persistConfig(this.config);
    const acctTag =
      this.config.mode === 'live'
        ? this.config.accountEnv === 'real'
          ? 'Real Account'
          : 'Demo Account'
        : 'Paper Dry-Run';
    const stratTag =
      this.config.mainStrategy === 'differ_only' ? 'Differs Only' : 'Differs + Accu';
    this.log(
      `Cloud settings updated (${acctTag} · ${stratTag} · Stake $${this.config.stake.toFixed(2)}, TP $${this.config.tp.toFixed(2)}, SL $${this.config.sl.toFixed(2)}, Wait ${this.config.tpCooldownMinutes}m).`
    );
    return { ok: true };
  }

  private formatCountdown(ms: number): string {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}m ${String(s).padStart(2, '0')}s`;
  }

  private checkTimers(): void {
    const sched = this.config.schedule;
    let allowedBySchedule = true;
    let windowKey: string | undefined;

    if (sched.enabled) {
      const { hhmm, dateKey } = getCurrentTimeHHMM(sched.timeZone);
      const inWindow = isWithinScheduleWindow(hhmm, sched.startTime, sched.stopTime);
      windowKey = `${dateKey}_${sched.startTime}_${sched.stopTime}`;
      allowedBySchedule = inWindow;

      if (inWindow && !this.wasInScheduleWindow) {
        this.completedScheduleWindowKey = null;
      }
      this.wasInScheduleWindow = inWindow;

      if (!inWindow && (this.running || this.tpNextRunAt !== null)) {
        this.log(`Scheduled stop triggered (${hhmm} ${sched.timeZone}).`);
        this.stop('schedule');
        return;
      }

      if (
        inWindow &&
        !this.running &&
        this.tpNextRunAt === null &&
        this.completedScheduleWindowKey !== windowKey
      ) {
        this.log(`Scheduled start triggered (${hhmm} ${sched.timeZone}).`);
        void this.start('schedule', windowKey);
        return;
      }
    } else {
      this.wasInScheduleWindow = false;
    }

    if (!this.running && this.tpNextRunAt !== null) {
      if (!allowedBySchedule) {
        this.tpNextRunAt = null;
        this.connText = 'Stopped';
        return;
      }
      const remaining = this.tpNextRunAt - Date.now();
      if (remaining <= 0) {
        this.tpNextRunAt = null;
        this.pnl = 0;
        this.lossPool = 0;
        this.step = 0;
        this.recoveryRoundCount = 0;
        this.activeRecoveryPair = null;
        this.avoidSymbol = null;
        this.cooldownUntil = 0;
        if (this.config.mode === 'paper') this.balance = 1000;
        this.log(
          `TP cooldown (${this.config.tpCooldownMinutes}m) finished — starting next trading round.`
        );
        void this.start(sched.enabled ? 'schedule' : 'manual', windowKey);
      } else {
        this.connText = `TP Wait · ${this.formatCountdown(remaining)}`;
      }
    }
  }

  private pushTick(sym: string, quote: number): void {
    const b = this.buffers[sym];
    if (!b || !Number.isFinite(quote)) return;
    b.prices.push(quote);
    const s = quote.toFixed(b.def.pip);
    b.digits.push(parseInt(s[s.length - 1], 10) || 0);
    if (b.prices.length > 100) {
      b.prices.shift();
      b.digits.shift();
    }
    if (this.activeRecoveryPair && sym === 'R_25') {
      this.activeRecoveryPair.spot = quote;
      if (
        quote >= this.activeRecoveryPair.rangeHighLevel ||
        quote <= this.activeRecoveryPair.rangeLowLevel
      ) {
        this.activeRecoveryPair.touchedOutside = true;
      }
      if (
        !this.activeRecoveryPair.rangeText.startsWith('Live P/L') &&
        !this.activeRecoveryPair.rangeText.startsWith('Opened #')
      ) {
        this.activeRecoveryPair.rangeText = this.activeRecoveryPair.touchedOutside
          ? 'Touched barrier'
          : 'Inside barrier';
      }
      if (
        !this.activeRecoveryPair.missText.startsWith('Live P/L') &&
        !this.activeRecoveryPair.missText.startsWith('Opened #')
      ) {
        const isOut =
          quote > this.activeRecoveryPair.missHighLevel ||
          quote < this.activeRecoveryPair.missLowLevel;
        this.activeRecoveryPair.missText = isOut ? 'Currently outside' : 'Currently inside';
      }
    }
    this.waiters.slice().forEach((fn) => fn(sym, quote));
  }

  private evaluateMarket(m: MarketDef): MarketRow {
    const b = this.buffers[m.symbol];
    const n = b.prices.length;
    const lastPrice = b.prices[n - 1] || 0;
    if (n < 30) {
      return {
        def: m,
        price: lastPrice,
        atr: 1,
        calm: 40,
        score: 0,
        contract: null,
        barrier: null,
        growthRate: 0,
        ticks: 1,
        paperYield: 0,
        avgDelta: 0,
        target: `Warming ${n}/30`,
      };
    }

    const deltas: number[] = [];
    for (let i = 1; i < n; i++) deltas.push(Math.abs(b.prices[i] - b.prices[i - 1]));
    const avgDelta = deltas.reduce((a, c) => a + c, 0) / deltas.length || 1;
    const shortDelta = deltas.slice(-10).reduce((a, c) => a + c, 0) / 10;
    const recentMaxJump = Math.max(...deltas.slice(-8));
    const atr = Number((shortDelta / avgDelta).toFixed(2));
    const calm = Math.round(Math.min(99, Math.max(5, 100 - Math.max(0, (atr - 0.5) * 62))));

    const digs = b.digits;
    const lastD = digs[n - 1];
    const prevD = digs[n - 2];
    const rec12 = digs.slice(-12);
    const rec20 = digs.slice(-20);

    const setups: Array<{
      contract: Exclude<ContractKind, null>;
      barrier: string | null;
      growthRate: number;
      ticks: number;
      paperYield: number;
      score: number;
      target: string;
    }> = [];

    const allowAccu = this.config.mainStrategy !== 'differ_only';
    const inRecovery = this.lossPool > 0;

    if (allowAccu && atr <= 0.84 && calm >= 64 && recentMaxJump <= avgDelta * 1.65) {
      const growthRate = inRecovery ? 0.03 : 0.02;
      const targetTicks = 3;
      const accuYield = Math.pow(1 + growthRate, targetTicks) - 1;
      const s = Math.round(66 + (0.9 - atr) * 50 + (calm - 60) * 0.3 + (inRecovery ? 5 : 0));
      setups.push({
        contract: 'ACCU',
        barrier: null,
        growthRate,
        ticks: targetTicks,
        paperYield: r2(accuYield * 100) / 100,
        score: s,
        target: `Accu ${Math.round(growthRate * 100)}% · ${targetTicks}t`,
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
        if (ms > bestAltScore) {
          bestAltScore = ms;
          bestAltDigit = d;
        }
      } else if (n >= 60 && gap >= 26 && cntFull / n <= 0.05 && atr <= 1.2) {
        const ms = Math.round(62 + Math.min(18, (gap - 22) * 1.2));
        if (ms > bestAltScore) {
          bestAltScore = ms;
          bestAltDigit = d;
        }
      }
    }
    if (bestAltDigit >= 0) {
      setups.push({
        contract: 'DIGITDIFF',
        barrier: String(bestAltDigit),
        growthRate: 0,
        ticks: 1,
        paperYield: 0.095,
        score: bestAltScore,
        target: `Differs [${bestAltDigit}] · 1t`,
      });
    }

    if (atr <= 1.2) {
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
          if (ds > bestDiffScore) {
            bestDiffScore = ds;
            bestDiffDigit = d;
          }
        }
      }
      if (bestDiffDigit >= 0) {
        setups.push({
          contract: 'DIGITDIFF',
          barrier: String(bestDiffDigit),
          growthRate: 0,
          ticks: 1,
          paperYield: 0.095,
          score: bestDiffScore,
          target: `Differs [${bestDiffDigit}] · 1t`,
        });
      }
    }

    setups.sort((a, b) => b.score - a.score);
    const best = setups[0];
    if (!best || best.score < 64) {
      return {
        def: m,
        price: lastPrice,
        atr,
        calm,
        score: best ? best.score : 40,
        contract: null,
        barrier: null,
        growthRate: 0,
        ticks: 1,
        paperYield: 0,
        avgDelta,
        target: atr > 1.3 ? 'Hold / Spike' : 'Waiting Edge',
      };
    }

    return {
      def: m,
      price: lastPrice,
      atr,
      calm,
      score: Math.min(99, best.score),
      contract: best.contract,
      barrier: best.barrier,
      growthRate: best.growthRate,
      ticks: best.ticks,
      paperYield: best.paperYield,
      avgDelta,
      target: best.target,
    };
  }

  private evaluateAll(): MarketRow[] {
    const rows = MARKETS.map((m) => this.evaluateMarket(m)).sort((a, b) => {
      const aReady = a.contract ? 1 : 0;
      const bReady = b.contract ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      return b.score - a.score;
    });
    this.marketRows = rows.slice(0, 6);
    return rows;
  }

  private clearTransport(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.simTimer) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
    this.pending.forEach((p) => {
      clearTimeout(p.timer);
      p.reject(new Error('Reconnecting'));
    });
    this.pending.clear();
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      old.removeAllListeners('close');
      try {
        old.close();
      } catch {
        // ignore
      }
    }
  }

  private scheduleReconnect(reason: string): void {
    if (!this.running || this.reconnectTimer || this.connecting) return;
    this.log(reason);
    this.connText = 'Reconnecting...';
    this.clearTransport();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.running) void this.connectTransport();
    }, 2500);
  }

  private sendRpc(payload: Record<string, unknown>): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return reject(new Error('Socket closed'));
      }
      const id = ++this.reqCounter;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Timeout'));
      }, 10000);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ ...payload, req_id: id }));
    });
  }

  private openWs(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const s = new WebSocket(url);
      const t = setTimeout(() => {
        try {
          s.close();
        } catch {
          // ignore
        }
        reject(new Error('WS timeout'));
      }, 8000);

      s.on('open', () => {
        clearTimeout(t);
        this.ws = s;
        this.lastMsg = Date.now();
        this.lastPing = Date.now();
        resolve();
      });
      s.on('error', () => {
        clearTimeout(t);
        reject(new Error('WS error'));
      });
      s.on('message', (data) => {
        this.lastMsg = Date.now();
        let d: any;
        try {
          d = JSON.parse(String(data));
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
        if (d.tick) {
          this.pushTick(d.tick.symbol || d.tick.underlying_symbol, Number(d.tick.quote));
        }
        if (d.balance && typeof d.balance.balance === 'number') {
          this.balance = d.balance.balance;
        }
      });
      s.on('close', () => {
        if (this.ws === s) this.ws = null;
        if (this.running) {
          this.scheduleReconnect('Socket closed — reconnecting...');
        }
      });
    });
  }

  private waitTicks(symbol: string, count: number): Promise<number[]> {
    return new Promise((resolve, reject) => {
      const got: number[] = [];
      let fn: (sym: string, q: number) => void;
      const timer = setTimeout(() => {
        const idx = this.waiters.indexOf(fn);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error('Tick timeout'));
      }, 16000);
      fn = (sym: string, q: number) => {
        if (sym !== symbol) return;
        got.push(q);
        if (got.length >= count) {
          clearTimeout(timer);
          const idx = this.waiters.indexOf(fn);
          if (idx >= 0) this.waiters.splice(idx, 1);
          resolve(got);
        }
      };
      this.waiters.push(fn);
    });
  }

  private async connectTransport(): Promise<void> {
    if (!this.running || this.connecting) return;
    this.connecting = true;
    this.clearTransport();

    try {
      if (this.config.mode === 'live') {
        const tok = this.getActiveToken();
        const acct = this.getActiveAccountId();
        const aid = this.config.appId || '1089';
        const envLabel = this.config.accountEnv === 'real' ? 'Real' : 'Demo';

        if (this.config.authMethod === 'pat') {
          this.isPat = true;
          const resp = await fetch(
            `https://api.derivws.com/trading/v1/options/accounts/${encodeURIComponent(acct)}/otp`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${tok}`,
                'Deriv-App-ID': aid,
                'Content-Type': 'application/json',
              },
            }
          );
          const rawText = await resp.text().catch(() => '');
          let j: any = null;
          try {
            j = rawText ? JSON.parse(rawText) : null;
          } catch {
            // ignore
          }
          if (!resp.ok) {
            throw new Error(
              `PAT OTP failed (${resp.status}): ${(j && j.message) || rawText.slice(0, 140) || resp.statusText}`
            );
          }
          const wsUrl = (j && j.data && j.data.url) || (j && j.url);
          if (!wsUrl) throw new Error('PAT OTP response missing WebSocket URL.');
          await this.openWs(wsUrl);
          const bal = await this.sendRpc({ balance: 1 });
          if (bal.balance) {
            this.balance = bal.balance.balance;
            this.currency = bal.balance.currency || 'USD';
          }
          this.sendRpc({ balance: 1, subscribe: 1 }).catch(() => {});
        } else {
          this.isPat = false;
          await this.openWs(`wss://ws.derivws.com/websockets/v3?app_id=${encodeURIComponent(aid)}`);
          const auth = await this.sendRpc({ authorize: tok });
          this.balance = auth.authorize.balance;
          this.currency = auth.authorize.currency || 'USD';
        }

        if (!this.running || !this.ws) return;
        MARKETS.forEach((m) => this.ws?.send(JSON.stringify({ ticks: m.symbol, subscribe: 1 })));
        this.connText = `Live · ${envLabel} (Cloud 24/7)`;
        this.log(
          `${envLabel} account connected (${acct || 'API Token'}). Warming 30 ticks for Differs / Accumulator...`
        );
      } else {
        try {
          await this.openWs('wss://api.derivws.com/trading/v1/options/ws/public');
          if (!this.running || !this.ws) return;
          MARKETS.forEach((m) => this.ws?.send(JSON.stringify({ ticks: m.symbol, subscribe: 1 })));
          this.connText = 'Paper · Live Deriv Ticks (Cloud)';
          this.log('Paper Dry-Run connected to Deriv public ticks.');
        } catch {
          if (!this.running) return;
          this.connText = 'Paper · Synthetic Sim (Cloud)';
          this.log('Offline simulator active.');
          MARKETS.forEach((m) => {
            for (let i = 0; i < 32; i++) {
              this.buffers[m.symbol].sim += (Math.random() - 0.5) * m.seed * 0.0005;
              this.pushTick(m.symbol, Number(this.buffers[m.symbol].sim.toFixed(m.pip)));
            }
          });
          this.simTimer = setInterval(() => {
            MARKETS.forEach((m) => {
              this.buffers[m.symbol].sim += (Math.random() - 0.5) * m.seed * 0.0006;
              this.pushTick(m.symbol, Number(this.buffers[m.symbol].sim.toFixed(m.pip)));
            });
          }, 950);
        }
      }
    } catch (err) {
      this.connecting = false;
      const msg = err instanceof Error ? err.message : String(err);
      this.scheduleReconnect(`Connection error (${msg}) — retrying in 2.5s...`);
      return;
    }
    this.connecting = false;
  }

  private async runOneCycle(candidate: MarketRow): Promise<void> {
    const baseStake = Math.max(0.35, this.config.stake);
    const tp = Math.max(0.5, this.config.tp);
    const sl = Math.max(0.35, this.config.sl);
    const remainingRisk = r2(sl + this.pnl);

    if (remainingRisk < 0.35 || this.pnl <= -sl) {
      this.log(`Stop Loss reached (-$${Math.abs(this.pnl).toFixed(2)}). Engine stopped.`);
      this.stop('sl');
      return;
    }

    this.busy = true;
    try {
      let stake = r2(Math.min(baseStake, remainingRisk));
      let profit = 0;

      if (this.config.mode === 'paper') {
        stake = calcStake(baseStake, this.lossPool, candidate.paperYield, remainingRisk);
        if (stake < 0.35) {
          this.log('Stop Loss limit reached. Engine stopped.');
          this.stop('sl');
          return;
        }
        if (candidate.contract === 'ACCU') {
          let prevSpot = candidate.price;
          const ticks = await this.waitTicks(candidate.def.symbol, candidate.ticks);
          const koThreshold = (candidate.growthRate <= 0.02 ? 2.8 : 2.2) * (candidate.avgDelta || 1);
          let knockedOut = false;
          for (let i = 0; i < ticks.length; i++) {
            if (Math.abs(ticks[i] - prevSpot) >= koThreshold) {
              knockedOut = true;
              break;
            }
            prevSpot = ticks[i];
          }
          profit = knockedOut ? -stake : r2(stake * candidate.paperYield);
        } else {
          const ticks = await this.waitTicks(candidate.def.symbol, 1);
          const digit = parseInt(ticks[0].toFixed(candidate.def.pip).slice(-1), 10);
          const targetDigit = Number(candidate.barrier);
          const win = digit !== targetDigit;
          profit = win ? r2(stake * candidate.paperYield) : -stake;
        }
      } else {
        const symKey = this.isPat ? 'underlying_symbol' : 'symbol';
        const altKey = this.isPat ? 'symbol' : 'underlying_symbol';

        const makePayload = (key: string, amt: number) => {
          const p: Record<string, unknown> = {
            proposal: 1,
            amount: amt,
            basis: 'stake',
            contract_type: candidate.contract,
            currency: this.currency,
            [key]: candidate.def.symbol,
          };
          if (candidate.contract === 'ACCU') {
            p.growth_rate = candidate.growthRate;
            p.limit_order = {
              take_profit: r2(Math.max(0.05, amt * (candidate.paperYield + 0.005))),
            };
          } else {
            p.duration = 1;
            p.duration_unit = 't';
            p.barrier = String(candidate.barrier);
          }
          return p;
        };

        const fetchProposal = async (amt: number) => {
          try {
            return await this.sendRpc(makePayload(symKey, amt));
          } catch (propErr) {
            const pm = (propErr instanceof Error ? propErr.message : String(propErr)).toLowerCase();
            if (pm.includes('symbol') || pm.includes('property') || pm.includes('invalid')) {
              return await this.sendRpc(makePayload(altKey, amt));
            }
            throw propErr;
          }
        };

        const probeStake = r2(Math.min(baseStake, remainingRisk));
        let prop = await fetchProposal(probeStake);
        if (!prop?.proposal?.id) throw new Error('Proposal unavailable');

        if (candidate.contract !== 'ACCU') {
          if (Number(prop.proposal.payout || 0) <= probeStake) {
            throw new Error('Proposal missing positive return');
          }
        }

        const buy = await this.sendRpc({ buy: prop.proposal.id, price: stake });
        const cid = buy.buy.contract_id;
        const settled = await new Promise<any>((resolve, reject) => {
          let sellTriggered = false;
          const activeWs = this.ws;
          if (!activeWs || activeWs.readyState !== WebSocket.OPEN) {
            return reject(new Error('Socket closed'));
          }
          const handler = (raw: WebSocket.RawData) => {
            let d: any;
            try {
              d = JSON.parse(String(raw));
            } catch {
              return;
            }
            const poc = d.proposal_open_contract;
            if (!poc || Number(poc.contract_id) !== Number(cid)) return;
            if (poc.is_sold === 1 || poc.is_sold === true || (poc.status && poc.status !== 'open')) {
              clearTimeout(t);
              activeWs.off('message', handler);
              resolve(poc);
            } else if (
              candidate.contract === 'ACCU' &&
              !sellTriggered &&
              Number(poc.tick_count || 0) >= candidate.ticks &&
              Number(poc.profit || 0) > 0
            ) {
              sellTriggered = true;
              this.sendRpc({ sell: cid, price: 0 }).catch(() => {
                sellTriggered = false;
              });
            }
          };
          const t = setTimeout(() => {
            activeWs.off('message', handler);
            reject(new Error('Settlement timeout'));
          }, 35000);
          activeWs.on('message', handler);
          activeWs.send(JSON.stringify({ proposal_open_contract: 1, contract_id: cid, subscribe: 1 }));
        });
        profit = r2(Number(settled.profit));
      }

      if (!this.running) return;

      const stepUsed = this.step;
      this.pnl = r2(this.pnl + profit);
      this.balance = r2(this.balance + profit);

      this.ledger = [
        {
          id: ++this.seqId,
          time: new Date().toLocaleTimeString(),
          label: candidate.def.label,
          target: candidate.target,
          stake,
          profit,
          step: stepUsed,
        },
        ...this.ledger.slice(0, 99),
      ];

      if (profit >= 0) {
        this.lossPool = Math.max(0, r2(this.lossPool - profit));
        if (this.lossPool === 0) this.step = 0;
        this.avoidSymbol = null;
        this.cooldownUntil = Date.now() + 3000;
        this.log(`WIN ${candidate.def.label} (${candidate.target}) +$${profit.toFixed(2)}`);
      } else {
        this.avoidSymbol = candidate.def.symbol;
        this.lossPool = r2(this.lossPool + Math.abs(profit));
        this.step = Math.max(1, this.step + 1);
        this.cooldownUntil = Date.now() + 3000;
        this.log(
          `LOSS ${candidate.def.label} -$${Math.abs(profit).toFixed(2)} -> Switching to Vol 25 Dual Recovery (pool $${this.lossPool.toFixed(2)}) in 3s`
        );
      }

      if (this.pnl >= tp) {
        if (this.config.tpCooldownMinutes > 0) {
          this.log(
            `Take Profit reached (+$${this.pnl.toFixed(2)} / $${tp.toFixed(2)}). Waiting ${this.config.tpCooldownMinutes} min before next round.`
          );
        } else {
          this.log(
            `Take Profit reached (+$${this.pnl.toFixed(2)} / $${tp.toFixed(2)}). Engine stopped.`
          );
        }
        this.stop('tp');
      } else if (this.pnl <= -sl) {
        this.log(
          `Stop Loss reached (-$${Math.abs(this.pnl).toFixed(2)} / -$${sl.toFixed(2)}). Engine stopped.`
        );
        this.stop('sl');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.log(`Cycle skipped: ${msg}`);
      this.cooldownUntil = Date.now() + 4000;
    } finally {
      this.busy = false;
    }
  }

  private waitRecoveryEnd(endTime: number): Promise<number> {
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        if (!this.running) {
          clearInterval(checkInterval);
          reject(new Error('Stopped'));
          return;
        }
        if (Date.now() >= endTime) {
          clearInterval(checkInterval);
          const prices = this.buffers['R_25'].prices;
          resolve(prices[prices.length - 1] || 0);
        }
      }, 250);
    });
  }

  private waitRecoverySettlement(cid: number, labelKey: 'RANGE' | 'EXPIRYMISS', timeoutMs: number): Promise<any> {
    return new Promise((resolve, reject) => {
      const activeWs = this.ws;
      if (!activeWs || activeWs.readyState !== WebSocket.OPEN) {
        return reject(new Error('Socket closed'));
      }
      let settledDone = false;
      const cleanup = () => {
        clearTimeout(t);
        clearInterval(stopPoll);
        activeWs.off('message', handler);
      };
      const t = setTimeout(() => {
        if (settledDone) return;
        settledDone = true;
        cleanup();
        reject(new Error(`${labelKey} settlement timeout`));
      }, timeoutMs);
      const stopPoll = setInterval(() => {
        if (!this.running && !settledDone) {
          settledDone = true;
          cleanup();
          reject(new Error('Stopped'));
        }
      }, 350);
      const handler = (raw: WebSocket.RawData) => {
        if (!this.running) return;
        let d: any;
        try {
          d = JSON.parse(String(raw));
        } catch {
          return;
        }
        const poc = d.proposal_open_contract;
        if (!poc || Number(poc.contract_id) !== Number(cid)) return;
        if (this.activeRecoveryPair) {
          const pVal = Number(poc.profit);
          if (Number.isFinite(pVal)) {
            const txt = (pVal >= 0 ? '+$' : '-$') + Math.abs(pVal).toFixed(2);
            if (labelKey === 'RANGE') this.activeRecoveryPair.rangeText = `Live P/L ${txt}`;
            else this.activeRecoveryPair.missText = `Live P/L ${txt}`;
          }
        }
        if (poc.is_sold === 1 || poc.is_sold === true || (poc.status && poc.status !== 'open')) {
          if (settledDone) return;
          settledDone = true;
          cleanup();
          resolve(poc);
        }
      };
      activeWs.on('message', handler);
      activeWs.send(JSON.stringify({ proposal_open_contract: 1, contract_id: cid, subscribe: 1 }));
    });
  }

  private async runDualRecoveryCycle(): Promise<void> {
    const r25Buf = this.buffers['R_25'];
    const currentSpot = r25Buf.prices[r25Buf.prices.length - 1] || 0;
    if (!(currentSpot > 0)) return;

    const tp = Math.max(0.5, this.config.tp);
    const sl = Math.max(0.35, this.config.sl);
    const remainingRisk = r2(sl + this.pnl);

    if (remainingRisk < 0.7 || this.pnl <= -sl) {
      this.log(
        `Stop Loss limit reached (-$${Math.abs(this.pnl).toFixed(2)}, remaining $${remainingRisk.toFixed(2)} below $0.70 dual recovery min). Engine stopped.`
      );
      this.stop('sl');
      return;
    }

    const durMin = Math.max(1, Math.min(60, Math.round(this.config.recoveryDurationMin || 2)));
    const rHiMag = parseBarrierMagnitude(this.config.recoveryRangeHighBarrier, 0.9);
    const rLoMag = parseBarrierMagnitude(this.config.recoveryRangeLowBarrier, 0.9);
    const mHiMag = parseBarrierMagnitude(this.config.recoveryMissHighBarrier, 2.0);
    const mLoMag = parseBarrierMagnitude(this.config.recoveryMissLowBarrier, 2.0);
    const rangeHighOffset = rHiMag;
    const rangeLowOffset = -rLoMag;
    const missHighOffset = mHiMag;
    const missLowOffset = -mLoMag;
    const rangeHighStr = `+${rHiMag.toFixed(3)}`;
    const rangeLowStr = `-${rLoMag.toFixed(3)}`;
    const missHighStr = `+${mHiMag.toFixed(3)}`;
    const missLowStr = `-${mLoMag.toFixed(3)}`;
    const roundNum = this.recoveryRoundCount + 1;
    const stepUsed = Math.max(1, this.step);

    this.busy = true;
    try {
      let profitRange = 0;
      let profitMiss = 0;
      let usedStakeRange = 0;
      let usedStakeMiss = 0;

      if (this.config.mode === 'paper') {
        const sizing = calcDualRecoveryStakes(this.lossPool, 3.0, 2.4, remainingRisk);
        if (!sizing.ok) {
          this.log(`${sizing.reason}. Engine stopped.`);
          this.stop('sl');
          return;
        }
        usedStakeRange = sizing.stakeRange;
        usedStakeMiss = sizing.stakeMiss;

        const entrySpot = currentSpot;
        const rangeHighLevel = Number((entrySpot + rangeHighOffset).toFixed(r25Buf.def.pip));
        const rangeLowLevel = Number((entrySpot + rangeLowOffset).toFixed(r25Buf.def.pip));
        const missHighLevel = Number((entrySpot + missHighOffset).toFixed(r25Buf.def.pip));
        const missLowLevel = Number((entrySpot + missLowOffset).toFixed(r25Buf.def.pip));
        const endTime = Date.now() + durMin * 60 * 1000;

        this.activeRecoveryPair = {
          status: 'OPEN',
          symbol: 'R_25',
          spot: entrySpot,
          entrySpot,
          rangeHighLevel,
          rangeLowLevel,
          missHighLevel,
          missLowLevel,
          rangeHighStr,
          rangeLowStr,
          missHighStr,
          missLowStr,
          stakeRange: usedStakeRange,
          stakeMiss: usedStakeMiss,
          endTime,
          touchedOutside: false,
          rangeText: 'Inside barrier',
          missText: 'Ends outside check',
        };

        this.log(
          `Recovery #${roundNum} [S${stepUsed} · Pool $${this.lossPool.toFixed(2)}] [PAPER] Opened R_25 RANGE ($${usedStakeRange.toFixed(2)}, ${rangeLowStr}/${rangeHighStr}) + EXPIRYMISS ($${usedStakeMiss.toFixed(2)}, ${missLowStr}/${missHighStr}) @ ${entrySpot.toFixed(r25Buf.def.pip)} (${durMin}m)`
        );

        const exitSpot = await this.waitRecoveryEnd(endTime);
        const touchedOutside = Boolean(this.activeRecoveryPair?.touchedOutside);
        const rangeWon = !touchedOutside && exitSpot < rangeHighLevel && exitSpot > rangeLowLevel;
        const missWon = exitSpot > missHighLevel || exitSpot < missLowLevel;
        profitRange = rangeWon ? r2(usedStakeRange * 2.0) : -usedStakeRange;
        profitMiss = missWon ? r2(usedStakeMiss * 1.4) : -usedStakeMiss;
      } else {
        const symKey = this.isPat ? 'underlying_symbol' : 'symbol';
        const altKey = this.isPat ? 'symbol' : 'underlying_symbol';
        const makePayload = (key: string, contractType: 'RANGE' | 'EXPIRYMISS', amt: number) => {
          const p: Record<string, unknown> = {
            proposal: 1,
            amount: amt,
            basis: 'stake',
            contract_type: contractType,
            currency: this.currency,
            duration: durMin,
            duration_unit: 'm',
            barrier: contractType === 'RANGE' ? rangeHighStr : missHighStr,
            barrier2: contractType === 'RANGE' ? rangeLowStr : missLowStr,
            [key]: 'R_25',
          };
          return p;
        };
        const fetchProposal = async (contractType: 'RANGE' | 'EXPIRYMISS', amt: number) => {
          try {
            return await this.sendRpc(makePayload(symKey, contractType, amt));
          } catch (propErr) {
            const pm = (propErr instanceof Error ? propErr.message : String(propErr)).toLowerCase();
            if (pm.includes('symbol') || pm.includes('property') || pm.includes('invalid')) {
              return await this.sendRpc(makePayload(altKey, contractType, amt));
            }
            throw propErr;
          }
        };

        const probeStake = r2(Math.max(0.35, Math.min(1, Math.floor((remainingRisk / 2) * 100) / 100)));
        let [propRange, propMiss] = await Promise.all([
          fetchProposal('RANGE', probeStake),
          fetchProposal('EXPIRYMISS', probeStake),
        ]);

        if (!propRange?.proposal?.id) throw new Error('Vol 25 RANGE proposal unavailable');
        if (!propMiss?.proposal?.id) throw new Error('Vol 25 EXPIRYMISS proposal unavailable');

        const probeAskRange = Number(propRange.proposal.ask_price || probeStake);
        const probeAskMiss = Number(propMiss.proposal.ask_price || probeStake);
        const multRange = probeAskRange > 0 ? Number(propRange.proposal.payout || 0) / probeAskRange : 0;
        const multMiss = probeAskMiss > 0 ? Number(propMiss.proposal.payout || 0) / probeAskMiss : 0;

        let sizing = calcDualRecoveryStakes(this.lossPool, multRange, multMiss, remainingRisk);
        if (!sizing.ok) {
          throw new Error(sizing.reason || 'Recovery sizing unavailable');
        }

        usedStakeRange = sizing.stakeRange;
        usedStakeMiss = sizing.stakeMiss;

        if (Math.abs(usedStakeRange - probeStake) >= 0.01 || Math.abs(usedStakeMiss - probeStake) >= 0.01) {
          [propRange, propMiss] = await Promise.all([
            fetchProposal('RANGE', usedStakeRange),
            fetchProposal('EXPIRYMISS', usedStakeMiss),
          ]);
          if (!propRange?.proposal?.id) throw new Error('Recovery RANGE proposal unavailable');
          if (!propMiss?.proposal?.id) throw new Error('Recovery EXPIRYMISS proposal unavailable');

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
            ? Math.min(this.lossPool, r2(remainingRisk * sizing.pairNetYield))
            : this.lossPool;

          if (totalQuoted > remainingRisk || actualNetR < expectedTargetNet || actualNetM < expectedTargetNet) {
            const refined = calcDualRecoveryStakes(this.lossPool, mR2, mM2, remainingRisk);
            if (
              refined.ok &&
              (Math.abs(refined.stakeRange - usedStakeRange) >= 0.01 ||
                Math.abs(refined.stakeMiss - usedStakeMiss) >= 0.01)
            ) {
              usedStakeRange = refined.stakeRange;
              usedStakeMiss = refined.stakeMiss;
              [propRange, propMiss] = await Promise.all([
                fetchProposal('RANGE', usedStakeRange),
                fetchProposal('EXPIRYMISS', usedStakeMiss),
              ]);
              if (!propRange?.proposal?.id) throw new Error('Refined recovery RANGE proposal unavailable');
              if (!propMiss?.proposal?.id) throw new Error('Refined recovery EXPIRYMISS proposal unavailable');
            }
          }
        }

        const quotedTotal = r2(
          Number(propRange.proposal.ask_price || usedStakeRange) +
            Number(propMiss.proposal.ask_price || usedStakeMiss)
        );
        if (quotedTotal > r2(remainingRisk + 0.02)) {
          throw new Error(`Quoted recovery pair ($${quotedTotal.toFixed(2)}) exceeds remaining Stop Loss ($${remainingRisk.toFixed(2)})`);
        }

        const finalMultRange = (
          Number(propRange.proposal.payout || 0) / Number(propRange.proposal.ask_price || usedStakeRange)
        ).toFixed(2);
        const finalMultMiss = (
          Number(propMiss.proposal.payout || 0) / Number(propMiss.proposal.ask_price || usedStakeMiss)
        ).toFixed(2);

        this.log(
          `Recovery #${roundNum} [S${stepUsed} · Pool $${this.lossPool.toFixed(2)}] Proposals: RANGE $${usedStakeRange.toFixed(2)} (${finalMultRange}x · ${rangeLowStr}/${rangeHighStr}) | EXPIRYMISS $${usedStakeMiss.toFixed(2)} (${finalMultMiss}x · ${missLowStr}/${missHighStr})`
        );

        const [buyRangeRes, buyMissRes] = await Promise.allSettled([
          this.sendRpc({ buy: propRange.proposal.id, price: usedStakeRange }),
          this.sendRpc({ buy: propMiss.proposal.id, price: usedStakeMiss }),
        ]);

        const rangeOk = buyRangeRes.status === 'fulfilled' && Boolean(buyRangeRes.value?.buy);
        const missOk = buyMissRes.status === 'fulfilled' && Boolean(buyMissRes.value?.buy);
        if (!rangeOk && !missOk) {
          const errA = buyRangeRes.status === 'rejected' ? buyRangeRes.reason?.message : '';
          const errB = buyMissRes.status === 'rejected' ? buyMissRes.reason?.message : '';
          throw new Error(errA || errB || 'Both recovery leg buys failed');
        }

        if (rangeOk) usedStakeRange = r2(Number(buyRangeRes.value.buy.buy_price || usedStakeRange));
        if (missOk) usedStakeMiss = r2(Number(buyMissRes.value.buy.buy_price || usedStakeMiss));

        const entrySpot = r25Buf.prices[r25Buf.prices.length - 1] || currentSpot;
        const rangeHighLevel = Number((entrySpot + rangeHighOffset).toFixed(r25Buf.def.pip));
        const rangeLowLevel = Number((entrySpot + rangeLowOffset).toFixed(r25Buf.def.pip));
        const missHighLevel = Number((entrySpot + missHighOffset).toFixed(r25Buf.def.pip));
        const missLowLevel = Number((entrySpot + missLowOffset).toFixed(r25Buf.def.pip));
        const endTime = Date.now() + durMin * 60 * 1000;

        this.activeRecoveryPair = {
          status: 'OPEN',
          symbol: 'R_25',
          spot: entrySpot,
          entrySpot,
          rangeHighLevel,
          rangeLowLevel,
          missHighLevel,
          missLowLevel,
          rangeHighStr,
          rangeLowStr,
          missHighStr,
          missLowStr,
          stakeRange: rangeOk ? usedStakeRange : 0,
          stakeMiss: missOk ? usedStakeMiss : 0,
          endTime,
          touchedOutside: false,
          rangeText: rangeOk ? `Opened #${buyRangeRes.value.buy.contract_id}` : 'Buy failed',
          missText: missOk ? `Opened #${buyMissRes.value.buy.contract_id}` : 'Buy failed',
        };

        const timeoutMs = Math.max(60000, durMin * 60 * 1000 + 45000);
        const settlePromises: Array<Promise<any>> = [];
        if (rangeOk) {
          settlePromises.push(
            this.waitRecoverySettlement(buyRangeRes.value.buy.contract_id, 'RANGE', timeoutMs)
          );
        } else {
          usedStakeRange = 0;
          const rMsg = buyRangeRes.status === 'rejected' ? buyRangeRes.reason?.message : 'Failed';
          this.log(`Warning: RANGE leg failed (${rMsg})`);
        }
        if (missOk) {
          settlePromises.push(
            this.waitRecoverySettlement(buyMissRes.value.buy.contract_id, 'EXPIRYMISS', timeoutMs)
          );
        } else {
          usedStakeMiss = 0;
          const mMsg = buyMissRes.status === 'rejected' ? buyMissRes.reason?.message : 'Failed';
          this.log(`Warning: EXPIRYMISS leg failed (${mMsg})`);
        }

        const settledList = await Promise.all(settlePromises);
        let idx = 0;
        if (rangeOk) profitRange = r2(Number(settledList[idx++].profit));
        if (missOk) profitMiss = r2(Number(settledList[idx++].profit));
      }

      this.activeRecoveryPair = null;
      if (!this.running) return;

      this.recoveryRoundCount = roundNum;
      const totalStake = r2(usedStakeRange + usedStakeMiss);
      const pairProfit = r2(profitRange + profitMiss);
      this.pnl = r2(this.pnl + pairProfit);
      this.balance = r2(this.balance + pairProfit);

      const legsAdded: LedgerEntry[] = [];
      if (usedStakeRange > 0) {
        legsAdded.push({
          id: ++this.seqId,
          time: new Date().toLocaleTimeString(),
          label: 'Vol 25',
          target: `Rec RANGE (${rangeLowStr}/${rangeHighStr})`,
          stake: usedStakeRange,
          profit: profitRange,
          step: stepUsed,
        });
      }
      if (usedStakeMiss > 0) {
        legsAdded.push({
          id: ++this.seqId,
          time: new Date().toLocaleTimeString(),
          label: 'Vol 25',
          target: `Rec EXPIRYMISS (${missLowStr}/${missHighStr})`,
          stake: usedStakeMiss,
          profit: profitMiss,
          step: stepUsed,
        });
      }
      legsAdded.push({
        id: ++this.seqId,
        time: new Date().toLocaleTimeString(),
        label: 'Vol 25 Pair',
        target: `Recovery Net (${durMin}m)`,
        stake: totalStake,
        profit: pairProfit,
        step: stepUsed,
      });
      this.ledger = [...legsAdded.reverse(), ...this.ledger].slice(0, 99);

      if (pairProfit >= 0) {
        this.lossPool = Math.max(0, r2(this.lossPool - pairProfit));
        if (this.lossPool === 0) {
          this.step = 0;
          this.log(
            `Recovery #${roundNum} FULL WIN -> RANGE ${profitRange >= 0 ? '+$' : '-$'}${Math.abs(profitRange).toFixed(2)} | EXPIRYMISS ${profitMiss >= 0 ? '+$' : '-$'}${Math.abs(profitMiss).toFixed(2)} | NET +$${pairProfit.toFixed(2)} -> Loss cleared! Returning to Main Strategy.`
          );
        } else {
          this.log(
            `Recovery #${roundNum} PARTIAL -> NET +$${pairProfit.toFixed(2)} (Remaining pool: $${this.lossPool.toFixed(2)}) -> Continuing Dual Recovery.`
          );
        }
      } else {
        this.lossPool = r2(this.lossPool + Math.abs(pairProfit));
        this.step = stepUsed + 1;
        this.log(
          `Recovery #${roundNum} LOSS -> RANGE ${profitRange >= 0 ? '+$' : '-$'}${Math.abs(profitRange).toFixed(2)} | EXPIRYMISS ${profitMiss >= 0 ? '+$' : '-$'}${Math.abs(profitMiss).toFixed(2)} | NET -$${Math.abs(pairProfit).toFixed(2)} -> Pool increased to $${this.lossPool.toFixed(2)} (S${this.step})`
        );
      }

      this.cooldownUntil = Date.now() + 3000;

      if (this.pnl >= tp) {
        if (this.config.tpCooldownMinutes > 0) {
          this.log(
            `Take Profit reached (+$${this.pnl.toFixed(2)} / $${tp.toFixed(2)}). Waiting ${this.config.tpCooldownMinutes} min before next round.`
          );
        } else {
          this.log(
            `Take Profit reached (+$${this.pnl.toFixed(2)} / $${tp.toFixed(2)}). Engine stopped.`
          );
        }
        this.stop('tp');
      } else if (this.pnl <= -sl) {
        this.log(
          `Stop Loss reached (-$${Math.abs(this.pnl).toFixed(2)} / -$${sl.toFixed(2)}). Engine stopped.`
        );
        this.stop('sl');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (this.running) {
        this.log(`Recovery cycle skipped: ${msg}`);
        this.cooldownUntil = Date.now() + 4000;
      }
    } finally {
      this.activeRecoveryPair = null;
      this.busy = false;
    }
  }

  async start(source: 'manual' | 'schedule' = 'manual', windowKey?: string): Promise<{ ok: boolean; error?: string }> {
    if (this.running) return { ok: true };
    if (this.config.mode === 'live') {
      const envLabel = this.config.accountEnv === 'real' ? 'Real' : 'Demo';
      const activeTok = this.getActiveToken();
      const activeAcct = this.getActiveAccountId();
      if (!activeTok) {
        const msg =
          this.config.authMethod === 'pat'
            ? 'Missing Personal Access Token (PAT).'
            : `Missing ${envLabel} API Token.`;
        this.log(msg);
        return { ok: false, error: msg };
      }
      if (this.config.authMethod === 'pat' && !activeAcct) {
        const msg = `Missing ${envLabel} Account ID for PAT OTP.`;
        this.log(msg);
        return { ok: false, error: msg };
      }
    }

    if (source === 'manual') {
      this.completedScheduleWindowKey = null;
    } else if (windowKey) {
      this.completedScheduleWindowKey = windowKey;
    }

    this.tpNextRunAt = null;
    this.activeRecoveryPair = null;
    this.running = true;
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }

    this.loopTimer = setInterval(() => {
      if (!this.running) return;
      const now = Date.now();
      if (this.ws && this.ws.readyState === WebSocket.OPEN && now - this.lastPing > 24000) {
        this.lastPing = now;
        this.ws.send(JSON.stringify({ ping: 1 }));
      }
      if (
        this.config.mode === 'live' &&
        this.ws &&
        this.ws.readyState === WebSocket.OPEN &&
        this.lastMsg > 0 &&
        now - this.lastMsg > 45000
      ) {
        this.scheduleReconnect('Stale socket detected — reconnecting...');
        return;
      }
      const rows = this.evaluateAll();
      const transportReady =
        this.config.mode === 'paper' || (this.ws && this.ws.readyState === WebSocket.OPEN);
      if (transportReady && !this.busy && now >= this.cooldownUntil) {
        if (this.lossPool > 0) {
          if (this.buffers['R_25'].prices.length > 0) {
            void this.runDualRecoveryCycle();
          }
        } else {
          const pick =
            rows.find((r) => r.contract && r.def.symbol !== this.avoidSymbol) ||
            rows.find((r) => r.contract);
          if (pick) void this.runOneCycle(pick);
        }
      }
    }, 500);

    await this.connectTransport();
    return { ok: true };
  }

  stop(reason: 'manual' | 'tp' | 'sl' | 'schedule' = 'manual'): void {
    const wantsTpRepeat = reason === 'tp' && this.config.tpCooldownMinutes > 0;
    if ((reason === 'sl' || (reason === 'tp' && !wantsTpRepeat)) && this.config.schedule.enabled) {
      const { dateKey } = getCurrentTimeHHMM(this.config.schedule.timeZone);
      this.completedScheduleWindowKey = `${dateKey}_${this.config.schedule.startTime}_${this.config.schedule.stopTime}`;
    }

    if (wantsTpRepeat) {
      this.tpNextRunAt = Date.now() + this.config.tpCooldownMinutes * 60 * 1000;
      this.connText = `TP Wait · ${this.formatCountdown(this.tpNextRunAt - Date.now())}`;
    } else {
      this.tpNextRunAt = null;
      this.connText = 'Stopped';
    }

    this.running = false;
    this.connecting = false;
    this.activeRecoveryPair = null;
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.clearTransport();
    this.waiters = [];
  }

  reset(): void {
    if (this.running || this.tpNextRunAt !== null) this.stop('manual');
    this.pnl = 0;
    this.lossPool = 0;
    this.step = 0;
    this.recoveryRoundCount = 0;
    this.activeRecoveryPair = null;
    this.avoidSymbol = null;
    this.cooldownUntil = 0;
    this.completedScheduleWindowKey = null;
    if (this.config.mode === 'paper') this.balance = 1000;
    this.ledger = [];
    this.log('Session reset.');
  }
}

const bot = new CloudBotEngine();

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization;
  const token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : undefined;
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim();
  if (allowedOrigin) {
    app.use((req, res, next) => {
      if (req.headers.origin === allowedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      }
      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }
      next();
    });
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      running: bot.running,
      uptimeSec: Math.floor((Date.now() - bootTime) / 1000),
    });
  });

  app.get('/api/auth/state', (req, res) => {
    const auth = req.headers.authorization;
    const token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : undefined;
    const configured = isAuthConfigured();
    res.json({
      configured,
      needsSetup: !configured,
      authenticated: verifySessionToken(token),
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    if (isAuthConfigured()) {
      res.status(409).json({ error: 'Admin password is already configured.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be 6 to 128 characters.' });
      return;
    }
    writeAuthRecord(password);
    res.json({ token: signSessionToken() });
  });

  app.post('/api/auth/login', (req, res) => {
    if (!isAuthConfigured()) {
      res.status(400).json({ error: 'Admin password is not configured yet.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (!password || !verifyPassword(password)) {
      res.status(401).json({ error: 'Invalid admin password.' });
      return;
    }
    res.json({ token: signSessionToken() });
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = req.headers.authorization;
    const token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : undefined;
    if (token) revokedTokens.add(token);
    res.json({ ok: true });
  });

  app.get('/api/status', requireAuth, (_req, res) => {
    res.json(bot.getPublicState());
  });

  app.post('/api/config', requireAuth, (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
    const result = bot.updateConfig({
      mode: body.mode,
      accountEnv: body.accountEnv,
      authMethod: body.authMethod,
      mainStrategy: body.mainStrategy,
      demoAccountId: body.demoAccountId,
      realAccountId: body.realAccountId,
      appId: body.appId,
      token: body.token,
      demoToken: body.demoToken,
      realToken: body.realToken,
      clearToken: Boolean(body.clearToken),
      clearDemoToken: Boolean(body.clearDemoToken),
      clearRealToken: Boolean(body.clearRealToken),
      stake: typeof body.stake === 'number' ? body.stake : Number(body.stake),
      tp: typeof body.tp === 'number' ? body.tp : Number(body.tp),
      sl: typeof body.sl === 'number' ? body.sl : Number(body.sl),
      tpCooldownMinutes:
        body.tpCooldownMinutes !== undefined
          ? Number(body.tpCooldownMinutes)
          : undefined,
      recoveryDurationMin:
        body.recoveryDurationMin !== undefined
          ? Number(body.recoveryDurationMin)
          : undefined,
      recoveryRangeHighBarrier: body.recoveryRangeHighBarrier,
      recoveryRangeLowBarrier: body.recoveryRangeLowBarrier,
      recoveryMissHighBarrier: body.recoveryMissHighBarrier,
      recoveryMissLowBarrier: body.recoveryMissLowBarrier,
      schedule: body.schedule,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Unable to update settings' });
      return;
    }
    res.json(bot.getPublicState());
  });

  app.post('/api/start', requireAuth, async (_req, res) => {
    const result = await bot.start('manual');
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Unable to start engine' });
      return;
    }
    res.json(bot.getPublicState());
  });

  app.post('/api/stop', requireAuth, (_req, res) => {
    bot.stop('manual');
    res.json(bot.getPublicState());
  });

  app.post('/api/reset', requireAuth, (_req, res) => {
    bot.reset();
    res.json(bot.getPublicState());
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`SteadyEdge Cloud Server listening on port ${port}`);
  });
}

void startServer();
