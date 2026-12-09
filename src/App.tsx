import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { ObserverPosition } from './types';
import { HeaderControls } from './components/HeaderControls';
import { AlmanacTab } from './components/AlmanacTab';

import { initTelemetrySession } from './utils/telemetry';
import { formatNautical } from './utils/astronomy';
import { Compass, MapPin, Calendar, Clock, Ship, Info, Navigation, ShieldCheck, Bookmark } from 'lucide-react';
import { 
  loadCachedObserver, 
  saveCachedObserver, 
  loadCachedTab, 
  saveCachedTab 
} from './utils/storage';
import { initSyncEngine, syncAllWithCloud, loadUserPreferences, subscribeToDataChanges } from './utils/syncEngine';

import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, increment } from 'firebase/firestore';

const StarChartTab = lazy(() =>
  import('./components/StarChartTab').then(({ StarChartTab }) => ({ default: StarChartTab }))
);
const CompassTab = lazy(() =>
  import('./components/CompassTab').then(({ CompassTab }) => ({ default: CompassTab }))
);
const AboutTab = lazy(() =>
  import('./components/AboutTab').then(({ AboutTab }) => ({ default: AboutTab }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then(({ AdminDashboard }) => ({ default: AdminDashboard }))
);
const MyHelmTab = lazy(() =>
  import('./components/MyHelmTab').then(({ MyHelmTab }) => ({ default: MyHelmTab }))
);

const TabLoadingFallback = () => (
  <div
    className="min-h-48 flex items-center justify-center text-xs font-mono text-[var(--ink-soft)]"
    role="status"
    aria-live="polite"
  >
    Loading workspace…
  </div>
);

export default function App() {
  const [activeTab, setActiveTab] = useState<'almanac' | 'stars' | 'compass' | 'myhelm' | 'accuracy' | 'about'>(() => {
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

  // Initialize observer state from localStorage cache if available, else default to Cochin Port, India
  const [observer, setObserver] = useState<ObserverPosition>(() => {
    const cached = loadCachedObserver();
    if (cached) return cached;
    return {
      lat: 10.07, // 10° 04.2' N
      lon: 76.36, // 76° 21.6' E
      date: '2026-07-19',
      time: '13:04:19',
      timezone: 5.5, // UTC+5:30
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

  // Apply the saved appearance preference; System follows the OS/browser setting.
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const preference = loadUserPreferences().theme;
      const resolvedTheme = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
      document.documentElement.dataset.theme = resolvedTheme;
      document.documentElement.style.colorScheme = resolvedTheme;
    };
    applyTheme();
    media.addEventListener('change', applyTheme);
    const unsubscribe = subscribeToDataChanges((collection) => {
      if (collection === 'preferences' || collection === 'all') applyTheme();
    });
    return () => {
      media.removeEventListener('change', applyTheme);
      unsubscribe();
    };
  }, []);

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

  const telemetryStateRef = useRef({ observer, activeTab, userEmail, uid: user?.uid });
  useEffect(() => {
    telemetryStateRef.current = { observer, activeTab, userEmail, uid: user?.uid };
  }, [observer, activeTab, userEmail, user?.uid]);

  // Initialize and maintain telemetry session
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    initTelemetrySession(
      () => telemetryStateRef.current.userEmail,
      () => telemetryStateRef.current.uid || null,
      () => telemetryStateRef.current.observer,
      () => telemetryStateRef.current.activeTab
    )
      .then(cleanFn => {
        cleanup = cleanFn;
      })
      .catch(err => console.error('Telemetry init error:', err));

    return () => {
      if (cleanup) cleanup();
    };
  }, [user?.uid]);

  // Firebase Auth Listener & Local-First Sync Initialization
  useEffect(() => {
    initSyncEngine();

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setUserEmail(currentUser.email || null);

        // Admin status comes only from the token claim
        try {
          const tokenResult = await currentUser.getIdTokenResult();
          setIsAdmin(tokenResult.claims.admin === true);
        } catch {
          setIsAdmin(false);
        }

        // Check if user has un-synced local data on this device
        // Keep existing authenticated sessions synchronized; calculations remain public.
        syncAllWithCloud(currentUser);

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
          handleFirestoreError(error, OperationType.GET, `users/${currentUser.uid}/settings/default`);
        }
      } else {
        setUserEmail(null);
        setIsAdmin(false);
      }
    });
    return () => unsubscribe();
  }, []);

  if (!authReady) {
    return <div className="min-h-screen bg-[var(--paper)] flex items-center justify-center text-[var(--ink)]">Loading...</div>;
  }

  return (
    <main className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      {/* Full-screen Celestial App Wrapper */}
      <div className="w-full min-w-0 flex-1 bg-[var(--paper)] flex flex-col min-h-dvh transition-colors duration-300">
        
        {/* UPPER SHIP HEADER */}
        <header className="bg-[var(--paper-dim)] border-b border-[var(--line)] px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Ship className="w-6 h-6 text-[var(--brass)]" aria-hidden="true" />
            <div>
              <h1 className="font-display font-semibold text-xl sm:text-2xl text-[var(--ink)] tracking-tight">
                Helm <span className="font-sans font-normal text-xs sm:text-sm text-[var(--brass)] uppercase tracking-wider bg-[var(--paper-dim)] px-2 py-0.5 rounded border border-[var(--line)]">Almanac</span>
              </h1>
            </div>
          </div>

          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <div className="hidden sm:flex flex-col items-end font-mono text-[10px] text-[var(--ink-soft)] border-r border-[var(--line)] pr-4">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[var(--brass)]" /> {formatNautical(observer.lat, true)} · {formatNautical(observer.lon, false)}
              </span>
              <span className="flex items-center gap-1 mt-0.5">
                <Clock className="w-3 h-3 text-[var(--brass)]" /> {observer.date} @ {observer.time} (LMT)
              </span>
            </div>

          </div>
        </header>

        {/* MAIN BODY LAYOUT */}
        <article className="flex-1 w-full min-w-0 max-w-[90rem] mx-auto px-3 py-4 sm:px-6 sm:py-6 lg:px-8 flex flex-col gap-4 sm:gap-5">
          
          {/* ASSUMED Observer Controls */}
          <div>
            <HeaderControls observer={observer} onChange={setObserver} />

          </div>

          {/* TAB NAVIGATION ROW */}
          <nav aria-label="Almanac views" className="tab-strip flex border-b border-[var(--line)] gap-1 sm:gap-2 overflow-x-auto overscroll-x-contain">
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
                  aria-pressed={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-3 py-3 text-xs sm:text-sm font-medium border-b-2 cursor-pointer transition-colors shrink-0 ${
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
          </nav>

          {/* RENDER ACTIVE SCREEN */}
          <div className="flex-1">
            <Suspense fallback={<TabLoadingFallback />}>
              {activeTab === 'almanac' && (
                <AlmanacTab
                  observer={observer}
                  selectedStarName={selectedStar}
                  onSelectStar={setSelectedStar}
                />
              )}
              {activeTab === 'stars' && (
                <StarChartTab
                  observer={observer}
                  selectedStarName={selectedStar}
                  onSelectStar={setSelectedStar}
                />
              )}
              {activeTab === 'compass' && (
                <CompassTab
                  observer={observer}
                  selectedStarName={selectedStar}
                />
              )}
              {activeTab === 'myhelm' && (
                <MyHelmTab
                  observer={observer}
                  onChangeObserver={setObserver}
                  user={user}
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
                        <p className="text-xs text-[var(--ink-soft)]">This section is restricted to authorized administrators.</p>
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
                  observer={observer}
                />
              )}
            </Suspense>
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
          <nav
            aria-label="Public navigation resources"
            className="w-full flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-[var(--line)] pt-2"
          >
            <a className="underline underline-offset-2 hover:text-[var(--brass)]" href="/nautical-almanac/">Online Nautical Almanac</a>
            <a className="underline underline-offset-2 hover:text-[var(--brass)]" href="/celestial-navigation/">Celestial Navigation</a>
            <a className="underline underline-offset-2 hover:text-[var(--brass)]" href="/star-chart/">Navigational Star Chart</a>
            <a className="underline underline-offset-2 hover:text-[var(--brass)]" href="/compass-error/">Compass Error Guide</a>
            <a className="underline underline-offset-2 hover:text-[var(--brass)]" href="/about/">About Helm Almanac</a>
          </nav>
        </footer>

      </div>
    </main>
  );
}
