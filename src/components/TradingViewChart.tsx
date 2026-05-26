import React, { useEffect, useRef, useState } from 'react';

interface TradingViewChartProps {
  asset: 'BTC' | 'GOLD';
  timeframe: '1m' | '5m' | '15m' | '30m' | '1h' | 'daily';
}

export default function TradingViewChart({ asset, timeframe }: TradingViewChartProps) {
  const containerId = useRef(`tradingview_${Math.random().toString(36).substring(2, 11)}`);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  });

  // Observe theme changes on html element
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const isDark = document.documentElement.classList.contains('dark');
      setTheme(isDark ? 'dark' : 'light');
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => observer.disconnect();
  }, []);

  // Load TradingView script once
  useEffect(() => {
    const existingScript = document.getElementById('tradingview-widget-script');
    const tvWindow = window as any;

    if (existingScript) {
      if (tvWindow.TradingView) {
        setScriptLoaded(true);
      } else {
        const handleLoad = () => {
          setScriptLoaded(true);
        };
        existingScript.addEventListener('load', handleLoad);
        
        const interval = setInterval(() => {
          if (tvWindow.TradingView) {
            setScriptLoaded(true);
            clearInterval(interval);
          }
        }, 100);

        return () => {
          existingScript.removeEventListener('load', handleLoad);
          clearInterval(interval);
        };
      }
      return;
    }

    const script = document.createElement('script');
    script.id = 'tradingview-widget-script';
    script.src = 'https://s3.tradingview.com/tv.js';
    script.type = 'text/javascript';
    script.async = true;
    script.onload = () => {
      setScriptLoaded(true);
    };
    script.onerror = () => {
      console.error('TradingView script failed to load.');
    };
    document.body.appendChild(script);
  }, []);

  // Initialize/Update Widget
  useEffect(() => {
    if (!scriptLoaded) return;

    const tvWindow = window as any;
    if (!tvWindow.TradingView) {
      console.warn('TradingView object not present on window yet');
      const retryInterval = setInterval(() => {
        if (tvWindow.TradingView) {
          setScriptLoaded(false);
          setScriptLoaded(true);
          clearInterval(retryInterval);
        }
      }, 200);
      return () => clearInterval(retryInterval);
    }

    // Map interval to TradingView equivalents
    let interval = '1';
    if (timeframe === '5m') interval = '5';
    else if (timeframe === '15m') interval = '15';
    else if (timeframe === '30m') interval = '30';
    else if (timeframe === '1h') interval = '60';
    else if (timeframe === 'daily') interval = 'D';

    // Map symbol to Binance format or Forex Spot Gold feed
    const symbol = asset === 'GOLD' ? 'OANDA:XAUUSD' : 'BINANCE:BTCUSDT';

    // Create target wrapper clear container because TradingView widget injects iframe matching ID
    const container = document.getElementById(containerId.current);
    if (container) {
      container.innerHTML = ''; // Clear previous widget inside
    }

    try {
      new tvWindow.TradingView.widget({
        autosize: true,
        symbol: symbol,
        interval: interval,
        timezone: 'Etc/UTC',
        theme: theme,
        style: '1', // Candlesticks
        locale: 'en',
        toolbar_bg: theme === 'dark' ? '#0c0c0e' : '#fcfcfd',
        enable_publishing: false,
        hide_side_toolbar: false,
        allow_symbol_change: false,
        container_id: containerId.current,
        studies: [
          'RSI@tv-basicstudies',
          'MASimple@tv-basicstudies'
        ],
        disabled_features: [
          'header_symbol_search',
          'use_localstorage_for_settings'
        ],
        enabled_features: [
          'study_templates'
        ],
        overrides: theme === 'dark' ? {
          "paneProperties.background": "#0c0c0e",
          "paneProperties.vertGridProperties.color": "#16161a",
          "paneProperties.horzGridProperties.color": "#16161a",
        } : {
          "paneProperties.background": "#fcfcfd",
          "paneProperties.vertGridProperties.color": "#f1f1f4",
          "paneProperties.horzGridProperties.color": "#f1f1f4",
        }
      });
    } catch (e) {
      console.error('Error creating TradingView widget:', e);
    }
  }, [scriptLoaded, asset, timeframe, theme]);

  return (
    <div className="w-full h-[400px] bg-neutral-50 dark:bg-neutral-950 rounded-xl relative overflow-hidden transition-all duration-300">
      {!scriptLoaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-neutral-100/50 dark:bg-neutral-950/50 z-10 backdrop-blur-[1px]">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          <span className="text-xs font-mono text-neutral-400">Loading interactive TradingView Terminal...</span>
        </div>
      )}
      <div 
        id={containerId.current} 
        style={{ height: '100%', width: '100%' }}
      />
    </div>
  );
}
