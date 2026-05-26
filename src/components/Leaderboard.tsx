import React, { useState, useEffect } from 'react';
import { 
  Trophy, Medal, Share2, Award, Zap, RefreshCw, Twitter, Send, Check, Copy, Download 
} from 'lucide-react';
import { User } from '../types';

interface LeaderboardProps {
  currentUser: User;
}

interface LeaderboardEntry {
  userId: string;
  username: string;
  phone?: string;
  pnl: number;
  pnlPercent: number;
  rank: number;
  balance: number;
  isLiquidated: boolean;
}

const getOrdinalRank = (rank: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = rank % 100;
  return rank <= 0 ? '-' : rank + (s[(v - 20) % 10] || s[v] || s[0]);
};

const formatParticipantPhone = (phone?: string, username?: string) => {
  if (username && username.toUpperCase().startsWith("AT2")) {
    return username;
  }
  if (!phone) {
    let hash = 0;
    const str = username || "Competitor";
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const val = Math.abs(hash).toString();
    const first2 = (val.slice(0, 2) || "98").padStart(2, "9");
    const last4 = (val.slice(-4) || "8888").padStart(4, "0");
    return `${first2}xxxx${last4}`;
  }

  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 6) {
    const first2 = digits.slice(0, 2);
    const last4 = digits.slice(-4);
    const maskedLen = Math.max(1, digits.length - 6);
    const masked = 'x'.repeat(maskedLen);
    return `${first2}${masked}${last4}`;
  }
  return phone;
};

