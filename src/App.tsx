import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { ObserverPosition, SavedCalculation } from './types';
import { createRestoreRequest } from './utils/restoreRequest';
import { HeaderControls } from './components/HeaderControls';
import { FeatureLoadErrorBoundary } from './components/FeatureLoadErrorBoundary';
import { formatNautical } from './utils/formatNautical';
import { formatObserverTimeLabel } from './utils/observerDisplay';
import { normalizeWorkspaceTab, type WorkspaceTab } from './utils/workspaceNavigation';
import { MapPin, Calendar, Clock, Info, Navigation, Bookmark, BookOpen, UserRound, ChevronRight } from 'lucide-react';
import { 
  loadCachedObserver, 
  saveCachedObserver, 
  loadCachedTab, 
  saveCachedTab 
} from './utils/storage';
import { loadUserPreferences, subscribeToDataChanges } from './utils/localStore';
import { restoreObserverFromCalculation } from './utils/calculationRestoration';
import { getPlatformServices } from './platform';
import { handleNativeBack } from './platform/backButton';

const AlmanacTab = lazy(() =>
  import('./components/AlmanacTab').then(({ AlmanacTab }) => ({ default: AlmanacTab }))
);


const NavigationWorkspace = lazy(() =>
  import('./components/NavigationWorkspace').then(({ NavigationWorkspace }) => ({ default: NavigationWorkspace }))
);
const AboutTab = lazy(() =>
  import('./components/AboutTab').then(({ AboutTab }) => ({ default: AboutTab }))
);
const MyHelmTab = lazy(() =>
  import('./components/MyHelmTab').then(({ MyHelmTab }) => ({ default: MyHelmTab }))
);

const DEFAULT_OBSERVER_TIMEZONE = 5.5;

function getDefaultObserverDateTime() {
  const localTime = new Date(Date.now() + DEFAULT_OBSERVER_TIMEZONE * 60 * 60 * 1000);
  const iso = localTime.toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}

function WorkspaceReadyMarker({ onReady }: { onReady: (ready: boolean) => void }) {
  useEffect(() => {
    onReady(true);
  }, [onReady]);
  return null;
}


const TabLoadingFallback = () => (
  <div
    className="min-h-48 flex items-center justify-center text-xs font-mono text-[var(--ink-soft)]"
    role="status"
    aria-live="polite"
  >
    Loading workspace…
  </div>
);

