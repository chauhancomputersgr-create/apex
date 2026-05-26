import React, { useState, useEffect, useRef } from 'react';
import { 
  TrendingUp, TrendingDown, DollarSign, ArrowUpRight, ArrowDownRight, 
  Layers, ShieldAlert, Sparkles, Clock, Play, RefreshCw, XCircle, AlertCircle
} from 'lucide-react';
import { User, Trade, PriceTick, sanitizeErrorMessage } from '../types';
import TradingViewChart from './TradingViewChart';

interface DashboardProps {
  user: User;
  onTradeExecuted: () => void;
  prices: {
    BTC: { price: number; high: number; low: number; prevPrice: number };
    GOLD: { price: number; high: number; low: number; prevPrice: number };
  };
}

export default function Dashboard({ user, onTradeExecuted, prices }: DashboardProps) {
  const [selectedAsset, setSelectedAsset] = useState<'BTC' | 'GOLD'>('BTC');
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY');
  const [quantity, setQuantity] = useState<number>(0.1);
  const [leverage, setLeverage] = useState<number>(100);
  const [stopLoss, setStopLoss] = useState<string>('');
  const [takeProfit, setTakeProfit] = useState<string>('');
  const [activeTrade, setActiveTrade] = useState<Trade | null>(null);
  const [recentTrades, setRecentTrades] = useState<Trade[]>([]);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const [editSl, setEditSl] = useState<string>('');
  const [editTp, setEditTp] = useState<string>('');
  const [isUpdatingTargets, setIsUpdatingTargets] = useState<boolean>(false);
  const [targetUpdateMsg, setTargetUpdateMsg] = useState<string>('');
  
  // Chart states
  interface Candle {
    open: number;
    high: number;
    low: number;
    close: number;
    time: string;
  }

  const [timeframe, setTimeframe] = useState<'1m' | '5m' | '15m' | '30m' | '1h' | 'daily'>('15m');
  const [candles, setCandles] = useState<Candle[]>([]);
  const [hoveredCandle, setHoveredCandle] = useState<Candle | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tickCounterRef = useRef<number>(0);
  const [visibleCandlesCount, setVisibleCandlesCount] = useState<number>(40);
  const [chartLoading, setChartLoading] = useState<boolean>(false);

  // Monitor weekday / weekend
  const [currentDay, setCurrentDay] = useState<number>(new Date().getDay()); // 0=Sun, 1=Mon, ..., 6=Sat
  const isWeekend = currentDay === 0 || currentDay === 6;

  // Sync open trade and recent trades
  const fetchTrades = async () => {
    try {
      const res = await fetch(`/api/trades/${user.id}`);
      if (!res.ok) throw new Error();
      const data: Trade[] = await res.json();
      const open = data.find(t => t.status === 'OPEN');
      setActiveTrade(open || null);
      
      // Sort closed descending by time
      const closed = data.filter(t => t.status === 'CLOSED').sort((a,b) => 
        new Date(b.closeTime || '').getTime() - new Date(a.closeTime || '').getTime()
      );
      setRecentTrades(closed.slice(0, 5));
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg !== "Failed to fetch" && msg !== "TypeError: Failed to fetch") {
        console.warn("Could not fetch active trades:", err);
      }
    }
  };

  useEffect(() => {
    fetchTrades();
    const interval = setInterval(fetchTrades, 2000);
    return () => clearInterval(interval);
  }, [user.id]);

  // Sync SL/TP editing fields with active trade updates
  const prevActiveTradeIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (activeTrade) {
      if (prevActiveTradeIdRef.current !== activeTrade.id) {
        setEditSl(activeTrade.stopLoss !== undefined && activeTrade.stopLoss !== null ? String(activeTrade.stopLoss) : '');
        setEditTp(activeTrade.takeProfit !== undefined && activeTrade.takeProfit !== null ? String(activeTrade.takeProfit) : '');
        prevActiveTradeIdRef.current = activeTrade.id;
      }
    } else {
      prevActiveTradeIdRef.current = undefined;
    }
  }, [activeTrade?.id, activeTrade?.stopLoss, activeTrade?.takeProfit]);

  const handleUpdateTargets = async () => {
    if (!activeTrade) return;
    setIsUpdatingTargets(true);
    setTargetUpdateMsg('');
    try {
      const res = await fetch(`/api/trades/${activeTrade.id}/update-sl-tp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stopLoss: editSl !== '' ? parseFloat(editSl) : null,
          takeProfit: editTp !== '' ? parseFloat(editTp) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update targets rejected.");
      setTargetUpdateMsg("Targets updated successfully!");
      fetchTrades();
      onTradeExecuted();
    } catch (err: any) {
      setTargetUpdateMsg(`Error: ${sanitizeErrorMessage(err, "Update targets failed.")}`);
    } finally {
      setIsUpdatingTargets(false);
      setTimeout(() => {
        setTargetUpdateMsg('');
      }, 4000);
    }
  };

  // Adjust defaults when asset changes
  useEffect(() => {
    if (selectedAsset === 'BTC') {
      setQuantity(0.1);
      setStopLoss('');
      setTakeProfit('');
    } else {
      setQuantity(1);
      setStopLoss('');
      setTakeProfit('');
    }
  }, [selectedAsset]);

  // Dynamic Historical Candlestick generator for realistic initial seed data
  const generateHistoricalCandles = (asset: 'BTC' | 'GOLD', tf: '1m' | '5m' | '15m' | '30m' | '1h' | 'daily', currentPrice: number) => {
    const count = 35;
    const list: Candle[] = [];
    
    let stepMult = 1;
    if (tf === '5m') stepMult = 5;
    if (tf === '15m') stepMult = 15;
    if (tf === '30m') stepMult = 30;
    if (tf === '1h') stepMult = 60;
    if (tf === 'daily') stepMult = 1440;

    const baseVal = currentPrice || (asset === 'BTC' ? 77300 : 4555);
    const volFactor = asset === 'BTC' ? 100 : 6.0;
    const tfMult = tf === '1m' ? 1 : tf === '5m' ? 1.8 : tf === '15m' ? 2.8 : tf === '30m' ? 3.8 : tf === '1h' ? 5.5 : 12.0;
    
    let iteratedClose = baseVal - (count * volFactor * tfMult * 0.1);
    const startMs = Date.now() - count * stepMult * 60 * 1000;

    for (let i = 0; i < count; i++) {
      const change = (Math.sin(i / 3) * 0.6 + (Math.random() - 0.5)) * volFactor * tfMult;
      const open = parseFloat(iteratedClose.toFixed(2));
      const close = parseFloat((iteratedClose + change).toFixed(2));
      const high = parseFloat((Math.max(open, close) + Math.random() * (volFactor * 0.4 * tfMult)).toFixed(2));
      const low = parseFloat((Math.min(open, close) - Math.random() * (volFactor * 0.4 * tfMult)).toFixed(2));
      
      const candleTime = new Date(startMs + i * stepMult * 60 * 1000);
      let timeFormatted = '';
      if (tf === 'daily') {
        timeFormatted = candleTime.toLocaleDateString([], { month: 'short', day: 'numeric' });
      } else {
        timeFormatted = candleTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }

      list.push({ open, high, low, close, time: timeFormatted });
      iteratedClose = close;
    }

    if (list.length > 0) {
      const finalCandle = list[list.length - 1];
      finalCandle.close = currentPrice;
      finalCandle.high = Math.max(finalCandle.high, currentPrice);
      finalCandle.low = Math.min(finalCandle.low, currentPrice);
    }

    return list;
  };

  // Adjust candles state when prices are polled and update in real-time
  useEffect(() => {
    const livePrice = prices[selectedAsset]?.price;
    if (!livePrice) return;

    setCandles(prev => {
      if (prev.length === 0) {
        return prev;
      }

      const updated = [...prev];
      const lastCandleIndex = updated.length - 1;
      const lastCandle = { ...updated[lastCandleIndex] };

      // Update the active candle close and outer bounds
      lastCandle.close = livePrice;
      if (livePrice > lastCandle.high) lastCandle.high = livePrice;
      if (livePrice < lastCandle.low) lastCandle.low = livePrice;
      updated[lastCandleIndex] = lastCandle;

      // Increment ticks; close period on tick limit to simulate live canvas progress
      tickCounterRef.current += 1;
      const thresholdTicks = timeframe === '1m' ? 5 : timeframe === '5m' ? 12 : timeframe === '15m' ? 24 : timeframe === '30m' ? 36 : timeframe === '1h' ? 48 : 96;
      
      if (tickCounterRef.current >= thresholdTicks) {
        tickCounterRef.current = 0;
        updated.shift();
        
        const nextTimeObj = new Date();
        let timeFormatted = '';
        if (timeframe === 'daily') {
          timeFormatted = nextTimeObj.toLocaleDateString([], { month: 'short', day: 'numeric' });
        } else {
          timeFormatted = nextTimeObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        
        updated.push({
          open: lastCandle.close,
          high: lastCandle.close,
          low: lastCandle.close,
          close: lastCandle.close,
          time: timeFormatted
        });
      }

      return updated;
    });
  }, [prices, selectedAsset, timeframe]);

  // Handle manual timeframe or asset switch via fetching live data from our proxy endpoint
  useEffect(() => {
    let active = true;
    const fetchCandles = async () => {
      setChartLoading(true);
      try {
        const res = await fetch(`/api/historical-candles?asset=${selectedAsset}&timeframe=${timeframe}`);
        if (res.ok && active) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setCandles(data);
            setHoveredCandle(null);
            tickCounterRef.current = 0;
            setChartLoading(false);
            return;
          }
        }
      } catch (e: any) {
        const msg = e?.message || String(e);
        if (msg !== "Failed to fetch" && msg !== "TypeError: Failed to fetch") {
          console.warn("Live historical candles fetch error:", e);
        }
      }
      
      if (active) {
        // Fallback to client sandbox generator if endpoint or fetch fails
        const activePrice = prices[selectedAsset]?.price || (selectedAsset === 'BTC' ? 77300.00 : 4555.00);
        tickCounterRef.current = 0;
        setCandles(generateHistoricalCandles(selectedAsset, timeframe, activePrice));
        setHoveredCandle(null);
        setChartLoading(false);
      }
    };

    fetchCandles();

    return () => {
      active = false;
    };
  }, [selectedAsset, timeframe]);

  // Handle Canvas Drawing for technical React Candlestick chart (Responsive, multi-timeframe and zoom)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || candles.length === 0) return;

    const container = canvas.parentElement;
    if (!container) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    
    canvas.width = rect.width * dpr;
    canvas.height = 240 * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `240px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = 240;

    ctx.clearRect(0, 0, width, height);

    const paddingRight = 65; 
    const paddingBottom = 22; 
    const paddingTop = 15;
    const paddingLeft = 15;

    const chartWidth = width - paddingRight - paddingLeft;
    const chartHeight = height - paddingTop - paddingBottom;

    // Slice candles based on active zoom level count
    const visibleCandles = candles.slice(-visibleCandlesCount);

    // Canvas background fill
    ctx.fillStyle = document.documentElement.classList.contains('dark') ? '#0c0c0e' : '#fcfcfd';
    ctx.fillRect(0, 0, width, height);

    // Borders
    ctx.strokeStyle = document.documentElement.classList.contains('dark') ? '#1e1e24' : '#e5e5e5';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, width, height);

    // Extract bounds for rendering scaling
    const lowPrices = visibleCandles.map(c => c.low);
    const highPrices = visibleCandles.map(c => c.high);
    const globalMin = Math.min(...lowPrices) * 0.9997;
    const globalMax = Math.max(...highPrices) * 1.0003;
    const priceRange = globalMax - globalMin || 1;

    const getY = (price: number) => {
      return paddingTop + chartHeight - ((price - globalMin) / priceRange) * chartHeight;
    };

    const getX = (index: number) => {
      return paddingLeft + (chartWidth / visibleCandles.length) * index + (chartWidth / visibleCandles.length) / 2;
    };

    // Draw grid lines
    ctx.strokeStyle = document.documentElement.classList.contains('dark') ? 'rgba(38, 38, 38, 0.45)' : 'rgba(215, 215, 215, 0.55)';
    ctx.lineWidth = 0.5;
    
    // Vertical lines
    const gridCols = 8;
    for (let i = 0; i <= gridCols; i++) {
      const x = paddingLeft + (chartWidth / gridCols) * i;
      ctx.beginPath();
      ctx.moveTo(x, paddingTop);
      ctx.lineTo(x, paddingTop + chartHeight);
      ctx.stroke();
    }

    // Horizontal lines + dynamic price labels
    const gridRows = 4;
    ctx.fillStyle = '#888888';
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.textAlign = 'left';

    for (let i = 0; i <= gridRows; i++) {
       const y = paddingTop + (chartHeight / gridRows) * i;
       ctx.beginPath();
       ctx.moveTo(paddingLeft, y);
       ctx.lineTo(paddingLeft + chartWidth, y);
       ctx.stroke();

       const priceVal = globalMax - (priceRange / gridRows) * i;
       ctx.fillText(
         `$${priceVal.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`,
         paddingLeft + chartWidth + 6,
         y + 3
       );
    }

    // Plot candlesticks
    visibleCandles.forEach((c, idx) => {
      const x = getX(idx);
      const openY = getY(c.open);
      const closeY = getY(c.close);
      const highY = getY(c.high);
      const lowY = getY(c.low);

      const isBullish = c.close >= c.open;
      const candleColor = isBullish ? '#10b981' : '#ef4444';

      // 1. Draw central wick
      ctx.strokeStyle = candleColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, highY);
      ctx.lineTo(x, lowY);
      ctx.stroke();

      // 2. Draw body box
      const candleWidth = Math.max(2, (chartWidth / visibleCandles.length) * 0.7);
      const bodyHeight = Math.abs(openY - closeY);
      const bodyY = Math.min(openY, closeY);

      ctx.fillStyle = candleColor;
      ctx.fillRect(x - candleWidth / 2, bodyY, candleWidth, Math.max(1, bodyHeight));

      // 3. Clear body borders slightly for high density layout
      ctx.strokeStyle = document.documentElement.classList.contains('dark') ? '#0c0c0e' : '#ffffff';
      ctx.lineWidth = 0.5;
      ctx.strokeRect(x - candleWidth / 2, bodyY, candleWidth, Math.max(1, bodyHeight));
    });

    // Draw target open trade horizontal line
    if (activeTrade && activeTrade.asset === selectedAsset) {
      const entryY = getY(activeTrade.entryPrice);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(paddingLeft, entryY);
      ctx.lineTo(paddingLeft + chartWidth, entryY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#ef4444';
      ctx.font = '10px Space Grotesk, sans-serif';
      ctx.fillText(`${activeTrade.type} Order Entry: $${activeTrade.entryPrice}`, paddingLeft + 5, entryY - 5);
    }

    // Time timeline indicators
    ctx.fillStyle = '#888888';
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    const intervalLabel = Math.max(2, Math.floor(visibleCandles.length / 6));
    visibleCandles.forEach((c, idx) => {
      if (idx % intervalLabel === 0 && idx < visibleCandles.length - 1) {
        ctx.fillText(c.time, getX(idx), paddingTop + chartHeight + 14);
      }
    });

  }, [candles, selectedAsset, activeTrade, visibleCandlesCount]);

  // Compute stats on-the-fly
  const activePrice = prices[selectedAsset]?.price || 0;
  const isUp = activePrice >= (prices[selectedAsset]?.prevPrice || 0);
  const diffPercent = (((activePrice - (prices[selectedAsset]?.prevPrice || 0)) / (prices[selectedAsset]?.prevPrice || 1)) * 100);

  // Trade ticket calculations
  const rawExposure = activePrice * quantity;
  const marginRequirement = parseFloat((rawExposure / leverage).toFixed(2));

  // Risk precheck alert alerts to fulfill: "har trade par risk management alert zaroor aana chahiye."
  const getRiskCheck = () => {
    const alerts = [];
    alerts.push("Notice: Fixed competition leverage is 100x. Micro movements will have amplified impact.");
    if (marginRequirement > user.balance * 0.25) {
      alerts.push("Critically Aggressive Size: Risky single position!");
    }
    if (!stopLoss) {
      alerts.push("High Risk Alert: Position lacks protective Stop Loss.");
    }
    return alerts;
  };

  const riskChecklist = getRiskCheck();

  const handlePlaceTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (isWeekend) {
      setErrorMsg("Trading is closed during the weekend (Saturday to Sunday only). Competitions are Monday to Friday only.");
      return;
    }

    if (selectedAsset === 'BTC') {
      if (quantity < 0.1 || quantity > 5) {
        setErrorMsg("Trade quantity for BTC must be between 0.1 and 5 units.");
        return;
      }
    } else if (selectedAsset === 'GOLD') {
      if (quantity < 0.01 || quantity > 5) {
        setErrorMsg("Trade quantity for XAUUSD must be between 0.01 and 5 ounces.");
        return;
      }
    }

    setLoading(true);

    try {
      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          asset: selectedAsset,
          type: tradeType,
          quantity,
          leverage,
          stopLoss: stopLoss ? parseFloat(stopLoss) : undefined,
          takeProfit: takeProfit ? parseFloat(takeProfit) : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Execution failed.");
      }

      setSuccessMsg(data.message);
      setStopLoss('');
      setTakeProfit('');
      onTradeExecuted();
    } catch (err: any) {
      setErrorMsg(sanitizeErrorMessage(err, "Execution failed."));
    } finally {
      setLoading(false);
    }
  };

  const handleCloseTrade = async () => {
    if (!activeTrade) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const res = await fetch(`/api/trades/${activeTrade.id}/close`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Close command failed.");

      setSuccessMsg(data.message);
      onTradeExecuted();
    } catch (err: any) {
      setErrorMsg(sanitizeErrorMessage(err, "Close command failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* 2-Columns wide Main Terminal */}
      <div className="lg:col-span-2 space-y-6">
        
        {/* Real-time Asset Ticker Headers */}
        <div className="grid grid-cols-2 gap-4">
          {/* BTC Selector */}
          <button 
            id="btc-asset-tab"
            onClick={() => setSelectedAsset('BTC')}
            className={`p-4 rounded-xl text-left border flex items-center justify-between transition-all outline-none ${
              selectedAsset === 'BTC' 
                ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 dark:border-emerald-500 shadow-md ring-2 ring-emerald-500/10' 
                : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-900/50'
            }`}
          >
            <div>
              <p className="text-xs text-neutral-400 font-mono">CRYPTOCURRENCY</p>
              <p className="text-lg font-bold text-neutral-800 dark:text-neutral-200">Bitcoin / USD</p>
              <div className="flex items-center gap-1.5 mt-1 font-mono text-xs">
                <span className="text-neutral-700 dark:text-neutral-300 font-bold">
                  ${prices.BTC?.price?.toLocaleString(undefined, {minimumFractionDigits: 2})}
                </span>
                <span className={`${prices.BTC?.price >= prices.BTC?.prevPrice ? 'text-emerald-500' : 'text-rose-500'} flex items-center gap-0.5`}>
                  {prices.BTC?.price >= prices.BTC?.prevPrice ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {(((prices.BTC?.price - prices.BTC?.prevPrice) / prices.BTC?.prevPrice) * 100).toFixed(2)}%
                </span>
              </div>
            </div>
            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-950/50 rounded-lg flex items-center justify-center font-bold text-emerald-600 dark:text-emerald-400">
              BTC
            </div>
          </button>

          {/* GOLD Selector */}
          <button 
            id="gold-asset-tab"
            onClick={() => setSelectedAsset('GOLD')}
            className={`p-4 rounded-xl text-left border flex items-center justify-between transition-all outline-none ${
              selectedAsset === 'GOLD' 
                ? 'border-yellow-500 bg-yellow-50/10 dark:bg-yellow-950/10 dark:border-yellow-500 shadow-md ring-2 ring-yellow-500/10' 
                : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-900/50'
            }`}
          >
            <div>
              <p className="text-xs text-neutral-400 font-mono">COMMODITY</p>
              <p className="text-lg font-bold text-neutral-800 dark:text-neutral-200">Gold (XAU/USD)</p>
              <div className="flex items-center gap-1.5 mt-1 font-mono text-xs">
                <span className="text-neutral-700 dark:text-neutral-300 font-bold">
                  ${prices.GOLD?.price?.toLocaleString(undefined, {minimumFractionDigits: 2})}
                </span>
                <span className={`${prices.GOLD?.price >= prices.GOLD?.prevPrice ? 'text-amber-500' : 'text-rose-500'} flex items-center gap-0.5`}>
                  {prices.GOLD?.price >= prices.GOLD?.prevPrice ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {(((prices.GOLD?.price - prices.GOLD?.prevPrice) / prices.GOLD?.prevPrice) * 100).toFixed(2)}%
                </span>
              </div>
            </div>
            <div className="w-10 h-10 bg-yellow-100 dark:bg-yellow-950/30 rounded-lg flex items-center justify-center font-bold text-yellow-600 dark:text-yellow-400">
              XAU
            </div>
          </button>
        </div>

        {/* Live Candle Trend Chart */}
        <div className="p-4 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-500 animate-pulse" />
                Live Market Candlestick Terminal
                {chartLoading && (
                  <RefreshCw className="w-3.5 h-3.5 text-indigo-500 animate-spin ml-1 inline" />
                )}
              </h2>
              <p className="text-xs text-neutral-400 dark:text-neutral-500">Real-time live pricing wicks generator feed</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Timeframe Selectors */}
              <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-950 p-1 rounded-xl border border-neutral-200/50 dark:border-neutral-800/80 max-w-full overflow-x-auto">
                {(['1m', '5m', '15m', '30m', '1h', 'daily'] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`text-[11px] px-2.5 py-1 rounded-lg font-mono font-bold transition-all cursor-pointer uppercase ${
                      timeframe === tf
                        ? 'bg-neutral-800 text-white dark:bg-neutral-800 dark:text-emerald-400 shadow-sm'
                        : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
              
              <span className={`text-xs px-2.5 py-1.5 rounded-xl font-medium flex items-center gap-1 leading-none ${isWeekend ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
                {isWeekend ? 'Market Closed' : 'Active'}
              </span>
            </div>
          </div>

          {/* Real-time Ticker HUD */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2 px-3 py-2 bg-neutral-50 dark:bg-neutral-950/40 rounded-xl mb-3 border border-neutral-100 dark:border-neutral-900/60 font-mono text-[11px]">
            <div className="text-neutral-400 dark:text-neutral-500">
              ASSET: <span className="text-neutral-800 dark:text-neutral-200 font-bold uppercase">{selectedAsset === 'BTC' ? 'BTC/USDT' : 'XAU/USD'}</span>
            </div>
            <div className="text-neutral-400 dark:text-neutral-500">
               PRICE: <span className={`${prices[selectedAsset]?.price >= prices[selectedAsset]?.prevPrice ? 'text-emerald-500' : 'text-rose-500'} font-bold`}>
                 ${prices[selectedAsset]?.price?.toLocaleString(undefined, {minimumFractionDigits: 2})}
               </span>
            </div>
            <div className="text-neutral-400 dark:text-neutral-500">
               HIGH: <span className="text-emerald-500 font-bold">
                 ${prices[selectedAsset]?.high?.toLocaleString(undefined, {minimumFractionDigits: 2})}
               </span>
            </div>
            <div className="text-neutral-400 dark:text-neutral-500">
               LOW: <span className="text-rose-500 font-bold">
                 ${prices[selectedAsset]?.low?.toLocaleString(undefined, {minimumFractionDigits: 2})}
               </span>
            </div>
            <div className="text-neutral-400 dark:text-neutral-500 md:text-right">
               TIMEFRAME: <span className="text-neutral-800 dark:text-neutral-200 font-bold uppercase">{timeframe}</span>
            </div>
          </div>
          
          <div className="relative overflow-hidden rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-150 dark:border-neutral-800/80">
            <TradingViewChart asset={selectedAsset} timeframe={timeframe} />
          </div>
        </div>

        {/* Real-time Open Trade Summary & Performance Summary */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-md font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
            <Layers className="text-indigo-500 w-5 h-5" />
            Live Active Positions Summary
          </h3>

          {activeTrade ? (
            <div className="p-4 rounded-xl border border-rose-100 dark:border-rose-950/40 bg-rose-50/20 dark:bg-rose-950/10 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1 my-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                      activeTrade.type === 'BUY' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400' : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400'
                    }`}>
                      {activeTrade.type}
                    </span>
                    <p className="text-neutral-800 dark:text-neutral-200 font-semibold">{activeTrade.asset === 'GOLD' ? 'XAU/USD' : 'BTC/USD'}</p>
                    <p className="text-xs text-neutral-400 font-mono">Qty: {activeTrade.quantity}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-xs text-neutral-500 dark:text-neutral-400">
                    <p>Entry Price: <strong>${activeTrade.entryPrice.toFixed(2)}</strong></p>
                    <p>Live Price: <strong>${prices[activeTrade.asset].price.toFixed(2)}</strong></p>
                    <p>Leverage: <strong>{activeTrade.leverage}x</strong></p>
                    <p>Margin Held: <strong>${activeTrade.marginUsed.toFixed(2)}</strong></p>
                    <p className="text-rose-600 dark:text-rose-400 font-medium">Stop Loss (SL): <strong>{activeTrade.stopLoss !== undefined && activeTrade.stopLoss !== null ? `$${activeTrade.stopLoss.toFixed(2)}` : 'Not Set'}</strong></p>
                    <p className="text-emerald-600 dark:text-emerald-400 font-medium">Target (TP): <strong>{activeTrade.takeProfit !== undefined && activeTrade.takeProfit !== null ? `$${activeTrade.takeProfit.toFixed(2)}` : 'Not Set'}</strong></p>
                  </div>
                </div>

                <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                  <div className="text-right">
                    <p className="text-xs text-neutral-400">Floating Net P&L</p>
                    <p className={`text-lg font-bold font-mono ${activeTrade.pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {activeTrade.pnl >= 0 ? '+' : ''}${activeTrade.pnl.toLocaleString(undefined, {minimumFractionDigits: 2})}
                    </p>
                  </div>
                  <button 
                    id="close-trade-btn"
                    onClick={handleCloseTrade}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-medium rounded-xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Close Trade
                  </button>
                </div>
              </div>

              {/* Bottom section: SL and TP Custom Target Inputs */}
              <div className="border-t border-neutral-200/50 dark:border-neutral-800/50 pt-3 mt-3">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="w-full md:w-auto flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-6">
                    {/* Stop Loss Input */}
                    <div className="w-full sm:w-auto space-y-1.5">
                      <label className="block text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">
                        Modify Stop Loss (SL)
                      </label>
                      <div className="relative rounded-lg shadow-sm">
                        <input
                          type="number"
                          step="any"
                          value={editSl}
                          onChange={(e) => setEditSl(e.target.value)}
                          placeholder="No Stop Loss"
                          className="block w-full sm:w-40 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:border-indigo-500 focus:ring-indigo-500 outline-none placeholder:text-neutral-400 dark:placeholder:text-neutral-600"
                        />
                      </div>
                    </div>

                    {/* Take Profit / Target Input */}
                    <div className="w-full sm:w-auto space-y-1.5">
                      <label className="block text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">
                        Modify Target (TP)
                      </label>
                      <div className="relative rounded-lg shadow-sm">
                        <input
                          type="number"
                          step="any"
                          value={editTp}
                          onChange={(e) => setEditTp(e.target.value)}
                          placeholder="No Target Limit"
                          className="block w-full sm:w-40 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:border-indigo-500 focus:ring-indigo-500 outline-none placeholder:text-neutral-400 dark:placeholder:text-neutral-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions Block */}
                  <div className="w-full md:w-auto flex flex-row items-center justify-between md:justify-end gap-3 pt-1 md:pt-0">
                    {targetUpdateMsg && (
                      <span className={`text-xs font-medium font-sans animate-fade-in ${
                        targetUpdateMsg.startsWith('Error') ? 'text-rose-500' : 'text-emerald-500'
                      }`}>
                        {targetUpdateMsg}
                      </span>
                    )}
                    <button
                      onClick={handleUpdateTargets}
                      disabled={isUpdatingTargets}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium rounded-xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                    >
                      {isUpdatingTargets ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          Modifying...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          Set Target & SL
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl p-8 text-center text-neutral-400">
              <RefreshCw className="w-8 h-8 opacity-25 mx-auto mb-2 animate-spin" />
              <p className="text-xs">No active positions currently. Deploy resources below to start compiling score metric rankings.</p>
            </div>
          )}

          {/* Trade History Log */}
          <div>
            <h4 className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 mb-2 uppercase tracking-wide">Recent Realised Gains/Losses</h4>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {recentTrades.map((t) => (
                <div key={t.id} className="py-2.5 flex justify-between items-center text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-neutral-700 dark:text-neutral-300">{t.asset === 'GOLD' ? 'XAU/USD' : 'BTC/USD'} {t.type}</p>
                    <p className="text-[10px] text-neutral-400 font-mono">Entry: ${t.entryPrice.toFixed(2)} → Exit: ${t.exitPrice?.toFixed(2)}</p>
                  </div>
                  <div className="text-right font-mono">
                    <p className={`font-bold ${t.pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {t.pnl >= 0 ? '+' : ''}${t.pnl.toFixed(2)}
                    </p>
                    <p className="text-[9px] text-neutral-400">{new Date(t.closeTime || '').toLocaleDateString()} {new Date(t.closeTime || '').toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                  </div>
                </div>
              ))}
              {recentTrades.length === 0 && (
                <p className="text-xs text-neutral-400 p-2 text-center">Your trade closures history is empty.</p>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* Side Column: Trade Ticket Form */}
      <div className="space-y-6">
        <div className="p-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm">
          <h3 className="text-md font-semibold text-neutral-800 dark:text-neutral-200 mb-4 flex items-center justify-between">
            <span>Competition Order Ticket</span>
            <span className="text-xs px-2 py-0.5 font-mono bg-indigo-500/10 text-indigo-500 dark:text-indigo-400 rounded">
              USD Balance Only
            </span>
          </h3>

          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/50 rounded-xl text-rose-800 dark:text-rose-400 text-xs mb-4 flex items-start gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/50 rounded-xl text-emerald-800 dark:text-emerald-400 text-xs mb-4">
              {successMsg}
            </div>
          )}

          <form onSubmit={handlePlaceTrade} className="space-y-4">
            
            {/* Bid/Ask Toggle */}
            <div className="grid grid-cols-2 gap-2 bg-neutral-100 dark:bg-neutral-950 p-1 rounded-xl">
              <button
                type="button"
                id="buy-ticket-btn"
                onClick={() => setTradeType('BUY')}
                className={`py-2 px-3 font-semibold rounded-lg text-xs transition-all cursor-pointer ${
                  tradeType === 'BUY' 
                    ? 'bg-emerald-500 text-white shadow-sm' 
                    : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-300'
                }`}
              >
                BUY (Long)
              </button>
              <button
                type="button"
                id="sell-ticket-btn"
                onClick={() => setTradeType('SELL')}
                className={`py-2 px-3 font-semibold rounded-lg text-xs transition-all cursor-pointer ${
                  tradeType === 'SELL' 
                    ? 'bg-rose-500 text-white shadow-sm' 
                    : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-300'
                }`}
              >
                SELL (Short)
              </button>
            </div>

            {/* Asset Price Display inside Ticket */}
            <div className="bg-neutral-50 dark:bg-neutral-950 p-3 rounded-xl border border-neutral-100 dark:border-neutral-900">
              <div className="flex justify-between items-center text-xs text-neutral-400">
                <span>Direct Index Price</span>
                <span className="font-mono">{selectedAsset} Spot price</span>
              </div>
              <p className="text-xl font-mono font-bold mt-1 text-neutral-800 dark:text-neutral-100">
                ${activePrice?.toLocaleString()}
              </p>
            </div>

            {/* Size inputs */}
            <div>
              <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 flex justify-between mb-1.5">
                <span>Trade Quantity Units</span>
                <span className="text-neutral-400 font-mono">
                  {selectedAsset === 'BTC' ? 'Limit: 0.1 - 5 units (BTC)' : 'Limit: 0.01 - 5 ounces (XAUUSD)'}
                </span>
              </label>
              <input
                type="number"
                step={selectedAsset === 'BTC' ? '0.1' : '0.01'}
                min={selectedAsset === 'BTC' ? '0.1' : '0.01'}
                max="5"
                value={quantity}
                onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
                className="w-full text-sm font-mono px-3.5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-neutral-800 dark:text-neutral-200 outline-none"
              />
            </div>

            {/* Fixed Leverage indicator */}
            <div className="bg-neutral-50 dark:bg-neutral-950 p-3.5 rounded-xl border border-neutral-100 dark:border-neutral-900 flex justify-between items-center text-xs">
              <span className="font-semibold text-neutral-500 dark:text-neutral-400">Competition Leverage</span>
              <span className="font-mono text-indigo-500 dark:text-indigo-400 font-bold bg-indigo-500/10 dark:bg-indigo-950 px-2 py-1 rounded-lg border border-indigo-500/20">100x (Fixed)</span>
            </div>

            {/* Position details summaries and Risk Management Checks */}
            <div className="p-3 rounded-xl bg-indigo-50/20 dark:bg-neutral-950/40 border border-neutral-100 dark:border-neutral-800 text-xs space-y-1.5 font-mono">
              <div className="flex justify-between text-neutral-500 dark:text-neutral-400">
                <span>Full Contract Exposure:</span>
                <span className="text-neutral-800 dark:text-neutral-200 font-bold">${rawExposure.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
              </div>
              <div className="flex justify-between text-neutral-500 dark:text-neutral-400">
                <span>Req. Demo Cash Margin:</span>
                <span className="text-neutral-800 dark:text-neutral-200 font-bold">${marginRequirement.toLocaleString(undefined, {maximumFractionDigits: 2})}</span>
              </div>
            </div>

            {/* Risk Alerts Checklist strictly required: "har trade par risk management alert zaroor aana chahiye" */}
            <div className="border border-amber-100 dark:border-amber-950/20 bg-amber-50/10 dark:bg-amber-950/5 p-3 rounded-xl space-y-2">
              <p className="text-[11px] font-bold text-amber-600 dark:text-amber-500 flex items-center gap-1 uppercase tracking-wider">
                <ShieldAlert className="w-3.5 h-3.5" />
                Risk Assessment Alerts ({riskChecklist.length})
              </p>
              {riskChecklist.map((alert, idx) => (
                <div key={idx} className="flex gap-1.5 text-[10px] text-neutral-500 dark:text-neutral-400">
                  <span className="text-amber-500 shrink-0">•</span>
                  <span>{alert}</span>
                </div>
              ))}
              {riskChecklist.length === 0 && (
                <p className="text-[10px] text-emerald-500">Perfect hedge parameters. No critical trade risk alerts detected.</p>
              )}
            </div>

            {/* Stop Loss (SL) & Take Profit (TP) */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Stop Loss ($)</label>
                <input
                  type="number"
                  placeholder="Optional Protective SL"
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2 bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Take Profit ($)</label>
                <input
                  type="number"
                  placeholder="Target profit tp"
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2 bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-xl outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              id="confirm-trade-btn"
              disabled={loading || user.isLiquidated}
              className={`w-full py-3 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 cursor-pointer shadow-md active:translate-y-0.5 transition-all ${
                loading 
                  ? 'bg-neutral-400 cursor-not-allowed' 
                  : user.isLiquidated
                    ? 'bg-rose-950/50 text-neutral-400 cursor-not-allowed'
                    : tradeType === 'BUY'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {loading ? (
                <span>Executing Ticket...</span>
              ) : user.isLiquidated ? (
                <span>Locked - Limit Breached</span>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  Place {tradeType} Order
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
