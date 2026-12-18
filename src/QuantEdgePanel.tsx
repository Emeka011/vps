import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type QuantTradeMode = 'paper' | 'live';
export type QuantAccountEnv = 'demo' | 'real';
export type QuantAuthMethod = 'pat' | 'token';
export type QuantMainStrategy = 'adaptive_quant' | 'digit_safe_18' | 'calm_range' | 'differs_accu';
export type QuantRecoveryStrategy = 'auto_sniper' | 'ends_between' | 'anti_trend_notouch' | 'digit_safe_09';
export type QuantRecoverySplit = 'two_step' | 'one_shot' | 'micro_1shot' | 'micro_2shot';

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

interface Props {
  apiFetch: (url: string, init?: RequestInit) => Promise<any>;
  onStatusSummary?: (summary: {
    running: boolean;
    tpNextRunAt: number | null;
    connText: string;
    pnl: number;
    mode: QuantTradeMode;
  }) => void;
}

export default function QuantEdgePanel({ apiFetch, onStatusSummary }: Props) {
  const [state, setState] = useState<QuantPublicState | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const [mode, setMode] = useState<QuantTradeMode>('paper');
  const [accountEnv, setAccountEnv] = useState<QuantAccountEnv>('demo');
  const [authMethod, setAuthMethod] = useState<QuantAuthMethod>('pat');
  const [appId, setAppId] = useState('34ZPunMz335VLx0Liy0Jy');
  const [demoAccountId, setDemoAccountId] = useState('');
  const [realAccountId, setRealAccountId] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [mainStrategy, setMainStrategy] = useState<QuantMainStrategy>('adaptive_quant');
  const [recoveryStrategy, setRecoveryStrategy] = useState<QuantRecoveryStrategy>('auto_sniper');
  const [recoverySplit, setRecoverySplit] = useState<QuantRecoverySplit>('micro_1shot');
  const [baseStake, setBaseStake] = useState('0.5');
  const [maxRecoveryStake, setMaxRecoveryStake] = useState('13');
  const [takeProfit, setTakeProfit] = useState('1.5');
  const [stopLoss, setStopLoss] = useState('15');
  const [trailingLockPct, setTrailingLockPct] = useState('75');
  const [tpWaitMin, setTpWaitMin] = useState('2');
  const [tpWaitSec, setTpWaitSec] = useState('0');
  const [recDurationMin, setRecDurationMin] = useState('2');
  const [recHighOffset, setRecHighOffset] = useState('2');
  const [recLowOffset, setRecLowOffset] = useState('2');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hydratedRef = useRef(false);

  const hydrateFromServer = useCallback((s: QuantPublicState) => {
    setMode(s.config.mode);
    setAccountEnv(s.config.accountEnv);
    setAuthMethod(s.config.authMethod);
    setAppId(s.config.appId);
    setDemoAccountId(s.config.demoAccountId);
    setRealAccountId(s.config.realAccountId);
    setMainStrategy(s.config.mainStrategy);
    setRecoveryStrategy(s.config.recoveryStrategy);
    setRecoverySplit(s.config.recoverySplit);
    setBaseStake(String(s.config.baseStake));
    setMaxRecoveryStake(String(s.config.maxRecoveryStake));
    setTakeProfit(String(s.config.takeProfit));
    setStopLoss(String(s.config.stopLoss));
    setTrailingLockPct(String(s.config.trailingLockPct));
    setTpWaitMin(String(s.config.tpWaitMin));
    setTpWaitSec(String(s.config.tpWaitSec));
    setRecDurationMin(String(s.config.recDurationMin));
    setRecHighOffset(String(s.config.recHighOffset));
    setRecLowOffset(String(s.config.recLowOffset));
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const data = (await apiFetch('/api/quant/status')) as QuantPublicState | null;
      if (!data) return;
      setState(data);
      setNowMs(Date.now());
      onStatusSummary?.({
        running: data.running,
        tpNextRunAt: data.tpNextRunAt,
        connText: data.connStatus,
        pnl: data.pnl,
        mode: data.config.mode,
      });
      if (!hydratedRef.current) {
        hydrateFromServer(data);
        hydratedRef.current = true;
      }
    } catch {
      // handled by apiFetch/polling
    }
  }, [apiFetch, hydrateFromServer, onStatusSummary]);

  useEffect(() => {
    void refreshStatus();
    const id = setInterval(() => {
      void refreshStatus();
    }, 750);
    return () => clearInterval(id);
  }, [refreshStatus]);

  const buildPayload = (overrides?: Record<string, unknown>) => ({
    mode,
    accountEnv,
    authMethod,
    appId: appId.trim() || '1089',
    demoAccountId: demoAccountId.trim(),
    realAccountId: realAccountId.trim(),
    ...(tokenInput.trim() ? { token: tokenInput.trim() } : {}),
    mainStrategy,
    recoveryStrategy,
    recoverySplit,
    baseStake: Math.max(0.35, Number(baseStake) || 0.5),
    maxRecoveryStake: Math.max(1, Number(maxRecoveryStake) || 13),
    takeProfit: Math.max(0.5, Number(takeProfit) || 1.5),
    stopLoss: Math.max(1, Number(stopLoss) || 15),
    trailingLockPct: Math.min(90, Math.max(0, trailingLockPct.trim() === '' ? 75 : Number(trailingLockPct) || 0)),
    tpWaitMin: Math.max(0, Math.min(1440, Math.round(tpWaitMin.trim() === '' ? 2 : Number(tpWaitMin) || 0))),
    tpWaitSec: Math.min(59, Math.max(0, Math.round(Number(tpWaitSec) || 0))),
    recDurationMin: Math.max(2, Math.min(60, Math.round(Number(recDurationMin) || 2))),
    recHighOffset: Math.max(0.5, Number(recHighOffset) || 2),
    recLowOffset: Math.max(0.5, Number(recLowOffset) || 2),
    ...(overrides || {}),
  });

  const handleSave = async (overrides?: Record<string, unknown>) => {
    setActionError(null);
    setSaveNotice(null);
    setBusyAction(true);
    try {
      const updated = (await apiFetch('/api/quant/config', {
        method: 'POST',
        body: JSON.stringify(buildPayload(overrides)),
      })) as QuantPublicState | null;
      if (updated) {
        setState(updated);
        hydrateFromServer(updated);
        setTokenInput('');
        setSaveNotice('Saved to cloud');
        setTimeout(() => setSaveNotice(null), 2500);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save QuantEdge settings.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleApplySafeLadderPreset = async () => {
    await handleSave({
      recoveryStrategy: 'auto_sniper',
      recoverySplit: 'micro_1shot',
      baseStake: 0.5,
      maxRecoveryStake: 13,
      takeProfit: 1.5,
      stopLoss: 15,
      trailingLockPct: 75,
      tpWaitMin: 2,
      tpWaitSec: 0,
    });
  };

  const handleToggle = async () => {
    setActionError(null);
    setSaveNotice(null);
    setBusyAction(true);
    try {
      if (state?.running || state?.tpNextRunAt !== null) {
        const stopped = (await apiFetch('/api/quant/stop', { method: 'POST' })) as QuantPublicState | null;
        if (stopped) setState(stopped);
      } else {
        const saved = (await apiFetch('/api/quant/config', {
          method: 'POST',
          body: JSON.stringify(buildPayload()),
        })) as QuantPublicState | null;
        if (saved) {
          hydrateFromServer(saved);
          setTokenInput('');
        }
        const started = (await apiFetch('/api/quant/start', { method: 'POST' })) as QuantPublicState | null;
        if (started) setState(started);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to control QuantEdge.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleReset = async () => {
    setActionError(null);
    setBusyAction(true);
    try {
      const resetState = (await apiFetch('/api/quant/reset', { method: 'POST' })) as QuantPublicState | null;
      if (resetState) setState(resetState);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'QuantEdge reset failed.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyDiagnostics = async () => {
    if (!state) return;
    const snapshot = {
      capturedAt: new Date().toISOString(),
      connStatus: state.connStatus,
      balance: state.balance,
      pnl: state.pnl,
      peakPnl: state.peakPnl,
      lossPool: state.lossPool,
      recoveryStep: state.recoveryStep,
      mainWL: `${state.mainWins}W/${state.mainLosses}L`,
      recWL: `${state.recWins}W/${state.recLosses}L`,
      config: {
        mode: state.config.mode,
        accountEnv: state.config.accountEnv,
        mainStrategy: state.config.mainStrategy,
        recoveryStrategy: state.config.recoveryStrategy,
        recoverySplit: state.config.recoverySplit,
        baseStake: state.config.baseStake,
        maxRecoveryStake: state.config.maxRecoveryStake,
        takeProfit: state.config.takeProfit,
        stopLoss: state.config.stopLoss,
        trailingLockPct: state.config.trailingLockPct,
        tpWaitMin: state.config.tpWaitMin,
        tpWaitSec: state.config.tpWaitSec,
      },
      recentLedger: state.ledger.slice(0, 25),
      recentLogs: state.logs.slice(0, 30),
      metrics: state.metrics,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
      setSaveNotice('Diagnostics copied');
      setTimeout(() => setSaveNotice(null), 2500);
    } catch {
      setActionError('Clipboard unavailable.');
    }
  };

  const running = state?.running ?? false;
  const tpNextRunAt = state?.tpNextRunAt ?? null;
  const connStatus = state?.connStatus ?? 'Ready';
  const pnl = state?.pnl ?? 0;
  const peakPnl = state?.peakPnl ?? 0;
  const balance = state?.balance ?? 1000;
  const currency = state?.currency ?? 'USD';
  const lossPool = state?.lossPool ?? 0;
  const recoveryStep = state?.recoveryStep ?? 0;
  const mainWins = state?.mainWins ?? 0;
  const mainLosses = state?.mainLosses ?? 0;
  const recWins = state?.recWins ?? 0;
  const recLosses = state?.recLosses ?? 0;
  const recMonitorText = state?.recMonitorText ?? '';
  const metrics = state?.metrics ?? [];
  const ledger = state?.ledger ?? [];
  const logs = state?.logs ?? [];
  const hasToken = state?.config.hasToken ?? false;

  const waitRemSec = useMemo(() => {
    if (!tpNextRunAt) return 0;
    return Math.max(0, Math.ceil((tpNextRunAt - nowMs) / 1000));
  }, [tpNextRunAt, nowMs]);

  const tpNumeric = Math.max(0.5, Number(takeProfit) || 1.5);
  const slNumeric = Math.max(1, Number(stopLoss) || 15);
  const lockPctNumeric = Math.min(90, Math.max(0, Number(trailingLockPct) || 0));
  const maxRecNumeric = Math.max(1, Number(maxRecoveryStake) || 13);

  const mt = mainWins + mainLosses;
  const rt = recWins + recLosses;
  const mainWrText = mt ? `${((mainWins / mt) * 100).toFixed(1)}%` : '—';
  const recWrText = rt ? `${((recWins / rt) * 100).toFixed(1)}%` : '—';

  const lockFloor =
    lockPctNumeric > 0 && peakPnl >= tpNumeric * 0.55
      ? Math.round(peakPnl * (lockPctNumeric / 100) * 100) / 100
      : null;

  const inputClass =
    'w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2.5 py-2 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb] focus:border-transparent';

  return (
    <main className="max-w-[1400px] mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-[350px_1fr] gap-5 items-start">
      <aside className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Engine Controls</h2>
          <span className="font-mono-tabular text-xs text-slate-500 dark:text-[#94a3b8] truncate">
            {connStatus}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="qMode" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Trade Mode
            </label>
            <select
              id="qMode"
              disabled={running}
              value={mode}
              onChange={(e) => setMode(e.target.value === 'live' ? 'live' : 'paper')}
              className={inputClass}
            >
              <option value="paper">Paper Dry-Run</option>
              <option value="live">Live Trade</option>
            </select>
          </div>
          <div>
            <label htmlFor="qEnv" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Account Env
            </label>
            <select
              id="qEnv"
              disabled={running}
              value={accountEnv}
              onChange={(e) => setAccountEnv(e.target.value === 'real' ? 'real' : 'demo')}
              className={inputClass}
            >
              <option value="demo">Demo</option>
              <option value="real">Real</option>
            </select>
          </div>
        </div>

        {mode === 'live' && (
          <div className="flex flex-col gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-[#334155] bg-slate-50/70 dark:bg-[#0b1120]/60">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="qAuthMethod" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                  Auth Method
                </label>
                <select
                  id="qAuthMethod"
                  disabled={running}
                  value={authMethod}
                  onChange={(e) => {
                    const next = e.target.value === 'token' ? 'token' : 'pat';
                    setAuthMethod(next);
                    if (next === 'token' && appId.trim() === '34ZPunMz335VLx0Liy0Jy') setAppId('1089');
                    if (next === 'pat' && appId.trim() === '1089') setAppId('34ZPunMz335VLx0Liy0Jy');
                  }}
                  className={inputClass}
                >
                  <option value="pat">PAT (OTP)</option>
                  <option value="token">API Token</option>
                </select>
              </div>
              <div>
                <label htmlFor="qAppId" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                  App ID
                </label>
                <input
                  id="qAppId"
                  type="text"
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            {authMethod === 'pat' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="qDemoId" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                    Demo Account ID
                  </label>
                  <input
                    id="qDemoId"
                    type="text"
                    value={demoAccountId}
                    onChange={(e) => setDemoAccountId(e.target.value)}
                    placeholder="DOT..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="qRealId" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                    Real Account ID
                  </label>
                  <input
                    id="qRealId"
                    type="text"
                    value={realAccountId}
                    onChange={(e) => setRealAccountId(e.target.value)}
                    placeholder="ROT..."
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="qToken" className="text-[11px] font-medium text-slate-600 dark:text-[#94a3b8]">
                  Token (Saved encrypted in cloud)
                </label>
                {hasToken && (
                  <button
                    type="button"
                    onClick={() => void handleSave({ clearToken: true })}
                    className="text-[11px] text-slate-500 hover:text-red-600 dark:text-[#94a3b8] dark:hover:text-[#ef4444] cursor-pointer"
                  >
                    Clear saved
                  </button>
                )}
              </div>
              <input
                id="qToken"
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder={hasToken ? 'Saved in cloud (paste to replace)' : 'Paste Deriv PAT or API Token'}
                className={inputClass}
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="qMainStrat" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
            Main Strategy (Target ~1 Loss / 6+ Wins)
          </label>
          <select
            id="qMainStrat"
            value={mainStrategy}
            onChange={(e) => setMainStrategy(e.target.value as QuantMainStrategy)}
            className={inputClass}
          >
            <option value="adaptive_quant">Adaptive Quant (Range + O1/U8 + Touch)</option>
            <option value="digit_safe_18">Digit Over 1 / Under 8</option>
            <option value="calm_range">Calm Ends Between (EXPIRYRANGE)</option>
            <option value="differs_accu">Differs + Accu (Hardened)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="qRecStrat" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Recovery Sniper
            </label>
            <select
              id="qRecStrat"
              value={recoveryStrategy}
              onChange={(e) => setRecoveryStrategy(e.target.value as QuantRecoveryStrategy)}
              className={inputClass}
            >
              <option value="auto_sniper">Auto Multi-Index</option>
              <option value="ends_between">Ends Between</option>
              <option value="anti_trend_notouch">Anti-Trend No-Touch</option>
              <option value="digit_safe_09">Digit Over 0 / Under 9</option>
            </select>
          </div>
          <div>
            <label htmlFor="qRecSplit" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Recovery Split
            </label>
            <select
              id="qRecSplit"
              value={recoverySplit}
              onChange={(e) => setRecoverySplit(e.target.value as QuantRecoverySplit)}
              className={inputClass}
            >
              <option value="two_step">2-Step Split</option>
              <option value="one_shot">1-Shot Full</option>
              <option value="micro_1shot">$15 Ladder · 1-Shot Clear</option>
              <option value="micro_2shot">$15 Ladder · 2-Shot Safe</option>
            </select>
          </div>
        </div>

        {(recoverySplit === 'micro_1shot' || recoverySplit === 'micro_2shot') && maxRecNumeric < 10 && (
          <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2">
            Raise Max Rec Stake to $12–$14 so Step 2 can clear a double loss in 1 shot (currently capped at ${maxRecNumeric}).
          </div>
        )}

        <button
          type="button"
          disabled={busyAction || running}
          onClick={() => void handleApplySafeLadderPreset()}
          className="w-full rounded-lg py-1.5 px-2.5 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 dark:text-blue-300 dark:bg-blue-950/40 dark:border-blue-800/60 dark:hover:bg-blue-900/50 transition-colors cursor-pointer disabled:opacity-50"
        >
          Apply $15–$20 Safe Ladder ($0.50 Base · $13 Cap)
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="qBaseStake" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Base Stake ($)
            </label>
            <input
              id="qBaseStake"
              type="number"
              step="0.1"
              min="0.35"
              value={baseStake}
              onChange={(e) => setBaseStake(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="qMaxRec" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Max Rec Stake ($)
            </label>
            <input
              id="qMaxRec"
              type="number"
              step="1"
              min="1"
              value={maxRecoveryStake}
              onChange={(e) => setMaxRecoveryStake(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="qTp" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Take Profit ($)
            </label>
            <input
              id="qTp"
              type="number"
              step="0.5"
              min="0.5"
              value={takeProfit}
              onChange={(e) => setTakeProfit(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="qSl" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Stop Loss ($)
            </label>
            <input
              id="qSl"
              type="number"
              step="1"
              min="1"
              value={stopLoss}
              onChange={(e) => setStopLoss(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="qLock" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Profit Lock (%)
            </label>
            <input
              id="qLock"
              type="number"
              step="5"
              min="0"
              max="90"
              value={trailingLockPct}
              onChange={(e) => setTrailingLockPct(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              TP Wait (min / sec)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                aria-label="TP Wait Minutes"
                type="number"
                min="0"
                max="1440"
                value={tpWaitMin}
                onChange={(e) => setTpWaitMin(e.target.value)}
                className={inputClass}
              />
              <input
                aria-label="TP Wait Seconds"
                type="number"
                min="0"
                max="59"
                value={tpWaitSec}
                onChange={(e) => setTpWaitSec(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label htmlFor="qRecDur" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              Rec Dur (m)
            </label>
            <input
              id="qRecDur"
              type="number"
              min="2"
              max="60"
              value={recDurationMin}
              onChange={(e) => setRecDurationMin(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="qR25Hi" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              R_25 (+)
            </label>
            <input
              id="qR25Hi"
              type="number"
              step="0.1"
              min="0.5"
              value={recHighOffset}
              onChange={(e) => setRecHighOffset(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="qR25Lo" className="block text-[11px] font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
              R_25 (-)
            </label>
            <input
              id="qR25Lo"
              type="number"
              step="0.1"
              min="0.5"
              value={recLowOffset}
              onChange={(e) => setRecLowOffset(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {actionError && (
          <div className="text-xs text-red-600 dark:text-[#f87171] bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
            {actionError}
          </div>
        )}
        {saveNotice && (
          <div className="text-xs text-emerald-600 dark:text-[#4ade80] bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
            {saveNotice}
          </div>
        )}

        <button
          type="button"
          disabled={busyAction}
          onClick={() => void handleSave()}
          className="w-full rounded-lg py-2 px-3 text-[13px] font-medium text-slate-800 bg-slate-50 border border-slate-300 hover:bg-slate-100 dark:text-[#f8fafc] dark:bg-[#0b1120] dark:border-[#334155] dark:hover:bg-[#1e293b] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          Save Settings to Cloud
        </button>

        <button
          type="button"
          disabled={busyAction}
          onClick={() => void handleToggle()}
          className={`w-full rounded-lg py-2.5 px-4 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap ${
            running || tpNextRunAt !== null ? 'bg-[#dc2626] hover:bg-[#ef4444]' : 'bg-[#2563eb] hover:bg-[#3b82f6]'
          }`}
        >
          {running ? 'Stop Engine' : tpNextRunAt !== null ? `Cancel Wait (${waitRemSec}s)` : 'Start Engine'}
        </button>

        <button
          type="button"
          disabled={busyAction}
          onClick={() => void handleReset()}
          className="w-full rounded-lg py-2 px-3 text-[13px] font-medium text-slate-700 bg-slate-100 border border-slate-300 hover:bg-slate-200 dark:text-[#f1f5f9] dark:bg-[#1e293b] dark:border-[#334155] dark:hover:bg-[#334155] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          Reset Session Ledger
        </button>

        <button
          type="button"
          disabled={!state}
          onClick={() => void handleCopyDiagnostics()}
          className="w-full rounded-lg py-1.5 px-3 text-[11px] font-medium text-slate-600 bg-transparent border border-slate-200 hover:bg-slate-50 dark:text-[#94a3b8] dark:border-[#1e293b] dark:hover:bg-[#1e293b]/60 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          Copy Session Diagnostics
        </button>
      </aside>

      <section className="flex flex-col gap-4 min-w-0">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] px-4 py-3.5">
            <div className="text-xs text-slate-500 dark:text-[#94a3b8]">Session P/L</div>
            <div
              className={`text-xl font-bold font-mono-tabular mt-1 ${
                pnl >= 0 ? 'text-emerald-600 dark:text-[#4ade80]' : 'text-red-600 dark:text-[#f87171]'
              }`}
            >
              {pnl >= 0 ? '+$' : '-$'}
              {Math.abs(pnl).toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#94a3b8] font-mono-tabular mt-1">
              TP +${tpNumeric} · SL -${slNumeric}
            </div>
          </div>

          <div className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] px-4 py-3.5">
            <div className="text-xs text-slate-500 dark:text-[#94a3b8]">Balance</div>
            <div className="text-xl font-bold font-mono-tabular mt-1">
              {currency === 'USD' ? '$' : `${currency} `}
              {balance.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#94a3b8] font-mono-tabular mt-1">
              {lockFloor !== null ? `Lock Floor +$${lockFloor.toFixed(2)}` : 'Trailing Lock Ready'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] px-4 py-3.5">
            <div className="text-xs text-slate-500 dark:text-[#94a3b8]">Main / Sniper Win Rate</div>
            <div className="text-xl font-bold font-mono-tabular mt-1 truncate">
              {mainWrText} · {recWrText}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#94a3b8] font-mono-tabular mt-1">
              {mainWins}W/{mainLosses}L · {recWins}W/{recLosses}L
            </div>
          </div>

          <div className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] px-4 py-3.5">
            <div className="text-xs text-slate-500 dark:text-[#94a3b8]">Recovery Pool</div>
            <div
              className={`text-xl font-bold font-mono-tabular mt-1 truncate ${
                lossPool > 0 ? 'text-amber-600 dark:text-[#fbbf24]' : ''
              }`}
            >
              {lossPool > 0 ? `$${lossPool.toFixed(2)} (S${recoveryStep})` : 'Clear'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#94a3b8] font-mono-tabular mt-1">
              {recoverySplit === 'two_step'
                ? '2-Step Split'
                : recoverySplit === 'micro_1shot'
                ? '$15 1-Shot'
                : recoverySplit === 'micro_2shot'
                ? '$15 2-Shot'
                : '1-Shot Full'}{' '}
              · Cap ${maxRecNumeric}
            </div>
          </div>
        </div>

        {lossPool > 0 && (
          <div className="bg-white border border-amber-400 dark:bg-[#111827] dark:border-amber-500/50 rounded-[10px] p-4 sm:p-5">
            <div className="text-sm font-semibold text-amber-600 dark:text-[#fbbf24] mb-2">
              Sniper Recovery Monitor
            </div>
            <div className="font-mono-tabular text-xs text-slate-700 dark:text-[#f1f5f9]">
              {recMonitorText || `Scanning all 10 indices for >=94% sniper gate (Pool $${lossPool.toFixed(2)})...`}
            </div>
          </div>
        )}

        <div id="quant-markets" className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] p-4 sm:p-5">
          <div className="text-sm font-semibold mb-2.5">Multi-Index Quantitative Matrix (10 Volatility Indices)</div>
          <div className="overflow-x-auto smooth-scroll">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1e293b]">
                  <th className="text-left py-2 px-2 text-slate-500 dark:text-[#94a3b8] font-medium">Index</th>
                  <th className="text-right py-2 px-2 text-slate-500 dark:text-[#94a3b8] font-medium">Spot</th>
                  <th className="text-right py-2 px-2 text-slate-500 dark:text-[#94a3b8] font-medium">Hurst / VR20</th>
                  <th className="text-right py-2 px-2 text-slate-500 dark:text-[#94a3b8] font-medium">ER15 / Z</th>
                  <th className="text-right py-2 px-2 text-slate-500 dark:text-[#94a3b8] font-medium">P95 Range</th>
                  <th className="text-left py-2 px-2 text-slate-500 dark:text-[#94a3b8] font-medium">Regime</th>
                  <th className="text-left py-2 px-2 text-slate-500 dark:text-[#94a3b8] font-medium">Signal</th>
                </tr>
              </thead>
              <tbody>
                {metrics.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-3 px-2 text-slate-500 dark:text-[#94a3b8]">
                      Start QuantEdge engine to stream all 10 Volatility Indices.
                    </td>
                  </tr>
                ) : (
                  metrics.map((m) => (
                    <tr
                      key={m.symbol}
                      className="border-b border-slate-200/70 dark:border-[#1e293b]/60 hover:bg-slate-50 dark:hover:bg-[#1e293b]/30"
                    >
                      <td className="py-2 px-2 whitespace-nowrap">{m.label}</td>
                      <td className="py-2 px-2 text-right font-mono-tabular">
                        {m.price ? m.price.toFixed(m.pip) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-slate-500 dark:text-[#94a3b8]">
                        {m.hurst} / {m.vr20}
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular text-slate-500 dark:text-[#94a3b8]">
                        {m.er15} / {m.zScore}σ
                      </td>
                      <td className="py-2 px-2 text-right font-mono-tabular">
                        {m.count >= 120 ? `${m.p95}%` : `${m.count}t`}
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap">{m.regime}</td>
                      <td className="py-2 px-2 font-mono-tabular whitespace-nowrap">{m.signalText}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div id="quant-ledger" className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] p-4 sm:p-5">
            <div className="text-sm font-semibold mb-2.5">Execution Ledger</div>
            <div className="max-h-[260px] overflow-y-auto overflow-x-auto smooth-scroll">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1e293b]">
                    <th className="text-left py-2 px-1.5 text-slate-500 dark:text-[#94a3b8] font-medium">Time</th>
                    <th className="text-left py-2 px-1.5 text-slate-500 dark:text-[#94a3b8] font-medium">Index</th>
                    <th className="text-left py-2 px-1.5 text-slate-500 dark:text-[#94a3b8] font-medium">Contract</th>
                    <th className="text-right py-2 px-1.5 text-slate-500 dark:text-[#94a3b8] font-medium">Stake</th>
                    <th className="text-right py-2 px-1.5 text-slate-500 dark:text-[#94a3b8] font-medium">P/L</th>
                    <th className="text-left py-2 px-1.5 text-slate-500 dark:text-[#94a3b8] font-medium">Phase</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-3 px-1.5 text-slate-500 dark:text-[#94a3b8]">
                        No trades executed yet.
                      </td>
                    </tr>
                  ) : (
                    ledger.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b border-slate-200/70 dark:border-[#1e293b]/60 hover:bg-slate-50 dark:hover:bg-[#1e293b]/30"
                      >
                        <td className="py-2 px-1.5 font-mono-tabular text-slate-500 dark:text-[#94a3b8] whitespace-nowrap">
                          {new Date(row.ts).toLocaleTimeString()}
                        </td>
                        <td className="py-2 px-1.5 whitespace-nowrap">{row.symLabel}</td>
                        <td className="py-2 px-1.5 font-mono-tabular whitespace-nowrap">{row.contract}</td>
                        <td className="py-2 px-1.5 text-right font-mono-tabular">${row.stake.toFixed(2)}</td>
                        <td
                          className={`py-2 px-1.5 text-right font-mono-tabular font-semibold whitespace-nowrap ${
                            row.profit >= 0 ? 'text-emerald-600 dark:text-[#4ade80]' : 'text-red-600 dark:text-[#f87171]'
                          }`}
                        >
                          {row.profit >= 0 ? '+$' : '-$'}
                          {Math.abs(row.profit).toFixed(2)}
                        </td>
                        <td className="py-2 px-1.5 font-mono-tabular text-slate-500 dark:text-[#94a3b8] whitespace-nowrap">
                          {row.phase}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div id="quant-activity" className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] p-4 sm:p-5">
            <div className="text-sm font-semibold mb-2.5">Activity Log</div>
            <div className="max-h-[260px] overflow-y-auto smooth-scroll font-mono-tabular text-[11px] text-slate-600 dark:text-[#94a3b8]">
              {logs.length === 0 ? (
                <div className="py-1.5">Ready.</div>
              ) : (
                logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="py-1.5 border-b border-slate-200/70 dark:border-[#1e293b]/50 last:border-b-0"
                  >
                    {new Date(entry.ts).toLocaleTimeString()} · {entry.msg}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