export default function Leaderboard({ currentUser }: LeaderboardProps) {
  const [activeTab, setActiveTab] = useState<'daily' | 'weekly'>('weekly');
  const [dailyEntries, setDailyEntries] = useState<LeaderboardEntry[]>([]);
  const [weeklyEntries, setWeeklyEntries] = useState<LeaderboardEntry[]>([]);
  const [competitionDetails, setCompetitionDetails] = useState<any>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [weeks, setWeeks] = useState<number[]>([]);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  
  // Sharing dynamic card states
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [selectedShareEntry, setSelectedShareEntry] = useState<LeaderboardEntry | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const loadLeaderboard = async (weekNum?: number | null) => {
    setLoading(true);
    try {
      const url = weekNum ? `/api/leaderboard?week=${weekNum}` : "/api/leaderboard";
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setDailyEntries(data.daily);
      setWeeklyEntries(data.weekly);
      setCompetitionDetails(data.rules || {});
      if (data.weeks) {
        setWeeks(data.weeks);
      }
      if (data.rules && data.rules.activeWeeklyCompetition && weekNum === undefined && selectedWeek === null) {
        const match = data.rules.activeWeeklyCompetition.match(/\d+/);
        if (match) {
          setSelectedWeek(parseInt(match[0], 10));
        }
      }
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg !== "Failed to fetch" && msg !== "TypeError: Failed to fetch") {
        console.warn("Could not fetch leaderboard statistics:", err);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard(selectedWeek);
  }, [selectedWeek]);

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/50';
      case 2:
        return 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border border-neutral-300 dark:border-neutral-700';
      case 3:
        return 'bg-amber-700/10 text-amber-700 dark:text-amber-500 border border-amber-700/20';
      default:
        return 'text-neutral-500 dark:text-neutral-500 border border-neutral-100 dark:border-neutral-850';
    }
  };

  const currentRankEntries = activeTab === 'daily' ? dailyEntries : weeklyEntries;

  const getPrizeEstimate = (compRank: number) => {
    const totalMembers = weeklyEntries.length || 0;
    const ratio = totalMembers >= 300 ? 1 : (totalMembers / 300);
    
    let basePrize = 0;
    if (compRank === 1) basePrize = 50000;
    else if (compRank === 2) basePrize = 30000;
    else if (compRank === 3) basePrize = 20000;
    else if (compRank >= 4 && compRank <= 10) basePrize = 5000;
    
    return Math.round(basePrize * ratio);
  };

  const handleShareClick = (entry: LeaderboardEntry) => {
    setSelectedShareEntry(entry);
    setShowShareModal(true);
  };

  const copyShareTemplate = () => {
    if (!selectedShareEntry) return;
    const shareMessage = `🎯 I am ranking #${getOrdinalRank(selectedShareEntry.rank)}! in this week's gold and cryptocurrency trading arena! Portfolio profits: ${selectedShareEntry.pnlPercent >= 0 ? '+' : ''}${selectedShareEntry.pnlPercent}% ($${selectedShareEntry.pnl.toLocaleString()}). Try out the real-time competition simulator here: AI Studio Build Demo Arena!`;
    navigator.clipboard.writeText(shareMessage);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleExportCSV = () => {
    const dataToExport = activeTab === 'weekly' ? weeklyEntries : dailyEntries;
    const tourneyWeek = competitionDetails.activeWeeklyCompetition || `Week #${selectedWeek}`;
    const title = `Apex Arena - ${tourneyWeek} - ${activeTab === 'weekly' ? 'Weekly' : 'Daily'} Leaderboard`;
    
    // Headers for the CSV
    const headers = ["Rank", "Username", "Masked Phone/Handle", "Account Equity ($)", "PnL Gain ($)", "PnL Percentage (%)", "Status"];
    
    const rows = dataToExport.map(entry => [
      entry.rank,
      entry.username,
      formatParticipantPhone(entry.phone, entry.username),
      entry.balance,
      entry.pnl,
      `${entry.pnlPercent >= 0 ? '+' : ''}${entry.pnlPercent}%`,
      entry.isLiquidated ? "Liquidated" : "Active"
    ]);

    // Format fields with quotes to support commas smoothly and safely
    const csvContent = [
      [title],
      [], // spacer
      headers,
      ...rows
    ].map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(",")).join("\n");

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Leaderboard_${tourneyWeek.replace(/\s+/g, '_')}_${activeTab}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      
      {/* Competition Details Header Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        
        {/* Current Active Week Period */}
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm col-span-1">
          <div className="flex items-center gap-2 mb-1.5">
            <Zap className="w-5 h-5 text-indigo-500 animate-pulse" />
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider font-mono">Tournament Division</span>
          </div>
          <p className="text-2xl font-bold text-neutral-800 dark:text-neutral-100 font-mono">
            {competitionDetails.activeWeeklyCompetition || 'Week #21'}
          </p>
          <p className="text-[11px] text-neutral-400 mt-1">
            Runs Monday to Friday. Resets automatically with new balances every Monday.
          </p>
        </div>

        {/* Dynamic User Standings summary */}
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm col-span-1">
          <div className="flex items-center gap-2 mb-1.5">
            <Award className="w-5 h-5 text-emerald-500" />
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider font-mono">My Arena Standing</span>
          </div>
          <p className="text-2xl font-bold text-neutral-800 dark:text-neutral-100 font-mono">
            {currentUser.isLiquidated ? 'LIQUIDATED' : `${getOrdinalRank(weeklyEntries.find(e => e.userId === currentUser.id)?.rank || 0)}`}
          </p>
          <p className="text-[11px] text-neutral-400 mt-1">
            Overall standings based on weekly cash equity performance scores.
          </p>
        </div>

        {/* Weekly Cash Prizes Structure Card */}
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm col-span-1 md:col-span-2 lg:col-span-1 animate-fadeIn flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider font-mono">Weekly Cash Prizes</span>
              </div>
              <span className="text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 px-1.5 py-0.5 rounded font-mono font-bold">
                {weeklyEntries.length}/300 Players
              </span>
            </div>
            
            <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
              <div className="p-1 px-2.5 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/10 flex flex-col justify-center font-semibold">
                <div className="flex justify-between items-center w-full">
                  <span>1st Place</span>
                  <span className="font-mono font-bold">₹{getPrizeEstimate(1).toLocaleString()}</span>
                </div>
                {weeklyEntries.length < 300 && (
                  <span className="text-[9px] opacity-60 line-through self-end font-mono font-medium">₹50,000 Base</span>
                )}
              </div>
              
              <div className="p-1 px-2.5 rounded-lg bg-slate-500/10 text-neutral-700 dark:text-slate-350 border border-slate-500/10 flex flex-col justify-center font-semibold font-sans">
                <div className="flex justify-between items-center w-full">
                  <span>2nd Place</span>
                  <span className="font-mono font-bold">₹{getPrizeEstimate(2).toLocaleString()}</span>
                </div>
                {weeklyEntries.length < 300 && (
                  <span className="text-[9px] opacity-60 line-through self-end font-mono font-medium">₹30,000 Base</span>
                )}
              </div>

              <div className="p-1 px-2.5 rounded-lg bg-amber-700/10 text-amber-800 dark:text-amber-500 border border-amber-700/10 flex flex-col justify-center font-semibold">
                <div className="flex justify-between items-center w-full">
                  <span>3rd Place</span>
                  <span className="font-mono font-bold">₹{getPrizeEstimate(3).toLocaleString()}</span>
                </div>
                {weeklyEntries.length < 300 && (
                  <span className="text-[9px] opacity-60 line-through self-end font-mono font-medium">₹20,000 Base</span>
                )}
              </div>

              <div className="p-1 px-2.5 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/10 flex flex-col justify-center font-semibold">
                <div className="flex justify-between items-center w-full">
                  <span>4-10th</span>
                  <span className="font-mono font-bold">₹{getPrizeEstimate(4).toLocaleString()} ea.</span>
                </div>
                {weeklyEntries.length < 300 && (
                  <span className="text-[9px] opacity-60 line-through self-end font-mono font-medium">₹5,000 Base</span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[10.1px] text-neutral-500 dark:text-neutral-400 leading-snug font-sans">
            {weeklyEntries.length < 300 ? (
              <span>⚠️ Prizes are scaled proportionally (<strong>{((weeklyEntries.length || 0)/3).toFixed(1)}%</strong>) because active competitors count ({weeklyEntries.length}) is under 300. Full prize pool unlocks at 300+ players.</span>
            ) : (
              <span className="text-emerald-500 font-medium">🎉 100% full cash prize pools are unlocked with {weeklyEntries.length} active players!</span>
            )}
          </div>
        </div>

      </div>

      {/* Leaderboard Tables */}
      <div className="p-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm space-y-4">
        
        {/* Toggle + Reload/Excel Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="weekly-leaderboard-tab"
              onClick={() => setActiveTab('weekly')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                activeTab === 'weekly' 
                  ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 shadow-sm' 
                  : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
              }`}
            >
              Weekly Standings
            </button>
            <button
              id="daily-leaderboard-tab"
              onClick={() => setActiveTab('daily')}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                activeTab === 'daily' 
                  ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 shadow-sm' 
                  : 'text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
              }`}
            >
              Daily Standings
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Week Selector Dropdown */}
            {currentUser.isAdmin && weeks.length > 0 && (
              <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-neutral-950 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800">
                <span className="text-[10px] uppercase font-mono tracking-wider text-neutral-400">Week:</span>
                <select
                  value={selectedWeek || ''}
                  onChange={(e) => setSelectedWeek(Number(e.target.value))}
                  className="bg-transparent border-none text-xs font-bold font-mono text-neutral-800 dark:text-neutral-100 focus:outline-none cursor-pointer pr-1"
                >
                  {weeks.map(w => (
                    <option key={w} value={w}>#{w}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Excel Download button */}
            {currentUser.isAdmin && (
              <button 
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold font-sans shadow-sm transition-colors cursor-pointer"
                title="Export current standings to Excel-compatible CSV file"
              >
                <Download className="w-3.5 h-3.5" />
                Excel Export
              </button>
            )}

            {/* Refresh Score button */}
            <button 
              onClick={() => loadLeaderboard(selectedWeek)}
              className="flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400 text-xs hover:text-neutral-800 dark:hover:text-neutral-200 font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-neutral-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-500" />
            Refreshing real-time score lists...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[500px]">
              <thead>
                <tr className="border-b border-neutral-100 dark:border-neutral-800 text-neutral-400 dark:text-neutral-500 tracking-wider uppercase text-[10px]">
                  <th className="py-3 px-2 text-center w-14">Rank</th>
                  <th className="py-3 px-3">Participant</th>
                  <th className="py-3 px-3 text-right">Account Equity</th>
                  <th className="py-3 px-3 text-right">PnL Gain</th>
                  <th className="py-3 px-3 text-center w-20">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50 dark:divide-neutral-800">
                {currentRankEntries.map((entry) => {
                  const isCurrent = entry.userId === currentUser.id;
                  
                  return (
                    <tr 
                      key={entry.userId}
                      className={`group transition-all ${
                        isCurrent 
                          ? 'bg-indigo-50/20 dark:bg-slate-900/30' 
                          : 'hover:bg-neutral-50/50 dark:hover:bg-neutral-850/30'
                      }`}
                    >
                      {/* Rank Column */}
                      <td className="py-3.5 px-2 text-center">
                        <span className={`inline-flex items-center justify-center px-2 py-0.5 rounded-lg text-xs font-bold font-mono ${getRankStyle(entry.rank)}`}>
                          {getOrdinalRank(entry.rank)}
                        </span>
                      </td>

                      {/* Participant username as masked phone */}
                      <td className="py-3.5 px-3 font-semibold text-neutral-800 dark:text-neutral-200">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{formatParticipantPhone(entry.phone, entry.username)}</span>
                          {isCurrent && (
                            <span className="text-[9px] bg-indigo-500/10 text-indigo-500 font-bold px-1.5 py-0.5 rounded uppercase font-mono tracking-wider">
                              You
                            </span>
                          )}
                          {entry.isLiquidated && (
                            <span className="text-[9px] bg-rose-500/10 text-rose-500 font-bold px-1.5 py-0.1 rounded uppercase tracking-wider font-mono flex-shrink-0">
                              Liquidated
                            </span>
                          )}
                          {!entry.isLiquidated && entry.rank === 1 && (
                            <span className="text-[9.5px] bg-amber-500/15 text-amber-700 dark:text-amber-400 font-extrabold px-1.5 py-0.5 rounded font-mono flex-shrink-0" title="Full: ₹50,000">
                              🏆 ₹{getPrizeEstimate(1).toLocaleString()}
                            </span>
                          )}
                          {!entry.isLiquidated && entry.rank === 2 && (
                            <span className="text-[9.5px] bg-slate-400/15 text-slate-600 dark:text-slate-350 font-extrabold px-1.5 py-0.5 rounded font-mono flex-shrink-0" title="Full: ₹30,000">
                              🥈 ₹{getPrizeEstimate(2).toLocaleString()}
                            </span>
                          )}
                          {!entry.isLiquidated && entry.rank === 3 && (
                            <span className="text-[9.5px] bg-amber-700/15 text-amber-800 dark:text-amber-400 font-extrabold px-1.5 py-0.5 rounded font-mono flex-shrink-0" title="Full: ₹20,000">
                              🥉 ₹{getPrizeEstimate(3).toLocaleString()}
                            </span>
                          )}
                          {!entry.isLiquidated && entry.rank >= 4 && entry.rank <= 10 && (
                            <span className="text-[9.5px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-extrabold px-1.5 py-0.5 rounded font-mono flex-shrink-0" title="Full: ₹5,000">
                              ₹{getPrizeEstimate(entry.rank).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Account Equity */}
                      <td className="py-3.5 px-3 text-right font-mono font-medium text-neutral-700 dark:text-neutral-300">
                        ${entry.balance.toLocaleString(undefined, {minimumFractionDigits: 2})}
                      </td>

                      {/* Percent Gain / Dollar Gain */}
                      <td className="py-3.5 px-3 text-right font-mono">
                        <p className={`font-bold ${entry.pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {entry.pnl >= 0 ? '+' : ''}{entry.pnlPercent.toFixed(2)}%
                        </p>
                        <p className="text-[10px] text-neutral-400">
                          {entry.pnl >= 0 ? '+' : ''}${entry.pnl.toLocaleString(undefined, {maximumFractionDigits: 0})}
                        </p>
                      </td>

                      {/* Social sharing actions */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          onClick={() => handleShareClick(entry)}
                          className="p-1 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 transition-colors flex items-center gap-1 mx-auto cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span className="text-[9px] font-semibold">Share</span>
                        </button>
                      </td>

                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

      </div>

      {/* Share Modal Dialog Box */}
      {showShareModal && selectedShareEntry && (
        <div className="fixed inset-0 bg-neutral-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <h3 className="text-md font-bold mb-3 text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
              <Share2 className="w-5 h-5 text-indigo-500" />
              Compile Performance Share-Post
            </h3>

            {/* Dynamic Social Visual Card inside modal */}
            <div className="p-5 rounded-xl bg-gradient-to-br from-neutral-900 via-neutral-950 to-indigo-950 border border-neutral-800 text-white space-y-4 mb-4 text-left">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[10px] uppercase font-bold tracking-widest text-indigo-400 font-mono">Trading Competition Platform</p>
                  <p className="text-sm font-semibold opacity-85 mt-0.5">{competitionDetails.activeWeeklyCompetition || 'Week #21'}</p>
                </div>
                <Trophy className="w-6 h-6 text-yellow-500" />
              </div>

              <div>
                <p className="text-xs text-neutral-400">Competitors Standing</p>
                <p className="text-3xl font-extrabold font-mono text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-amber-500">
                  RANK #{getOrdinalRank(selectedShareEntry.rank)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-neutral-800/80 pt-3">
                <div>
                  <p className="text-[10px] text-neutral-500 font-mono uppercase">Trader handle</p>
                  <p className="text-xs font-bold font-mono">{formatParticipantPhone(selectedShareEntry.phone, selectedShareEntry.username)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-neutral-500 font-mono uppercase">Net Gain percentage</p>
                  <p className="text-xs font-bold font-mono text-emerald-400">+{selectedShareEntry.pnlPercent}%</p>
                </div>
              </div>
            </div>

            {/* Simulated Share intents */}
            <div className="space-y-2 mt-4">
              <p className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 font-mono text-left">Share directly via portals</p>
              
              <div className="flex gap-2">
                <a 
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(
                    `🎯 Just standing Rank #${getOrdinalRank(selectedShareEntry.rank)} in the Gold/Crypto Demo Trading Championship with +${selectedShareEntry.pnlPercent}% returns! Check out current platform standings:`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2.5 bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Twitter className="w-3.5 h-3.5 fill-current" />
                  Twitter
                </a>

                <a 
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                    `🎯 I am currently Rank #${getOrdinalRank(selectedShareEntry.rank)} in the Arena Demo Championship! Net P&L: +${selectedShareEntry.pnlPercent}%. Trade Gold & BTC here:`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              </div>

              <button
                onClick={copyShareTemplate}
                className="w-full py-2.5 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer mt-2"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500" />
                    Share Text copied to Clipboard!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Share Template Card Information
                  </>
                )}
              </button>
            </div>

            <button 
              onClick={() => {
                setShowShareModal(false);
                setSelectedShareEntry(null);
              }}
              className="mt-4 text-xs font-bold text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 underline cursor-pointer"
            >
              Cancel View
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
