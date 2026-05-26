import React, { useState, useEffect } from 'react';
import { 
  Users, Key, Shield, Send, RefreshCw, Sparkles, Sliders, Play, TrendingDown, Clipboard, Check, Trophy
} from 'lucide-react';
import { User, sanitizeErrorMessage } from '../types';
import Leaderboard from './Leaderboard';

interface AdminPanelProps {
  adminUser: User;
  onAdminResetFinished: () => void;
}

export default function AdminPanel({ adminUser, onAdminResetFinished }: AdminPanelProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  
  // Registration States
  const [newUsername, setNewUsername] = useState<string>('');
  const [newEmail, setNewEmail] = useState<string>('');
  const [newPhone, setNewPhone] = useState<string>('');
  const [regSuccess, setRegSuccess] = useState<User | null>(null);
  const [regError, setRegError] = useState<string>('');
  const [addingUser, setAddingUser] = useState<boolean>(false);

  // Shock State
  const [shockAsset, setShockAsset] = useState<'BTC' | 'GOLD'>('BTC');
  const [shockPercent, setShockPercent] = useState<string>('-5');
  const [shockSuccess, setShockSuccess] = useState<string>('');

  // Weekly reset state
  const [nextWeek, setNextWeek] = useState<string>('22');
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().slice(0, 16));
  const [endDate, setEndDate] = useState<string>(new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16));
  const [resetSuccess, setResetSuccess] = useState<string>('');
  const [resetting, setResetting] = useState<boolean>(false);

  // General States
  const [copiedStates, setCopiedStates] = useState<{ [key: string]: boolean }>({});
  const [leaderboard, setLeaderboard] = useState<{ daily: any[]; weekly: any[] }>({ daily: [], weekly: [] });
  const [leaderboardTab, setLeaderboardTab] = useState<'daily' | 'weekly'>('weekly');
  const [filterWeek, setFilterWeek] = useState<string>('all');
  const [activePanelTab, setActivePanelTab] = useState<'control' | 'leaderboard'>('control');

  // Compute registered weeks from existing users
  const registeredWeeks = Array.from(new Set(users.map(u => Number(u.registeredWeek || 21)))).sort((a: number, b: number) => b - a);

  // Filter users based on selection
  const filteredUsers = users.filter(u => {
    if (filterWeek === 'all') return true;
    return (u.registeredWeek || 21) === parseInt(filterWeek, 10);
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      if (!res.ok) throw new Error();
      const data: User[] = await res.json();
      setUsers(data.filter(u => !u.isAdmin));
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg !== "Failed to fetch" && msg !== "TypeError: Failed to fetch") {
        console.warn("Could not fetch users in admin panel:", err);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchLeaderboard = async () => {
    try {
      const res = await fetch("/api/leaderboard");
      if (res.ok) {
        const data = await res.json();
        setLeaderboard(data);
      }
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg !== "Failed to fetch" && msg !== "TypeError: Failed to fetch") {
        console.warn("Leaderboard fetch error in admin panel:", err);
      }
    }
  };

  const handleRefreshAll = () => {
    fetchUsers();
    fetchLeaderboard();
  };

  const handleToggleApproval = async (traderId: string) => {
    try {
      const res = await fetch("/api/admin/toggle-approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: traderId })
      });
      if (res.ok) {
        fetchUsers();
      }
    } catch (err) {
      console.warn("Could not toggle competitor approval state:", err);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchLeaderboard();
  }, []);

  // Sync brand new automated handle prefix suggestion (AT201, AT202...)
  useEffect(() => {
    const isAutoPrefix = !newUsername || newUsername === 'AT2' || /^AT2\d*$/.test(newUsername);
    if (isAutoPrefix) {
      const atUsers = users.filter(u => u.username.startsWith("AT2"));
      if (atUsers.length === 0) {
        setNewUsername("AT201");
      } else {
        let maxNum = 200;
        for (const u of atUsers) {
          const numPart = u.username.slice(3);
          const parsed = parseInt(numPart, 10);
          if (!isNaN(parsed) && parsed > maxNum) {
            maxNum = parsed;
          }
        }
        setNewUsername("AT2" + (maxNum + 1));
      }
    }
  }, [users]);

  const handleRegisterParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess(null);
    setAddingUser(true);

    try {
      const res = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername,
          email: newEmail,
          phone: newPhone
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not register details.");

      setRegSuccess(data.user);
      setNewUsername('');
      setNewEmail('');
      setNewPhone('');
      fetchUsers();
    } catch (err: any) {
      setRegError(sanitizeErrorMessage(err, "Could not register details."));
    } finally {
      setAddingUser(false);
    }
  };

  const handleApplyShock = async (e: React.FormEvent) => {
    e.preventDefault();
    setShockSuccess('');
    try {
      const res = await fetch("/api/admin/shock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset: shockAsset,
          changePercent: parseFloat(shockPercent)
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Shock target rejected.");
      setShockSuccess(data.message);
    } catch (err: any) {
      setShockSuccess(`Error: ${sanitizeErrorMessage(err, "Shock target rejected.")}`);
    }
  };

  const handleTournamentReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetSuccess('');
    setResetting(true);
    try {
      const res = await fetch("/api/admin/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nextWeekNumber: parseInt(nextWeek),
          startDate,
          endDate
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reset event failed.");
      setResetSuccess(data.message);
      fetchUsers();
      onAdminResetFinished();
    } catch (err: any) {
      setResetSuccess(`Error: ${sanitizeErrorMessage(err, "Reset event failed.")}`);
    } finally {
      setResetting(false);
    }
  };

  const handleCopyCredentials = (trader: User) => {
    const creds = `🏆 Arena Trading Onboarding Credentials\nWebsite: AI Studio Build Trading Arena\nLogin ID (Mobile): ${trader.phone}\nSecure Password: ${trader.password}\n\nStart demo-trading gold & crypto to secure top daily leaderboard rankings!`;
    navigator.clipboard.writeText(creds);
    setCopiedStates(prev => ({ ...prev, [trader.id]: true }));
    setTimeout(() => {
      setCopiedStates(prev => ({ ...prev, [trader.id]: false }));
    }, 2000);
  };

  return (
    <div className="space-y-6">
      
      {/* Quick Security Header Banner */}
      <div className="p-4 bg-indigo-900 border border-indigo-950 text-white rounded-2xl flex items-center gap-3">
        <Shield className="w-8 h-8 text-indigo-400 shrink-0" />
        <div>
          <h2 className="text-sm font-bold tracking-wide uppercase">Institutional Admin Management Console</h2>
          <p className="text-xs text-indigo-200">Generate credentials, reset weekly tournaments, simulate mock pricing shocks, and verify liquidation thresholds.</p>
        </div>
      </div>

      {/* Admin Panel Main Tabs */}
      <div className="flex gap-2 p-1.5 bg-neutral-100 dark:bg-neutral-950 rounded-2xl border border-neutral-200 dark:border-neutral-800">
        <button
          type="button"
          onClick={() => setActivePanelTab('control')}
          className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activePanelTab === 'control'
              ? 'bg-neutral-900 text-white dark:bg-indigo-600 dark:text-white shadow-sm'
              : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
          }`}
        >
          <Sliders className="w-4 h-4" />
          Admin Control Center
        </button>
        <button
          type="button"
          onClick={() => setActivePanelTab('leaderboard')}
          className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activePanelTab === 'leaderboard'
              ? 'bg-neutral-900 text-white dark:bg-indigo-600 dark:text-white shadow-sm'
              : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
          }`}
        >
          <Trophy className="w-4 h-4 text-amber-500" />
          Live Leaderboard & Prizes
        </button>
      </div>

      {activePanelTab === 'control' ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Hand Card: User Registration Management */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-500" />
            Add Competition Participant (Onboarding)
          </h3>

          <form onSubmit={handleRegisterParticipant} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Username Handle</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BullRider"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full text-xs px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 outline-none text-neutral-800 dark:text-neutral-200"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Email Identification</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. competitor@gmail.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full text-xs px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 outline-none text-neutral-800 dark:text-neutral-200"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Mobile WhatsApp / Phone (Compulsory)</label>
              <input
                type="text"
                required
                placeholder="e.g. 9876543210"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="w-full text-xs px-3.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 outline-none text-neutral-800 dark:text-neutral-200"
              />
            </div>

            {regError && <p className="text-xs text-rose-500">{regError}</p>}

            <button
              type="submit"
              disabled={addingUser}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              {addingUser ? 'Generating User Profile...' : 'Auto-Generate Credentials'}
            </button>
          </form>

          {/* Registration Success output prefilled to send */}
          {regSuccess && (
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/10 text-xs space-y-2 mt-4 animate-fadeIn">
              <p className="font-bold text-emerald-600 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                Profile Live on Platform Memory!
              </p>
              <div className="font-mono bg-white dark:bg-neutral-950 p-2.5 rounded-lg border border-emerald-100 text-[11px] text-neutral-700 dark:text-neutral-300">
                <p><strong>Login ID (Mobile):</strong> {regSuccess.phone}</p>
                <p><strong>Auto Password:</strong> {regSuccess.password}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleCopyCredentials(regSuccess)}
                  className="flex-1 py-1.5 border border-neutral-300 dark:border-neutral-800 hover:bg-neutral-100 font-bold dark:hover:bg-neutral-800 rounded bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 text-[10px] flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                >
                  <Clipboard className="w-3.5 h-3.5" />
                  Copy Client Invite Text
                </button>
                <a
                  href={`https://api.whatsapp.com/send?phone=${regSuccess.phone || ''}&text=${encodeURIComponent(
                    `🏆 Welcome ${regSuccess.username}! Onboarded into the Live Gold/BTC Trading Arena.\nLogin Mobile ID: ${regSuccess.phone}\nSecure Password: ${regSuccess.password}`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-[10px] text-center flex items-center justify-center gap-1 shrink-0"
                >
                  Share via WhatsApp
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Right Hand Card: Market Shocks & Tournament Config */}
        <div className="space-y-6">
          
          {/* Market Price Shock triggers */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-500" />
              Simulate Dynamic Market Price Shock
            </h3>
            <p className="text-xs text-neutral-400">Trigger simulated flash crashes or market pumps to verify margin calculations and daily drawdowns on the leaderboard.</p>

            <form onSubmit={handleApplyShock} className="grid grid-cols-3 gap-2">
              <div>
                <select
                  value={shockAsset}
                  onChange={(e: any) => setShockAsset(e.target.value)}
                  className="w-full text-xs px-2.5 py-2.5 bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl outline-none font-bold text-neutral-700 dark:text-neutral-200"
                >
                  <option value="BTC">BTC / USD</option>
                  <option value="GOLD">GOLD Spots</option>
                </select>
              </div>
              <div>
                <input
                  type="number"
                  step="0.5"
                  placeholder="e.g. -15"
                  value={shockPercent}
                  onChange={(e) => setShockPercent(e.target.value)}
                  className="w-full text-xs px-2.5 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 outline-none text-neutral-800 dark:text-neutral-200 font-mono"
                />
              </div>
              <div>
                <button
                  type="submit"
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Punch Shock
                </button>
              </div>
            </form>

            {shockSuccess && (
              <p className="text-xs text-emerald-500 bg-emerald-500/10 p-2 rounded-lg font-mono">
                {shockSuccess}
              </p>
            )}
          </div>

          {/* Tournament Reset scheduler */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-indigo-500 animate-spin" />
              Weekly Tournament Scheduler & Cash Reset
            </h3>
            <p className="text-xs text-neutral-400">Restarts balances to $10,000 for non-admin participants, logs out stale positions, and schedules dates for next week's sequence.</p>

            <form onSubmit={handleTournamentReset} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-neutral-400 block mb-1 uppercase font-mono">Next Week #</label>
                  <input
                    type="number"
                    value={nextWeek}
                    onChange={(e) => setNextWeek(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 outline-none text-neutral-800 dark:text-neutral-200 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-neutral-400 block mb-1 uppercase font-mono">Start Time</label>
                  <input
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full text-[10px] px-2 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 outline-none text-neutral-800 dark:text-neutral-200 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-neutral-400 block mb-1 uppercase font-mono">End Time</label>
                  <input
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full text-[10px] px-2 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 outline-none text-neutral-800 dark:text-neutral-200 font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={resetting}
                  className="px-6 py-2.5 bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-white rounded-xl text-xs font-bold cursor-pointer font-mono"
                >
                  {resetting ? 'Resetting...' : 'RUN RESET'}
                </button>
              </div>
            </form>

            {resetSuccess && (
              <p className="text-[11px] text-indigo-500 bg-indigo-500/10 p-2 rounded-lg font-mono leading-relaxed">
                {resetSuccess}
              </p>
            )}
          </div>

        </div>

      </div>

      {/* Grid: Live Leaderboard + Competitors Registry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Leaderboard Standing Terminal (Col spans 5) */}
        <div className="lg:col-span-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider flex items-center gap-1.5 font-sans">
                <span className="w-1.5 h-3 bg-indigo-500 rounded-full inline-block"></span>
                Lead Terminal Standings
              </h3>
              <p className="text-[10px] text-neutral-400 font-mono">Live dynamic participant rankings</p>
            </div>
            
            <div className="flex bg-neutral-100 dark:bg-neutral-950 p-0.5 rounded-xl border border-neutral-200/50 dark:border-neutral-800/80">
              {(['daily', 'weekly'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLeaderboardTab(tab)}
                  className={`text-[10px] uppercase font-bold px-3 py-1 rounded-lg transition-all cursor-pointer ${
                    leaderboardTab === tab
                      ? 'bg-neutral-800 text-white dark:bg-neutral-850 dark:text-indigo-400 shadow-xs'
                      : 'text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
            {((leaderboardTab === 'daily' ? leaderboard.daily : leaderboard.weekly) || []).map((row: any, idx: number) => {
              const gainSign = row.pnlPercent >= 0 ? '+' : '';
              const gainColor = row.pnlPercent >= 0 ? 'text-emerald-500' : 'text-rose-500';
              const rankColor = idx === 0 
                ? 'bg-amber-500 text-white' 
                : idx === 1 
                  ? 'bg-neutral-300 text-neutral-800' 
                  : idx === 2 
                    ? 'bg-amber-700 text-white' 
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500';

              return (
                <div 
                  key={row.userId || idx} 
                  className="flex items-center justify-between p-3 rounded-xl border border-neutral-100 dark:border-neutral-800 hover:bg-neutral-50/40 dark:hover:bg-neutral-950/20 transition-all"
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold font-mono ${rankColor}`}>
                      {idx + 1}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-neutral-800 dark:text-neutral-100 flex items-center gap-1.5">
                        {row.username}
                        {row.isLiquidated && (
                          <span className="text-[8px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-500 font-sans border border-rose-500/10">
                            BLOCKED
                          </span>
                        )}
                      </p>
                      <p className="text-[9px] text-neutral-400 font-mono">Equity: ${row.balance?.toLocaleString(undefined, { maximumFractionDigits: 1 })}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-xs font-bold font-mono ${gainColor}`}>
                      {gainSign}{row.pnlPercent?.toFixed(2)}%
                    </p>
                    <p className="text-[9px] text-neutral-400 font-mono">PnL: {row.pnl >= 0 ? '+' : ''}${row.pnl?.toLocaleString(undefined, { maximumFractionDigits: 1 })}</p>
                  </div>
                </div>
              );
            })}
            
            {(!leaderboard.daily || leaderboard.daily.length === 0) && (
              <p className="text-center text-xs text-neutral-400 p-8 font-sans">No live standings recorded yet. Launch positions to begin.</p>
            )}
          </div>
        </div>

         {/* Competitors Registry list (Col spans 7) */}
        <div className="lg:col-span-7 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-neutral-800 dark:text-neutral-200 uppercase tracking-wider flex items-center gap-1.5 font-sans">
                <span className="w-1.5 h-3 bg-emerald-500 rounded-full inline-block"></span>
                Competitors registry list ({filteredUsers.length} info)
              </h3>
              <p className="text-[10px] text-neutral-400 font-mono">Authorized accounts config database</p>
            </div>
            
            <div className="flex flex-wrap gap-2 items-center">
              {/* Dynamic Excel CSV Export */}
              <a
                href="/api/admin/export-old-members"
                download
                className="text-[11px] h-8 px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl inline-flex items-center gap-1.5 font-bold cursor-pointer transition-all shadow-sm"
                title="Download spreadsheet report for previous weeks' traders"
              >
                📥 Export Old Members (Excel)
              </a>

              {/* Week filter */}
              <select
                value={filterWeek}
                onChange={(e) => setFilterWeek(e.target.value)}
                className="text-xs h-8 px-2 px-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 text-neutral-700 dark:text-neutral-300 outline-none"
              >
                <option value="all">All Weeks</option>
                {registeredWeeks.map(wk => (
                  <option key={wk} value={wk}>Week #{wk}</option>
                ))}
              </select>

              <button 
                type="button"
                onClick={handleRefreshAll} 
                className="text-xs h-8 px-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800 text-indigo-500 flex items-center gap-1 cursor-pointer transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-neutral-400 p-8 text-center">Loading competitor parameters database list...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[450px]">
                <thead>
                  <tr className="border-b border-rose-50/10 dark:border-neutral-800 text-neutral-400 uppercase tracking-wider text-[10px] font-semibold">
                    <th className="py-2.5 px-2">Trader</th>
                    <th className="py-2.5 px-3">Contact Email</th>
                    <th className="py-2.5 px-3 text-right">Cash / Equity</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50/40 dark:divide-neutral-800/60">
                  {filteredUsers.map((trader) => (
                    <tr key={trader.id} className="hover:bg-neutral-50/40 dark:hover:bg-neutral-900/50">
                      <td className="py-3 px-2">
                        <p className="font-semibold text-neutral-700 dark:text-neutral-200">
                          {trader.username}
                          <span className="ml-1.5 inline-block font-mono text-[8px] bg-indigo-500/10 text-indigo-500 font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                            W#{trader.registeredWeek || 21}
                          </span>
                        </p>
                        <p className="text-[10px] text-neutral-400 font-mono">{trader.password}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-neutral-800 dark:text-neutral-300 max-w-[120px] truncate">{trader.email}</p>
                        <p className="text-[9px] text-neutral-400 font-mono">{trader.phone || 'No phone'}</p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        <p className="text-neutral-600 dark:text-neutral-400">${trader.balance.toFixed(0)}</p>
                        <p className="text-neutral-800 dark:text-neutral-200 font-bold">${trader.equity.toFixed(0)}</p>
                      </td>
                      <td className="py-2 px-3 text-center space-y-1">
                        <div>
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                            trader.isLiquidated 
                              ? 'bg-rose-500/10 text-rose-500 b-rose-300' 
                              : 'bg-emerald-500/10 text-emerald-500'
                          }`}>
                            {trader.isLiquidated ? 'BREACHED' : 'LIVE'}
                          </span>
                        </div>
                        <div>
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                            trader.isApproved !== false 
                              ? 'bg-indigo-500/15 text-indigo-500 border border-indigo-500/10' 
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/10'
                          }`}>
                            {trader.isApproved !== false ? 'APPROVED' : 'PENDING ₹499'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Approval Switch Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleApproval(trader.id)}
                            className={`py-1 px-2.5 rounded text-[9px] font-extrabold transition-all cursor-pointer ${
                              trader.isApproved !== false
                                ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-400 border border-amber-500/20'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                            }`}
                          >
                            {trader.isApproved !== false ? 'Deactivate' : 'Approve (Activate)'}
                          </button>

                          {/* Credentials Copy */}
                          <button
                            type="button"
                            onClick={() => handleCopyCredentials(trader)}
                            className="py-1 px-2 border border-neutral-200 dark:border-neutral-800 rounded bg-white dark:bg-neutral-900 text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-300 transition-colors text-[9px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            {copiedStates[trader.id] ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-500" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Clipboard className="w-3 h-3" />
                                Onboard
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center p-8 text-neutral-400 font-sans">Competition registry is empty. Add a participant above.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
      </>
      ) : (
        <Leaderboard currentUser={adminUser} />
      )}

    </div>
  );
}
