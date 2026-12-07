import React, { useState, useEffect, useRef } from 'react';
import { ObserverPosition } from './types';
import { HeaderControls } from './components/HeaderControls';
import { AlmanacTab } from './components/AlmanacTab';
import { StarChartTab } from './components/StarChartTab';
import { CompassTab } from './components/CompassTab';
import { AccuracyTab } from './components/AccuracyTab';
import { AboutTab } from './components/AboutTab';
import { AdminDashboard } from './components/AdminDashboard';
import { MyHelmTab } from './components/MyHelmTab';
import { initTelemetrySession } from './utils/telemetry';
import { formatNautical, getDeviceTimeAndOffset } from './utils/astronomy';

type AppTab = 'almanac' | 'stars' | 'compass' | 'myhelm' | 'accuracy' | 'about';
const APP_TABS: AppTab[] = ['almanac', 'stars', 'compass', 'myhelm', 'accuracy', 'about'];
const isAppTab = (value: string | null): value is AppTab => value !== null && APP_TABS.some(tab => tab === value);
import { Compass, MapPin, Calendar, Clock, Anchor, Ship, Info, Navigation, Award, LogIn, LogOut, ShieldCheck, Bookmark } from 'lucide-react';
import { 
  loadCachedObserver, 
  saveCachedObserver, 
  loadCachedTab, 
  saveCachedTab 
} from './utils/storage';
import { initSyncEngine, syncAllWithCloud, getSyncQueue, activateUserStorage, hasLocalGuestData, hasStorageImportDecision, markStorageImportDecision, canImportGuestData } from './utils/syncEngine';

