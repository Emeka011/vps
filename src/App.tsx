import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Download, Lock, LogOut } from 'lucide-react';
import { STANDALONE_BOT_HTML } from './standaloneBot';

interface MarketDef {
  symbol: string;
  label: string;
  pip: number;
  seed: number;
}

type TradeMode = 'paper' | 'live';
type AccountEnv = 'demo' | 'real';
type AuthMethod = 'pat' | 'token';
type ContractKind = 'ACCU' | 'DIGITDIFF' | null;

interface ScheduleConfig {
  enabled: boolean;
  startTime: string;
  stopTime: string;
  timeZone: string;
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

interface PublicBotState {
  running: boolean;
  tpNextRunAt: number | null;
  connText: string;
  pnl: number;
  balance: number;
  currency: string;
  lossPool: number;
  step: number;
  marketRows: MarketRow[];
  ledger: LedgerEntry[];
  logs: Array<{ id: number; text: string }>;
  config: {
    mode: TradeMode;
    accountEnv: AccountEnv;
    authMethod: AuthMethod;
    demoAccountId: string;
    realAccountId: string;
    appId: string;
    hasToken: boolean;
    hasDemoToken: boolean;
    hasRealToken: boolean;
    stake: number;
    tp: number;
    sl: number;
    tpCooldownMinutes: number;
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
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Editable form state synced from server on first load / save
  const [mode, setMode] = useState<TradeMode>('paper');
  const [accountEnv, setAccountEnv] = useState<AccountEnv>('demo');
  const [authMethod, setAuthMethod] = useState<AuthMethod>('pat');
  const [demoAccountId, setDemoAccountId] = useState('');
  const [realAccountId, setRealAccountId] = useState('');
  const [appId, setAppId] = useState('34ZPunMz335VLx0Liy0Jy');
  const [patInput, setPatInput] = useState('');
  const [demoTokenInput, setDemoTokenInput] = useState('');
  const [realTokenInput, setRealTokenInput] = useState('');
  const [stakeInput, setStakeInput] = useState('1');
  const [tpInput, setTpInput] = useState('10');
  const [slInput, setSlInput] = useState('15');
  const [tpCooldownInput, setTpCooldownInput] = useState('38');
  const [schedEnabled, setSchedEnabled] = useState(false);
  const [schedStart, setSchedStart] = useState('08:00');
  const [schedStop, setSchedStop] = useState('22:00');
  const [schedTz, setSchedTz] = useState(browserTz);

  const formHydratedRef = useRef(false);

  const hydrateFormFromServer = useCallback((st: PublicBotState) => {
    const c = st.config;
    setMode(c.mode);
    setAccountEnv(c.accountEnv);
    setAuthMethod(c.authMethod);
    setDemoAccountId(c.demoAccountId || '');
    setRealAccountId(c.realAccountId || '');
    setAppId(c.appId || (c.authMethod === 'pat' ? '34ZPunMz335VLx0Liy0Jy' : '1089'));
    setStakeInput(String(c.stake));
    setTpInput(String(c.tp));
    setSlInput(String(c.sl));
    setTpCooldownInput(String(c.tpCooldownMinutes ?? 38));
    setSchedEnabled(Boolean(c.schedule.enabled));
    setSchedStart(c.schedule.startTime || '08:00');
    setSchedStop(c.schedule.stopTime || '22:00');
    setSchedTz(c.schedule.timeZone || browserTz);
  }, [browserTz]);

  const checkAuthState = useCallback(async (tokenOverride?: string | null) => {
    const activeTok = tokenOverride === undefined ? authToken : tokenOverride;
    try {
      const res = await fetch('/api/auth/state', {
        headers: activeTok ? { Authorization: `Bearer ${activeTok}` } : undefined,
      });
      const data = await res.json();
      setAuthState({
        loading: false,
        configured: Boolean(data.configured),
        needsSetup: Boolean(data.needsSetup),
        authenticated: Boolean(data.authenticated),
      });
      if (!data.authenticated && activeTok) {
        setAuthToken(null);
      }
    } catch {
      setAuthState((prev) => ({ ...prev, loading: false }));
    }
  }, [authToken]);

  useEffect(() => {
    void checkAuthState(null);
  }, [checkAuthState]);

  const apiFetch = useCallback(
    async (url: string, init?: RequestInit): Promise<PublicBotState | null> => {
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
        formHydratedRef.current = false;
        setAuthState((prev) => ({ ...prev, authenticated: false }));
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as PublicBotState;
    },
    [authToken]
  );

  const pollStatus = useCallback(async () => {
    try {
      const data = await apiFetch('/api/status');
      if (!data) return;
      setServerState(data);
      if (!formHydratedRef.current) {
        formHydratedRef.current = true;
        hydrateFormFromServer(data);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to reach cloud server.');
    }
  }, [apiFetch, hydrateFormFromServer]);

  useEffect(() => {
    if (!authToken || !authState.authenticated) return;
    void pollStatus();
    const timer = setInterval(() => {
      void pollStatus();
    }, 1000);
    return () => clearInterval(timer);
  }, [authToken, authState.authenticated, pollStatus]);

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
    formHydratedRef.current = false;
    setAuthState((prev) => ({ ...prev, authenticated: false }));
  };

  const buildConfigPayload = (overrides?: Partial<Record<string, unknown>>) => ({
    mode,
    accountEnv,
    authMethod,
    demoAccountId: demoAccountId.trim(),
    realAccountId: realAccountId.trim(),
    appId: appId.trim() || (authMethod === 'pat' ? '34ZPunMz335VLx0Liy0Jy' : '1089'),
    token: patInput.trim() || undefined,
    demoToken: demoTokenInput.trim() || undefined,
    realToken: realTokenInput.trim() || undefined,
    stake: Math.max(0.35, parseFloat(stakeInput) || 1),
    tp: Math.max(0.5, parseFloat(tpInput) || 10),
    sl: Math.max(0.35, parseFloat(slInput) || 15),
    tpCooldownMinutes: Math.max(
      0,
      Math.min(1440, Math.round(Number(tpCooldownInput) || 0))
    ),
    schedule: {
      enabled: schedEnabled,
      startTime: schedStart,
      stopTime: schedStop,
      timeZone: schedTz,
    },
    ...(overrides || {}),
  });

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
  const marketRows = serverState?.marketRows ?? [];
  const ledger = serverState?.ledger ?? [];
  const logs = serverState?.logs ?? [];
  const hasToken = serverState?.config.hasToken ?? false;
  const hasDemoToken = serverState?.config.hasDemoToken ?? false;
  const hasRealToken = serverState?.config.hasRealToken ?? false;

  const baseStakeNumeric = Math.max(0.35, parseFloat(stakeInput) || 1);
  const tpNumeric = Math.max(0.5, parseFloat(tpInput) || 10);
  const slNumeric = Math.max(0.35, parseFloat(slInput) || 15);

  if (authState.loading) {
    return (
      <div className="min-h-screen bg-[#0b1120] text-[#f8fafc] flex items-center justify-center p-6">
        <div className="text-sm text-[#94a3b8]">Loading SteadyEdge Cloud...</div>
      </div>
    );
  }

  if (!authState.authenticated || !authToken) {
    return (
      <div className="min-h-screen bg-[#0b1120] text-[#f8fafc] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#111827] border border-[#1e293b] rounded-[10px] p-6">
          <div className="flex items-center gap-2.5 mb-2">
            <Lock className="w-4 h-4 text-[#2563eb]" aria-hidden="true" />
            <h1 className="text-lg font-semibold tracking-tight">
              {authState.needsSetup ? 'Set Cloud Admin Password' : 'SteadyEdge Cloud Sign In'}
            </h1>
          </div>
          <p className="text-xs text-[#94a3b8] mb-5 leading-relaxed">
            {authState.needsSetup
              ? 'Create a private admin password to protect your 24/7 Deriv bot controls. You can also set BOT_ADMIN_PASSWORD in Render Environment Variables.'
              : 'Enter your admin password to view live positions, switch Demo/Real accounts, or update TP/SL and schedules.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="adminPwd" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                Admin Password
              </label>
              <input
                id="adminPwd"
                type="password"
                autoComplete={authState.needsSetup ? 'new-password' : 'current-password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={authState.needsSetup ? 'Minimum 6 characters' : 'Enter password'}
                className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
              />
            </div>

            {authState.needsSetup && (
              <div>
                <label htmlFor="adminPwdConfirm" className="block text-xs font-medium text-[#94a3b8] mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="adminPwdConfirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                />
              </div>
            )}

            {authError && (
              <div className="text-xs text-[#ef4444] bg-[#ef4444]/10 border border-[#ef4444]/30 rounded-lg px-3 py-2">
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

          <div className="mt-4 pt-4 border-t border-[#1e293b] flex items-center justify-between gap-3">
            <span className="text-xs text-[#94a3b8]">Need offline HTML copy?</span>
            <button
              type="button"
              onClick={handleExportHtml}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#0b1120] hover:bg-[#1e293b] text-xs font-medium text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export HTML
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b1120] text-[#f8fafc]">
      <header className="h-14 border-b border-[#1e293b] bg-[#111827] px-6 flex items-center justify-between gap-6">
        <span className="font-semibold text-base tracking-tight whitespace-nowrap shrink-0">
          SteadyEdge
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm text-[#94a3b8]">
          <a href="#markets" className="hover:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0">
            Signals
          </a>
          <a href="#ledger" className="hover:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0">
            Ledger
          </a>
          <a href="#activity" className="hover:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0">
            Activity
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono-tabular text-xs text-[#94a3b8] whitespace-nowrap shrink-0">
            {connText}
          </span>
          <button
            type="button"
            onClick={handleExportHtml}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#0b1120] hover:bg-[#1e293b] text-xs font-medium text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563eb]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export HTML
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Sign out"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#334155] bg-[#0b1120] hover:bg-[#1e293b] text-xs font-medium text-[#94a3b8] hover:text-[#f8fafc] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-[1380px] mx-auto p-6 grid grid-cols-1 lg:grid-cols-[350px_1fr] gap-6 items-start">
        <section className="bg-[#111827] border border-[#1e293b] rounded-[10px] p-5">
          <h2 className="text-base font-semibold mb-3.5">Controls</h2>

          <div className="grid grid-cols-2 gap-1 bg-[#0b1120] p-1 rounded-lg border border-[#1e293b] mb-3.5">
            <button
              type="button"
              disabled={running}
              onClick={() => setMode('paper')}
              className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                mode === 'paper' ? 'bg-[#1e293b] text-[#f8fafc]' : 'text-[#94a3b8] hover:text-[#f8fafc]'
              }`}
            >
              Paper Dry-Run
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => setMode('live')}
              className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                mode === 'live' ? 'bg-[#1e293b] text-[#f8fafc]' : 'text-[#94a3b8] hover:text-[#f8fafc]'
              }`}
            >
              Live Trade
            </button>
          </div>

          {mode === 'live' && (
            <div className="mb-4 pb-4 border-b border-[#1e293b]">
              <div className="text-xs font-medium text-[#94a3b8] mb-1.5">Active Deriv Account</div>
              <div className="grid grid-cols-2 gap-1 bg-[#0b1120] p-1 rounded-lg border border-[#1e293b] mb-3.5">
                <button
                  type="button"
                  disabled={running || busyAction}
                  onClick={() => void handleSwitchAccountEnv('demo')}
                  className={`py-1.5 px-2.5 rounded-md text-[13px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                    accountEnv === 'demo'
                      ? 'bg-[#2563eb] text-white'
                      : 'text-[#94a3b8] hover:text-[#f8fafc]'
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
                      : 'text-[#94a3b8] hover:text-[#f8fafc]'
                  }`}
                >
                  Real Account
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 bg-[#0b1120] p-1 rounded-lg border border-[#1e293b] mb-3.5">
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
                    authMethod === 'pat' ? 'bg-[#1e293b] text-[#f8fafc]' : 'text-[#94a3b8] hover:text-[#f8fafc]'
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
                    authMethod === 'token' ? 'bg-[#1e293b] text-[#f8fafc]' : 'text-[#94a3b8] hover:text-[#f8fafc]'
                  }`}
                >
                  API Token
                </button>
              </div>

              {authMethod === 'pat' ? (
                <>
                  <div className="grid grid-cols-2 gap-2.5 mb-3">
                    <div>
                      <label htmlFor="demoAccountId" className="block text-xs font-medium text-[#94a3b8] mb-1">
                        Demo Account ID
                      </label>
                      <input
                        id="demoAccountId"
                        type="text"
                        value={demoAccountId}
                        onChange={(e) => setDemoAccountId(e.target.value)}
                        placeholder="DOT93151656"
                        className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-2.5 py-2 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label htmlFor="realAccountId" className="block text-xs font-medium text-[#94a3b8] mb-1">
                        Real Account ID
                      </label>
                      <input
                        id="realAccountId"
                        type="text"
                        value={realAccountId}
                        onChange={(e) => setRealAccountId(e.target.value)}
                        placeholder="ROT91851064"
                        className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-2.5 py-2 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="patToken" className="text-xs font-medium text-[#94a3b8]">
                        Personal Access Token (PAT)
                      </label>
                      {hasToken && (
                        <button
                          type="button"
                          onClick={() => void handleSaveConfig({ clearToken: true })}
                          className="text-[11px] text-[#94a3b8] hover:text-[#ef4444] cursor-pointer"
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
                      className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                    />
                    <p className="mt-1 text-[11px] text-[#94a3b8]">
                      One PAT works for both Demo (DOT) and Real (ROT) accounts.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="demoToken" className="text-xs font-medium text-[#94a3b8]">
                        Demo API Token (VRTC)
                      </label>
                      {hasDemoToken && (
                        <button
                          type="button"
                          onClick={() => void handleSaveConfig({ clearDemoToken: true })}
                          className="text-[11px] text-[#94a3b8] hover:text-[#ef4444] cursor-pointer"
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
                      className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                    />
                  </div>

                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="realToken" className="text-xs font-medium text-[#94a3b8]">
                        Real API Token (CR)
                      </label>
                      {hasRealToken && (
                        <button
                          type="button"
                          onClick={() => void handleSaveConfig({ clearRealToken: true })}
                          className="text-[11px] text-[#94a3b8] hover:text-[#ef4444] cursor-pointer"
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
                      className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="appId" className="block text-xs font-medium text-[#94a3b8] mb-1">
                  Deriv App ID
                </label>
                <input
                  id="appId"
                  type="text"
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  placeholder="1089"
                  className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-3 py-2 text-sm focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <div>
              <label htmlFor="stake" className="block text-xs font-medium text-[#94a3b8] mb-1">
                Base Stake (USD)
              </label>
              <input
                id="stake"
                type="number"
                step="0.05"
                min="0.35"
                value={stakeInput}
                onChange={(e) => setStakeInput(e.target.value)}
                className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-2.5 py-2 text-sm font-mono-tabular focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
              />
            </div>

            <div>
              <label htmlFor="tp" className="block text-xs font-medium text-[#94a3b8] mb-1">
                Take Profit (USD)
              </label>
              <input
                id="tp"
                type="number"
                step="0.5"
                min="0.5"
                value={tpInput}
                onChange={(e) => setTpInput(e.target.value)}
                className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-2.5 py-2 text-sm font-mono-tabular focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
              />
            </div>

            <div>
              <label htmlFor="sl" className="block text-xs font-medium text-[#94a3b8] mb-1">
                Stop Loss (USD)
              </label>
              <input
                id="sl"
                type="number"
                step="0.5"
                min="0.35"
                value={slInput}
                onChange={(e) => setSlInput(e.target.value)}
                className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-2.5 py-2 text-sm font-mono-tabular focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
              />
            </div>

            <div>
              <label htmlFor="tpCooldown" className="block text-xs font-medium text-[#94a3b8] mb-1">
                Wait After TP (min)
              </label>
              <input
                id="tpCooldown"
                type="number"
                step="1"
                min="0"
                max="1440"
                value={tpCooldownInput}
                onChange={(e) => setTpCooldownInput(e.target.value)}
                title="Minutes to wait after Take Profit is reached before starting next round (0 = stop)"
                className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-2.5 py-2 text-sm font-mono-tabular focus:outline-2 focus:outline-[#2563eb] focus:border-transparent"
              />
            </div>
          </div>

          <div className="mb-4 pt-3.5 border-t border-[#1e293b]">
            <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#f8fafc] mb-2.5 cursor-pointer">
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
                <label htmlFor="schedStart" className="block text-[11px] text-[#94a3b8] mb-1">
                  Auto-Start
                </label>
                <input
                  id="schedStart"
                  type="time"
                  value={schedStart}
                  onChange={(e) => setSchedStart(e.target.value)}
                  className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                />
              </div>
              <div>
                <label htmlFor="schedStop" className="block text-[11px] text-[#94a3b8] mb-1">
                  Auto-Stop
                </label>
                <input
                  id="schedStop"
                  type="time"
                  value={schedStop}
                  onChange={(e) => setSchedStop(e.target.value)}
                  className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-2.5 py-1.5 text-xs font-mono-tabular focus:outline-2 focus:outline-[#2563eb]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="schedTz" className="block text-[11px] text-[#94a3b8] mb-1">
                Time Zone
              </label>
              <select
                id="schedTz"
                value={schedTz}
                onChange={(e) => setSchedTz(e.target.value)}
                className="w-full bg-[#0b1120] text-[#f8fafc] border border-[#334155] rounded-lg px-2.5 py-1.5 text-xs focus:outline-2 focus:outline-[#2563eb]"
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
            <div className="mb-3 text-xs text-[#ef4444] bg-[#ef4444]/10 border border-[#ef4444]/30 rounded-lg px-3 py-2">
              {actionError}
            </div>
          )}

          {saveNotice && (
            <div className="mb-3 text-xs text-[#22c55e] bg-[#22c55e]/10 border border-[#22c55e]/30 rounded-lg px-3 py-2">
              {saveNotice}
            </div>
          )}

          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleSaveConfig()}
            className="w-full mb-2 rounded-lg py-2 px-3 text-[13px] font-medium text-[#f8fafc] bg-[#0b1120] border border-[#334155] hover:bg-[#1e293b] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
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
              className="w-full mt-2 rounded-lg py-2 px-3 text-[13px] font-medium text-[#ef4444] border border-[#ef4444]/40 hover:bg-[#ef4444]/10 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              Cancel TP Cooldown Wait
            </button>
          )}

          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleReset()}
            className="w-full mt-2 rounded-lg py-2 px-3 text-[13px] text-[#94a3b8] border border-[#1e293b] hover:text-[#f8fafc] hover:bg-[#1e293b]/50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            Reset Session
          </button>

          <div className="mt-3 pt-3 border-t border-[#1e293b] text-xs text-[#94a3b8]">
            Differs · Accumulator Hybrid · Stake increases to recover loss only
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-[#111827] border border-[#1e293b] rounded-[10px] px-4 py-3.5">
              <div className="text-xs text-[#94a3b8] mb-1">Session P/L</div>
              <div
                className={`text-xl font-semibold font-mono-tabular ${
                  pnl > 0 ? 'text-[#22c55e]' : pnl < 0 ? 'text-[#ef4444]' : 'text-[#f8fafc]'
                }`}
              >
                {pnl >= 0 ? '+$' : '-$'}
                {Math.abs(pnl).toFixed(2)}
              </div>
            </div>

            <div className="bg-[#111827] border border-[#1e293b] rounded-[10px] px-4 py-3.5">
              <div className="text-xs text-[#94a3b8] mb-1">
                Balance {mode === 'live' ? (accountEnv === 'real' ? '· Real' : '· Demo') : '· Paper'}
              </div>
              <div className="text-xl font-semibold font-mono-tabular">
                ${balance.toFixed(2)}
              </div>
            </div>

            <div className="bg-[#111827] border border-[#1e293b] rounded-[10px] px-4 py-3.5">
              <div className="text-xs text-[#94a3b8] mb-1">TP / SL</div>
              <div className="text-xl font-semibold font-mono-tabular">
                +${tpNumeric.toFixed(0)} / -${slNumeric.toFixed(0)}
              </div>
            </div>

            <div className="bg-[#111827] border border-[#1e293b] rounded-[10px] px-4 py-3.5">
              <div className="text-xs text-[#94a3b8] mb-1">Recovery Pool</div>
              <div className="text-xl font-semibold font-mono-tabular truncate">
                {lossPool > 0
                  ? `Recover $${lossPool.toFixed(2)} (S${step})`
                  : `Base ($${baseStakeNumeric.toFixed(2)})`}
              </div>
            </div>
          </div>

          <div id="markets" className="bg-[#111827] border border-[#1e293b] rounded-[10px] p-5">
            <h3 className="text-[15px] font-semibold mb-2.5">
              Live Signal Matrix (Differs · Accumulator)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#1e293b]">
                    <th className="text-left text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">Index</th>
                    <th className="text-right text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">Price</th>
                    <th className="text-right text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">ATR / Calm</th>
                    <th className="text-right text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">Edge Score</th>
                    <th className="text-left text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">Strategy / Signal</th>
                  </tr>
                </thead>
                <tbody>
                  {marketRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-2.5 px-2.5 text-[#94a3b8] border-b border-[#1e293b]">
                        Start cloud engine to stream live Volatility Indices.
                      </td>
                    </tr>
                  ) : (
                    marketRows.map((r) => (
                      <tr key={r.def.symbol} className="border-b border-[#1e293b] hover:bg-[#1e293b]/30">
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

          <div id="ledger" className="bg-[#111827] border border-[#1e293b] rounded-[10px] p-5">
            <h3 className="text-[15px] font-semibold mb-2.5">Execution Ledger</h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[#1e293b]">
                    <th className="text-left text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">Time</th>
                    <th className="text-left text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">Market</th>
                    <th className="text-left text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">Contract</th>
                    <th className="text-right text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">Stake</th>
                    <th className="text-right text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">P/L</th>
                    <th className="text-left text-[11px] font-medium text-[#94a3b8] py-2 px-2.5">Mode</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-2.5 px-2.5 text-[#94a3b8] border-b border-[#1e293b]">
                        No trades executed yet.
                      </td>
                    </tr>
                  ) : (
                    ledger.map((row) => (
                      <tr key={row.id} className="border-b border-[#1e293b] hover:bg-[#1e293b]/30">
                        <td className="py-2 px-2.5 font-mono-tabular">{row.time}</td>
                        <td className="py-2 px-2.5">{row.label}</td>
                        <td className="py-2 px-2.5">{row.target}</td>
                        <td className="py-2 px-2.5 text-right font-mono-tabular">
                          ${row.stake.toFixed(2)}
                        </td>
                        <td
                          className={`py-2 px-2.5 text-right font-mono-tabular font-semibold ${
                            row.profit >= 0 ? 'text-[#22c55e]' : 'text-[#ef4444]'
                          }`}
                        >
                          {row.profit >= 0 ? '+$' : '-$'}
                          {Math.abs(row.profit).toFixed(2)}
                        </td>
                        <td className="py-2 px-2.5">
                          {row.step === 0 ? 'Base' : `Recovery S${row.step}`}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div id="activity" className="bg-[#111827] border border-[#1e293b] rounded-[10px] p-5">
            <h3 className="text-[15px] font-semibold mb-2.5">Activity Log</h3>
            <div className="max-h-[160px] overflow-y-auto font-mono-tabular text-xs text-[#94a3b8] leading-relaxed">
              {logs.length === 0 ? (
                <div>Ready.</div>
              ) : (
                logs.map((entry) => <div key={entry.id}>{entry.text}</div>)
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
