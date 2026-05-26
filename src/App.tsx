import React, { useState, useEffect } from 'react';
import { 
  Trophy, Shield, LogOut, Moon, Sun, Activity, User as UserIcon, Mail, Phone, Lock, 
  UserPlus, Bell, Info, ShieldAlert, Award, Menu, X, Sparkles
} from 'lucide-react';
import { User, Trade, sanitizeErrorMessage } from './types';
import Dashboard from './components/Dashboard';
import Leaderboard from './components/Leaderboard';
import AdminPanel from './components/AdminPanel';
import AnalyticsPanel from './components/AnalyticsPanel';
import NotificationCenter from './components/NotificationCenter';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<'terminal' | 'leaderboard' | 'analytics' | 'admin'>('terminal');
  const [prices, setPrices] = useState<{
    BTC: { price: number; high: number; low: number; prevPrice: number };
    GOLD: { price: number; high: number; low: number; prevPrice: number };
  }>({
    BTC: { price: 77300.0, high: 77700.0, low: 76900.0, prevPrice: 77200.0 },
    GOLD: { price: 4555.00, high: 4575.0, low: 4535.0, prevPrice: 4550.00 }
  });

  // Authentication Fields
  const [loginEmail, setLoginEmail] = useState<string>('9812345678');
  const [loginPassword, setLoginPassword] = useState<string>('pass1');
  const [authError, setAuthError] = useState<string>('');
  const [isRegisterMode, setIsRegisterMode] = useState<boolean>(false);

  // Self Registration Fields
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('');
  const [regSuccess, setRegSuccess] = useState<boolean>(false);
  const [pendingApprovalUser, setPendingApprovalUser] = useState<{
    username: string;
    phone: string;
    email?: string;
    password?: string;
    registeredWeek?: number;
  } | null>(null);

  // General App states
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [globalLeaderboardStats, setGlobalLeaderboardStats] = useState<any>({});
  const [allTradersCount, setAllTradersCount] = useState<number>(5);
  const [myRank, setMyRank] = useState<number>(1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Admin Gateway State for Hiding and Blurring Admin Panel Portal
  const [showAdminGateway, setShowAdminGateway] = useState<boolean>(false);
  const [adminPIN, setAdminPIN] = useState<string>('');
  const [isAdminGatewayUnlocked, setIsAdminGatewayUnlocked] = useState<boolean>(false);
  const [adminGatewayError, setAdminGatewayError] = useState<string>('');

  // Quick initial theme setup
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Polling Price Tweak & Profile refresh
  useEffect(() => {
    const fetchPrices = async () => {
      try {
        const pRes = await fetch("/api/prices");
        if (pRes.ok) {
          const pData = await pRes.json();
          setPrices(pData);
        }

        // Maintain correct stats and sync user progress
        const lRes = await fetch("/api/leaderboard");
        if (lRes.ok) {
          const lData = await lRes.json();
          setGlobalLeaderboardStats(lData.rules || {});
          setAllTradersCount(lData.weekly?.length || 5);

          if (currentUser && !currentUser.isAdmin) {
            // Sync user rankings and balances
            const matchedUserWeekly = lData.weekly.find((e: any) => e.userId === currentUser.id);
            if (matchedUserWeekly) {
              setMyRank(matchedUserWeekly.rank);
              
              // Refetch current user parameters to sync liquidation and values
              const uRes = await fetch("/api/admin/users");
              if (uRes.ok) {
                const uData: User[] = await uRes.json();
                const freshUser = uData.find(u => u.id === currentUser.id);
                if (freshUser) {
                  setCurrentUser(freshUser);
                }
              }
            }
          }
        }
      } catch (err: any) {
        // Quietly swallow standard transient 'Failed to fetch' errors that occur during dev server restarts or disconnects
        if (err?.message !== "Failed to fetch" && err?.toString() !== "TypeError: Failed to fetch") {
          console.warn("Could not sync live elements:", err?.message || err);
        }
      }
    };

    fetchPrices();
    const interval = setInterval(fetchPrices, 2500);
    return () => clearInterval(interval);
  }, [currentUser?.id]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId: loginEmail, password: loginPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === "ACCOUNT_PENDING_APPROVAL") {
          setPendingApprovalUser({
            username: data.username,
            phone: data.phone,
            password: data.password,
            registeredWeek: data.registeredWeek
          });
          return;
        }
        throw new Error(data.error || "Login fail");
      }

      setCurrentUser(data.user);
      setActiveTab(data.user.isAdmin ? 'admin' : 'terminal');
    } catch (err: any) {
      setAuthError(sanitizeErrorMessage(err, "Invalid login profile configurations."));
    }
  };

  const handleSelfRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: regEmail, phone: regPhone })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not execute self boarding.");

      setRegSuccess(true);
      setPendingApprovalUser({
        username: data.user.username,
        phone: data.user.phone,
        password: data.user.password,
        email: data.user.email,
        registeredWeek: data.user.registeredWeek
      });
    } catch (err: any) {
      setAuthError(sanitizeErrorMessage(err, "Registration parameter failures."));
    }
  };

  const handleNotificationPreferenceToggle = async () => {
    if (!currentUser) return;
    const nextPref = !currentUser.emailNotifications;
    
    // Optimistic state updates
    setCurrentUser(prev => prev ? { ...prev, emailNotifications: nextPref } : null);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setLoginPassword('');
    setRegSuccess(false);
    setIsRegisterMode(false);
  };

  // Toggle Theme helper
  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  // If user is not logged in, render gorgeous Login screen
  if (!currentUser) {
    return (
      <div className="min-h-screen font-sans bg-neutral-50 dark:bg-neutral-950 transition-colors flex items-center justify-center p-4">
        {/* Subtle decorative grid assets */}
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-50" />
        
        <div className="relative bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-850 rounded-3xl w-full max-w-md p-8 shadow-2xl space-y-6 animate-fadeIn">
          
          {/* Platform Branding Logo */}
          <div className="text-center select-none space-y-1">
            <div className="inline-flex w-12 h-12 bg-indigo-600 dark:bg-indigo-500 rounded-2xl items-center justify-center text-white mb-2 shadow-lg shadow-indigo-600/20">
              <Activity className="w-6 h-6 stroke-[2.5]" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
              Apex Trade Arena
            </h1>
            <p className="text-xs text-neutral-400 dark:text-neutral-500">
              BTC & SPOT GOLD trading competition platform
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-rose-50/50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 rounded-xl text-rose-500 dark:text-rose-400 text-xs text-center font-medium leading-relaxed">
              {authError}
            </div>
          )}

          {pendingApprovalUser ? (
            /* UPI Payment & WhatsApp Screenshot Verification Screen */
            <div className="space-y-5 animate-fadeIn">
              <div className="text-center space-y-2">
                <span className="inline-block px-3 py-1 bg-amber-500/10 text-amber-500 border border-amber-500/10 text-[10px] font-bold rounded-full uppercase tracking-wider font-mono">
                  Pending Verification Approval
                </span>
                <h2 className="text-sm font-bold text-neutral-850 dark:text-neutral-200 uppercase tracking-widest font-mono">
                  Competitor Checkout (₹499)
                </h2>
                <p className="text-xs text-neutral-400">
                  Please complete the ₹499 league fee payment to activate your live trade desk for the upcoming{' '}
                  <span className="text-indigo-600 dark:text-indigo-450 dark:hover:text-indigo-300 font-extrabold font-mono">
                    Week #{pendingApprovalUser?.registeredWeek || (parseInt(globalLeaderboardStats.activeWeeklyCompetition?.replace('Week #', '') || '21') + 1)}
                  </span>{' '}
                  competition starting next Monday.
                </p>
              </div>

              {/* UPI QR & VPA Payment Panel */}
              <div className="bg-neutral-50 dark:bg-neutral-950 border border-neutral-100 dark:border-neutral-850 p-4 rounded-2xl space-y-4 shadow-sm select-all">
                <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                  <span>OFFICIAL UPI ID:</span>
                  <span className="text-indigo-500 font-bold font-mono">₹499.00 ONE-TIME</span>
                </div>
                
                <div className="font-mono text-center text-xs font-bold bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 py-2 rounded-xl text-indigo-600 dark:text-indigo-400 shadow-sm">
                  rajeshchauhan04@ybl
                </div>

                {/* QR Code Container */}
                <div className="flex flex-col items-center justify-center bg-white p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-inner">
                  <p className="text-[10px] text-neutral-500 font-bold mb-2 uppercase tracking-wide">Scan QR Code using PhonePe, GPay, Paytm, etc.</p>
                  <div className="p-2 bg-white rounded-lg border border-neutral-100 shadow-sm">
                    <img 
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=170x170&data=${encodeURIComponent("upi://pay?pa=rajeshchauhan04@ybl&pn=Rajesh%20Chauhan&am=499&cu=INR&tn=Contest%20Registration")}`} 
                      alt="UPI QR Code" 
                      className="w-[170px] h-[170px]"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <p className="text-[9px] text-neutral-400 mt-2 text-center font-semibold text-amber-600 dark:text-amber-500">
                    💡 Desktop users can scan directly. Mobile users can take a screenshot and import it in any UPI App!
                  </p>
                </div>
                
                {/* Mobile Direct Pay Option */}
                <a 
                  href="upi://pay?pa=rajeshchauhan04@ybl&pn=Rajesh%20Chauhan&am=499&cu=INR&tn=Contest%20Registration"
                  className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-[11px] font-mono flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition-colors text-center"
                >
                  ⚡ OR PAY DIRECTLY VIA UPI APP
                </a>
              </div>

              {/* Secure Credentials Note */}
              <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-2xl text-xs space-y-2 leading-relaxed">
                <p className="text-[10px] uppercase font-bold text-amber-500 tracking-wider">⚠️ Write down your Credentials!</p>
                <div className="space-y-1 font-mono text-[11px] text-neutral-700 dark:text-neutral-300">
                  <p><strong>Username ID:</strong> <span className="text-indigo-600 dark:text-indigo-400 font-bold select-all bg-white dark:bg-neutral-900 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-850">{pendingApprovalUser.username}</span></p>
                  <p><strong>Password:</strong> <span className="text-indigo-600 dark:text-indigo-400 font-bold select-all bg-white dark:bg-neutral-900 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-850">{pendingApprovalUser.password}</span></p>
                  {pendingApprovalUser.phone && <p><strong>Mobile:</strong> {pendingApprovalUser.phone}</p>}
                </div>
                <p className="text-[10px] opacity-75">
                  Your display name handle is auto-generated as <strong className="text-indigo-500">{pendingApprovalUser.username}</strong>! Use your Username ID or Phone with password to log in once approved.
                </p>
              </div>

              {/* Instructions text & WhatsApp trigger */}
              <div className="space-y-2.5">
                <p className="text-[10.5px] text-neutral-500 dark:text-neutral-400 text-center leading-normal">
                  After successful payment, send your <strong>transaction screenshot</strong> to our administrator WhatsApp for instant activation:
                </p>
                
                <a
                  href={`https://api.whatsapp.com/send?phone=916266007440&text=${encodeURIComponent(
                    `🏆 Hello Admin, I have paid ₹499 for the Week #${pendingApprovalUser?.registeredWeek || globalLeaderboardStats.activeWeeklyCompetition?.replace('Week #', '') || '21'} Weekly Trading Arena. Please approve my account.\n\nUsername ID (Login Check): ${pendingApprovalUser?.username || ''}\nRegistered Mobile ID: ${pendingApprovalUser?.phone || ''}\nRegistered Email: ${pendingApprovalUser?.email || 'None'}\n\nI have attached my successful transaction screenshot below.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer text-center"
                >
                  💬 Send Screenshot to WhatsApp (6266007440)
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setPendingApprovalUser(null);
                    setRegSuccess(false);
                    setIsRegisterMode(false);
                    setAuthError("✅ Registration Submitted! We will approve your trading account as soon as our admin verifies the ₹499 transaction screenshot on WhatsApp. Try logging in shortly.");
                  }}
                  className="w-full py-2.5 mt-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
                >
                  🎯 Paid and Sent Screenshot
                </button>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingApprovalUser(null);
                    setIsRegisterMode(false);
                  }}
                  className="w-full text-center text-xs text-neutral-400 hover:text-indigo-500 underline block cursor-pointer"
                >
                  Back to login screen
                </button>
              </div>
            </div>
          ) : !isRegisterMode ? (
            /* Login Form */
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Mobile Number / Login ID</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-3 w-4 h-4 text-neutral-400" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. 9812345678 (or admin email)"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="w-full text-xs pl-10 pr-4 py-2.5 bg-neutral-100 dark:bg-neutral-950 border border-transparent dark:border-neutral-850 rounded-xl focus:bg-white focus:border-indigo-500 font-medium text-neutral-850 dark:text-neutral-200 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Secure Access Password</label>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 w-4 h-4 text-neutral-400" />
                    <input
                      type="password"
                      required
                      placeholder="Enter 6-char tournament password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full text-xs pl-10 pr-4 py-2.5 bg-neutral-100 dark:bg-neutral-950 border border-transparent dark:border-neutral-850 rounded-xl focus:bg-white focus:border-indigo-500 font-medium text-neutral-850 dark:text-neutral-200 outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                id="login-submit-btn"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-md active:translate-y-0.5 cursor-pointer"
              >
                Access Competition Desk
              </button>

              <p className="text-xs text-center text-neutral-400 mt-4 pt-1">
                Don't have a generated trader login?{' '}
                <button 
                  type="button" 
                  onClick={() => setIsRegisterMode(true)}
                  className="text-indigo-500 font-bold hover:underline select-none cursor-pointer"
                >
                  Register Profile Now
                </button>
              </p>
            </form>
          ) : (
            /* Public self-registration (Self-Onboarding) */
            <form onSubmit={handleSelfRegister} className="space-y-4">
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Email Identification (Compulsory)</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 w-4 h-4 text-neutral-400" />
                    <input
                      type="email"
                      required
                      placeholder="e.g. competitor@gmail.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="w-full text-xs pl-10 pr-4 py-2.5 bg-neutral-100 dark:bg-neutral-950 border border-transparent dark:border-neutral-850 rounded-xl focus:bg-white focus:border-indigo-500 font-medium text-neutral-850 dark:text-neutral-200 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">WhatsApp / Phone Link (Compulsory)</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-3 w-4 h-4 text-neutral-400" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. 9876543210"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      className="w-full text-xs pl-10 pr-4 py-2.5 bg-neutral-100 dark:bg-neutral-950 border border-transparent dark:border-neutral-850 rounded-xl focus:bg-white focus:border-indigo-500 font-medium text-neutral-850 dark:text-neutral-200 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="p-3.5 bg-indigo-50/50 dark:bg-neutral-950/60 rounded-xl text-[10.5px] text-neutral-500 dark:text-neutral-400 leading-relaxed font-sans space-y-1.5">
                <p>⚡ <strong>Auto-Handle:</strong> Your display name handle (e.g. <strong>AT205</strong>) will be generated automatically on submission!</p>
                <p>💡 credited with <strong>$10,000</strong> contest balance. Verification fee of <strong>₹499</strong> applies for the upcoming <strong className="text-indigo-600 dark:text-indigo-400 font-mono">Week #{parseInt(globalLeaderboardStats.activeWeeklyCompetition?.replace('Week #', '') || '21') + 1}</strong> competition starting next Monday.</p>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md active:translate-y-0.5"
              >
                <UserPlus className="w-4 h-4" />
                Register New Profile now
              </button>

              <button
                type="button"
                onClick={() => setIsRegisterMode(false)}
                className="w-full text-center text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 underline block"
              >
                Back to credentials login
              </button>
            </form>
          )}

          {/* Quick theme toggler on login screen */}
          <div className="flex justify-center items-center gap-4 pt-2">
            <button 
              onClick={toggleTheme}
              className="p-2 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-950 text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:hover:text-indigo-300 rounded-full transition-all outline-none cursor-pointer"
              title="Toggle Screen Mode"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* Hidden admin unlock activator */}
            <button
              onClick={() => {
                setShowAdminGateway(true);
                setAdminPIN('');
                setIsAdminGatewayUnlocked(false);
                setAdminGatewayError('');
              }}
              className="p-2 border border-dashed border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-950 text-neutral-300 dark:text-neutral-700 hover:text-indigo-400 dark:hover:text-indigo-300 rounded-full transition-all outline-none cursor-pointer"
              title="Director Portal Link"
            >
              <Shield className="w-4 h-4" />
            </button>
          </div>

        </div>

        {/* Secure Admin Gate modal */}
        {showAdminGateway && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md animate-fadeIn p-4">
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl w-full max-w-sm p-6 shadow-2xl relative space-y-4">
              
              {/* Close button */}
              <button
                onClick={() => setShowAdminGateway(false)}
                className="absolute right-4 top-4 hover:bg-neutral-100 dark:hover:bg-neutral-800 p-1.5 rounded-full text-neutral-400 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-center space-y-1 select-none">
                <div className="inline-flex w-10 h-10 bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 rounded-xl items-center justify-center mb-1">
                  <Lock className="w-5 h-5" />
                </div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 font-mono">
                  Admin Console Area
                </h3>
                <p className="text-[10px] text-neutral-400">
                  Unauthorized access to workspace parameters is restricted
                </p>
              </div>

              {adminGatewayError && (
                <div className="p-2.5 bg-rose-500/10 text-rose-500 border border-rose-500/10 text-[10px] font-bold rounded-lg text-center font-mono">
                  {adminGatewayError}
                </div>
              )}

              {!isAdminGatewayUnlocked ? (
                /* Hidden Gate PIN code Form with blur theme styling */
                <div className="space-y-3">
                  <div className="text-center p-3 bg-neutral-50/80 dark:bg-neutral-950/80 rounded-xl border border-neutral-150 dark:border-neutral-850 backdrop-blur-md">
                    <span className="text-[10px] text-amber-500 font-extrabold uppercase tracking-wider block mb-1">🔒 Locked Workspace</span>
                    <p className="text-[10px] text-neutral-500 leading-normal">
                      Enter the master unlock passcode to unblur and unlock the admin workspace:
                    </p>
                  </div>
                  
                  <input
                    type="password"
                    placeholder="Enter Master Passcode"
                    value={adminPIN}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAdminPIN(val);
                      if (val === '62660' || val.toLowerCase() === 'admin') {
                        setIsAdminGatewayUnlocked(true);
                        setAdminGatewayError('');
                      }
                    }}
                    className="w-full text-center tracking-widest text-xs py-2.5 bg-neutral-100 dark:bg-neutral-950 border border-transparent dark:border-neutral-850 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-bold text-neutral-800 dark:text-neutral-100"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      if (adminPIN === '62660' || adminPIN.toLowerCase() === 'admin') {
                        setIsAdminGatewayUnlocked(true);
                        setAdminGatewayError('');
                      } else {
                        setAdminGatewayError('INCORRECT PASSCODE. PLEASE CONTACT ADMIN.');
                      }
                    }}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs cursor-pointer transition-all"
                  >
                    Unblur Terminal
                  </button>
                </div>
              ) : (
                /* Unblurred Admin Quick Login portal content */
                <div className="space-y-4 animate-fadeIn">
                  <div className="p-3 bg-emerald-500/10 text-emerald-500 border border-emerald-500/10 rounded-xl text-center text-[10.5px] font-bold">
                    🔓 Administrator Workstation Unlocked
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-[10px] text-neutral-400 uppercase font-mono tracking-wider font-bold text-center">Auto-Authentication Controller</p>
                    
                    <button
                      type="button"
                      onClick={async () => {
                        // Trigger direct login as admin
                        setLoginEmail('chauhancomputersgr@gmail.com');
                        setLoginPassword('admin');
                        setShowAdminGateway(false);
                        try {
                          const res = await fetch("/api/auth/login", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ loginId: 'chauhancomputersgr@gmail.com', password: 'admin' })
                          });
                          const data = await res.json();
                          if (!res.ok) throw new Error(data.error);
                          setCurrentUser(data.user);
                          setActiveTab('admin');
                        } catch (err: any) {
                          setAuthError(err.message || "Failed admin login");
                        }
                      }}
                      className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-md cursor-pointer transition-all"
                    >
                      <Shield className="w-3.5 h-3.5" /> Instant Log in as Director
                    </button>

                    <p className="text-[9.5px] text-neutral-450 text-center leading-relaxed">
                      This shortcut bypasses manual credential input securely. Click to immediately enter the Director Panel dashboard.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-800 dark:text-neutral-200 transition-colors duration-300 font-sans flex flex-col">
      
      {/* Dynamic Upper Top Navigation */}
      <header className="sticky top-0 bg-white/90 dark:bg-neutral-900/95 backdrop-blur-md z-40 border-b border-neutral-200 dark:border-neutral-900 select-none transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          
          {/* Logo Brand & Live Tickers */}
          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white rounded-xl flex items-center justify-center shadow-md dark:shadow-indigo-500/10">
                <Activity className="w-5.5 h-5.5 stroke-[2.5] animate-pulse text-indigo-50" />
              </div>
              <div>
                <h1 className="text-sm font-black tracking-tight text-neutral-900 dark:text-neutral-50 uppercase font-sans">
                  Apex Trade Arena
                </h1>
                <div className="flex items-center gap-1">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                  </span>
                  <span className="text-[9px] uppercase tracking-widest font-mono text-neutral-450 font-bold">
                    LIVE MARKET
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Live Tickers - Hidden on extremely small screens */}
            <div className="hidden lg:flex items-center gap-4 pl-4 border-l border-neutral-200 dark:border-neutral-800 font-mono text-[10px]">
              <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-neutral-950 px-2.5 py-1 rounded-lg border border-neutral-150 dark:border-neutral-850">
                <span className="text-neutral-450 font-extrabold uppercase text-[9px]">BTC</span>
                <span className="font-bold text-neutral-800 dark:text-neutral-200">
                  ${prices.BTC.price.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </span>
                {(() => {
                  const change = ((prices.BTC.price - prices.BTC.prevPrice) / prices.BTC.prevPrice) * 100;
                  const isPositive = change >= 0;
                  return (
                    <span className={`font-bold text-[9.5px] ${isPositive ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {isPositive ? '▲' : '▼'}{Math.abs(change).toFixed(2)}%
                    </span>
                  );
                })()}
              </div>

              <div className="flex items-center gap-1.5 bg-neutral-50 dark:bg-neutral-950 px-2.5 py-1 rounded-lg border border-neutral-150 dark:border-neutral-850">
                <span className="text-neutral-450 font-extrabold uppercase text-[9px]">GOLD</span>
                <span className="font-bold text-neutral-800 dark:text-neutral-200">
                  ${prices.GOLD.price.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </span>
                {(() => {
                  const change = ((prices.GOLD.price - prices.GOLD.prevPrice) / prices.GOLD.prevPrice) * 100;
                  const isPositive = change >= 0;
                  return (
                    <span className={`font-bold text-[9.5px] ${isPositive ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {isPositive ? '▲' : '▼'}{Math.abs(change).toFixed(2)}%
                    </span>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Header Action Navigations & Tab Buttons inside Sleek Combined Pill */}
          <div className="hidden md:flex items-center gap-1.5 bg-neutral-55 dark:bg-neutral-950/80 p-1 rounded-2xl border border-neutral-200/60 dark:border-neutral-850/60 shadow-inner">
            {!currentUser.isAdmin && (
              <>
                <button
                  id="tab-terminal-btn"
                  onClick={() => setActiveTab('terminal')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
                    activeTab === 'terminal' 
                      ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-sm border border-neutral-200/50 dark:border-neutral-800/80 font-bold' 
                      : 'text-neutral-450 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                >
                  <span className="relative flex h-2 w-2">
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${activeTab === 'terminal' ? 'bg-emerald-400' : 'bg-neutral-400'}`}></span>
                    <span className={`relative inline-flex rounded-full h-2 w-2 ${activeTab === 'terminal' ? 'bg-emerald-500' : 'bg-neutral-500'}`}></span>
                  </span>
                  Positions Terminal
                </button>

                <button
                  id="tab-leaderboard-btn"
                  onClick={() => setActiveTab('leaderboard')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer ${
                    activeTab === 'leaderboard' 
                      ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-sm border border-neutral-200/50 dark:border-neutral-800/80 font-bold' 
                      : 'text-neutral-450 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                  }`}
                >
                  <Trophy className={`w-3.5 h-3.5 ${activeTab === 'leaderboard' ? 'text-amber-500' : 'text-neutral-450'}`} />
                  Contest Standings
                  {globalLeaderboardStats.activeWeeklyCompetition && (
                    <span className="text-[8.5px] bg-amber-500/15 text-amber-700 dark:text-amber-400 font-extrabold px-1.5 py-0.2 rounded font-mono">
                      {globalLeaderboardStats.activeWeeklyCompetition.toUpperCase().replace("WEEK #", "W")}
                    </span>
                  )}
                </button>

                <button
                  id="tab-analytics-btn"
                  onClick={() => setActiveTab('analytics')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'analytics' 
                      ? 'bg-indigo-600 dark:bg-indigo-600 text-white font-bold shadow-md' 
                      : 'text-neutral-455 dark:text-neutral-400 hover:text-neutral-750 dark:hover:text-neutral-250'
                  }`}
                >
                  <Sparkles className={`w-3.5 h-3.5 ${activeTab === 'analytics' ? 'text-white animate-pulse' : 'text-indigo-500'}`} />
                  AI Advisor
                </button>
              </>
            )}

            {currentUser.isAdmin && (
              <button
                id="tab-admin-btn"
                onClick={() => setActiveTab('admin')}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'admin' 
                    ? 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-950 font-bold' 
                    : 'text-neutral-450 dark:text-neutral-500 hover:text-neutral-750'
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-600" />
                Admin Director
              </button>
            )}
          </div>

          {/* User status, live equity and logout controls */}
          <div className="flex items-center gap-3 shrink-0">
            
            {/* Live Trader Equity and Standing Tag Widget */}
            {currentUser && !currentUser.isAdmin && (
              <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 bg-neutral-55 dark:bg-neutral-950/65 rounded-xl border border-neutral-150 dark:border-neutral-850">
                <div className="text-right">
                  <p className="text-[8.5px] uppercase tracking-wider font-semibold font-mono text-neutral-400">Trading Equity</p>
                  <p className="text-xs font-extrabold text-neutral-850 dark:text-neutral-100 font-mono">
                    ${(currentUser.equity ?? currentUser.balance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="w-px h-6 bg-neutral-200 dark:bg-neutral-800"></div>
                <div className="text-right">
                  <p className="text-[8.5px] uppercase tracking-wider font-semibold font-mono text-neutral-400">My Standings</p>
                  <p className="text-xs font-bold text-amber-500 font-mono flex items-center gap-0.5 justify-end">
                    <Trophy className="w-3 h-3" />
                    #{myRank || 1}
                  </p>
                </div>
              </div>
            )}

            {/* Dark mode toggler */}
            <button 
              onClick={toggleTheme}
              className="p-2 hover:bg-neutral-105 dark:hover:bg-neutral-850 text-neutral-400 dark:text-neutral-500 rounded-full transition-all cursor-pointer border border-transparent hover:border-neutral-200 dark:hover:border-neutral-850"
              title="Toggle Theme Preset"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* User metadata profile tag */}
            <div className="hidden sm:flex items-center gap-2 border-l border-neutral-200 dark:border-neutral-800 pl-3">
              <div className="text-right">
                <p className="text-xs font-bold text-neutral-850 dark:text-neutral-100">{currentUser.username}</p>
                <span className="text-[9px] text-neutral-450 font-mono uppercase bg-neutral-100 dark:bg-neutral-850 px-1 py-0.2 rounded">
                  {currentUser.isAdmin ? 'Director' : 'Arena Trader'}
                </span>
              </div>
              <div className="w-9 h-9 bg-neutral-100 dark:bg-neutral-850 rounded-xl flex items-center justify-center font-black text-indigo-500 shadow-inner border border-neutral-200/50 dark:border-neutral-800/80">
                {currentUser.username[0].toUpperCase()}
              </div>
            </div>

            {/* Logout anchor with sleek hover color scaling */}
            <button
              onClick={handleLogout}
              className="p-2.5 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-red-355 hover:bg-red-50 dark:hover:bg-rose-950/20 text-neutral-450 dark:text-neutral-450 rounded-full shrink-0 cursor-pointer transition-all duration-200 group"
              title="End Trading Session"
            >
              <LogOut className="w-4 h-4 text-rose-500 group-hover:scale-110 transition-transform" />
            </button>

            {/* Mobile hamburger menu activator */}
            <button 
              onClick={() => setMobileMenuOpen(prev => !prev)}
              className="md:hidden p-2 text-neutral-450 hover:text-neutral-800 bg-neutral-100 dark:bg-neutral-900 rounded-full cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

          </div>

        </div>
      </header>

      {/* Mobile Drawer Menu Navigation list */}
      {mobileMenuOpen && (
        <div className="md:hidden sticky top-16 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-900 z-30 p-4 space-y-2 text-center select-none shadow-lg animate-fadeIn">
          {!currentUser.isAdmin && (
            <>
              <button
                onClick={() => { setActiveTab('terminal'); setMobileMenuOpen(false); }}
                className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                  activeTab === 'terminal' 
                    ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white' 
                    : 'text-neutral-500 hover:text-neutral-750'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Positions Terminal
              </button>
              <button
                onClick={() => { setActiveTab('leaderboard'); setMobileMenuOpen(false); }}
                className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                  activeTab === 'leaderboard' 
                    ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white' 
                    : 'text-neutral-500 hover:text-neutral-750'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                Contest Standings
              </button>
              <button
                onClick={() => { setActiveTab('analytics'); setMobileMenuOpen(false); }}
                className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                  activeTab === 'analytics' 
                    ? 'bg-indigo-600 text-white' 
                    : 'text-neutral-500 hover:text-neutral-750'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                AI Agent Advisor
              </button>
            </>
          )}
          {currentUser.isAdmin && (
            <button
              onClick={() => { setActiveTab('admin'); setMobileMenuOpen(false); }}
              className="w-full py-2.5 bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950 rounded-xl text-xs font-bold block"
            >
              Admin Director Terminal
            </button>
          )}
        </div>
      )}

      {/* Primary Account Balances Banner Card (Non-Admin only) */}
      {!currentUser.isAdmin && (
        <section className="bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-900 select-none">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 md:grid-cols-4 gap-4">
            
            {/* Total Balance / Cash */}
            <div>
              <p className="text-[10px] text-neutral-400 font-mono uppercase tracking-wider flex items-center gap-1">
                Demo cash balances
              </p>
              <p className="text-xl font-bold font-mono text-neutral-800 dark:text-neutral-100 mt-0.5">
                ${currentUser.balance.toLocaleString(undefined, {minimumFractionDigits: 2})}
              </p>
            </div>

            {/* Total Equity (Live Portfolio) */}
            <div>
              <p className="text-[10px] text-neutral-400 font-mono uppercase tracking-wider">
                Live Portfolio Equity
              </p>
              <p className="text-xl font-bold font-mono text-indigo-500 mt-0.5">
                ${currentUser.equity.toLocaleString(undefined, {minimumFractionDigits: 2})}
              </p>
            </div>

            {/* Account Status / Safeguard Indicator */}
            <div>
              <p className="text-[10px] text-neutral-400 font-mono uppercase tracking-wider">
                Contests Safeguard Status
              </p>
              <span className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase mt-1.5 px-2 py-0.5 rounded-full ${
                currentUser.isLiquidated 
                  ? 'bg-rose-500/10 text-rose-500' 
                  : 'bg-emerald-500/10 text-emerald-500'
              }`}>
                {currentUser.isLiquidated ? (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" /> Liquidated / Locked
                  </>
                ) : (
                  <>
                    <Activity className="w-3.5 h-3.5" /> Standard Active
                  </>
                )}
              </span>
            </div>

            {/* Email update notification preference toggle */}
            <div>
              <p className="text-[10px] text-neutral-400 font-mono uppercase tracking-wider">
                Contest email updates
              </p>
              <button 
                onClick={handleNotificationPreferenceToggle}
                className="mt-1 text-xs text-neutral-600 dark:text-neutral-300 font-bold hover:underline flex items-center gap-1 cursor-pointer align-left"
              >
                <div className={`w-3.5 h-3.5 rounded border border-neutral-300 flex items-center justify-center ${currentUser.emailNotifications ? 'bg-indigo-500 border-indigo-500 text-white' : ''}`}>
                  {currentUser.emailNotifications && '✓'}
                </div>
                {currentUser.emailNotifications ? 'Emailed Ranking updates Active' : 'Notifications Muted'}
              </button>
            </div>

          </div>
        </section>
      )}

      {/* Main Structural Layout Content panel */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
          
          {/* 3-Column main content view depending on activeTab */}
          <div className="xl:col-span-3">
            {activeTab === 'terminal' && !currentUser.isAdmin && (
              <Dashboard 
                user={currentUser} 
                prices={prices} 
                onTradeExecuted={() => {}} 
              />
            )}
            {activeTab === 'leaderboard' && !currentUser.isAdmin && (
              <Leaderboard currentUser={currentUser} />
            )}
            {activeTab === 'analytics' && !currentUser.isAdmin && (
              <AnalyticsPanel user={currentUser} />
            )}
            {activeTab === 'admin' && currentUser.isAdmin && (
              <AdminPanel 
                adminUser={currentUser} 
                onAdminResetFinished={() => {}} 
              />
            )}
          </div>

          {/* Real-time rules sidebar (Drawdowns, countdowns, tournament active days) */}
          <div className="xl:col-span-1 space-y-6 select-none">
            
            {/* Drawdown notifications & rules guidelines */}
            {!currentUser.isAdmin && (
              <NotificationCenter 
                user={currentUser} 
                trades={[]} 
                leaderboardRank={myRank} 
                totalTraders={allTradersCount} 
              />
            )}

            {currentUser.isAdmin && (
              <div className="p-4 rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 text-xs text-neutral-400 space-y-2">
                <h4 className="font-semibold text-neutral-700 dark:text-neutral-300 uppercase font-mono text-[10px]">Administrative Logs</h4>
                <p>Monitor participant balances, generate passwords, copy credential scripts, and trigger dynamic market index price shocks to audit liqudiation locks.</p>
              </div>
            )}
            
          </div>

        </div>
      </main>

      {/* Aesthetic standard footer layout */}
      <footer className="bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-900 py-6 text-center text-[10px] text-neutral-400 uppercase tracking-widest font-mono">
        <div className="max-w-7xl mx-auto px-4">
          <p>© 2026 Trading Competition Platform • Dolby/UTC Time • dollar-denominated balances only</p>
        </div>
      </footer>

    </div>
  );
}