function UtcClock() {
  const [utcClock, setUtcClock] = useState(() => new Date().toISOString().substring(11, 19));

  useEffect(() => {
    const timer = setInterval(() => {
      setUtcClock(new Date().toISOString().substring(11, 19));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return <span>UTC Clock: {utcClock} UTC</span>;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => {
    const cached = loadCachedTab();
    if (cached && ['almanac', 'stars', 'compass', 'sight', 'myhelm', 'accuracy', 'about', 'navigation', 'help'].includes(cached)) {
      return normalizeWorkspaceTab(cached);
    }
    return 'almanac';
  });
  const [selectedStar, setSelectedStar] = useState<string>('Vega');
  const [isObserverEditorOpen, setIsObserverEditorOpen] = useState(false);
  const [hasLoadedWorkspace, setHasLoadedWorkspace] = useState(false);
  const [, setPreferenceRevision] = useState(0);
  const [azimuthTransfer, setAzimuthTransfer] = useState<{ body: string; azimuth: number; date: string; time: string; lat: number; lon: number } | null>(null);
  const [restoreRequest, setRestoreRequest] = useState<SavedCalculation | null>(null);
  const restoreSequence = useRef(0);

  // Initialize observer state from localStorage cache if available, else default to Cochin Port, India
  const [observer, setObserver] = useState<ObserverPosition>(() => {
    const cached = loadCachedObserver();
    if (cached) return cached;
    const defaultTime = getDefaultObserverDateTime();
    return {
      lat: 10.07, // 10° 04.2' N
      lon: 76.36, // 76° 21.6' E
      date: defaultTime.date,
      time: defaultTime.time,
      timezone: DEFAULT_OBSERVER_TIMEZONE,
    };
  });

  // Persist observer settings whenever they change
  useEffect(() => {
    saveCachedObserver(observer);
  }, [observer]);

  // Persist the active tab whenever it changes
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
      void getPlatformServices().systemBars.setStyle(resolvedTheme).catch(error => {
        console.warn('[Platform] System bar theme could not be updated:', error);
      });
    };
    applyTheme();
    media.addEventListener('change', applyTheme);
    const unsubscribe = subscribeToDataChanges((collection) => {
      if (collection === 'preferences' || collection === 'all') {
        applyTheme();
        setPreferenceRevision((revision) => revision + 1);
      }
    });
    return () => {
      media.removeEventListener('change', applyTheme);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    void getPlatformServices().splashScreen.hide().catch(error => {
      console.warn('[Platform] Splash screen could not be hidden:', error);
    });
  }, []);

  useEffect(() => {
    let disposed = false;
    let unsubscribe = () => {};
    void getPlatformServices().lifecycle.onBackButton(canGoBack => {
      const activeElement = document.activeElement as HTMLElement | null;
      return handleNativeBack(canGoBack, {
        dialogOpen: Boolean(document.querySelector('[role="dialog"][aria-modal="true"]')),
        activeElementTag: activeElement?.tagName,
        closeDialog: () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
        blurActiveElement: () => activeElement?.blur(),
        goBack: () => window.history.back(),
      });
    }).then(removeListener => {
      if (disposed) removeListener();
      else unsubscribe = removeListener;
    }).catch(error => console.warn('[Platform] Android Back handler could not be registered:', error));
    return () => { disposed = true; unsubscribe(); };
  }, []);

  useEffect(() => getPlatformServices().lifecycle.onAppStateChange(active => {
    if (!active) return;
    window.dispatchEvent(new Event(navigator.onLine ? 'online' : 'offline'));
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    void getPlatformServices().systemBars.setStyle(theme).catch(error => {
      console.warn('[Platform] System bars could not be refreshed on resume:', error);
    });
  }), []);

  const handleRestoreCalculation = (calculation: SavedCalculation) => {
    const inputs = calculation.inputParameters || {};
    setObserver(restoreObserverFromCalculation(calculation, observer));
    setAzimuthTransfer(null);
    // Give every restore action a fresh key, including repeated restores of the same record.
    restoreSequence.current += 1;
    setRestoreRequest(createRestoreRequest(calculation, restoreSequence.current));
    if (calculation.type === 'compass') setActiveTab('navigation');
    else if (calculation.type === 'sight') setActiveTab('navigation');
    else if (calculation.type === 'star') {
      if (typeof inputs.starName === 'string') setSelectedStar(inputs.starName);
      setActiveTab('almanac');
    } else setActiveTab('almanac');
  };

  return (
    <main className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      {/* Full-screen Celestial App Wrapper */}
      <div className="w-full min-w-0 flex-1 bg-[var(--paper)] flex flex-col min-h-dvh transition-colors duration-300">
        
        {/* UPPER SHIP HEADER */}
        <header className="bg-[var(--paper-dim)] border-b border-[var(--line)] px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <img src="/branding/monogram-black.svg" alt="" aria-hidden="true" className="brand-monogram brand-monogram--light h-9 w-auto shrink-0 block" /><img src="/branding/monogram-white.svg" alt="" aria-hidden="true" className="brand-monogram brand-monogram--dark h-9 w-auto shrink-0" />
            <div>
              <h1 className="hidden sm:block font-sans font-semibold text-lg sm:text-xl text-[var(--ink)] tracking-wide">
                HELM.ALMANAC
              </h1>
            </div>
          </div>

          <button
            type="button"
            className="mobile-observer-summary sm:hidden flex-1 min-w-0 mx-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-2.5 py-2 text-left"
            aria-label={`Edit observation ${observer.date} ${observer.time.slice(0, 5)} ${formatObserverTimeLabel(observer.date, observer.time, observer.timezone)} at ${formatNautical(observer.lat, true)} ${formatNautical(observer.lon, false)}`}
            title="Edit observation date, time and position"
            aria-expanded={isObserverEditorOpen}
            aria-controls="mobile-observer-editor"
            onClick={() => setIsObserverEditorOpen((open) => !open)}
          >
            <span className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
              <Calendar className="h-3.5 w-3.5 text-[var(--brass)]" />
              {observer.date} · {observer.time.slice(0, 5)} LT
              {formatObserverTimeLabel(observer.date, observer.time, observer.timezone).match(/\(UTC[+-]\d{2}:\d{2}\)/)?.[0] ?? 'UTC offset unavailable'}
              <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isObserverEditorOpen ? 'rotate-90' : ''}`} />
            </span>
            <span className="mt-1 block truncate text-center text-[10px] font-mono text-[var(--ink-soft)]">
              {formatNautical(observer.lat, true)} · {formatNautical(observer.lon, false)}
            </span>
          </button>

          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <div className="hidden sm:flex flex-col items-end font-mono text-[10px] text-[var(--ink-soft)] border-r border-[var(--line)] pr-4">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[var(--brass)]" /> {formatNautical(observer.lat, true)} · {formatNautical(observer.lon, false)}
              </span>
              <span className="flex items-center gap-1 mt-0.5">
                <Clock className="w-3 h-3 text-[var(--brass)]" /> {formatObserverTimeLabel(observer.date, observer.time, observer.timezone)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('myhelm')}
              aria-label="Open My Helm"
              title="My Helm"
              className="mobile-myhelm-button sm:hidden min-h-11 min-w-11 inline-flex items-center justify-center rounded-full border border-[var(--line)] bg-[var(--card)] text-[var(--brass)]"
            >
              <UserRound className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* MAIN BODY LAYOUT */}
        <article className="flex-1 w-full min-w-0 max-w-[90rem] mx-auto px-3 py-4 sm:px-6 sm:py-6 lg:px-8 flex flex-col gap-4 sm:gap-5">
          
          {/* ASSUMED Observer Controls */}
          <div
            id="mobile-observer-editor"
            className={`mobile-observer-editor ${isObserverEditorOpen ? 'block' : 'hidden'} sm:block`}
          >
            <HeaderControls observer={observer} onChange={setObserver} />
          </div>

          {/* TAB NAVIGATION ROW */}
          <nav aria-label="Main workspaces" className="tab-strip hidden sm:flex border-b border-[var(--line)] gap-1 sm:gap-2 overflow-x-auto overscroll-x-contain">
            {[
              { id: 'almanac', label: 'Almanac', mobileLabel: 'Almanac', icon: Calendar },
              { id: 'navigation', label: 'Navigation', mobileLabel: 'Navigation', icon: Navigation },
              { id: 'myhelm', label: 'My Helm', mobileLabel: 'My Helm', icon: Bookmark },
              { id: 'help', label: 'Help', mobileLabel: 'Help', icon: BookOpen }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  aria-pressed={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 min-h-11 px-3 py-3 text-xs sm:text-sm font-medium border-b-2 cursor-pointer transition-colors shrink-0 ${
                    activeTab === tab.id
                      ? "border-[var(--brass)] text-[var(--brass)] font-semibold"
                      : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)] hover:border-[var(--line)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="hidden lg:inline">{tab.label}</span>
                  <span className="lg:hidden">{tab.mobileLabel}</span>
                </button>
              );
            })}
          </nav>

          <nav aria-label="Mobile workspaces" className="mobile-bottom-nav sm:hidden">
            {[
              { id: 'almanac', label: 'Almanac', icon: Calendar },
              { id: 'navigation', label: 'Navigation', icon: Navigation },
              { id: 'help', label: 'Help', icon: BookOpen },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-label={tab.label}
                  aria-current={activeTab === tab.id ? 'page' : undefined}
                  onClick={() => setActiveTab(tab.id as WorkspaceTab)}
                  className={activeTab === tab.id ? 'mobile-bottom-nav__item is-active' : 'mobile-bottom-nav__item'}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* RENDER ACTIVE SCREEN */}
          <div className="flex-1">
            <FeatureLoadErrorBoundary key={activeTab}>
              <Suspense fallback={<TabLoadingFallback />}>
                <WorkspaceReadyMarker onReady={setHasLoadedWorkspace} />
                {activeTab === 'almanac' && (
                  <AlmanacTab
                    observer={observer}
                    selectedStarName={selectedStar}
                    onSelectStar={setSelectedStar}
                    onUseAzimuth={(body, azimuth) => {
                      // A fresh Almanac observation supersedes any pending saved Compass restore.
                      setRestoreRequest(null);
                      setAzimuthTransfer({ body, azimuth, date: observer.date, time: observer.time, lat: observer.lat, lon: observer.lon });
                      setActiveTab('navigation');
                    }}
                  />
                )}
                {activeTab === 'navigation' && (
                  <NavigationWorkspace observer={observer} azimuthTransfer={azimuthTransfer} restoreRequest={restoreRequest} />
                )}
                {activeTab === 'myhelm' && (
                  <MyHelmTab observer={observer} onChangeObserver={setObserver} onRestoreCalculation={handleRestoreCalculation} />
                )}
                {activeTab === 'help' && <AboutTab observer={observer} onChangeObserver={setObserver} />}
              </Suspense>
            </FeatureLoadErrorBoundary>
          </div>

        </article>

        {/* APPLICATION STATUS FOOTER */}
        <footer
          aria-hidden={!hasLoadedWorkspace}
          className={`bg-[var(--paper-dim)] border-t border-[var(--line)] px-4 py-2 flex flex-col sm:flex-row items-center justify-between text-[10px] font-mono text-[var(--ink-soft)] gap-1.5 ${hasLoadedWorkspace ? '' : 'invisible'}`}
        >
          <div className="flex flex-col items-center sm:items-start gap-1">
            <div className="flex items-center gap-1">
              <Info className="w-3.5 h-3.5 text-[var(--brass)]" />
              <span>Astronomical Epoch: J2000.0 Propagator Active</span>
            </div>
            <p className="max-w-xl text-center sm:text-left text-[10px] leading-relaxed text-[var(--ink-soft)]">
              Free browser-based nautical almanac and celestial navigation calculator. Explore celestial data, plan navigational star sights and study practical maritime navigation methods. Calculations run locally in your browser; verify results against official publications and vessel procedures.
            </p>
          </div>
          <div>
            <UtcClock />
          </div>
          <nav
            aria-label="Public navigation resources"
            className="w-full flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-t border-[var(--line)] pt-2"
          >
            <a className="inline-flex min-h-6 items-center px-1 underline underline-offset-2 hover:text-[var(--brass)]" href="/nautical-almanac/">Online Nautical Almanac</a>
            <a className="inline-flex min-h-6 items-center px-1 underline underline-offset-2 hover:text-[var(--brass)]" href="/celestial-navigation/">Celestial Navigation</a>
            <a className="inline-flex min-h-6 items-center px-1 underline underline-offset-2 hover:text-[var(--brass)]" href="/star-chart/">Navigational Star Chart</a>
            <a className="inline-flex min-h-6 items-center px-1 underline underline-offset-2 hover:text-[var(--brass)]" href="/compass-error/">Compass Error Guide</a>
            <a className="inline-flex min-h-6 items-center px-1 underline underline-offset-2 hover:text-[var(--brass)]" href="/guides/">Maritime Navigation Guides</a>
            <a className="inline-flex min-h-6 items-center px-1 underline underline-offset-2 hover:text-[var(--brass)]" href="/about/">About Helm Almanac</a>
          </nav>
        </footer>

      </div>
    </main>
  );
}
