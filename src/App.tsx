import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Download, Lock, LogOut, Moon, Sun } from 'lucide-react';
import { STANDALONE_BOT_HTML } from './standaloneBot';
import QuantEdgePanel from './QuantEdgePanel';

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
type ThemeMode = 'dark' | 'light';
type ContractKind = 'ACCU' | 'DIGITDIFF' | null;
type ActiveBotView = 'chooser' | 'steady' | 'quant';

interface BotSummaryItem {
  running: boolean;
  tpNextRunAt: number | null;
  connText: string;
  pnl: number;
  mode: TradeMode;
}

interface BotsSummary {
  steady: BotSummaryItem;
  quant: BotSummaryItem;
}

interface ScheduleConfig {
  enabled: boolean;
  startTime: string;
  stopTime: string;
  timeZone: string;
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

interface PublicBotState {
  running: boolean;
  tpNextRunAt: number | null;
  connText: string;
  pnl: number;
  balance: number;
  currency: string;
  lossPool: number;
  step: number;
  activeRecoveryTrade: ActiveRecoveryTrade | null;
  recoveryGateText: string;
  marketRows: MarketRow[];
  ledger: LedgerEntry[];
  logs: Array<{ id: number; ts?: number; msg?: string; text: string }>;
  config: {
    mode: TradeMode;
    accountEnv: AccountEnv;
    authMethod: AuthMethod;
    mainStrategy: MainStrategy;
    recoveryStrategy: RecoveryStrategy;
    demoAccountId: string;
    realAccountId: string;
    appId: string;
    hasToken: boolean;
    hasDemoToken: boolean;
    hasRealToken: boolean;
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
  };
}

interface AuthState {
  loading: boolean;
  configured: boolean;
  needsSetup: boolean;
  authenticated: boolean;
}

const COMMON_TIMEZONES = [
  'UTC',
  'Africa/Lagos',
  'Africa/Accra',
  'Africa/Nairobi',
  'Africa/Johannesburg',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'Asia/Dubai',
  'Asia/Singapore',
];

function formatBarrierStr(val: string, sign: '+' | '-', fallback: number): string {
  const num = parseFloat(String(val).replace(/[^\d.-]/g, ''));
  const mag = Number.isFinite(num) && Math.abs(num) > 0 ? Math.abs(num) : fallback;
  return `${sign}${mag.toFixed(3)}`;
}

export default function App() {
  const browserTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }, []);

  const tzOptions = useMemo(() => {
    const list = [browserTz, ...COMMON_TIMEZONES];
    return Array.from(new Set(list));
  }, [browserTz]);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('steadyedge_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem('steadyedge_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Memory-only admin Bearer token (never persisted in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authState, setAuthState] = useState<AuthState>({
    loading: true,
    configured: false,
    needsSetup: false,
    authenticated: false,
  });

  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [serverState, setServerState] = useState<PublicBotState | null>(null);
  const [activeBot, setActiveBot] = useState<ActiveBotView>('chooser');
  const [botsSummary, setBotsSummary] = useState<BotsSummary | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Editable form state synced from server on first load / save
  const [mode, setMode] = useState<TradeMode>('paper');
  const [accountEnv, setAccountEnv] = useState<AccountEnv>('demo');
  const [authMethod, setAuthMethod] = useState<AuthMethod>('pat');
  const [mainStrategy, setMainStrategy] = useState<MainStrategy>('differ_accu');
  const [recoveryStrategy, setRecoveryStrategy] = useState<RecoveryStrategy>('ends_between');
  const [demoAccountId, setDemoAccountId] = useState('');
  const [realAccountId, setRealAccountId] = useState('');
  const [appId, setAppId] = useState('34ZPunMz335VLx0Liy0Jy');
  const [patInput, setPatInput] = useState('');
  const [demoTokenInput, setDemoTokenInput] = useState('');
  const [realTokenInput, setRealTokenInput] = useState('');
  const [stakeInput, setStakeInput] = useState('1');
  const [tpInput, setTpInput] = useState('10');
  const [slInput, setSlInput] = useState('15');
  const [tpWaitMinInput, setTpWaitMinInput] = useState('38');
  const [tpWaitSecInput, setTpWaitSecInput] = useState('0');
  const [recDurationInput, setRecDurationInput] = useState('2');
  const [recHighBarrierInput, setRecHighBarrierInput] = useState('+2.000');
  const [recLowBarrierInput, setRecLowBarrierInput] = useState('-2.000');
  const [recOutDurationInput, setRecOutDurationInput] = useState('2');
  const [recOutHighBarrierInput, setRecOutHighBarrierInput] = useState('+0.900');
  const [recOutLowBarrierInput, setRecOutLowBarrierInput] = useState('-0.900');
  const [schedEnabled, setSchedEnabled] = useState(false);
  const [schedStart, setSchedStart] = useState('08:00');
  const [schedStop, setSchedStop] = useState('22:00');
  const [schedTz, setSchedTz] = useState(browserTz);

  const formHydratedRef = useRef(false);

  const hydrateFormFromServer = useCallback(
    (st: PublicBotState) => {
      const c = st.config;
      setMode(c.mode);
      setAccountEnv(c.accountEnv);
      setAuthMethod(c.authMethod);
      setMainStrategy(c.mainStrategy === 'differ_only' ? 'differ_only' : 'differ_accu');
      setRecoveryStrategy(c.recoveryStrategy === 'goes_outside' ? 'goes_outside' : 'ends_between');
      setDemoAccountId(c.demoAccountId || '');
      setRealAccountId(c.realAccountId || '');
      setAppId(c.appId || (c.authMethod === 'pat' ? '34ZPunMz335VLx0Liy0Jy' : '1089'));
      setStakeInput(String(c.stake));
      setTpInput(String(c.tp));
      setSlInput(String(c.sl));
      const totalWaitSec = Math.max(0, Math.round(c.tpCooldownSeconds ?? 2280));
      setTpWaitMinInput(String(Math.floor(totalWaitSec / 60)));
      setTpWaitSecInput(String(totalWaitSec % 60));
      setRecDurationInput(String(c.recoveryDurationMin ?? 2));
      setRecHighBarrierInput(`+${Number(c.recoveryHighBarrier || 2.0).toFixed(3)}`);
      setRecLowBarrierInput(`-${Number(c.recoveryLowBarrier || 2.0).toFixed(3)}`);
      setRecOutDurationInput(String(c.recoveryOutDurationMin ?? 2));
      setRecOutHighBarrierInput(`+${Number(c.recoveryOutHighBarrier || 0.9).toFixed(3)}`);
      setRecOutLowBarrierInput(`-${Number(c.recoveryOutLowBarrier || 0.9).toFixed(3)}`);
      setSchedEnabled(Boolean(c.schedule.enabled));
      setSchedStart(c.schedule.startTime || '08:00');
      setSchedStop(c.schedule.stopTime || '22:00');
      setSchedTz(c.schedule.timeZone || browserTz);
    },
    [browserTz]
  );

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/state')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setAuthState({
          loading: false,
          configured: Boolean(data.configured),
          needsSetup: Boolean(data.needsSetup),
          authenticated: Boolean(data.authenticated),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setAuthState((prev) => ({ ...prev, loading: false }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const apiFetch = useCallback(
    async (url: string, init?: RequestInit): Promise<any> => {
      if (!authToken) return null;
      const res = await fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          ...(init?.headers || {}),
        },
      });
      if (res.status === 401) {
        setAuthToken(null);
        setActiveBot('chooser');
        formHydratedRef.current = false;
        setAuthState((prev) => ({ ...prev, authenticated: false }));
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    },
    [authToken]
  );

  const pollStatus = useCallback(async () => {
    try {
      const data = (await apiFetch('/api/status')) as PublicBotState | null;
      if (!data) return;
      setServerState(data);
      setBotsSummary((prev) => ({
        steady: {
          running: data.running,
          tpNextRunAt: data.tpNextRunAt,
          connText: data.connText,
          pnl: data.pnl,
          mode: data.config.mode,
        },
        quant: prev?.quant ?? {
          running: false,
          tpNextRunAt: null,
          connText: 'Ready',
          pnl: 0,
          mode: 'paper',
        },
      }));
      if (!formHydratedRef.current) {
        formHydratedRef.current = true;
        hydrateFormFromServer(data);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to reach cloud server.');
    }
  }, [apiFetch, hydrateFormFromServer]);

  const pollSummary = useCallback(async () => {
    try {
      const data = (await apiFetch('/api/bots/summary')) as BotsSummary | null;
      if (data) setBotsSummary(data);
    } catch {
      // ignore background summary error
    }
  }, [apiFetch]);

  useEffect(() => {
    if (!authToken || !authState.authenticated) return;
    void pollSummary();
    if (activeBot === 'steady') {
      void pollStatus();
      const timer = setInterval(() => {
        void pollStatus();
      }, 1000);
      return () => clearInterval(timer);
    }
    const timer = setInterval(() => {
      void pollSummary();
    }, 1500);
    return () => clearInterval(timer);
  }, [authToken, authState.authenticated, activeBot, pollStatus, pollSummary]);

  const handleQuantStatusSummary = useCallback(
    (summary: {
      running: boolean;
      tpNextRunAt: number | null;
      connText: string;
      pnl: number;
      mode: TradeMode;
    }) => {
      setBotsSummary((prev) => ({
        steady: prev?.steady ?? {
          running: serverState?.running ?? false,
          tpNextRunAt: serverState?.tpNextRunAt ?? null,
          connText: serverState?.connText ?? 'Ready',
          pnl: serverState?.pnl ?? 0,
          mode: serverState?.config.mode ?? 'paper',
        },
        quant: summary,
      }));
    },
    [serverState]
  );

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const pwd = passwordInput.trim();
    if (!pwd) {
      setAuthError('Enter an admin password.');
      return;
    }
    if (authState.needsSetup) {
      if (pwd.length < 6) {
        setAuthError('Admin password must be at least 6 characters.');
        return;
      }
      if (pwd !== confirmPasswordInput.trim()) {
        setAuthError('Passwords do not match.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = authState.needsSetup ? '/api/auth/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Authentication failed.');
      }
      setPasswordInput('');
      setConfirmPasswordInput('');
      formHydratedRef.current = false;
      setAuthToken(data.token);
      setAuthState({
        loading: false,
        configured: true,
        needsSetup: false,
        authenticated: true,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken(null);
    setServerState(null);
    setBotsSummary(null);
    setActiveBot('chooser');
    formHydratedRef.current = false;
    setAuthState((prev) => ({ ...prev, authenticated: false }));
  };

  const buildConfigPayload = (overrides?: Partial<Record<string, unknown>>) => {
    const waitMins = Math.max(0, Math.min(1440, Math.round(Number(tpWaitMinInput) || 0)));
    const waitSecs = Math.max(0, Math.min(59, Math.round(Number(tpWaitSecInput) || 0)));
    const tpCooldownSeconds = Math.min(86400, waitMins * 60 + waitSecs);
    return {
      mode,
      accountEnv,
      authMethod,
      mainStrategy,
      recoveryStrategy,
      demoAccountId: demoAccountId.trim(),
      realAccountId: realAccountId.trim(),
      appId: appId.trim() || (authMethod === 'pat' ? '34ZPunMz335VLx0Liy0Jy' : '1089'),
      token: patInput.trim() || undefined,
      demoToken: demoTokenInput.trim() || undefined,
      realToken: realTokenInput.trim() || undefined,
      stake: Math.max(0.35, parseFloat(stakeInput) || 1),
      tp: Math.max(0.01, parseFloat(tpInput) || 10),
      sl: Math.max(0.35, parseFloat(slInput) || 15),
      tpCooldownSeconds,
      recoveryDurationMin: Math.max(
        2,
        Math.min(60, Math.round(Number(recDurationInput) || 2))
      ),
      recoveryHighBarrier: formatBarrierStr(recHighBarrierInput, '+', 2.0),
      recoveryLowBarrier: formatBarrierStr(recLowBarrierInput, '-', 2.0),
      recoveryOutDurationMin: Math.max(
        2,
        Math.min(60, Math.round(Number(recOutDurationInput) || 2))
      ),
      recoveryOutHighBarrier: formatBarrierStr(recOutHighBarrierInput, '+', 0.9),
      recoveryOutLowBarrier: formatBarrierStr(recOutLowBarrierInput, '-', 0.9),
      schedule: {
        enabled: schedEnabled,
        startTime: schedStart,
        stopTime: schedStop,
        timeZone: schedTz,
      },
      ...(overrides || {}),
    };
  };

  const handleSaveConfig = async (overrides?: Partial<Record<string, unknown>>) => {
    setActionError(null);
    setSaveNotice(null);
    setBusyAction(true);
    try {
      const updated = await apiFetch('/api/config', {
        method: 'POST',
        body: JSON.stringify(buildConfigPayload(overrides)),
      });
      if (updated) {
        setServerState(updated);
        hydrateFormFromServer(updated);
        setPatInput('');
        setDemoTokenInput('');
        setRealTokenInput('');
        setSaveNotice('Saved to cloud');
        setTimeout(() => setSaveNotice(null), 2500);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSwitchAccountEnv = async (nextEnv: AccountEnv) => {
    setAccountEnv(nextEnv);
    if (serverState?.running) return;
    await handleSaveConfig({ accountEnv: nextEnv });
  };

  const handleSwitchMainStrategy = async (nextStrategy: MainStrategy) => {
    setMainStrategy(nextStrategy);
    await handleSaveConfig({ mainStrategy: nextStrategy });
  };

  const handleSwitchRecoveryStrategy = async (nextRec: RecoveryStrategy) => {
    setRecoveryStrategy(nextRec);
    await handleSaveConfig({ recoveryStrategy: nextRec });
  };

  const handleToggleEngine = async () => {
    setActionError(null);
    setSaveNotice(null);
    setBusyAction(true);
    try {
      if (serverState?.running) {
        const stopped = await apiFetch('/api/stop', { method: 'POST' });
        if (stopped) setServerState(stopped);
      } else {
        const saved = await apiFetch('/api/config', {
          method: 'POST',
          body: JSON.stringify(buildConfigPayload()),
        });
        if (saved) {
          hydrateFormFromServer(saved);
          setPatInput('');
          setDemoTokenInput('');
          setRealTokenInput('');
        }
        const started = await apiFetch('/api/start', { method: 'POST' });
        if (started) setServerState(started);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to control engine.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleReset = async () => {
    setActionError(null);
    setBusyAction(true);
    try {
      const resetState = await apiFetch('/api/reset', { method: 'POST' });
      if (resetState) setServerState(resetState);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleExportHtml = () => {
    const blob = new Blob([STANDALONE_BOT_HTML], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SteadyEdge_Deriv_Regime_Bot.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCancelWait = async () => {
    setActionError(null);
    setBusyAction(true);
    try {
      const stopped = await apiFetch('/api/stop', { method: 'POST' });
      if (stopped) setServerState(stopped);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to cancel TP wait.');
    } finally {
      setBusyAction(false);
    }
  };

  const running = serverState?.running ?? false;
  const tpNextRunAt = serverState?.tpNextRunAt ?? null;
  const connText = serverState?.connText ?? 'Connecting...';
  const pnl = serverState?.pnl ?? 0;
  const balance = serverState?.balance ?? 1000;
  const lossPool = serverState?.lossPool ?? 0;
  const step = serverState?.step ?? 0;
  const activeRecoveryTrade = serverState?.activeRecoveryTrade ?? null;
  const recoveryGateText = serverState?.recoveryGateText ?? '';
  const marketRows = serverState?.marketRows ?? [];
  const ledger = serverState?.ledger ?? [];
  const logs = serverState?.logs ?? [];
  const hasToken = serverState?.config.hasToken ?? false;
  const hasDemoToken = serverState?.config.hasDemoToken ?? false;
  const hasRealToken = serverState?.config.hasRealToken ?? false;

  const baseStakeNumeric = Math.max(0.35, parseFloat(stakeInput) || 1);
  const tpNumeric = Math.max(0.01, parseFloat(tpInput) || 10);
  const slNumeric = Math.max(0.35, parseFloat(slInput) || 15);

  const recoveryCountdownText = useMemo(() => {
    if (!activeRecoveryTrade) return '';
    const remSec = Math.max(0, Math.ceil((activeRecoveryTrade.endTime - Date.now()) / 1000));
    return `${Math.floor(remSec / 60)}m ${String(remSec % 60).padStart(2, '0')}s left`;
  }, [activeRecoveryTrade, serverState]);

  const inputClass =
    'w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2.5 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent';

  if (authState.loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b1120] dark:text-[#f8fafc] flex items-center justify-center p-6">
        <div className="text-sm text-slate-500 dark:text-[#94a3b8]">Loading SteadyEdge Cloud...</div>
      </div>
    );
  }

  if (!authState.authenticated || !authToken) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b1120] dark:text-[#f8fafc] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] p-6">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#2563eb]" aria-hidden="true" />
              <h1 className="text-lg font-semibold tracking-tight">
                {authState.needsSetup ? 'Set Cloud Admin Password' : 'SteadyEdge Cloud Sign In'}
              </h1>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:border-[#334155] dark:bg-[#0b1120] dark:hover:bg-[#1e293b] dark:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  Light
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  Dark
                </>
              )}
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#94a3b8] mb-5 leading-relaxed">
            {authState.needsSetup
              ? 'Create a private admin password to protect your 24/7 Deriv bot controls. You can also set BOT_ADMIN_PASSWORD in Render Environment Variables.'
              : 'Enter your admin password to view live positions, switch Demo/Real accounts, or update TP/SL and schedules.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="adminPwd" className="block text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1.5">
                Admin Password
              </label>
              <input
                id="adminPwd"
                type="password"
                autoComplete={authState.needsSetup ? 'new-password' : 'current-password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={authState.needsSetup ? 'Minimum 6 characters' : 'Enter password'}
                className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
              />
            </div>

            {authState.needsSetup && (
              <div>
                <label htmlFor="adminPwdConfirm" className="block text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="adminPwdConfirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                />
              </div>
            )}

            {authError && (
              <div className="text-xs text-red-600 dark:text-[#ef4444] bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-lg py-2.5 px-4 text-sm font-semibold text-white bg-[#2563eb] hover:bg-[#3b82f6] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {authSubmitting
                ? 'Please wait...'
                : authState.needsSetup
                ? 'Create Password & Open Bot'
                : 'Sign In'}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-[#1e293b] flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-[#94a3b8]">Need offline HTML copy?</span>
            <button
              type="button"
              onClick={handleExportHtml}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800 dark:border-[#334155] dark:bg-[#0b1120] dark:hover:bg-[#1e293b] dark:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export HTML
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSelectBot = (botKey: 'steady' | 'quant') => {
    setActiveBot(botKey);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      window.scrollTo(0, 0);
    }
  };

  if (activeBot === 'chooser') {
    const sSum = botsSummary?.steady;
    const qSum = botsSummary?.quant;
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b1120] dark:text-[#f8fafc] flex flex-col">
        <header className="h-14 border-b border-slate-200 bg-white dark:border-[#1e293b] dark:bg-[#111827] px-4 sm:px-6 flex items-center justify-between gap-4">
          <span className="font-semibold text-base tracking-tight whitespace-nowrap shrink-0">
            Trading Cloud
          </span>
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:border-[#334155] dark:bg-[#0b1120] dark:hover:bg-[#1e293b] dark:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  Light
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  Dark
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-600 hover:text-slate-900 dark:border-[#334155] dark:bg-[#0b1120] dark:hover:bg-[#1e293b] dark:text-[#94a3b8] dark:hover:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-2xl">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-center mb-2">
              Select Bot Workspace
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-[#94a3b8] text-center mb-6">
              Open SteadyEdge or QuantEdge. Both run independently 24/7 on your cloud server.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleSelectBot('steady')}
                className="text-left bg-white border border-slate-200 hover:border-[#2563eb] dark:bg-[#111827] dark:border-[#1e293b] dark:hover:border-[#3b82f6] rounded-xl p-5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563eb]"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-lg font-semibold tracking-tight">SteadyEdge</span>
                  <span
                    className={`text-xs font-mono-tabular font-medium ${
                      sSum?.running
                        ? 'text-emerald-600 dark:text-[#22c55e]'
                        : 'text-slate-500 dark:text-[#94a3b8]'
                    }`}
                  >
                    {sSum ? (sSum.running ? 'Running' : sSum.tpNextRunAt ? 'TP Wait' : 'Stopped') : 'Ready'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-[#94a3b8] mb-4">
                  Differs / Accumulator main engine with Vol 25 1-shot recovery
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-[#1e293b] text-xs font-mono-tabular">
                  <span className="text-slate-500 dark:text-[#94a3b8]">
                    {sSum?.mode === 'live' ? 'Live' : 'Paper'} · {sSum?.connText || 'Ready'}
                  </span>
                  <span
                    className={
                      (sSum?.pnl ?? 0) >= 0
                        ? 'text-emerald-600 dark:text-[#22c55e] font-semibold'
                        : 'text-red-600 dark:text-[#ef4444] font-semibold'
                    }
                  >
                    {(sSum?.pnl ?? 0) >= 0 ? '+$' : '-$'}
                    {Math.abs(sSum?.pnl ?? 0).toFixed(2)}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectBot('quant')}
                className="text-left bg-white border border-slate-200 hover:border-[#2563eb] dark:bg-[#111827] dark:border-[#1e293b] dark:hover:border-[#3b82f6] rounded-xl p-5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563eb]"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-lg font-semibold tracking-tight">QuantEdge</span>
                  <span
                    className={`text-xs font-mono-tabular font-medium ${
                      qSum?.running
                        ? 'text-emerald-600 dark:text-[#22c55e]'
                        : 'text-slate-500 dark:text-[#94a3b8]'
                    }`}
                  >
                    {qSum ? (qSum.running ? 'Running' : qSum.tpNextRunAt ? 'TP Wait' : 'Stopped') : 'Ready'}
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-[#94a3b8] mb-4">
                  10-Index multi-regime quantitative matrix &amp; sniper recovery
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-[#1e293b] text-xs font-mono-tabular">
                  <span className="text-slate-500 dark:text-[#94a3b8]">
                    {qSum?.mode === 'live' ? 'Live' : 'Paper'} · {qSum?.connText || 'Ready'}
                  </span>
                  <span
                    className={
                      (qSum?.pnl ?? 0) >= 0
                        ? 'text-emerald-600 dark:text-[#22c55e] font-semibold'
                        : 'text-red-600 dark:text-[#ef4444] font-semibold'
                    }
                  >
                    {(qSum?.pnl ?? 0) >= 0 ? '+$' : '-$'}
                    {Math.abs(qSum?.pnl ?? 0).toFixed(2)}
                  </span>
                </div>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0b1120] dark:text-[#f8fafc]">
      <header className="h-14 border-b border-slate-200 bg-white dark:border-[#1e293b] dark:bg-[#111827] px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-6">
        <span className="font-semibold text-base tracking-tight whitespace-nowrap shrink-0">
          {activeBot === 'quant' ? 'QuantEdge' : 'SteadyEdge'}
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 dark:text-[#94a3b8]">
          <a
            href={activeBot === 'quant' ? '#quant-markets' : '#markets'}
            className="hover:text-slate-900 dark:hover:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0"
          >
            Signals
          </a>
          <a
            href={activeBot === 'quant' ? '#quant-ledger' : '#ledger'}
            className="hover:text-slate-900 dark:hover:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0"
          >
            Ledger
          </a>
          <a
            href={activeBot === 'quant' ? '#quant-activity' : '#activity'}
            className="hover:text-slate-900 dark:hover:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0"
          >
            Activity
          </a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <span className="hidden sm:inline font-mono-tabular text-xs text-slate-500 dark:text-[#94a3b8] whitespace-nowrap shrink-0">
            {activeBot === 'quant' ? (botsSummary?.quant.connText ?? 'Ready') : connText}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 dark:border-[#334155] dark:bg-[#0b1120] dark:hover:bg-[#1e293b] dark:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563eb]"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                Light
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                Dark
              </>
            )}
          </button>
          {activeBot === 'steady' && (
            <button
              type="button"
              onClick={handleExportHtml}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800 dark:border-[#334155] dark:bg-[#0b1120] dark:hover:bg-[#1e293b] dark:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563eb]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Export HTML</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Sign out"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-600 hover:text-slate-900 dark:border-[#334155] dark:bg-[#0b1120] dark:hover:bg-[#1e293b] dark:text-[#94a3b8] dark:hover:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <div className="border-b border-slate-200 bg-white/80 dark:border-[#1e293b] dark:bg-[#111827]/70 px-4 sm:px-6 py-2.5">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-3">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 border border-slate-200 dark:bg-[#0b1120] dark:border-[#1e293b] p-1 rounded-lg w-full sm:w-auto sm:min-w-[320px]">
            <button
              type="button"
              onClick={() => handleSelectBot('steady')}
              className={`px-3.5 py-1.5 rounded-md text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-2 ${
                activeBot === 'steady'
                  ? 'bg-[#2563eb] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
              }`}
            >
              <span>SteadyEdge</span>
              {botsSummary?.steady.running && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleSelectBot('quant')}
              className={`px-3.5 py-1.5 rounded-md text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-2 ${
                activeBot === 'quant'
                  ? 'bg-[#2563eb] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
              }`}
            >
              <span>QuantEdge</span>
              {botsSummary?.quant.running && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
          <span className="hidden sm:inline font-mono-tabular text-xs text-slate-500 dark:text-[#94a3b8] whitespace-nowrap">
            SteadyEdge {(botsSummary?.steady.pnl ?? 0) >= 0 ? '+$' : '-$'}
            {Math.abs(botsSummary?.steady.pnl ?? 0).toFixed(2)} · QuantEdge{' '}
            {(botsSummary?.quant.pnl ?? 0) >= 0 ? '+$' : '-$'}
            {Math.abs(botsSummary?.quant.pnl ?? 0).toFixed(2)}
          </span>
        </div>
      </div>

      {activeBot === 'quant' ? (
        <QuantEdgePanel apiFetch={apiFetch} onStatusSummary={handleQuantStatusSummary} />
      ) : (
      <main className="max-w-[1380px] mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
        <section className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] p-5">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <h2 className="text-base font-semibold">Controls</h2>
            <span className="sm:hidden font-mono-tabular text-xs text-slate-500 dark:text-[#94a3b8] truncate">
              {connText}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-slate-100 border border-slate-200 dark:bg-[#0b1120] dark:border-[#1e293b] p-1 rounded-lg mb-3.5">
            <button
              type="button"
              disabled={running}
              onClick={() => setMode('paper')}
              className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                mode === 'paper'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1e293b] dark:text-[#f8fafc]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
              }`}
            >
              Paper Dry-Run
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => setMode('live')}
              className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                mode === 'live'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1e293b] dark:text-[#f8fafc]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
              }`}
            >
              Live Trade
            </button>
          </div>

          <div className="mb-4">
            <div className="text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1.5">
              Main Trade Strategy
            </div>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 border border-slate-200 dark:bg-[#0b1120] dark:border-[#1e293b] p-1 rounded-lg">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSwitchMainStrategy('differ_accu')}
                className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                  mainStrategy === 'differ_accu'
                    ? 'bg-[#2563eb] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
                }`}
              >
                Differs + Accu
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSwitchMainStrategy('differ_only')}
                className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                  mainStrategy === 'differ_only'
                    ? 'bg-[#2563eb] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
                }`}
              >
                Differs Only
              </button>
            </div>
          </div>

          {mode === 'live' && (
            <div className="mb-4 pb-4 border-b border-slate-200 dark:border-[#1e293b]">
              <div className="text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1.5">
                Active Deriv Account
              </div>
              <div className="grid grid-cols-2 gap-1 bg-slate-100 border border-slate-200 dark:bg-[#0b1120] dark:border-[#1e293b] p-1 rounded-lg mb-3.5">
                <button
                  type="button"
                  disabled={running || busyAction}
                  onClick={() => void handleSwitchAccountEnv('demo')}
                  className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                    accountEnv === 'demo'
                      ? 'bg-[#2563eb] text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
                  }`}
                >
                  Demo Account
                </button>
                <button
                  type="button"
                  disabled={running || busyAction}
                  onClick={() => void handleSwitchAccountEnv('real')}
                  className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                    accountEnv === 'real'
                      ? 'bg-[#dc2626] text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
                  }`}
                >
                  Real Account
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 bg-slate-100 border border-slate-200 dark:bg-[#0b1120] dark:border-[#1e293b] p-1 rounded-lg mb-3.5">
                <button
                  type="button"
                  disabled={running}
                  onClick={() => {
                    setAuthMethod('pat');
                    if (!appId.trim() || appId.trim() === '1089') {
                      setAppId('34ZPunMz335VLx0Liy0Jy');
                    }
                  }}
                  className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                    authMethod === 'pat'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1e293b] dark:text-[#f8fafc]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
                  }`}
                >
                  PAT (OTP)
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => {
                    setAuthMethod('token');
                    if (!appId.trim() || appId.trim() === '34ZPunMz335VLx0Liy0Jy') {
                      setAppId('1089');
                    }
                  }}
                  className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                    authMethod === 'token'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1e293b] dark:text-[#f8fafc]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
                  }`}
                >
                  API Token
                </button>
              </div>

              {authMethod === 'pat' ? (
                <>
                  <div className="grid grid-cols-2 gap-2.5 mb-3">
                    <div>
                      <label htmlFor="demoAccountId" className="block text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                        Demo Account ID
                      </label>
                      <input
                        id="demoAccountId"
                        type="text"
                        value={demoAccountId}
                        onChange={(e) => setDemoAccountId(e.target.value)}
                        placeholder="DOT93151656"
                        className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2.5 py-2 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label htmlFor="realAccountId" className="block text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                        Real Account ID
                      </label>
                      <input
                        id="realAccountId"
                        type="text"
                        value={realAccountId}
                        onChange={(e) => setRealAccountId(e.target.value)}
                        placeholder="ROT91851064"
                        className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2.5 py-2 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="patToken" className="text-xs font-medium text-slate-600 dark:text-[#94a3b8]">
                        Personal Access Token (PAT)
                      </label>
                      {hasToken && (
                        <button
                          type="button"
                          onClick={() => void handleSaveConfig({ clearToken: true })}
                          className="text-[11px] text-slate-500 hover:text-red-600 dark:text-[#94a3b8] dark:hover:text-[#ef4444] cursor-pointer"
                        >
                          Clear saved
                        </button>
                      )}
                    </div>
                    <input
                      id="patToken"
                      type="password"
                      value={patInput}
                      onChange={(e) => setPatInput(e.target.value)}
                      placeholder={hasToken ? 'Saved in cloud (paste to replace)' : 'Paste PAT token'}
                      className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-[#94a3b8]">
                      One PAT works for both Demo (DOT) and Real (ROT) accounts.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="demoToken" className="text-xs font-medium text-slate-600 dark:text-[#94a3b8]">
                        Demo API Token (VRTC)
                      </label>
                      {hasDemoToken && (
                        <button
                          type="button"
                          onClick={() => void handleSaveConfig({ clearDemoToken: true })}
                          className="text-[11px] text-slate-500 hover:text-red-600 dark:text-[#94a3b8] dark:hover:text-[#ef4444] cursor-pointer"
                        >
                          Clear saved
                        </button>
                      )}
                    </div>
                    <input
                      id="demoToken"
                      type="password"
                      value={demoTokenInput}
                      onChange={(e) => setDemoTokenInput(e.target.value)}
                      placeholder={hasDemoToken ? 'Saved in cloud (paste to replace)' : 'Paste Demo API Token'}
                      className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                    />
                  </div>

                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="realToken" className="text-xs font-medium text-slate-600 dark:text-[#94a3b8]">
                        Real API Token (CR)
                      </label>
                      {hasRealToken && (
                        <button
                          type="button"
                          onClick={() => void handleSaveConfig({ clearRealToken: true })}
                          className="text-[11px] text-slate-500 hover:text-red-600 dark:text-[#94a3b8] dark:hover:text-[#ef4444] cursor-pointer"
                        >
                          Clear saved
                        </button>
                      )}
                    </div>
                    <input
                      id="realToken"
                      type="password"
                      value={realTokenInput}
                      onChange={(e) => setRealTokenInput(e.target.value)}
                      placeholder={hasRealToken ? 'Saved in cloud (paste to replace)' : 'Paste Real API Token'}
                      className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="appId" className="block text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                  Deriv App ID
                </label>
                <input
                  id="appId"
                  type="text"
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  placeholder="1089"
                  className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <div>
              <label htmlFor="stake" className="block text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                Base Stake (USD)
              </label>
              <input
                id="stake"
                type="number"
                step="0.05"
                min="0.35"
                value={stakeInput}
                onChange={(e) => setStakeInput(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>

            <div>
              <label htmlFor="tp" className="block text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                Take Profit (USD)
              </label>
              <input
                id="tp"
                type="number"
                step="0.01"
                min="0.01"
                value={tpInput}
                onChange={(e) => setTpInput(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>

            <div>
              <label htmlFor="sl" className="block text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                Stop Loss (USD)
              </label>
              <input
                id="sl"
                type="number"
                step="0.5"
                min="0.35"
                value={slInput}
                onChange={(e) => setSlInput(e.target.value)}
                className={`${inputClass} font-mono-tabular`}
              />
            </div>

            <div>
              <label htmlFor="tpWaitMin" className="block text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1">
                Wait After TP (min / sec)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  id="tpWaitMin"
                  type="number"
                  step="1"
                  min="0"
                  max="1440"
                  value={tpWaitMinInput}
                  onChange={(e) => setTpWaitMinInput(e.target.value)}
                  placeholder="Min"
                  aria-label="Wait After TP minutes"
                  title="Minutes to wait after Take Profit (0 min + 0 sec = stop)"
                  className={`${inputClass} font-mono-tabular`}
                />
                <input
                  id="tpWaitSec"
                  type="number"
                  step="1"
                  min="0"
                  max="59"
                  value={tpWaitSecInput}
                  onChange={(e) => setTpWaitSecInput(e.target.value)}
                  placeholder="Sec"
                  aria-label="Wait After TP seconds"
                  title="Seconds (0-59) to wait after Take Profit"
                  className={`${inputClass} font-mono-tabular`}
                />
              </div>
            </div>
          </div>

          <div className="mb-4 pt-3.5 border-t border-slate-200 dark:border-[#1e293b]">
            <div className="text-xs font-medium text-slate-600 dark:text-[#94a3b8] mb-1.5">
              Recovery Strategy (Vol 25 · 1-Shot Full Recovery)
            </div>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 border border-slate-200 dark:bg-[#0b1120] dark:border-[#1e293b] p-1 rounded-lg mb-3">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSwitchRecoveryStrategy('ends_between')}
                className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                  recoveryStrategy === 'ends_between'
                    ? 'bg-[#2563eb] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
                }`}
              >
                Ends Between
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSwitchRecoveryStrategy('goes_outside')}
                className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                  recoveryStrategy === 'goes_outside'
                    ? 'bg-[#2563eb] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#94a3b8] dark:hover:text-[#f8fafc]'
                }`}
              >
                Goes Outside
              </button>
            </div>

            {recoveryStrategy === 'ends_between' ? (
              <>
                <div className="text-xs font-medium text-slate-800 dark:text-[#f8fafc] mb-2">
                  Vol 25 Ends Between (EXPIRYRANGE)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label htmlFor="recDur" className="block text-[11px] text-slate-500 dark:text-[#94a3b8] mb-1">
                      Dur (min)
                    </label>
                    <input
                      id="recDur"
                      type="number"
                      step="1"
                      min="2"
                      max="60"
                      value={recDurationInput}
                      onChange={(e) => setRecDurationInput(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                    />
                  </div>
                  <div>
                    <label htmlFor="recHigh" className="block text-[11px] text-slate-500 dark:text-[#94a3b8] mb-1">
                      High (+)
                    </label>
                    <input
                      id="recHigh"
                      type="text"
                      value={recHighBarrierInput}
                      onChange={(e) => setRecHighBarrierInput(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                    />
                  </div>
                  <div>
                    <label htmlFor="recLow" className="block text-[11px] text-slate-500 dark:text-[#94a3b8] mb-1">
                      Low (-)
                    </label>
                    <input
                      id="recLow"
                      type="text"
                      value={recLowBarrierInput}
                      onChange={(e) => setRecLowBarrierInput(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                    />
                  </div>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94a3b8]">
                  9-layer quiet-range filter blocks trends &amp; spikes and scales one full stake (~18% yield) to clear the loss pool.
                </p>
              </>
            ) : (
              <>
                <div className="text-xs font-medium text-slate-800 dark:text-[#f8fafc] mb-2">
                  Vol 25 Goes Outside (UPORDOWN)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label htmlFor="recOutDur" className="block text-[11px] text-slate-500 dark:text-[#94a3b8] mb-1">
                      Dur (min)
                    </label>
                    <input
                      id="recOutDur"
                      type="number"
                      step="1"
                      min="2"
                      max="60"
                      value={recOutDurationInput}
                      onChange={(e) => setRecOutDurationInput(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                    />
                  </div>
                  <div>
                    <label htmlFor="recOutHigh" className="block text-[11px] text-slate-500 dark:text-[#94a3b8] mb-1">
                      High (+)
                    </label>
                    <input
                      id="recOutHigh"
                      type="text"
                      value={recOutHighBarrierInput}
                      onChange={(e) => setRecOutHighBarrierInput(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                    />
                  </div>
                  <div>
                    <label htmlFor="recOutLow" className="block text-[11px] text-slate-500 dark:text-[#94a3b8] mb-1">
                      Low (-)
                    </label>
                    <input
                      id="recOutLow"
                      type="text"
                      value={recOutLowBarrierInput}
                      onChange={(e) => setRecOutLowBarrierInput(e.target.value)}
                      className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                    />
                  </div>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#94a3b8]">
                  Waits for aligned upward/downward R_25 breakout (ER15 &ge; 0.22, VR10 &ge; 1.05 &amp; 93% touch rate) and places one full recovery stake (~9.4% yield) with no splitting.
                </p>
              </>
            )}

            {(() => {
              const parseMag = (val: string, fb: number) => {
                const n = parseFloat(String(val || '').replace(/[^\d.-]/g, ''));
                return Number.isFinite(n) && Math.abs(n) > 0 ? Math.abs(n) : fb;
              };
              const isOut = recoveryStrategy === 'goes_outside';
              const outMinBar = Math.min(
                parseMag(recOutHighBarrierInput, 0.9),
                parseMag(recOutLowBarrierInput, 0.9)
              );
              const outDur = Math.max(2, Math.round(parseFloat(recOutDurationInput) || 2));
              const estYield = isOut
                ? outDur === 2
                  ? outMinBar >= 1.1
                    ? 0.25
                    : outMinBar >= 1.0
                    ? 0.165
                    : 0.094
                  : 0.094
                : 0.186;
              const estStake =
                Math.ceil(Number(((baseStakeNumeric / estYield) * 100).toFixed(6))) / 100;
              const minSl = Math.round((baseStakeNumeric + estStake + Number.EPSILON) * 100) / 100;
              const slTooLow = slNumeric < minSl;
              const recStakeAt1000 =
                Math.ceil(Number(((baseStakeNumeric / 0.165) * 100).toFixed(6))) / 100;
              return (
                <div
                  className={`mt-2.5 rounded-lg border px-2.5 py-2 text-[11px] leading-snug ${
                    slTooLow
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-[#1e293b] bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-[#94a3b8]'
                  }`}
                >
                  {slTooLow ? (
                    <>
                      SL Warning: 1-shot recovery of a{' '}
                      <span className="font-mono-tabular font-semibold">
                        ${baseStakeNumeric.toFixed(2)}
                      </span>{' '}
                      loss needs ~
                      <span className="font-mono-tabular font-semibold">
                        ${estStake.toFixed(2)}
                      </span>{' '}
                      stake (Min SL{' '}
                      <span className="font-mono-tabular font-semibold">${minSl.toFixed(2)}</span>).
                      Your SL (${slNumeric.toFixed(2)}) caps the stake and leaves unrecovered pool —{' '}
                      {isOut && outMinBar < 1.0
                        ? `raise SL to $${Math.ceil(minSl).toFixed(2)}+, widen barriers to ±1.000 (~$${recStakeAt1000.toFixed(2)}), or use Ends Between.`
                        : `raise SL to $${Math.ceil(minSl).toFixed(2)}+ so stake is not capped.`}
                    </>
                  ) : (
                    <>
                      Est. 1-shot stake per ${baseStakeNumeric.toFixed(2)} loss: ~
                      <span className="font-mono-tabular font-semibold">
                        ${estStake.toFixed(2)}
                      </span>{' '}
                      · Min SL for 1 full recovery:{' '}
                      <span className="font-mono-tabular font-semibold">${minSl.toFixed(2)}</span>
                    </>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="mb-4 pt-3.5 border-t border-slate-200 dark:border-[#1e293b]">
            <label className="flex items-center justify-between gap-2 text-xs font-medium text-slate-800 dark:text-[#f8fafc] mb-2.5 cursor-pointer">
              <span>Daily 24/7 Cloud Schedule</span>
              <input
                type="checkbox"
                checked={schedEnabled}
                onChange={(e) => setSchedEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#2563eb] cursor-pointer"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5 mb-2.5">
              <div>
                <label htmlFor="schedStart" className="block text-[11px] text-slate-500 dark:text-[#94a3b8] mb-1">
                  Auto-Start
                </label>
                <input
                  id="schedStart"
                  type="time"
                  value={schedStart}
                  onChange={(e) => setSchedStart(e.target.value)}
                  className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                />
              </div>
              <div>
                <label htmlFor="schedStop" className="block text-[11px] text-slate-500 dark:text-[#94a3b8] mb-1">
                  Auto-Stop
                </label>
                <input
                  id="schedStop"
                  type="time"
                  value={schedStop}
                  onChange={(e) => setSchedStop(e.target.value)}
                  className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="schedTz" className="block text-[11px] text-slate-500 dark:text-[#94a3b8] mb-1">
                Time Zone
              </label>
              <select
                id="schedTz"
                value={schedTz}
                onChange={(e) => setSchedTz(e.target.value)}
                className="w-full bg-white text-slate-900 border border-slate-300 dark:bg-[#0b1120] dark:text-[#f8fafc] dark:border-[#334155] rounded-lg px-2.5 py-1.5 text-xs focus:outline-2 focus:outline-[#2563eb]"
              >
                {tzOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {actionError && (
            <div className="mb-3 text-xs text-red-600 dark:text-[#ef4444] bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              {actionError}
            </div>
          )}

          {saveNotice && (
            <div className="mb-3 text-xs text-emerald-600 dark:text-[#22c55e] bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
              {saveNotice}
            </div>
          )}

          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleSaveConfig()}
            className="w-full mb-2 rounded-lg py-2 px-3 text-[13px] font-medium text-slate-800 bg-slate-50 border border-slate-300 hover:bg-slate-100 dark:text-[#f8fafc] dark:bg-[#0b1120] dark:border-[#334155] dark:hover:bg-[#1e293b] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            Save Settings to Cloud
          </button>

          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleToggleEngine()}
            className={`w-full rounded-lg py-2.5 px-4 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap ${
              running ? 'bg-[#dc2626] hover:bg-[#ef4444]' : 'bg-[#2563eb] hover:bg-[#3b82f6]'
            }`}
          >
            {running
              ? 'Stop Cloud Engine'
              : tpNextRunAt !== null
              ? 'Start Next Round Now'
              : 'Start Cloud Engine'}
          </button>

          {!running && tpNextRunAt !== null && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleCancelWait()}
              className="w-full mt-2 rounded-lg py-2 px-3 text-[13px] font-medium text-red-600 dark:text-[#ef4444] border border-red-500/40 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              Cancel TP Cooldown Wait
            </button>
          )}

          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleReset()}
            className="w-full mt-2 rounded-lg py-2 px-3 text-[13px] text-slate-600 border border-slate-200 hover:text-slate-900 hover:bg-slate-100 dark:text-[#94a3b8] dark:border-[#1e293b] dark:hover:text-[#f8fafc] dark:hover:bg-[#1e293b]/50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            Reset Session
          </button>

          <div className="mt-3 pt-3 border-t border-slate-200 dark:border-[#1e293b] text-xs text-slate-500 dark:text-[#94a3b8]">
            Main: {mainStrategy === 'differ_only' ? 'Differs Only' : 'Differs + Accumulator'} · Loss Recovery:{' '}
            {recoveryStrategy === 'goes_outside'
              ? 'Vol 25 Goes Outside (1-shot trend)'
              : 'Vol 25 Ends Between (1-shot calm)'}
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] px-4 py-3.5">
              <div className="text-xs text-slate-500 dark:text-[#94a3b8] mb-1">Session P/L</div>
              <div
                className={`text-xl font-semibold font-mono-tabular ${
                  pnl > 0
                    ? 'text-emerald-600 dark:text-[#22c55e]'
                    : pnl < 0
                    ? 'text-red-600 dark:text-[#ef4444]'
                    : 'text-slate-900 dark:text-[#f8fafc]'
                }`}
              >
                {pnl >= 0 ? '+$' : '-$'}
                {Math.abs(pnl).toFixed(2)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] px-4 py-3.5">
              <div className="text-xs text-slate-500 dark:text-[#94a3b8] mb-1">
                Balance {mode === 'live' ? (accountEnv === 'real' ? '· Real' : '· Demo') : '· Paper'}
              </div>
              <div className="text-xl font-semibold font-mono-tabular">
                ${balance.toFixed(2)}
              </div>
              {mode === 'live' && activeRecoveryTrade && (
                <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-[#94a3b8] mt-0.5">
                  In trade: ${activeRecoveryTrade.stake.toFixed(2)}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] px-4 py-3.5">
              <div className="text-xs text-slate-500 dark:text-[#94a3b8] mb-1">TP / SL</div>
              <div className="text-xl font-semibold font-mono-tabular">
                +${tpNumeric % 1 === 0 ? tpNumeric.toFixed(0) : tpNumeric.toFixed(2)} / -$
                {slNumeric % 1 === 0 ? slNumeric.toFixed(0) : slNumeric.toFixed(2)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] px-4 py-3.5">
              <div className="text-xs text-slate-500 dark:text-[#94a3b8] mb-1">Recovery Pool</div>
              <div
                className={`text-xl font-semibold font-mono-tabular truncate ${
                  lossPool > 0 ? 'text-amber-600 dark:text-[#f59e0b]' : ''
                }`}
              >
                {lossPool > 0
                  ? `Rec $${lossPool.toFixed(2)} (S${step})`
                  : `Base ($${baseStakeNumeric.toFixed(2)})`}
              </div>
            </div>
          </div>

          {(lossPool > 0 || activeRecoveryTrade) && (
            <div className="bg-white border border-amber-300 dark:bg-[#111827] dark:border-amber-500/40 rounded-[10px] p-5">
              <div className="flex items-center justify-between gap-3 mb-2.5">
                <h3 className="text-[15px] font-semibold">
                  {activeRecoveryTrade
                    ? activeRecoveryTrade.contractType === 'UPORDOWN'
                      ? 'Vol 25 Goes Outside Recovery (R_25)'
                      : 'Vol 25 Ends Between Recovery (R_25)'
                    : recoveryStrategy === 'goes_outside'
                    ? 'Vol 25 Goes Outside Recovery (R_25)'
                    : 'Vol 25 Ends Between Recovery (R_25)'}
                </h3>
                <span className="font-mono-tabular text-xs font-medium text-amber-600 dark:text-[#f59e0b] whitespace-nowrap">
                  {activeRecoveryTrade ? recoveryCountdownText : `Target: $${lossPool.toFixed(2)}`}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#1e293b]">
                      <th className="text-left text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Market / Contract</th>
                      <th className="text-right text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Spot / Stake</th>
                      <th className="text-right text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Low Barrier</th>
                      <th className="text-right text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">High Barrier</th>
                      <th className="text-left text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Live Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!activeRecoveryTrade ? (
                      <tr>
                        <td colSpan={5} className="py-2.5 px-2.5 text-slate-600 dark:text-[#94a3b8] font-mono-tabular">
                          {recoveryGateText ||
                            (recoveryStrategy === 'goes_outside'
                              ? `Scanning R_25 upward/downward trend to recover $${lossPool.toFixed(2)} loss...`
                              : `Scanning R_25 quiet range to recover $${lossPool.toFixed(2)} loss...`)}
                        </td>
                      </tr>
                    ) : (
                      <>
                        <tr className="border-b border-slate-200 dark:border-[#1e293b]">
                          <td className="py-2 px-2.5 font-medium">Vol 25 (R_25) · Spot / Entry</td>
                          <td className="py-2 px-2.5 text-right font-mono-tabular">
                            {activeRecoveryTrade.spot.toFixed(3)} / {activeRecoveryTrade.entrySpot.toFixed(3)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono-tabular">
                            {activeRecoveryTrade.lowLevel.toFixed(3)} ({activeRecoveryTrade.lowStr})
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono-tabular">
                            {activeRecoveryTrade.highLevel.toFixed(3)} ({activeRecoveryTrade.highStr})
                          </td>
                          <td className="py-2 px-2.5 font-mono-tabular">{recoveryCountdownText}</td>
                        </tr>
                        <tr className="border-b border-slate-200 dark:border-[#1e293b]">
                          <td className="py-2 px-2.5">
                            {activeRecoveryTrade.contractType === 'UPORDOWN'
                              ? 'Goes Outside (UPORDOWN)'
                              : 'Ends Between (EXPIRYRANGE)'}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono-tabular">
                            ${activeRecoveryTrade.stake.toFixed(2)} → ${activeRecoveryTrade.payout.toFixed(2)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono-tabular">{activeRecoveryTrade.lowStr}</td>
                          <td className="py-2 px-2.5 text-right font-mono-tabular">{activeRecoveryTrade.highStr}</td>
                          <td className="py-2 px-2.5 font-mono-tabular">{activeRecoveryTrade.statusText}</td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div id="markets" className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] p-5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-[15px] font-semibold">
                Live Signal Matrix ({mainStrategy === 'differ_only' ? 'Differs Only' : 'Differs + Accumulator'})
              </h3>
              <span className="text-xs text-slate-500 dark:text-[#94a3b8] whitespace-nowrap">
                {lossPool > 0 ? 'Recovery active' : 'Main scan'}
              </span>
            </div>
            <div className="overflow-x-auto smooth-scroll">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1e293b]">
                    <th className="text-left text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Index</th>
                    <th className="text-right text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Price</th>
                    <th className="text-right text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">ATR / Calm</th>
                    <th className="text-right text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Edge Score</th>
                    <th className="text-left text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Strategy / Signal</th>
                  </tr>
                </thead>
                <tbody>
                  {marketRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-2.5 px-2.5 text-slate-500 dark:text-[#94a3b8] border-b border-slate-200 dark:border-[#1e293b]">
                        Start cloud engine to stream live Volatility Indices.
                      </td>
                    </tr>
                  ) : (
                    marketRows.map((r) => (
                      <tr key={r.def.symbol} className="border-b border-slate-200 dark:border-[#1e293b] hover:bg-slate-50 dark:hover:bg-[#1e293b]/30">
                        <td className="py-2 px-2.5">{r.def.label}</td>
                        <td className="py-2 px-2.5 text-right font-mono-tabular">
                          {r.price ? r.price.toFixed(r.def.pip) : '—'}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono-tabular">
                          {r.atr.toFixed(2)}x / {r.calm}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono-tabular">{r.score}</td>
                        <td className="py-2 px-2.5">{r.target}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div id="ledger" className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] p-5">
            <h3 className="text-[15px] font-semibold mb-2.5">Execution Ledger</h3>
            <div className="max-h-[260px] overflow-y-auto overflow-x-auto smooth-scroll">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1e293b]">
                    <th className="text-left text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Time</th>
                    <th className="text-left text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Market</th>
                    <th className="text-left text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Contract</th>
                    <th className="text-right text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Stake</th>
                    <th className="text-right text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">P/L</th>
                    <th className="text-left text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] py-2 px-2.5">Mode</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-2.5 px-2.5 text-slate-500 dark:text-[#94a3b8] border-b border-slate-200 dark:border-[#1e293b]">
                        No trades executed yet.
                      </td>
                    </tr>
                  ) : (
                    ledger.map((row) => (
                      <tr key={row.id} className="border-b border-slate-200 dark:border-[#1e293b] hover:bg-slate-50 dark:hover:bg-[#1e293b]/30">
                        <td className="py-2 px-2.5 font-mono-tabular">
                          {row.ts ? new Date(row.ts).toLocaleTimeString() : row.time}
                        </td>
                        <td className="py-2 px-2.5">{row.label}</td>
                        <td className="py-2 px-2.5">{row.target}</td>
                        <td className="py-2 px-2.5 text-right font-mono-tabular">
                          ${row.stake.toFixed(2)}
                        </td>
                        <td
                          className={`py-2 px-2.5 text-right font-mono-tabular font-semibold ${
                            row.profit >= 0
                              ? 'text-emerald-600 dark:text-[#22c55e]'
                              : 'text-red-600 dark:text-[#ef4444]'
                          }`}
                        >
                          {row.profit >= 0 ? '+$' : '-$'}
                          {Math.abs(row.profit).toFixed(2)}
                        </td>
                        <td className="py-2 px-2.5">
                          {row.step === 0 ? 'Main' : `Recovery S${row.step}`}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div id="activity" className="bg-white border border-slate-200 dark:bg-[#111827] dark:border-[#1e293b] rounded-[10px] p-5">
            <h3 className="text-[15px] font-semibold mb-2.5">Activity Log</h3>
            <div className="max-h-[200px] overflow-y-auto smooth-scroll font-mono-tabular text-xs text-slate-600 dark:text-[#94a3b8] leading-relaxed">
              {logs.length === 0 ? (
                <div>Ready.</div>
              ) : (
                logs.map((entry) => (
                  <div key={entry.id}>
                    {entry.ts && entry.msg
                      ? `${new Date(entry.ts).toLocaleTimeString()} · ${entry.msg}`
                      : entry.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </main>
      )}
    </div>
  );
}
