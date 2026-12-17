import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { QuantBotEngine } from './quantEngine.ts';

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
type RecoveryStrategy = 'ends_between' | 'goes_outside';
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
  recoveryStrategy: RecoveryStrategy;
  demoAccountId: string;
  realAccountId: string;
  appId: string;
  token: string;
  demoToken: string;
  realToken: string;
  stake: number;
  tp: number;
  sl: number;
  tpCooldownSeconds: number;
  recoveryDurationMin: number;
  recoveryHighBarrier: number;
  recoveryLowBarrier: number;
  recoveryOutDurationMin: number;
  recoveryOutHighBarrier: number;
  recoveryOutLowBarrier: number;
  schedule: ScheduleConfig;
}

interface ActiveRecoveryTrade {
  status: 'OPEN';
  symbol: string;
  contractType: 'EXPIRYRANGE' | 'UPORDOWN';
  spot: number;
  entrySpot: number;
  highLevel: number;
  lowLevel: number;
  highStr: string;
  lowStr: string;
  stake: number;
  payout: number;
  endTime: number;
  statusText: string;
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
  ts?: number;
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
const SECRET_FILE = resolveInsideData('.secret');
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

function loadOrCreateSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;
  try {
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    ensureDataDir();
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = loadOrCreateSessionSecret();

const r2 = (n: number): number => {
  if (!Number.isFinite(n)) return 0;
  const v = Math.round((n + Math.sign(n) * Number.EPSILON) * 100) / 100;
  return v === 0 ? 0 : v;
};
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

function parseBarrierMagnitude(val: unknown, fallback: number): number {
  const parsed = parseFloat(String(val ?? '').replace(/[^\d.-]/g, ''));
  if (Number.isFinite(parsed) && Math.abs(parsed) > 0) {
    return Math.round(Math.abs(parsed) * 1000) / 1000;
  }
  return fallback;
}

function calcRecoveryStake(
  lossPool: number,
  yieldRate: number,
  remainingRisk: number
): number {
  if (remainingRisk < 0.35 || !(yieldRate > 0.01)) return 0;
  const needed =
    lossPool > 0
      ? Math.ceil(Number(((lossPool / yieldRate) * 100).toFixed(6))) / 100
      : 0.35;
  const target = Math.max(0.35, needed);
  return r2(Math.min(target, remainingRisk));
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
    recoveryStrategy: 'ends_between',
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
    tp: Math.max(0.01, Number(process.env.BOT_TP) || 10),
    sl: Math.max(0.35, Number(process.env.BOT_SL) || 15),
    tpCooldownSeconds:
      process.env.BOT_TP_COOLDOWN_SECONDS !== undefined
        ? Math.max(0, Math.min(86400, Math.round(Number(process.env.BOT_TP_COOLDOWN_SECONDS) || 0)))
        : process.env.BOT_TP_COOLDOWN_MINUTES !== undefined
        ? Math.max(0, Math.min(86400, Math.round((Number(process.env.BOT_TP_COOLDOWN_MINUTES) || 0) * 60)))
        : 38 * 60,
    recoveryDurationMin: 2,
    recoveryHighBarrier: 2.0,
    recoveryLowBarrier: 2.0,
    recoveryOutDurationMin: 2,
    recoveryOutHighBarrier: 0.9,
    recoveryOutLowBarrier: 0.9,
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

    const loadedTpSeconds =
      typeof saved.tpCooldownSeconds === 'number' && Number.isFinite(saved.tpCooldownSeconds)
        ? Math.max(0, Math.min(86400, Math.round(saved.tpCooldownSeconds)))
        : typeof saved.tpCooldownMinutes === 'number' && Number.isFinite(saved.tpCooldownMinutes)
        ? Math.max(0, Math.min(86400, Math.round(saved.tpCooldownMinutes * 60)))
        : defaults.tpCooldownSeconds;

    return {
      mode: saved.mode === 'live' ? 'live' : 'paper',
      accountEnv: saved.accountEnv === 'real' ? 'real' : 'demo',
      authMethod: saved.authMethod === 'token' ? 'token' : 'pat',
      mainStrategy: saved.mainStrategy === 'differ_only' ? 'differ_only' : 'differ_accu',
      recoveryStrategy: saved.recoveryStrategy === 'goes_outside' ? 'goes_outside' : 'ends_between',
      demoAccountId: cleanAscii(saved.demoAccountId || defaultDemoFromLegacy || defaults.demoAccountId),
      realAccountId: cleanAscii(saved.realAccountId || defaultRealFromLegacy || defaults.realAccountId),
      appId: cleanAscii(saved.appId || defaults.appId) || defaults.appId,
      token: savedToken || defaults.token,
      demoToken: savedDemoToken || defaults.demoToken,
      realToken: savedRealToken || defaults.realToken,
      stake: Math.max(0.35, Number(saved.stake) || defaults.stake),
      tp: Math.max(0.01, Number(saved.tp) || defaults.tp),
      sl: Math.max(0.35, Number(saved.sl) || defaults.sl),
      tpCooldownSeconds: loadedTpSeconds,
      recoveryDurationMin:
        typeof saved.recoveryDurationMin === 'number' && Number.isFinite(saved.recoveryDurationMin)
          ? Math.max(2, Math.min(60, Math.round(saved.recoveryDurationMin)))
          : defaults.recoveryDurationMin,
      recoveryHighBarrier: parseBarrierMagnitude(
        saved.recoveryHighBarrier,
        defaults.recoveryHighBarrier
      ),
      recoveryLowBarrier: parseBarrierMagnitude(
        saved.recoveryLowBarrier,
        defaults.recoveryLowBarrier
      ),
      recoveryOutDurationMin:
        typeof saved.recoveryOutDurationMin === 'number' && Number.isFinite(saved.recoveryOutDurationMin)
          ? Math.max(2, Math.min(60, Math.round(saved.recoveryOutDurationMin)))
          : defaults.recoveryOutDurationMin,
      recoveryOutHighBarrier: parseBarrierMagnitude(
        saved.recoveryOutHighBarrier,
        defaults.recoveryOutHighBarrier
      ),
      recoveryOutLowBarrier: parseBarrierMagnitude(
        saved.recoveryOutLowBarrier,
        defaults.recoveryOutLowBarrier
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
    recoveryStrategy: cfg.recoveryStrategy,
    demoAccountId: cfg.demoAccountId,
    realAccountId: cfg.realAccountId,
    appId: cfg.appId,
    encToken: cfg.token ? encryptSecret(cfg.token) : '',
    encDemoToken: cfg.demoToken ? encryptSecret(cfg.demoToken) : '',
    encRealToken: cfg.realToken ? encryptSecret(cfg.realToken) : '',
    stake: cfg.stake,
    tp: cfg.tp,
    sl: cfg.sl,
    tpCooldownSeconds: cfg.tpCooldownSeconds,
    recoveryDurationMin: cfg.recoveryDurationMin,
    recoveryHighBarrier: cfg.recoveryHighBarrier,
    recoveryLowBarrier: cfg.recoveryLowBarrier,
    recoveryOutDurationMin: cfg.recoveryOutDurationMin,
    recoveryOutHighBarrier: cfg.recoveryOutHighBarrier,
    recoveryOutLowBarrier: cfg.recoveryOutLowBarrier,
    schedule: cfg.schedule,
  };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(payload, null, 2), 'utf8');
}

function formatWaitDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  if (s === 0) return '0s';
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return `${rem}s`;
  if (rem === 0) return `${m}m`;
  return `${m}m ${rem}s`;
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
  logs: Array<{ id: number; ts?: number; msg?: string; text: string }> = [];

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
  private lastGateLogTag = '';
  private r25TickSeq = 0;
  private lastAssessedR25Seq = -1;
  private calmStreak = 0;
  private lastAssessedOutSeq = -1;
  private outsideTrendStreak = 0;
  private r25HistorySynced = false;
  private r25SeedPending = false;
  private lastR25SeedAttempt = 0;
  tpNextRunAt: number | null = null;
  activeRecoveryTrade: ActiveRecoveryTrade | null = null;
  recoveryGateText = '';

  constructor() {
    this.config = loadInitialConfig();
    this.buffers = Object.fromEntries(
      MARKETS.map((m) => [m.symbol, { def: m, prices: [], digits: [], sim: m.seed }])
    );
    setInterval(() => this.checkTimers(), 1000);
  }

  private log(msg: string): void {
    const id = ++this.seqId;
    const ts = Date.now();
    const text = `${new Date(ts).toLocaleTimeString()} · ${msg}`;
    this.logs = [{ id, ts, msg, text }, ...this.logs].slice(0, 80);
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
      activeRecoveryTrade: this.activeRecoveryTrade,
      recoveryGateText: this.recoveryGateText,
      marketRows: this.marketRows,
      ledger: this.ledger,
      logs: this.logs,
      config: {
        mode: this.config.mode,
        accountEnv: this.config.accountEnv,
        authMethod: this.config.authMethod,
        mainStrategy: this.config.mainStrategy,
        recoveryStrategy: this.config.recoveryStrategy,
        demoAccountId: this.config.demoAccountId,
        realAccountId: this.config.realAccountId,
        appId: this.config.appId,
        hasToken: Boolean(this.config.token),
        hasDemoToken: Boolean(this.config.demoToken),
        hasRealToken: Boolean(this.config.realToken),
        stake: this.config.stake,
        tp: this.config.tp,
        sl: this.config.sl,
        tpCooldownSeconds: this.config.tpCooldownSeconds,
        recoveryDurationMin: this.config.recoveryDurationMin,
        recoveryHighBarrier: this.config.recoveryHighBarrier,
        recoveryLowBarrier: this.config.recoveryLowBarrier,
        recoveryOutDurationMin: this.config.recoveryOutDurationMin,
        recoveryOutHighBarrier: this.config.recoveryOutHighBarrier,
        recoveryOutLowBarrier: this.config.recoveryOutLowBarrier,
        schedule: this.config.schedule,
      },
    };
  }

