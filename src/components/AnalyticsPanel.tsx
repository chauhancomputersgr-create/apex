import React, { useState } from 'react';
import { 
  Sparkles, ShieldCheck, Gauge, TrendingUp, RefreshCw, Star, AlertTriangle, ChevronRight, Award
} from 'lucide-react';
import { User, AnalyticsReport, sanitizeErrorMessage } from '../types';

interface AnalyticsPanelProps {
  user: User;
}

export default function AnalyticsPanel({ user }: AnalyticsPanelProps) {
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const triggerAIAnalysis = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation query was rejected.");
      setReport(data);
    } catch (err: any) {
      setErrorMsg(sanitizeErrorMessage(err, "Failed to make contact with Gemini. Ensure your server environment secrets are declared."));
    } finally {
      setLoading(false);
    }
  };

  // Quick helper to render basic markdown elements (headers, bold text, bullets)
  const renderFormattedAnalysis = (text: string) => {
    if (!text) return null;
    return text.split('\n').map((line, idx) => {
      // Headers
      if (line.startsWith('### ')) {
        return <h4 key={idx} className="text-sm font-bold text-neutral-800 dark:text-neutral-100 mt-4 mb-2">{line.replace('### ', '')}</h4>;
      }
      if (line.startsWith('## ')) {
        return <h3 key={idx} className="text-md font-bold text-neutral-805 dark:text-white mt-5 mb-2.5 border-b border-neutral-100 dark:border-neutral-800 pb-1">{line.replace('## ', '')}</h3>;
      }
      if (line.startsWith('# ')) {
        return <h2 key={idx} className="text-lg font-extrabold text-neutral-900 dark:text-white mt-6 mb-3">{line.replace('# ', '')}</h2>;
      }
      // Bullets
      if (line.startsWith('* ') || line.startsWith('- ')) {
        return (
          <div key={idx} className="flex gap-2 text-xs text-neutral-600 dark:text-neutral-400 my-1 ml-3">
            <span className="text-indigo-400 shrink-0">•</span>
            <span>{line.replace(/^[\*\-]\s+/, '')}</span>
          </div>
        );
      }
      // Empty lines
      if (!line.trim()) {
        return <div key={idx} className="h-2" />;
      }
      // Plain text
      return <p key={idx} className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed my-1.5">{line}</p>;
    });
  };

  // Color mappings
  const getGradeStyle = (grade: string) => {
    switch (grade) {
      case 'A': return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
      case 'B': return 'text-teal-500 bg-teal-500/10 border-teal-500/20';
      case 'C': return 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20';
      case 'D': return 'text-amber-600 bg-amber-500/10 border-amber-500/20';
      default: return 'text-rose-500 bg-rose-500/10 border-rose-500/20';
    }
  };

  const getRiskColor = (risk: string) => {
    if (risk.toUpperCase() === 'LOW') return 'text-emerald-500';
    if (risk.toUpperCase() === 'MEDIUM') return 'text-yellow-500';
    return 'text-rose-500';
  };

  return (
    <div className="space-y-6">
      
      {/* Visual Welcome Core */}
      <div className="p-6 bg-gradient-to-br from-indigo-900 via-indigo-950 to-neutral-950 rounded-2xl border border-indigo-900/40 shadow-lg text-white flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left select-none">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 rounded-full text-xs font-semibold uppercase tracking-wider text-indigo-200">
            <Sparkles className="w-3.5 h-3.5" />
            Artificial Intelligence Insights
          </span>
          <h2 className="text-xl font-bold font-sans">Proprietary Trader Analytics Report</h2>
          <p className="text-xs text-indigo-200 max-w-md">Our integrated Gemini models evaluate leverage allocations, protectiveStop-Loss boundaries, and drawdown proximity metrics instantly.</p>
        </div>

        <button
          onClick={triggerAIAnalysis}
          disabled={loading || user.isLiquidated}
          className={`px-6 py-3 rounded-xl font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
            loading 
              ? 'bg-neutral-800 text-neutral-400 cursor-not-allowed' 
              : user.isLiquidated
                ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                : 'bg-white text-indigo-950 hover:bg-neutral-100 active:scale-95'
          }`}
        >
          {loading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
              Compiling Portfolio Report...
            </>
          ) : (
            <>
              <Gauge className="w-4 h-4" />
              Generate Performance Report
            </>
          )}
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-50/20 dark:bg-rose-950/10 border border-rose-200 dark:border-rose-900/50 rounded-xl text-rose-800 dark:text-rose-400 text-xs text-center">
          {errorMsg}
        </div>
      )}

      {/* Main Analysis Panels */}
      {report ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn">
          
          {/* Side stats Card */}
          <div className="space-y-4">
            
            {/* Overall Score */}
            <div className="p-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm space-y-4 text-center">
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest font-mono">Trader Efficiency Score</p>
              
              <div className="relative inline-flex items-center justify-center">
                {/* Visual Circle Gauge */}
                <svg className="w-28 h-28 transform -rotate-90">
                  <circle cx="56" cy="56" r="48" strokeWidth="8" stroke="#eeeeee" fill="transparent" className="dark:stroke-neutral-800" />
                  <circle 
                    cx="56" 
                    cy="56" 
                    r="48" 
                    strokeWidth="8" 
                    stroke="#4f46e5" 
                    fill="transparent" 
                    strokeDasharray={301.6}
                    strokeDashoffset={301.6 - (301.6 * report.overallScore) / 100}
                    className="transition-all duration-1000 origin-center"
                  />
                </svg>
                <span className="absolute text-2xl font-black text-neutral-800 dark:text-white font-mono">{report.overallScore}/100</span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 text-left">
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-100 dark:border-neutral-800 text-center">
                  <p className="text-[10px] text-neutral-400 uppercase font-mono">Risk Grade</p>
                  <p className={`text-xl font-black mt-0.5 inline-block px-3 py-0.5 rounded border ${getGradeStyle(report.riskGrade)}`}>
                    {report.riskGrade}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-100 dark:border-neutral-800 text-center">
                  <p className="text-[10px] text-neutral-400 uppercase font-mono">Drawdown risk</p>
                  <p className={`text-md font-extrabold mt-1 uppercase ${getRiskColor(report.drawdownRisk)}`}>
                    {report.drawdownRisk}
                  </p>
                </div>
              </div>
            </div>

            {/* Recommendations List */}
            <div className="p-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm space-y-3">
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-widest font-mono">Strategic Directives</h3>
              
              <div className="space-y-3">
                {report.recommendations.map((rec, i) => (
                  <div key={i} className="flex gap-2.5 text-xs text-neutral-600 dark:text-neutral-400">
                    <ChevronRight className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                    <span>{rec}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Main detailed breakdown (2-columns) */}
          <div className="lg:col-span-2 p-6 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm">
            <h3 className="text-sm font-bold text-neutral-400 uppercase tracking-widest font-mono mb-4 flex items-center gap-1.5">
              <Star className="w-4 h-4 text-indigo-500" />
              Institutional Executive Summary
            </h3>

            <div className="space-y-2 select-text cursor-text text-left">
              {renderFormattedAnalysis(report.geminiAnalysis)}
            </div>
          </div>

        </div>
      ) : (
        <div className="p-12 text-center rounded-2xl border-2 border-dashed border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/20">
          <Award className="w-10 h-10 text-neutral-400 dark:text-neutral-500 opacity-40 mx-auto mb-3 animate-pulse" />
          <h3 className="text-sm font-bold text-neutral-700 dark:text-neutral-300">Detailed performance audit pending execution</h3>
          <p className="text-xs text-neutral-400 max-w-sm mx-auto mt-1">Submit your live trades details to the server and trigger the reporting button above to compile a proprietary analysis.</p>
        </div>
      )}

    </div>
  );
}