import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, increment } from 'firebase/firestore';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const cached = loadCachedTab();
    if (cached && ['almanac', 'stars', 'compass', 'myhelm', 'accuracy', 'about'].includes(cached)) {
      return cached as any;
    }
    return 'almanac';
  });
  const [selectedStar, setSelectedStar] = useState<string>('Vega');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [firstLoginPrompt, setFirstLoginPrompt] = useState<{ show: boolean; pendingCount: number }>({ show: false, pendingCount: 0 });

  // Initialize observer state from localStorage cache if available, else default to Cochin Port, India
  const [observer, setObserver] = useState<ObserverPosition>(() => {
    const cached = loadCachedObserver();
    if (cached) return cached;
    const deviceTime = getDeviceTimeAndOffset();
    return {
      lat: 10.07, // 10° 04.2' N
      lon: 76.36, // 76° 21.6' E
      date: deviceTime.dateStr,
      time: deviceTime.timeStr,
      timezone: deviceTime.offsetHours,
    };
  });

  // Sync observer to local storage whenever it updates
  useEffect(() => {
    saveCachedObserver(observer);
  }, [observer]);

  // Sync active tab to local storage whenever it updates
  useEffect(() => {
    saveCachedTab(activeTab);
  }, [activeTab]);

  // Record site visit
  useEffect(() => {
    const recordVisit = async () => {
      try {
        await setDoc(doc(db, 'logs', 'site_stats'), {
          totalVisits: increment(1),
          lastVisitAt: serverTimestamp()
        }, { merge: true });
      } catch (err) {
        console.error('Failed to log site visit:', err);
      }
    };
    recordVisit();
  }, []);

  const [utcClock, setUtcClock] = useState(() => new Date().toISOString().substring(11, 19));

  useEffect(() => {
    const timer = setInterval(() => {
      setUtcClock(new Date().toISOString().substring(11, 19));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const telemetryCleanupRef = useRef<(() => Promise<void>) | null>(null);
  const telemetryStateRef = useRef({ activeTab, uid: user?.uid });
  useEffect(() => {
    telemetryStateRef.current = { activeTab, uid: user?.uid };
  }, [activeTab, user?.uid]);

  // Initialize and maintain telemetry session
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    let cleanup: (() => Promise<void>) | undefined;
    initTelemetrySession(
      () => telemetryStateRef.current.uid || null,
      () => telemetryStateRef.current.activeTab
    )
      .then(cleanFn => {
        if (active) {
          cleanup = cleanFn;
          telemetryCleanupRef.current = cleanFn;
        } else {
          void cleanFn();
        }
      })
      .catch(err => console.error('Telemetry init error:', err));

    return () => {
      active = false;
      if (cleanup) {
        void cleanup();
        if (telemetryCleanupRef.current === cleanup) telemetryCleanupRef.current = null;
      }
    };
  }, [authReady, user?.uid]);

  // Firebase Auth Listener & Local-First Sync Initialization
  useEffect(() => {
    initSyncEngine();

    let authTransition = 0;
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      const transitionId = ++authTransition;
      setAuthReady(false);
      setUser(currentUser);
      if (currentUser) {
        setUserEmail(currentUser.email || null);

        // Admin status comes only from the token claim
        try {
          const tokenResult = await currentUser.getIdTokenResult();
          setIsAdmin(tokenResult.claims.admin === true);
        } catch {
          setIsAdmin(false);
        }
        if (transitionId !== authTransition) return;

        // Separate this account's local cache from guest and other account data.
        // Keep guest data available until the user explicitly chooses to import it.
        const hasGuestData = hasLocalGuestData();
        const pendingQueue = getSyncQueue();
        activateUserStorage(currentUser.uid, false);
        const accountObserver = loadCachedObserver();
        if (accountObserver) {
          setObserver(accountObserver);
        } else {
          const deviceTime = getDeviceTimeAndOffset();
          setObserver({ lat: 10.07, lon: 76.36, date: deviceTime.dateStr, time: deviceTime.timeStr, timezone: deviceTime.offsetHours });
        }
        const accountTab = loadCachedTab();
        setActiveTab(isAppTab(accountTab) ? accountTab : 'almanac');
        setFirstLoginPrompt({ show: false, pendingCount: 0 });
        if (hasGuestData && canImportGuestData(currentUser.uid) && !hasStorageImportDecision(currentUser.uid)) {
          setFirstLoginPrompt({ show: true, pendingCount: pendingQueue.length });
        } else {
          syncAllWithCloud(currentUser);
        }

        // Load default settings
        try {
          const settingsDoc = await getDoc(doc(db, 'users', currentUser.uid, 'settings', 'default'));
          if (settingsDoc.exists()) {
            const data = settingsDoc.data();
            setObserver(prev => ({
              ...prev,
              lat: typeof data.defaultLat === 'number' ? data.defaultLat : prev.lat,
              lon: typeof data.defaultLon === 'number' ? data.defaultLon : prev.lon,
              timezone: typeof data.defaultTimezone === 'number' ? data.defaultTimezone : prev.timezone,
            }));
          }
        } catch (error) {
          console.error('Failed to load account settings:', error);
        }
        if (transitionId !== authTransition) return;
      } else {
        activateUserStorage(null, false);
        const guestObserver = loadCachedObserver();
        if (guestObserver) setObserver(guestObserver);
        const guestTab = loadCachedTab();
        setActiveTab(isAppTab(guestTab) ? guestTab : 'almanac');
        setFirstLoginPrompt({ show: false, pendingCount: 0 });
        setUserEmail(null);
        setIsAdmin(false);
      }
      if (transitionId === authTransition) setAuthReady(true);
    });
    return () => {
      authTransition++;
      unsubscribe();
    };
  }, []);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = async () => {
    await telemetryCleanupRef.current?.();
    telemetryCleanupRef.current = null;
    await signOut(auth);
  };

  const handleSaveSettings = async () => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid, 'settings', 'default'), {
        userId: user.uid,
        defaultLat: observer.lat,
        defaultLon: observer.lon,
        defaultTimezone: observer.timezone,
        updatedAt: serverTimestamp()
      }, { merge: true });
      alert("Settings saved securely to Firebase!");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/settings/default`);
    }
  };

  if (!authReady) {
    return <div className="min-h-screen bg-[var(--paper)] flex items-center justify-center text-[var(--ink)]">Loading...</div>;
  }

  return (
    <main className="min-h-screen flex flex-col transition-all bg-[var(--paper)]">
      {/* Full-screen Celestial App Wrapper */}
      <div className="w-full flex-1 bg-[var(--paper)] overflow-hidden flex flex-col min-h-screen transition-colors duration-300">
        
        {/* UPPER SHIP HEADER */}
        <header className="bg-[var(--paper-dim)] border-b border-[var(--line)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Ship className="w-6 h-6 text-[var(--brass)]" />
            <div>
              <h1 className="font-serif font-semibold text-lg sm:text-xl text-[var(--ink)] tracking-tight">
                Helm <span className="font-sans font-normal text-xs sm:text-sm text-[var(--brass)] uppercase tracking-wider bg-[var(--paper-dim)] px-2 py-0.5 rounded border border-[var(--line)]">Almanac</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end font-mono text-[10px] text-[var(--ink-soft)] border-r border-[var(--line)] pr-4">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[var(--brass)]" /> {formatNautical(observer.lat, true)} · {formatNautical(observer.lon, false)}
              </span>
              <span className="flex items-center gap-1 mt-0.5">
                <Clock className="w-3 h-3 text-[var(--brass)]" /> {observer.date} @ {observer.time} (LMT)
              </span>
            </div>
            
            {user ? (
              <div className="flex items-center gap-2">
                {user.photoURL && (
                  <img src={user.photoURL} alt="Profile" className="w-8 h-8 rounded-full border border-[var(--line)]" referrerPolicy="no-referrer" />
                )}
                <button
                  onClick={handleLogout}
                  className="p-2 rounded border border-[var(--line)] bg-[var(--card)] hover:border-[var(--brass)] cursor-pointer transition-all flex items-center justify-center gap-1"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4 text-[var(--ink-soft)]" />
                </button>
              </div>
            ) : (
              <button
                onClick={handleLogin}
                className="px-3 py-1.5 rounded border border-[var(--line)] bg-[var(--card)] hover:border-[var(--brass)] cursor-pointer transition-all flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]"
                title="Login to Save Settings"
              >
                <LogIn className="w-4 h-4" />
                <span>Log In</span>
              </button>
            )}
          </div>
        </header>

        {/* MAIN BODY LAYOUT */}
        <article className="flex-1 p-3 sm:p-5 flex flex-col space-y-4">
          
          {/* ASSUMED Observer Controls */}
          <div>
            <HeaderControls observer={observer} onChange={setObserver} />
            {user && (
              <div className="flex justify-end mt-1 mb-3">
                <button
                  onClick={handleSaveSettings}
                  className="text-[10px] font-mono px-3 py-1 bg-[var(--card)] border border-[var(--line)] rounded text-[var(--ink-soft)] hover:text-[var(--ink)] hover:border-[var(--brass)] transition-colors"
                >
                  Save Position to Cloud
                </button>
              </div>
            )}
          </div>

          {/* TAB NAVIGATION ROW */}
          <div className="flex border-b border-[var(--line)] pb-1.5 gap-1.5 sm:gap-2 overflow-x-auto">
            {[
              { id: 'almanac', label: 'Celestial Almanac', icon: Calendar },
              { id: 'stars', label: 'Interactive Star Chart', icon: Compass },
              { id: 'compass', label: 'Compass Error Calc', icon: Navigation },
              { id: 'myhelm', label: 'My Helm', icon: Bookmark },
              { id: 'accuracy', label: 'Admin Dashboard', icon: ShieldCheck },
              { id: 'about', label: 'About', icon: Info }
            ].filter(tab => tab.id !== 'accuracy' || isAdmin || activeTab === 'accuracy').map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-1.5 px-2.5 py-2 text-xs sm:text-sm font-serif font-medium border-b-2 cursor-pointer transition-all shrink-0 ${
                    activeTab === tab.id
                      ? "border-[var(--brass)] text-[var(--brass)] font-semibold"
                      : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)] hover:border-[var(--line)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.label === 'Admin Dashboard' ? 'Admin' : tab.label.split(' ').slice(-1)[0]}</span>
                </button>
              );
            })}
          </div>

          {/* RENDER ACTIVE SCREEN */}
          <div className="flex-1">
            {activeTab === 'almanac' && (
              <AlmanacTab
                observer={observer}
                selectedStarName={selectedStar}
                onSelectStar={setSelectedStar}
              />
            )}
            {activeTab === 'stars' && (
              <div className="relative h-full flex flex-col">
                {!user && (
                  <div className="absolute inset-0 z-10 bg-[var(--paper)]/60 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center rounded-xl">
                    <div className="bg-[var(--card)] p-6 rounded-lg shadow-lg border border-[var(--line)] max-w-sm">
                      <Compass className="w-8 h-8 text-[var(--brass)] mx-auto mb-3" />
                      <h3 className="font-serif text-lg text-[var(--ink)] font-semibold mb-2">Login to Access</h3>
                      <p className="text-sm text-[var(--ink-soft)] mb-4">Please log in to your account to use the interactive star chart.</p>
                      <button onClick={handleLogin} className="px-4 py-2 bg-[var(--brass)] text-[var(--bg-dark)] font-medium rounded hover:opacity-90 transition-opacity flex items-center justify-center gap-2 mx-auto">
                        <LogIn className="w-4 h-4" /> Sign in with Google
                      </button>
                    </div>
                  </div>
                )}
                <div className={`flex-1 transition-opacity ${!user ? 'opacity-30 pointer-events-none' : ''}`}>
                  <StarChartTab
                    observer={observer}
                    selectedStarName={selectedStar}
                    onSelectStar={setSelectedStar}
                  />
                </div>
              </div>
            )}
            {activeTab === 'compass' && (
              <div className="relative h-full flex flex-col">
                {!user && (
                  <div className="absolute inset-0 z-10 bg-[var(--paper)]/60 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center rounded-xl">
                    <div className="bg-[var(--card)] p-6 rounded-lg shadow-lg border border-[var(--line)] max-w-sm">
                      <Navigation className="w-8 h-8 text-[var(--brass)] mx-auto mb-3" />
                      <h3 className="font-serif text-lg text-[var(--ink)] font-semibold mb-2">Login to Access</h3>
                      <p className="text-sm text-[var(--ink-soft)] mb-4">Please log in to your account to use the compass error calculation tools.</p>
                      <button onClick={handleLogin} className="px-4 py-2 bg-[var(--brass)] text-[var(--bg-dark)] font-medium rounded hover:opacity-90 transition-opacity flex items-center justify-center gap-2 mx-auto">
                        <LogIn className="w-4 h-4" /> Sign in with Google
                      </button>
                    </div>
                  </div>
                )}
                <div className={`flex-1 transition-opacity ${!user ? 'opacity-30 pointer-events-none' : ''}`}>
                  <CompassTab
                    observer={observer}
                    selectedStarName={selectedStar}
                  />
                </div>
              </div>
            )}
            {activeTab === 'myhelm' && (
              <MyHelmTab
                observer={observer}
                onChangeObserver={setObserver}
                user={user}
                onLogin={handleLogin}
                onLogout={handleLogout}
                onNavigateTab={setActiveTab}
              />
            )}
            {activeTab === 'accuracy' && (
              <div className="h-full flex flex-col">
                {isAdmin ? (
                  <AdminDashboard
                    observer={observer}
                    onChangeObserver={setObserver}
                    userEmail={userEmail}
                    isAdmin={isAdmin}
                  />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                    <div className="bg-[var(--card)] p-6 rounded-lg shadow-lg border border-[var(--line)] max-w-sm w-full">
                      <ShieldCheck className="w-8 h-8 text-[var(--brass)] mx-auto mb-3" />
                      <h3 className="font-serif text-lg text-[var(--ink)] font-semibold mb-2">Admin Access Required</h3>
                      <p className="text-sm text-[var(--ink-soft)] mb-4">
                        This section requires administrative privileges verified by Firebase Auth custom claims (<code>admin: true</code>).
                      </p>
                      {!user ? (
                        <button
                          onClick={handleLogin}
                          className="w-full px-4 py-2 bg-[var(--brass)] text-[var(--bg-dark)] font-medium rounded hover:opacity-90 transition-opacity flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <LogIn className="w-4 h-4" />
                          Sign in with Google
                        </button>
                      ) : (
                        <p className="text-xs text-[var(--ink-soft)]">
                          Signed in as <span className="font-mono text-[var(--ink)]">{userEmail || user.email}</span>. Your account does not have administrative permissions.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            {activeTab === 'about' && (
              <AboutTab 
                onOpenAdmin={() => setActiveTab('accuracy')}
                isAdmin={isAdmin}
                user={user}
                userEmail={userEmail}
                onLogin={handleLogin}
                observer={observer}
              />
            )}
          </div>

        </article>

        {/* SHIP BOARDING TELEMETRY FOOTER */}
        <footer className="bg-[var(--paper-dim)] border-t border-[var(--line)] px-4 py-2 flex flex-col sm:flex-row items-center justify-between text-[10px] font-mono text-[var(--ink-soft)] gap-1.5">
          <div className="flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-[var(--brass)]" />
            <span>Astronomical Epoch: J2000.0 Propagator Active</span>
          </div>
          <div>
            <span>UTC Clock: {utcClock} UTC</span>
          </div>
        </footer>

        {/* FIRST LOGIN / LOCAL DATA MERGE PROMPT */}
        {firstLoginPrompt.show && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
            <div className="bg-[var(--card)] border border-[var(--brass)] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-3 font-mono text-xs">
              <div className="flex items-center gap-2 text-[var(--brass)] pb-2 border-b border-[var(--line)]">
                <Anchor className="w-5 h-5 shrink-0" />
                <h3 className="font-serif font-semibold text-base text-[var(--ink)]">Local Helm Data Found</h3>
              </div>
              <p className="text-[var(--ink-soft)] font-sans text-xs leading-relaxed">
                Saved navigation data exists in the guest workspace on this device. Choose whether to import it into this account or keep it separate and load only this account's cloud data.
              </p>
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (user) {
                      const imported = activateUserStorage(user.uid, true);
                      if (!imported) {
                        alert('Local data could not be imported because device storage is unavailable. Your guest data has been preserved; free device storage and try again.');
                        return;
                      }
                      const importedObserver = loadCachedObserver();
                      if (importedObserver) setObserver(importedObserver);
                    }
                    setFirstLoginPrompt({ show: false, pendingCount: 0 });
                    if (user) await syncAllWithCloud(user);
                  }}
                  className="flex-1 py-2 px-3 bg-[var(--brass)] text-amber-950 font-semibold rounded-lg hover:opacity-90 cursor-pointer text-center"
                >
                  Keep &amp; Sync Local Data
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (user) markStorageImportDecision(user.uid, 'cloud');
                    setFirstLoginPrompt({ show: false, pendingCount: 0 });
                    if (user) await syncAllWithCloud(user);
                  }}
                  className="py-2 px-3 border border-[var(--line)] bg-[var(--paper-dim)] text-[var(--ink)] rounded-lg hover:border-[var(--brass)] cursor-pointer text-center"
                >
                  Use This Account's Cloud Data
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}