  updateConfig(
    patch: Partial<BotConfig> & {
      tpCooldownMinutes?: number;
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
    if (patch.recoveryStrategy === 'ends_between' || patch.recoveryStrategy === 'goes_outside') {
      this.config.recoveryStrategy = patch.recoveryStrategy;
      this.lastGateLogTag = '';
      this.calmStreak = 0;
      this.outsideTrendStreak = 0;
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
      this.config.tp = Math.max(0.01, r2(patch.tp));
    }
    if (typeof patch.sl === 'number' && Number.isFinite(patch.sl)) {
      this.config.sl = Math.max(0.35, r2(patch.sl));
    }
    if (typeof patch.tpCooldownSeconds === 'number' && Number.isFinite(patch.tpCooldownSeconds)) {
      this.config.tpCooldownSeconds = Math.max(0, Math.min(86400, Math.round(patch.tpCooldownSeconds)));
      if (this.config.tpCooldownSeconds === 0 && this.tpNextRunAt !== null) {
        this.tpNextRunAt = null;
        if (!this.running) this.connText = 'Stopped';
      }
    } else if (typeof patch.tpCooldownMinutes === 'number' && Number.isFinite(patch.tpCooldownMinutes)) {
      this.config.tpCooldownSeconds = Math.max(0, Math.min(86400, Math.round(patch.tpCooldownMinutes * 60)));
      if (this.config.tpCooldownSeconds === 0 && this.tpNextRunAt !== null) {
        this.tpNextRunAt = null;
        if (!this.running) this.connText = 'Stopped';
      }
    }
    if (typeof patch.recoveryDurationMin === 'number' && Number.isFinite(patch.recoveryDurationMin)) {
      this.config.recoveryDurationMin = Math.max(2, Math.min(60, Math.round(patch.recoveryDurationMin)));
    }
    if (patch.recoveryHighBarrier !== undefined) {
      this.config.recoveryHighBarrier = parseBarrierMagnitude(
        patch.recoveryHighBarrier,
        this.config.recoveryHighBarrier
      );
    }
    if (patch.recoveryLowBarrier !== undefined) {
      this.config.recoveryLowBarrier = parseBarrierMagnitude(
        patch.recoveryLowBarrier,
        this.config.recoveryLowBarrier
      );
    }
    if (typeof patch.recoveryOutDurationMin === 'number' && Number.isFinite(patch.recoveryOutDurationMin)) {
      this.config.recoveryOutDurationMin = Math.max(2, Math.min(60, Math.round(patch.recoveryOutDurationMin)));
    }
    if (patch.recoveryOutHighBarrier !== undefined) {
      this.config.recoveryOutHighBarrier = parseBarrierMagnitude(
        patch.recoveryOutHighBarrier,
        this.config.recoveryOutHighBarrier
      );
    }
    if (patch.recoveryOutLowBarrier !== undefined) {
      this.config.recoveryOutLowBarrier = parseBarrierMagnitude(
        patch.recoveryOutLowBarrier,
        this.config.recoveryOutLowBarrier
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
    const recTag =
      this.config.recoveryStrategy === 'goes_outside' ? 'Goes Outside' : 'Ends Between';
    this.log(
      `Cloud settings updated (${acctTag} · ${stratTag} · Rec: ${recTag} · Stake $${this.config.stake.toFixed(2)}, TP $${this.config.tp.toFixed(2)}, SL $${this.config.sl.toFixed(2)}, Wait ${formatWaitDuration(this.config.tpCooldownSeconds)}).`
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
        this.activeRecoveryTrade = null;
        this.recoveryGateText = '';
        this.lastGateLogTag = '';
        this.avoidSymbol = null;
        this.cooldownUntil = 0;
        if (this.config.mode === 'paper') this.balance = 1000;
        this.log(
          `TP cooldown (${formatWaitDuration(this.config.tpCooldownSeconds)}) finished — starting next trading round.`
        );
        void this.start(sched.enabled ? 'schedule' : 'manual', windowKey);
      } else {
        this.connText = `TP Wait · ${this.formatCountdown(remaining)}`;
      }
    }
  }

  private seedHistory(sym: string, quotes: number[]): void {
    const b = this.buffers[sym];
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
      this.r25TickSeq++;
      this.calmStreak = 0;
      this.outsideTrendStreak = 0;
      this.r25HistorySynced = true;
    }
  }

  private pushTick(sym: string, quote: number): void {
    const b = this.buffers[sym];
    if (!b || !Number.isFinite(quote)) return;
    b.prices.push(quote);
    const s = quote.toFixed(b.def.pip);
    b.digits.push(parseInt(s[s.length - 1], 10) || 0);
    const maxLen = sym === 'R_25' ? 360 : 150;
    if (b.prices.length > maxLen) {
      b.prices.shift();
      b.digits.shift();
    }
    if (sym === 'R_25') {
      this.r25TickSeq++;
      if (this.activeRecoveryTrade) {
        this.activeRecoveryTrade.spot = quote;
        if (!this.activeRecoveryTrade.statusText.startsWith('Live P/L')) {
          const outside =
            quote > this.activeRecoveryTrade.highLevel ||
            quote < this.activeRecoveryTrade.lowLevel;
          if (this.activeRecoveryTrade.contractType === 'UPORDOWN') {
            this.activeRecoveryTrade.statusText = outside
              ? 'Outside target reached!'
              : 'Tracking breakout trend';
          } else {
            this.activeRecoveryTrade.statusText = outside
              ? 'Outside barrier zone'
              : 'Inside barrier zone';
          }
        }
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
        if (d.history && Array.isArray(d.history.prices)) {
          const sym = d.echo_req?.ticks_history || 'R_25';
          this.seedHistory(sym, d.history.prices.map(Number));
        }
        if (d.tick) {
          this.pushTick(d.tick.symbol || d.tick.underlying_symbol, Number(d.tick.quote));
        }
        if (d.balance && d.balance.balance !== undefined) {
          const balVal = Number(d.balance.balance);
          if (Number.isFinite(balVal)) {
            this.balance = r2(balVal);
          }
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
    this.r25HistorySynced = false;
    this.r25SeedPending = false;
    this.lastR25SeedAttempt = 0;
    this.calmStreak = 0;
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
            const bVal = Number(bal.balance.balance);
            if (Number.isFinite(bVal)) this.balance = r2(bVal);
            this.currency = bal.balance.currency || 'USD';
          }
          this.sendRpc({ balance: 1, subscribe: 1 }).catch(() => {});
        } else {
          this.isPat = false;
          await this.openWs(`wss://ws.derivws.com/websockets/v3?app_id=${encodeURIComponent(aid)}`);
          const auth = await this.sendRpc({ authorize: tok });
          const authBal = Number(auth?.authorize?.balance);
          if (Number.isFinite(authBal)) this.balance = r2(authBal);
          this.currency = auth?.authorize?.currency || 'USD';
          this.sendRpc({ balance: 1, subscribe: 1 }).catch(() => {});
        }

        if (!this.running || !this.ws) return;
        MARKETS.forEach((m) => this.ws?.send(JSON.stringify({ ticks: m.symbol, subscribe: 1 })));
        try {
          this.ws.send(JSON.stringify({ ticks_history: 'R_25', count: 360, end: 'latest', style: 'ticks' }));
        } catch {
          // ignore
        }
        void this.ensureR25HistorySeed(true);
        this.connText = `Live · ${envLabel} (Cloud 24/7)`;
        this.log(
          `${envLabel} account connected (${acct || 'API Token'}). Warming 30 ticks for Differs / Accumulator...`
        );
      } else {
        try {
          await this.openWs('wss://api.derivws.com/trading/v1/options/ws/public');
          if (!this.running || !this.ws) return;
          MARKETS.forEach((m) => this.ws?.send(JSON.stringify({ ticks: m.symbol, subscribe: 1 })));
          this.ws.send(JSON.stringify({ ticks_history: 'R_25', count: 360, end: 'latest', style: 'ticks' }));
          void this.ensureR25HistorySeed(true);
          this.connText = 'Paper · Live Deriv Ticks (Cloud)';
          this.log('Paper Dry-Run connected to Deriv public ticks.');
        } catch {
          if (!this.running) return;
          this.connText = 'Paper · Synthetic Sim (Cloud)';
          this.log('Offline simulator active.');
          MARKETS.forEach((m) => {
            const count = m.symbol === 'R_25' ? 200 : 32;
            const stepFactor = m.symbol === 'R_25' ? 0.00018 : 0.0005;
            for (let i = 0; i < count; i++) {
              this.buffers[m.symbol].sim += (Math.random() - 0.5) * m.seed * stepFactor;
              this.pushTick(m.symbol, Number(this.buffers[m.symbol].sim.toFixed(m.pip)));
            }
          });
          this.simTimer = setInterval(() => {
            MARKETS.forEach((m) => {
              const stepFactor = m.symbol === 'R_25' ? 0.00018 : 0.0006;
              this.buffers[m.symbol].sim += (Math.random() - 0.5) * m.seed * stepFactor;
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

  private async ensureR25HistorySeed(immediate = false): Promise<void> {
    if (this.r25SeedPending) return;
    if (!immediate) {
      await new Promise((r) => setTimeout(r, 800));
    }
    if (!this.running || this.r25HistorySynced || this.buffers['R_25'].prices.length >= 180) return;
    this.r25SeedPending = true;
    this.lastR25SeedAttempt = Date.now();
    try {
      await new Promise<void>((resolve) => {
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
        pub.on('open', () => {
          pub.send(JSON.stringify({ req_id: 1, ticks_history: 'R_25', count: 360, end: 'latest', style: 'ticks' }));
        });
        pub.on('message', (raw) => {
          try {
            const d = JSON.parse(String(raw));
            if (d.history && Array.isArray(d.history.prices) && d.history.prices.length > 0) {
              if (!this.r25HistorySynced && this.buffers['R_25'].prices.length < 360) {
                this.seedHistory('R_25', d.history.prices.map(Number));
              }
              finish();
              return;
            }
            if (d.error) {
              finish();
            }
          } catch {}
        });
        pub.on('error', finish);
        pub.on('close', finish);
      });
    } catch {
      // ignore
    } finally {
      this.r25SeedPending = false;
    }
  }

  private async runOneCycle(candidate: MarketRow): Promise<void> {
    const baseStake = Math.max(0.35, this.config.stake);
    const tp = Math.max(0.01, this.config.tp);
    const sl = Math.max(0.35, this.config.sl);
    const slRemaining = r2(sl + this.pnl);

    if (slRemaining < 0.35 || this.pnl <= -sl) {
      this.log(`Stop Loss reached (-$${Math.abs(this.pnl).toFixed(2)}). Engine stopped.`);
      this.stop('sl');
      return;
    }

    const remainingRisk =
      this.config.mode === 'live' && this.balance > 0
        ? r2(Math.min(slRemaining, this.balance))
        : slRemaining;
    if (remainingRisk < 0.35) {
      this.log(`Account balance ($${this.balance.toFixed(2)}) below $0.35 minimum stake. Engine stopped.`);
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
            if (
              pm.includes('symbol') ||
              pm.includes('property') ||
              pm.includes('unexpected') ||
              pm.includes('additional') ||
              pm.includes('required')
            ) {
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

        const preTradeBalance = this.balance;
        const buyPrice = r2(Math.min(remainingRisk, Number(prop.proposal.ask_price || stake)));
        const buy = await this.sendRpc({ buy: prop.proposal.id, price: buyPrice });
        if (!buy?.buy?.contract_id) throw new Error('Main order buy failed');
        stake = r2(Number(buy.buy.buy_price || buyPrice));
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
        const settledBuy = Number(settled.buy_price);
        if (Number.isFinite(settledBuy) && settledBuy > 0) {
          stake = r2(settledBuy);
        }
        const rawProfit = Number(settled.profit);
        const rawSell = Number(settled.sell_price);
        profit = Number.isFinite(rawProfit)
          ? r2(rawProfit)
          : Number.isFinite(rawSell)
          ? r2(rawSell - stake)
          : 0;
        const balSnap = await this.sendRpc({ balance: 1 }).catch(() => null);
        const snapBal = Number(balSnap?.balance?.balance);
        if (Number.isFinite(snapBal)) {
          this.balance = r2(snapBal);
        } else {
          this.balance = r2(preTradeBalance + profit);
        }
      }

      if (!this.running) return;

      const stepUsed = this.step;
      this.pnl = r2(this.pnl + profit);
      if (this.config.mode === 'paper') {
        this.balance = r2(this.balance + profit);
      }

      const nowTs = Date.now();
      this.ledger = [
        {
          id: ++this.seqId,
          ts: nowTs,
          time: new Date(nowTs).toLocaleTimeString(),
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
        if (this.lossPool === 0) {
          this.step = 0;
        }
        this.avoidSymbol = null;
        this.cooldownUntil = Date.now() + 3000;
        this.log(`WIN ${candidate.def.label} (${candidate.target}) +$${profit.toFixed(2)}`);
      } else {
        this.avoidSymbol = candidate.def.symbol;
        this.lossPool = r2(this.lossPool + Math.abs(profit));
        this.step = Math.max(1, this.step + 1);
        this.calmStreak = 0;
        this.outsideTrendStreak = 0;
        this.cooldownUntil = Date.now() + 3000;
        const recName = this.config.recoveryStrategy === 'goes_outside' ? 'Goes Outside' : 'Ends Between';
        this.log(
          `LOSS ${candidate.def.label} -$${Math.abs(profit).toFixed(2)} -> Switching to Vol 25 ${recName} recovery (pool $${this.lossPool.toFixed(2)})`
        );
      }

      if (this.pnl >= tp) {
        if (this.config.tpCooldownSeconds > 0) {
          this.log(
            `Take Profit reached (+$${this.pnl.toFixed(2)} / $${tp.toFixed(2)}). Waiting ${formatWaitDuration(this.config.tpCooldownSeconds)} before next round.`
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

  private assessR25RecoveryRegime(minBarrier: number, durMin: number, peekOnly = false): {
    ok: boolean;
    tag: string;
    summary: string;
  } {
    const prices = this.buffers['R_25'].prices;
    const isNewTick = !peekOnly && this.r25TickSeq !== this.lastAssessedR25Seq;
    if (!peekOnly) this.lastAssessedR25Seq = this.r25TickSeq;

    if (prices.length < 180) {
      this.calmStreak = 0;
      return {
        ok: false,
        tag: 'warmup',
        summary: `Loading R_25 range history (${prices.length}/180 ticks) before recovery`,
      };
    }

    const p = prices.slice(-300);
    const m = p.length;
    const d: number[] = [];
    for (let i = 1; i < m; i++) d.push(Math.abs(p[i] - p[i - 1]));

    const er = (w: number) => {
      const win = Math.min(w, m - 1);
      const path = d.slice(-win).reduce((a, c) => a + c, 0);
      return path > 0 ? Math.abs(p[m - 1] - p[m - 1 - win]) / path : 1;
    };
    const span = (w: number) => {
      const sl = p.slice(-Math.min(w, m));
      return Math.max(...sl) - Math.min(...sl);
    };
    const sma = (w: number) => {
      const sl = p.slice(-Math.min(w, m));
      return sl.reduce((a, c) => a + c, 0) / sl.length;
    };
    const std = (w: number) => {
      const sl = p.slice(-Math.min(w, m));
      const avg = sl.reduce((a, c) => a + c, 0) / sl.length;
      return Math.sqrt(sl.reduce((a, c) => a + (c - avg) * (c - avg), 0) / sl.length);
    };
    const slopeProj = (w: number) => {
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

    const r1: number[] = [];
    for (let k = m - 120; k < m; k++) r1.push(p[k] - p[k - 1]);
    const v1 = r1.reduce((a, c) => a + c * c, 0) / r1.length || 1e-6;
    const vr = (q: number, winLen: number) => {
      const rq: number[] = [];
      const start = Math.max(q, m - winLen);
      for (let k = start; k < m; k++) rq.push(p[k] - p[k - q]);
      const vq = rq.reduce((a, c) => a + c * c, 0) / (rq.length || 1);
      return vq / (q * v1);
    };

    const horizonTicks = Math.min(150, Math.max(30, Math.round(durMin * 30)));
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
    const jump12 = Math.max(...d.slice(-12));
    const drift6 = Math.abs(p[m - 1] - p[m - 7]);
    const s60 = p.slice(-60);
    const center60 = Math.abs(p[m - 1] - (Math.max(...s60) + Math.min(...s60)) / 2);
    const s120 = p.slice(-120);
    const center120 = Math.abs(p[m - 1] - (Math.max(...s120) + Math.min(...s120)) / 2);
    const meanDev180 = Math.abs(p[m - 1] - sma(180));

    const metrics = `VR20 ${vr20.toFixed(2)} · ER60 ${er60.toFixed(2)} · Span ${sp60.toFixed(2)} · Hit ${Math.round(pwr * 100)}%`;

    if (jump12 > minBarrier * 0.23) {
      this.calmStreak = 0;
      return { ok: false, tag: 'spike', summary: `Blocked spike (${jump12.toFixed(3)} > ${(minBarrier * 0.23).toFixed(3)}) · ${metrics}` };
    }
    if (drift6 > minBarrier * 0.26) {
      this.calmStreak = 0;
      return { ok: false, tag: 'surge', summary: `Blocked active 12s surge (${drift6.toFixed(3)}) · ${metrics}` };
    }
    if (er30 > 0.28 || er60 > 0.22 || er180 > 0.20) {
      this.calmStreak = 0;
      return { ok: false, tag: 'trend_er', summary: `Blocked trending R_25 (ER ${er30.toFixed(2)}/${er60.toFixed(2)}/${er180.toFixed(2)}) · ${metrics}` };
    }
    if (slope30 > minBarrier * 0.28 || slope60 > minBarrier * 0.33) {
      this.calmStreak = 0;
      return { ok: false, tag: 'slope', summary: `Blocked directional slope (${slope30.toFixed(2)}/${slope60.toFixed(2)}) · ${metrics}` };
    }
    if (emaGap > minBarrier * 0.18 || emaMacro > minBarrier * 0.25) {
      this.calmStreak = 0;
      return { ok: false, tag: 'ema', summary: `Blocked MA divergence (${emaGap.toFixed(2)}/${emaMacro.toFixed(2)}) · ${metrics}` };
    }
    if (vr10 > 0.70 || vr20 > 0.65 || vr30 > 0.74) {
      this.calmStreak = 0;
      return { ok: false, tag: 'vr', summary: `Waiting mean-reverting range (VR ${vr10.toFixed(2)}/${vr20.toFixed(2)}/${vr30.toFixed(2)}) · ${metrics}` };
    }
    if (std60 > minBarrier * 0.27 || sp60 > minBarrier * 1.075 || sp120 > minBarrier * 1.525) {
      this.calmStreak = 0;
      return { ok: false, tag: 'vol', summary: `Blocked wide volatility (SD ${std60.toFixed(2)}, Box ${sp60.toFixed(2)}/${sp120.toFixed(2)}) · ${metrics}` };
    }
    if (pwr < 0.91) {
      this.calmStreak = 0;
      return { ok: false, tag: 'pwr', summary: `Waiting recent range stability (Hit ${Math.round(pwr * 100)}% < 91%) · ${metrics}` };
    }
    if (meanDev180 > minBarrier * 0.45) {
      this.calmStreak = 0;
      return { ok: false, tag: 'overext', summary: `Blocked macro overextension (dev ${meanDev180.toFixed(2)}) · ${metrics}` };
    }
    if (center60 > minBarrier * 0.28 || center120 > minBarrier * 0.425) {
      this.calmStreak = 0;
      return { ok: false, tag: 'edge', summary: `Waiting range centering (${center60.toFixed(2)}/${center120.toFixed(2)}) · ${metrics}` };
    }

    if (peekOnly) {
      return {
        ok: true,
        tag: 'calm',
        summary: `Quiet range verified (${metrics})`,
      };
    }

    if (isNewTick) this.calmStreak++;
    if (this.calmStreak < 2) {
      return { ok: false, tag: 'confirm', summary: `Confirming quiet range (${this.calmStreak}/2 ticks) · ${metrics}` };
    }

    return {
      ok: true,
      tag: 'calm',
      summary: `Quiet range locked (2/2 · ${metrics})`,
    };
  }

  private assessR25TrendOutsideRegime(
    hiOut: number,
    loOut: number,
    durMin: number,
    peekOnly = false
  ): { ok: boolean; tag: string; summary: string } {
    const prices = this.buffers['R_25'].prices;
    const isNewTick = !peekOnly && this.r25TickSeq !== this.lastAssessedOutSeq;
    if (!peekOnly) this.lastAssessedOutSeq = this.r25TickSeq;

    if (prices.length < 180) {
      this.outsideTrendStreak = 0;
      return {
        ok: false,
        tag: 'out_warmup',
        summary: `Loading R_25 trend history (${prices.length}/180 ticks)`,
      };
    }

    const p = prices.slice(-300);
    const m = p.length;
    const d: number[] = [];
    for (let i = 1; i < m; i++) d.push(Math.abs(p[i] - p[i - 1]));

    const er = (w: number) => {
      const win = Math.min(w, m - 1);
      const path = d.slice(-win).reduce((a, c) => a + c, 0);
      return path > 0 ? Math.abs(p[m - 1] - p[m - 1 - win]) / path : 1;
    };
    const span = (w: number) => {
      const sl = p.slice(-Math.min(w, m));
      return Math.max(...sl) - Math.min(...sl);
    };
    const r1: number[] = [];
    for (let k = m - 120; k < m; k++) r1.push(p[k] - p[k - 1]);
    const v1 = r1.reduce((a, c) => a + c * c, 0) / r1.length || 1e-6;
    const vr = (q: number, winLen: number) => {
      const rq: number[] = [];
      const start = Math.max(q, m - winLen);
      for (let k = start; k < m; k++) rq.push(p[k] - p[k - q]);
      const vq = rq.reduce((a, c) => a + c * c, 0) / (rq.length || 1);
      return vq / (q * v1);
    };

    const rms = (w: number) => {
      const sl = d.slice(-Math.min(w, d.length));
      return Math.sqrt(sl.reduce((a, c) => a + c * c, 0) / (sl.length || 1));
    };

    const horizonTicks = Math.min(150, Math.max(30, Math.round(durMin * 30)));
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
    const pullback = d30 > 0 ? Math.max(...sl10) - p[m - 1] : p[m - 1] - Math.min(...sl10);
    const dirLabel = d10 > 0 ? 'UP' : d10 < 0 ? 'DOWN' : 'FLAT';

    const metrics = `${dirLabel} · VR10 ${vr10.toFixed(2)} · ER15 ${er15.toFixed(2)} · RMS10 ${rms10.toFixed(3)} · Touch ${Math.round(owr * 100)}%`;

    const tol = peekOnly ? 0.90 : 1;
    const maxPullback = maxB * (peekOnly ? 0.34 : 0.28);
    const smoothTrendOk =
      er15 >= 0.40 * tol && rms10 >= maxB * 0.138 * tol && rms20 >= maxB * 0.160 * tol;
    const sharpBreakoutOk =
      er15 >= 0.22 * tol && rms10 >= maxB * 0.189 * tol && rms20 >= maxB * 0.189 * tol;

    if (!dirAligned) {
      if (!peekOnly) this.outsideTrendStreak = 0;
      return { ok: false, tag: 'out_dir', summary: `Waiting aligned up/down trend (${metrics})` };
    }
    if (!d4Aligned || pullback > maxPullback) {
      if (!peekOnly) this.outsideTrendStreak = 0;
      return { ok: false, tag: 'out_pb', summary: `Blocked exhaustion pullback (${pullback.toFixed(3)} · ${metrics})` };
    }
    if (!smoothTrendOk && !sharpBreakoutOk) {
      if (!peekOnly) this.outsideTrendStreak = 0;
      if (rms10 >= maxB * 0.189 * tol && rms20 >= maxB * 0.189 * tol && er15 < 0.22 * tol) {
        return { ok: false, tag: 'out_er', summary: `Waiting crisp trend push ER15 >= 0.22 (${metrics})` };
      }
      return { ok: false, tag: 'out_slow', summary: `Waiting live breakout velocity (${metrics})` };
    }
    if (vr10 < 1.05 * tol) {
      if (!peekOnly) this.outsideTrendStreak = 0;
      return { ok: false, tag: 'out_vr', summary: `Waiting trend continuation VR10 >= 1.05 (${metrics})` };
    }
    if (sp60 < maxB * 1.35 * tol) {
      if (!peekOnly) this.outsideTrendStreak = 0;
      return { ok: false, tag: 'out_span', summary: `Waiting wider breakout expansion (${metrics})` };
    }
    if (owr < (peekOnly ? 0.89 : 0.93)) {
      if (!peekOnly) this.outsideTrendStreak = 0;
      return { ok: false, tag: 'out_hit', summary: `Waiting >=93% outside touch rate (${metrics})` };
    }

    if (peekOnly) {
      return { ok: true, tag: 'trend', summary: `Trend breakout verified (${metrics})` };
    }

    if (isNewTick) this.outsideTrendStreak++;
    if (this.outsideTrendStreak < 2) {
      return { ok: false, tag: 'out_confirm', summary: `Confirming trend breakout (${this.outsideTrendStreak}/2) · ${metrics}` };
    }

    return { ok: true, tag: 'trend', summary: `Trend breakout locked (2/2 · ${metrics})` };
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

  private waitOutsideRecoveryEnd(endTime: number, highLevel: number, lowLevel: number): Promise<boolean> {
    return new Promise((resolve, reject) => {
      let done = false;
      const cleanup = () => {
        clearInterval(chk);
        const idx = this.waiters.indexOf(onTick);
        if (idx >= 0) this.waiters.splice(idx, 1);
      };
      const onTick = (sym: string, q: number) => {
        if (done || sym !== 'R_25') return;
        if (q > highLevel || q < lowLevel) {
          done = true;
          cleanup();
          resolve(true);
        }
      };
      const chk = setInterval(() => {
        if (done) return;
        if (!this.running) {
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
      this.waiters.push(onTick);
    });
  }

  private waitContractSettlement(cid: number, timeoutMs: number): Promise<any> {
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
        reject(new Error('Recovery settlement timeout'));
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
        if (this.activeRecoveryTrade) {
          const es = Number(poc.entry_spot);
          if (Number.isFinite(es) && es > 0) this.activeRecoveryTrade.entrySpot = es;
          const hb = Number(poc.high_barrier);
          if (Number.isFinite(hb) && hb > 0) this.activeRecoveryTrade.highLevel = hb;
          const lb = Number(poc.low_barrier);
          if (Number.isFinite(lb) && lb > 0) this.activeRecoveryTrade.lowLevel = lb;
          const pVal = Number(poc.profit);
          if (Number.isFinite(pVal)) {
            const txt = (pVal >= 0 ? '+$' : '-$') + Math.abs(pVal).toFixed(2);
            this.activeRecoveryTrade.statusText = `Live P/L ${txt}`;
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

  private async runRecoveryCycle(): Promise<void> {
    const r25Buf = this.buffers['R_25'];
    const currentSpot = r25Buf.prices[r25Buf.prices.length - 1] || 0;
    if (!(currentSpot > 0)) return;

    const tp = Math.max(0.01, this.config.tp);
    const sl = Math.max(0.35, this.config.sl);
    const slRemaining = r2(sl + this.pnl);

    if (slRemaining < 0.35 || this.pnl <= -sl) {
      this.log(
        `Stop Loss limit reached (-$${Math.abs(this.pnl).toFixed(2)}). Engine stopped.`
      );
      this.stop('sl');
      return;
    }

    const remainingRisk =
      this.config.mode === 'live' && this.balance > 0
        ? r2(Math.min(slRemaining, this.balance))
        : slRemaining;
    if (remainingRisk < 0.35) {
      this.log(
        `Account balance ($${this.balance.toFixed(2)}) below $0.35 minimum stake. Engine stopped.`
      );
      this.stop('sl');
      return;
    }

    const durBetweenMin = Math.max(2, Math.min(60, Math.round(this.config.recoveryDurationMin || 2)));
    const hiBetween = parseBarrierMagnitude(this.config.recoveryHighBarrier, 2.0);
    const loBetween = parseBarrierMagnitude(this.config.recoveryLowBarrier, 2.0);
    const minBetween = Math.min(hiBetween, loBetween);

    const durOutMin = Math.max(2, Math.min(60, Math.round(this.config.recoveryOutDurationMin || 2)));
    const hiOut = parseBarrierMagnitude(this.config.recoveryOutHighBarrier, 0.9);
    const loOut = parseBarrierMagnitude(this.config.recoveryOutLowBarrier, 0.9);

    const isOutside = this.config.recoveryStrategy === 'goes_outside';
    const selectedContract: 'EXPIRYRANGE' | 'UPORDOWN' = isOutside ? 'UPORDOWN' : 'EXPIRYRANGE';
    const activeRegime = isOutside
      ? this.assessR25TrendOutsideRegime(hiOut, loOut, durOutMin)
      : this.assessR25RecoveryRegime(minBetween, durBetweenMin);
    this.recoveryGateText = activeRegime.summary;

    if (!activeRegime.ok) {
      if (this.lastGateLogTag !== activeRegime.tag) {
        this.lastGateLogTag = activeRegime.tag;
        this.log(this.recoveryGateText);
      }
      return;
    }

    this.lastGateLogTag = '';
    this.calmStreak = 0;
    this.outsideTrendStreak = 0;

    const durMin = isOutside ? durOutMin : durBetweenMin;
    const hiMag = isOutside ? hiOut : hiBetween;
    const loMag = isOutside ? loOut : loBetween;
    const highOffset = hiMag;
    const lowOffset = -loMag;
    const highStr = `+${hiMag.toFixed(3)}`;
    const lowStr = `-${loMag.toFixed(3)}`;
    const targetPoolAmount = r2(this.lossPool);
    const contractLabel = isOutside ? 'Goes Outside' : 'Ends Between';
    const roundNum = this.recoveryRoundCount + 1;
    const stepUsed = Math.max(1, this.step);

    this.busy = true;
    try {
      let profit = 0;
      let usedStake = 0;
      let expectedPayout = 0;

      if (this.config.mode === 'paper') {
        const paperYield = isOutside ? 0.08 : 0.18;
        usedStake = calcRecoveryStake(targetPoolAmount, paperYield, remainingRisk);
        if (usedStake < 0.35) {
          this.log('Remaining Stop Loss below $0.35 minimum stake. Engine stopped.');
          this.stop('sl');
          return;
        }
        while (r2(usedStake * paperYield) < targetPoolAmount && usedStake + 0.01 <= remainingRisk) {
          usedStake = r2(usedStake + 0.01);
        }
        const paperMaxNet = r2(usedStake * paperYield);
        if (paperMaxNet < targetPoolAmount) {
          const fullNeeded = calcRecoveryStake(targetPoolAmount, paperYield, 1e9);
          this.log(
            `Cap notice: Full 1-shot recovery of $${targetPoolAmount.toFixed(2)} needs $${fullNeeded.toFixed(2)} stake, but Stop Loss ($${slRemaining.toFixed(2)}) caps stake at $${usedStake.toFixed(2)} (+$${paperMaxNet.toFixed(2)} max win).`
          );
        }
        expectedPayout = r2(usedStake * (1 + paperYield));

        const entrySpot = currentSpot;
        const highLevel = Number((entrySpot + highOffset).toFixed(r25Buf.def.pip));
        const lowLevel = Number((entrySpot + lowOffset).toFixed(r25Buf.def.pip));
        const endTime = Date.now() + durMin * 60 * 1000;

        this.activeRecoveryTrade = {
          status: 'OPEN',
          symbol: 'R_25',
          contractType: selectedContract,
          spot: entrySpot,
          entrySpot,
          highLevel,
          lowLevel,
          highStr,
          lowStr,
          stake: usedStake,
          payout: expectedPayout,
          endTime,
          statusText: isOutside ? 'Tracking breakout trend' : 'Inside barrier zone',
        };

        this.log(
          `Recovery #${roundNum} [S${stepUsed} · Pool $${this.lossPool.toFixed(2)}] [PAPER] ${activeRegime.summary} -> R_25 ${contractLabel} ($${usedStake.toFixed(2)}, ${lowStr}/${highStr}, ${durMin}m)`
        );

        let won = false;
        if (isOutside) {
          won = await this.waitOutsideRecoveryEnd(endTime, highLevel, lowLevel);
        } else {
          const exitSpot = await this.waitRecoveryEnd(endTime);
          won = exitSpot < highLevel && exitSpot > lowLevel;
        }
        profit = won ? r2(usedStake * paperYield) : -usedStake;
      } else {
        const symKey = this.isPat ? 'underlying_symbol' : 'symbol';
        const altKey = this.isPat ? 'symbol' : 'underlying_symbol';
        const makePayload = (key: string, amt: number) => ({
          proposal: 1,
          amount: amt,
          basis: 'stake',
          contract_type: selectedContract,
          currency: this.currency,
          duration: durMin,
          duration_unit: 'm',
          barrier: highStr,
          barrier2: lowStr,
          [key]: 'R_25',
        });
        const fetchProposal = async (amt: number) => {
          try {
            return await this.sendRpc(makePayload(symKey, amt));
          } catch (propErr) {
            const pm = (propErr instanceof Error ? propErr.message : String(propErr)).toLowerCase();
            if (
              pm.includes('symbol') ||
              pm.includes('property') ||
              pm.includes('unexpected') ||
              pm.includes('additional') ||
              pm.includes('required')
            ) {
              return await this.sendRpc(makePayload(altKey, amt));
            }
            throw propErr;
          }
        };

        const probeStake = r2(Math.max(0.35, Math.min(5, remainingRisk)));
        let prop = await fetchProposal(probeStake);
        if (!prop?.proposal?.id) throw new Error(`Vol 25 ${contractLabel} (${selectedContract}) proposal unavailable`);

        let qAsk = r2(Number(prop.proposal.ask_price || probeStake));
        let qPay = r2(Number(prop.proposal.payout || 0));
        let qYield = qAsk > 0 ? (qPay - qAsk) / qAsk : 0;
        if (!(qYield > 0.01)) {
          throw new Error(`${selectedContract} payout too low (${(qYield * 100).toFixed(1)}%)`);
        }

        usedStake = calcRecoveryStake(targetPoolAmount, qYield, remainingRisk);
        if (usedStake < 0.35) {
          throw new Error('Remaining Stop Loss / balance below $0.35 minimum stake');
        }

        if (Math.abs(usedStake - qAsk) >= 0.01) {
          prop = await fetchProposal(usedStake);
          if (!prop?.proposal?.id) throw new Error(`Recovery ${selectedContract} proposal unavailable`);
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
          const stepUp = Math.max(
            0.01,
            Math.ceil(Number(((deficit / qYield) * 100).toFixed(6))) / 100
          );
          const fromYield = calcRecoveryStake(targetPoolAmount, qYield, remainingRisk);
          const nextStake = r2(Math.min(remainingRisk, Math.max(fromYield, usedStake + stepUp)));
          if (nextStake <= usedStake) break;
          usedStake = nextStake;
          prop = await fetchProposal(usedStake);
          if (!prop?.proposal?.id) throw new Error(`Refined ${selectedContract} proposal unavailable`);
        }

        const quotedAsk = r2(Number(prop.proposal.ask_price || usedStake));
        expectedPayout = r2(Number(prop.proposal.payout || 0));
        const expectedNet = r2(expectedPayout - quotedAsk);
        const finalYield = quotedAsk > 0 ? expectedNet / quotedAsk : qYield;
        if (quotedAsk > r2(remainingRisk + 0.02)) {
          throw new Error(
            `Quoted stake ($${quotedAsk.toFixed(2)}) exceeds remaining risk ($${remainingRisk.toFixed(2)})`
          );
        }

        if (expectedNet < targetPoolAmount) {
          const fullNeeded = calcRecoveryStake(targetPoolAmount, Math.max(0.015, finalYield), 1e9);
          const capByBalance =
            this.config.mode === 'live' && this.balance > 0 && this.balance < slRemaining;
          const capReason = capByBalance
            ? `Balance ($${this.balance.toFixed(2)})`
            : `Stop Loss ($${slRemaining.toFixed(2)} remaining)`;
          this.log(
            `Cap notice: Full 1-shot recovery of $${targetPoolAmount.toFixed(2)} needs ~$${fullNeeded.toFixed(2)} stake, but ${capReason} caps stake at $${quotedAsk.toFixed(2)} (+$${expectedNet.toFixed(2)} max win, leaving $${r2(targetPoolAmount - expectedNet).toFixed(2)}).`
          );
        }

        const preBuyCheck = isOutside
          ? this.assessR25TrendOutsideRegime(hiOut, loOut, durOutMin, true)
          : this.assessR25RecoveryRegime(minBetween, durBetweenMin, true);
        if (!preBuyCheck.ok) {
          this.recoveryGateText = preBuyCheck.summary;
          throw new Error(`Market shifted before buy (${preBuyCheck.summary})`);
        }

        const pctStr =
          quotedAsk > 0 ? ((expectedNet / quotedAsk) * 100).toFixed(1) : '0.0';
        this.log(
          `Recovery #${roundNum} [S${stepUsed} · Pool $${this.lossPool.toFixed(2)}] ${activeRegime.summary} -> R_25 ${selectedContract} $${quotedAsk.toFixed(2)} (+$${expectedNet.toFixed(2)} / +${pctStr}% · ${lowStr}/${highStr} · ${durMin}m)`
        );

        const preTradeBalance = this.balance;
        const buyRes = await this.sendRpc({ buy: prop.proposal.id, price: quotedAsk });
        if (!buyRes?.buy?.contract_id) {
          throw new Error(`${selectedContract} buy failed`);
        }
        usedStake = r2(Number(buyRes.buy.buy_price || quotedAsk));

        const propSpot = Number(prop.proposal.spot);
        const entrySpot =
          Number.isFinite(propSpot) && propSpot > 0
            ? propSpot
            : r25Buf.prices[r25Buf.prices.length - 1] || currentSpot;
        const detHi = Number(prop.proposal.contract_details?.high_barrier);
        const detLo = Number(prop.proposal.contract_details?.low_barrier);
        const highLevel =
          Number.isFinite(detHi) && detHi > 0
            ? detHi
            : Number((entrySpot + highOffset).toFixed(r25Buf.def.pip));
        const lowLevel =
          Number.isFinite(detLo) && detLo > 0
            ? detLo
            : Number((entrySpot + lowOffset).toFixed(r25Buf.def.pip));
        const endTime = Date.now() + durMin * 60 * 1000;

        this.activeRecoveryTrade = {
          status: 'OPEN',
          symbol: 'R_25',
          contractType: selectedContract,
          spot: r25Buf.prices[r25Buf.prices.length - 1] || entrySpot,
          entrySpot,
          highLevel,
          lowLevel,
          highStr,
          lowStr,
          stake: usedStake,
          payout: expectedPayout,
          endTime,
          statusText: `Opened #${buyRes.buy.contract_id}`,
        };

        const timeoutMs = Math.max(60000, durMin * 60 * 1000 + 45000);
        const settled = await this.waitContractSettlement(buyRes.buy.contract_id, timeoutMs);
        const settledBuy = Number(settled.buy_price);
        if (Number.isFinite(settledBuy) && settledBuy > 0) {
          usedStake = r2(settledBuy);
        }
        const rawProfit = Number(settled.profit);
        const rawSell = Number(settled.sell_price);
        profit = Number.isFinite(rawProfit)
          ? r2(rawProfit)
          : Number.isFinite(rawSell)
          ? r2(rawSell - usedStake)
          : 0;
        const balSnap = await this.sendRpc({ balance: 1 }).catch(() => null);
        const snapBal = Number(balSnap?.balance?.balance);
        if (Number.isFinite(snapBal)) {
          this.balance = r2(snapBal);
        } else {
          this.balance = r2(preTradeBalance + profit);
        }
      }

      this.activeRecoveryTrade = null;
      if (!this.running) return;

      this.recoveryRoundCount = roundNum;
      this.pnl = r2(this.pnl + profit);
      if (this.config.mode === 'paper') {
        this.balance = r2(this.balance + profit);
      }

      const recNowTs = Date.now();
      this.ledger = [
        {
          id: ++this.seqId,
          ts: recNowTs,
          time: new Date(recNowTs).toLocaleTimeString(),
          label: 'Vol 25',
          target: `${contractLabel} (${lowStr}/${highStr} · ${durMin}m)`,
          stake: usedStake,
          profit,
          step: stepUsed,
        },
        ...this.ledger.slice(0, 99),
      ];

      if (profit >= 0) {
        this.lossPool = Math.max(0, r2(this.lossPool - profit));
        this.calmStreak = 0;
        this.outsideTrendStreak = 0;
        if (this.lossPool === 0) {
          this.step = 0;
          this.recoveryGateText = '';
          this.log(
            `Recovery #${roundNum} WIN (+$${profit.toFixed(2)}) -> Loss cleared! Returning to Main Strategy.`
          );
        } else {
          this.log(
            `Recovery #${roundNum} PARTIAL (+$${profit.toFixed(2)}) -> Remaining pool $${this.lossPool.toFixed(2)}`
          );
        }
        this.cooldownUntil = Date.now() + 3000;
      } else {
        this.lossPool = r2(this.lossPool + Math.abs(profit));
        this.step = stepUsed + 1;
        this.calmStreak = 0;
        this.outsideTrendStreak = 0;
        this.cooldownUntil = Date.now() + (isOutside ? 30000 : 45000);
        this.log(
          `Recovery #${roundNum} LOSS (-$${Math.abs(profit).toFixed(2)}) -> Pool $${this.lossPool.toFixed(2)} (S${this.step}) · Cooling ${isOutside ? 30 : 45}s`
        );
      }

      if (this.pnl >= tp) {
        if (this.config.tpCooldownSeconds > 0) {
          this.log(
            `Take Profit reached (+$${this.pnl.toFixed(2)} / $${tp.toFixed(2)}). Waiting ${formatWaitDuration(this.config.tpCooldownSeconds)} before next round.`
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
      this.activeRecoveryTrade = null;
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
    this.activeRecoveryTrade = null;
    this.recoveryGateText = '';
    this.lastGateLogTag = '';
    this.calmStreak = 0;
    this.outsideTrendStreak = 0;
    this.r25HistorySynced = false;
    MARKETS.forEach((m) => {
      this.buffers[m.symbol].prices = [];
      this.buffers[m.symbol].digits = [];
    });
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
      if (
        this.buffers['R_25'].prices.length < 180 &&
        !this.r25HistorySynced &&
        !this.r25SeedPending &&
        now - this.lastR25SeedAttempt >= 4000
      ) {
        void this.ensureR25HistorySeed(true);
      }
      const rows = this.evaluateAll();
      const transportReady =
        this.config.mode === 'paper' || (this.ws && this.ws.readyState === WebSocket.OPEN);
      if (transportReady && !this.busy && now >= this.cooldownUntil) {
        if (this.lossPool > 0) {
          if (this.buffers['R_25'].prices.length > 0) {
            void this.runRecoveryCycle();
          }
        } else {
          this.recoveryGateText = '';
          this.lastGateLogTag = '';
          this.calmStreak = 0;
          this.outsideTrendStreak = 0;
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
    const wantsTpRepeat = reason === 'tp' && this.config.tpCooldownSeconds > 0;
    if ((reason === 'sl' || (reason === 'tp' && !wantsTpRepeat)) && this.config.schedule.enabled) {
      const { dateKey } = getCurrentTimeHHMM(this.config.schedule.timeZone);
      this.completedScheduleWindowKey = `${dateKey}_${this.config.schedule.startTime}_${this.config.schedule.stopTime}`;
    }

    if (wantsTpRepeat) {
      this.tpNextRunAt = Date.now() + this.config.tpCooldownSeconds * 1000;
      this.connText = `TP Wait · ${this.formatCountdown(this.tpNextRunAt - Date.now())}`;
    } else {
      this.tpNextRunAt = null;
      this.connText = 'Stopped';
    }

    this.running = false;
    this.connecting = false;
    this.activeRecoveryTrade = null;
    this.recoveryGateText = '';
    this.lastGateLogTag = '';
    this.calmStreak = 0;
    this.outsideTrendStreak = 0;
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
    this.activeRecoveryTrade = null;
    this.recoveryGateText = '';
    this.lastGateLogTag = '';
    this.calmStreak = 0;
    this.outsideTrendStreak = 0;
    this.avoidSymbol = null;
    this.cooldownUntil = 0;
    this.completedScheduleWindowKey = null;
    if (this.config.mode === 'paper') this.balance = 1000;
    this.ledger = [];
    this.logs = [];
  }
}

const bot = new CloudBotEngine();
const quantBot = new QuantBotEngine({
  dataDir: DATA_DIR,
  encryptSecret,
  decryptSecret,
});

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
      quantRunning: quantBot.running,
      uptimeSec: Math.floor((Date.now() - bootTime) / 1000),
    });
  });

  app.get('/api/bots/summary', requireAuth, (_req, res) => {
    const s = bot.getPublicState();
    const q = quantBot.getPublicState();
    res.json({
      steady: {
        running: s.running,
        tpNextRunAt: s.tpNextRunAt,
        connText: s.connText,
        pnl: s.pnl,
        mode: s.config.mode,
      },
      quant: {
        running: q.running,
        tpNextRunAt: q.tpNextRunAt,
        connText: q.connStatus,
        pnl: q.pnl,
        mode: q.config.mode,
      },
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
      recoveryStrategy: body.recoveryStrategy,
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
      tpCooldownSeconds:
        body.tpCooldownSeconds !== undefined
          ? Number(body.tpCooldownSeconds)
          : undefined,
      tpCooldownMinutes:
        body.tpCooldownMinutes !== undefined
          ? Number(body.tpCooldownMinutes)
          : undefined,
      recoveryDurationMin:
        body.recoveryDurationMin !== undefined
          ? Number(body.recoveryDurationMin)
          : undefined,
      recoveryHighBarrier: body.recoveryHighBarrier,
      recoveryLowBarrier: body.recoveryLowBarrier,
      recoveryOutDurationMin:
        body.recoveryOutDurationMin !== undefined
          ? Number(body.recoveryOutDurationMin)
          : undefined,
      recoveryOutHighBarrier: body.recoveryOutHighBarrier,
      recoveryOutLowBarrier: body.recoveryOutLowBarrier,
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

  app.get('/api/quant/status', requireAuth, (_req, res) => {
    res.json(quantBot.getPublicState());
  });

  app.post('/api/quant/config', requireAuth, (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid JSON body' });
      return;
    }
    const result = quantBot.updateConfig({
      mode: body.mode,
      accountEnv: body.accountEnv,
      authMethod: body.authMethod,
      appId: body.appId,
      demoAccountId: body.demoAccountId,
      realAccountId: body.realAccountId,
      token: body.token,
      clearToken: Boolean(body.clearToken),
      mainStrategy: body.mainStrategy,
      recoveryStrategy: body.recoveryStrategy,
      recoverySplit: body.recoverySplit,
      baseStake: body.baseStake !== undefined ? Number(body.baseStake) : undefined,
      maxRecoveryStake: body.maxRecoveryStake !== undefined ? Number(body.maxRecoveryStake) : undefined,
      takeProfit: body.takeProfit !== undefined ? Number(body.takeProfit) : undefined,
      stopLoss: body.stopLoss !== undefined ? Number(body.stopLoss) : undefined,
      trailingLockPct: body.trailingLockPct !== undefined ? Number(body.trailingLockPct) : undefined,
      tpWaitMin: body.tpWaitMin !== undefined ? Number(body.tpWaitMin) : undefined,
      tpWaitSec: body.tpWaitSec !== undefined ? Number(body.tpWaitSec) : undefined,
      recDurationMin: body.recDurationMin !== undefined ? Number(body.recDurationMin) : undefined,
      recHighOffset: body.recHighOffset !== undefined ? Number(body.recHighOffset) : undefined,
      recLowOffset: body.recLowOffset !== undefined ? Number(body.recLowOffset) : undefined,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Unable to update QuantEdge settings' });
      return;
    }
    res.json(quantBot.getPublicState());
  });

  app.post('/api/quant/start', requireAuth, async (_req, res) => {
    const result = await quantBot.start();
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Unable to start QuantEdge engine' });
      return;
    }
    res.json(quantBot.getPublicState());
  });

  app.post('/api/quant/stop', requireAuth, (_req, res) => {
    quantBot.stop(0);
    res.json(quantBot.getPublicState());
  });

  app.post('/api/quant/reset', requireAuth, (_req, res) => {
    quantBot.reset();
    res.json(quantBot.getPublicState());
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
