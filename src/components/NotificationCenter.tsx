import React from 'react';
import { Bell, Info, AlertTriangle, CheckCircle, Mail, DollarSign } from 'lucide-react';
import { User, Trade } from '../types';

interface NotificationCenterProps {
  user: User;
  trades: Trade[];
  leaderboardRank: number;
  totalTraders: number;
}

export default function NotificationCenter({
  user,
  trades,
  leaderboardRank,
  totalTraders,
}: NotificationCenterProps) {
  // Compute some warning thresholds
  const dailyDrawdownPercent = ((user.dailyStartingBalance - user.equity) / user.dailyStartingBalance) * 100;
  const totalLossPercent = ((10000 - user.equity) / 10000) * 100;
  const totalProfit = user.equity - user.initialBalance;

  const showDailyWarning = dailyDrawdownPercent >= 7 && dailyDrawdownPercent < 10;
  const showDailyLiquidation = user.isLiquidated && dailyDrawdownPercent >= 10;
  
  const showLossWarning = totalLossPercent >= 40 && totalLossPercent < 50;
  const showLossLiquidation = user.isLiquidated && totalLossPercent >= 50;

  return (
    <div className="space-y-4">
      {/* Dynamic Drawdown Monitor Card */}
      <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/50 dark:bg-neutral-900/50 backdrop-blur-sm shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-500 animate-pulse" />
            Live Competition Directives
          </h3>
          <span className="text-xs bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full font-medium">
            Active Week
          </span>
        </div>

        <div className="space-y-3">
          {/* Daily Drawdown Indicator */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                Daily Drawdown (Max 10%)
                <Info className="w-3 h-3 text-neutral-400 group relative cursor-help" />
              </span>
              <span className={`font-mono font-medium ${dailyDrawdownPercent >= 8 ? 'text-rose-500' : 'text-neutral-700 dark:text-neutral-300'}`}>
                {dailyDrawdownPercent > 0 ? dailyDrawdownPercent.toFixed(2) : '0.00'}%
              </span>
            </div>
            <div className="w-full bg-neutral-200 dark:bg-neutral-800 h-2 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-500 ${dailyDrawdownPercent >= 8 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                style={{ width: `${Math.min(100, Math.max(0, (dailyDrawdownPercent / 10) * 100))}%` }}
              />
            </div>
          </div>

          {/* Total Loss Indicator */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-neutral-500 dark:text-neutral-400">Total Account Loss (Max 50%)</span>
              <span className={`font-mono font-medium ${totalLossPercent >= 40 ? 'text-rose-500' : 'text-neutral-700 dark:text-neutral-300'}`}>
                {totalLossPercent > 0 ? totalLossPercent.toFixed(2) : '0.00'}%
              </span>
            </div>
            <div className="w-full bg-neutral-200 dark:bg-neutral-800 h-2 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-500 ${totalLossPercent >= 40 ? 'bg-rose-500' : 'bg-amber-500'}`}
                style={{ width: `${Math.min(100, Math.max(0, (totalLossPercent / 50) * 100))}%` }}
              />
            </div>
          </div>

          {/* Total Profit Option */}
          <div className="border-t border-neutral-100 dark:border-neutral-800/60 pt-2.5 mt-2">
            <div className="flex justify-between items-center text-xs">
              <span className="text-neutral-500 dark:text-neutral-400 font-semibold uppercase tracking-wider text-[10px]">Total Profit / Loss</span>
              <span className={`font-mono font-bold text-sm ${totalProfit >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                {totalProfit >= 0 ? '+' : ''}${totalProfit.toLocaleString(undefined, {minimumFractionDigits: 2})}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Critical Alerts Banner List */}
      <div className="space-y-2">
        {showDailyWarning && (
          <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-lg text-amber-800 dark:text-amber-400 text-xs">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 animate-bounce" />
            <div>
              <p className="font-semibold">Critically Near Daily Drawdown Limit!</p>
              <p className="opacity-90">Daily losses have reached {dailyDrawdownPercent.toFixed(1)}%. Account locks automatically at 10%.</p>
            </div>
          </div>
        )}

        {showDailyLiquidation && (
          <div className="flex items-start gap-3 p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 rounded-lg text-rose-800 dark:text-rose-400 text-xs">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold uppercase tracking-wider">Account Liquidated (Daily Limit breached)</p>
              <p className="opacity-90">Daily starting balance was ${user.dailyStartingBalance.toLocaleString()}. Current equity hit 10% maximum loss boundary.</p>
            </div>
          </div>
        )}

        {showLossWarning && (
          <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-lg text-amber-800 dark:text-amber-400 text-xs">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 animate-bounce" />
            <div>
              <p className="font-semibold">Approaching Competition Exit Limit!</p>
              <p className="opacity-90">Overall loss is {totalLossPercent.toFixed(1)}% of your initial capital. Limit is 50% max.</p>
            </div>
          </div>
        )}

        {showLossLiquidation && (
          <div className="flex items-start gap-3 p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 rounded-lg text-rose-800 dark:text-rose-400 text-xs">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold uppercase tracking-wider">Account Disabled - 50% Rule Breach</p>
              <p className="opacity-90">Total equity has dropped below $5,000. Under tournament rules, your account is permanently deactivated.</p>
            </div>
          </div>
        )}

        {/* Standard Rank Information Updates */}
        {leaderboardRank > 0 && !user.isLiquidated && (
          <div className="flex items-start gap-3 p-3 bg-emerald-50 dark:bg-emerald-950/10 border border-emerald-200 dark:border-emerald-900/30 rounded-lg text-emerald-800 dark:text-emerald-400 text-xs shadow-sm">
            <CheckCircle className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" />
            <div className="flex-1">
              <div className="flex justify-between">
                <p className="font-semibold">Leaderboard Ranking Update</p>
                {user.emailNotifications && (
                  <span className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-500 uppercase font-mono font-bold shrink-0">
                    <Mail className="w-3 h-3" /> Emailed
                  </span>
                )}
              </div>
              <p className="opacity-90 mt-0.5">Your profile is currently standing at **Rank #{leaderboardRank}** out of {totalTraders} active competitors in this week's gold/crypto division.</p>
            </div>
          </div>
        )}
      </div>

      {/* Rules Cheat Sheet */}
      <div className="bg-neutral-50 dark:bg-neutral-900/80 p-3 rounded-xl border border-neutral-100 dark:border-neutral-800 text-xs space-y-2">
        <h4 className="font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1">
          <Info className="w-3.5 h-3.5 text-neutral-400" />
          Tournament Mandates
        </h4>
        <ul className="list-disc pl-4 space-y-1 text-neutral-500 dark:text-neutral-400">
          <li>Daily Drawdown Limit is <strong className="text-neutral-700 dark:text-neutral-300">10% ($1,000 maximum daily shift)</strong></li>
          <li>Total Competition Loss Limit is <strong className="text-neutral-700 dark:text-neutral-300">50% (Lock is at $5,000 Equity)</strong></li>
          <li>Leverage increases drawdown speed. Trade with stop loss to protect rankings.</li>
          <li>We host week-to-week tournaments. New week starts every Monday at 00:00 UTC. Only Monday - Friday active.</li>
        </ul>
      </div>
    </div>
  );
}
