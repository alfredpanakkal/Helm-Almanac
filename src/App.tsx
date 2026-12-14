import React, { lazy, Suspense, useState, useEffect } from 'react';
import { ObserverPosition, SavedCalculation } from './types';
import { HeaderControls } from './components/HeaderControls';
import { FeatureLoadErrorBoundary } from './components/FeatureLoadErrorBoundary';
import { formatNautical } from './utils/formatNautical';
import { Compass, MapPin, Calendar, Clock, Info, Navigation, Bookmark, Calculator } from 'lucide-react';
import { 
  loadCachedObserver, 
  saveCachedObserver, 
  loadCachedTab, 
  saveCachedTab 
} from './utils/storage';
import { loadUserPreferences, subscribeToDataChanges } from './utils/localStore';

const AlmanacTab = lazy(() =>
  import('./components/AlmanacTab').then(({ AlmanacTab }) => ({ default: AlmanacTab }))
);


const StarChartTab = lazy(() =>
  import('./components/StarChartTab').then(({ StarChartTab }) => ({ default: StarChartTab }))
);
const CompassTab = lazy(() =>
  import('./components/CompassTab').then(({ CompassTab }) => ({ default: CompassTab }))
);
const SightCalculationTab = lazy(() =>
  import('./components/SightCalculationTab').then(({ SightCalculationTab }) => ({ default: SightCalculationTab }))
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
  const [activeTab, setActiveTab] = useState<'almanac' | 'stars' | 'compass' | 'sight' | 'myhelm' | 'about'>(() => {
    const cached = loadCachedTab();
    if (cached && ['almanac', 'stars', 'compass', 'sight', 'myhelm', 'accuracy', 'about'].includes(cached)) {
      return (cached === 'accuracy' ? 'about' : cached) as any;
    }
    return 'almanac';
  });
  const [selectedStar, setSelectedStar] = useState<string>('Vega');
  const [, setPreferenceRevision] = useState(0);
  const [azimuthTransfer, setAzimuthTransfer] = useState<{ body: string; azimuth: number; date: string; time: string; lat: number; lon: number } | null>(null);
  const [restoreRequest, setRestoreRequest] = useState<SavedCalculation | null>(null);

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

  const handleRestoreCalculation = (calculation: SavedCalculation) => {
    const inputs = calculation.inputParameters || {};
    const nextDate = typeof inputs.date === 'string' ? inputs.date : observer.date;
    const nextTime = typeof inputs.time === 'string' ? inputs.time : observer.time;
    const savedLat = Number(inputs.lat ?? calculation.observerPosition?.lat);
    const savedLon = Number(inputs.lon ?? calculation.observerPosition?.lon);
    const savedTimezone = Number(inputs.timezone ?? calculation.observerPosition?.timezone ?? observer.timezone);
    setObserver({
      ...observer,
      lat: Number.isFinite(savedLat) ? savedLat : calculation.observerPosition.lat,
      lon: Number.isFinite(savedLon) ? savedLon : calculation.observerPosition.lon,
      timezone: Number.isFinite(savedTimezone) ? savedTimezone : observer.timezone,
      date: nextDate,
      time: nextTime,
    });
    setAzimuthTransfer(null);
    setRestoreRequest(calculation);
    if (calculation.type === 'compass') setActiveTab('compass');
    else if (calculation.type === 'sight') setActiveTab('sight');
    else if (calculation.type === 'star') {
      if (typeof inputs.starName === 'string') setSelectedStar(inputs.starName);
      setActiveTab('stars');
    } else setActiveTab('almanac');
  };

  return (
    <main className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      {/* Full-screen Celestial App Wrapper */}
      <div className="w-full min-w-0 flex-1 bg-[var(--paper)] flex flex-col min-h-dvh transition-colors duration-300">
        
        {/* UPPER SHIP HEADER */}
        <header className="bg-[var(--paper-dim)] border-b border-[var(--line)] px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <svg className="h-6 w-auto shrink-0 block text-[var(--brass)]" viewBox="0 0 1008.0 711.3" fill="currentColor" aria-hidden="true" focusable="false"><path d="M390.5 5.0L390.5 9.5L380.5 10.7C324.7 17.6 292.3 45.3 280.9 96.0C277.6 111.0 276.9 135.1 277.2 228.5L277.5 317.5L365.7 317.8L453.9 318.0L454.2 347.8C454.4 364.1 454.4 381.2 454.2 385.7L453.8 394.0L365.5 394.0L277.2 394.0L277.1 476.7C277.0 525.5 277.4 565.9 278.0 575.0C280.8 615.4 292.8 647.9 312.7 669.1C329.2 686.6 355.9 698.7 382.9 700.9L390.5 701.5L390.8 706.2L391.1 711.0L198.8 711.2C93.0 711.4 5.0 711.3 3.3 711.1C0.1 710.8 0.0 710.6 0.0 706.5C0.0 701.9 0.9 701.0 6.1 701.0C11.1 701.0 28.1 696.9 35.5 694.0C43.6 690.8 53.3 685.4 60.0 680.5C80.4 665.5 93.4 636.9 99.2 594.0C101.1 579.8 101.1 119.9 99.2 105.6C93.0 60.0 69.2 29.0 30.3 16.0C23.1 13.6 5.5 10.0 0.8 10.0C0.3 10.0 0.0 7.7 0.0 5.0L0.0 0.0L195.3 0.2L390.5 0.5L390.5 5.0ZM1008.0 4.8L1008.0 9.7L998.2 11.3C966.6 16.5 939.9 31.9 925.0 53.5C915.8 66.8 909.0 87.6 907.0 108.4C905.7 122.5 905.7 561.0 907.0 579.3C908.9 604.9 914.0 625.1 923.5 644.0C929.4 655.9 934.2 662.6 942.8 671.3C957.7 686.5 981.4 698.3 1001.9 700.6L1008.0 701.3L1008.0 706.1L1008.0 710.9L997.3 711.2C991.3 711.4 903.3 711.4 801.7 711.2L616.9 711.0L617.2 706.2L617.5 701.5L625.5 700.8C650.6 698.5 676.1 686.9 692.6 670.4C704.3 658.6 713.6 642.4 719.9 623.0C727.9 598.0 728.2 594.5 728.9 502.6L729.5 422.7L758.0 404.9C773.7 395.0 797.6 380.2 811.2 371.8C824.8 363.4 835.9 356.3 836.0 356.0C836.0 355.7 827.6 350.4 817.3 344.1C797.2 331.9 788.5 326.5 752.3 304.0L729.2 289.5L728.7 201.5C728.3 104.5 728.2 103.0 721.8 83.0C708.6 41.6 675.5 16.3 627.6 10.9L617.0 9.7L617.0 5.5C617.0 3.2 617.3 1.0 617.7 0.7C618.0 0.3 706.0 0.0 813.2 0.0L1008.0 0.0L1008.0 4.8ZM476.2 202.9C478.0 203.9 486.7 208.7 495.5 213.5C525.2 229.8 608.3 276.0 676.5 314.0C693.6 323.5 717.6 336.8 729.8 343.6C749.4 354.3 751.9 356.0 750.2 356.9C749.1 357.5 747.5 357.8 746.8 357.7C746.1 357.5 745.9 357.5 746.3 357.8C747.4 358.4 745.3 359.7 733.0 366.5C727.2 369.7 714.0 377.1 703.5 383.0C693.1 388.9 669.9 402.0 652.0 412.1C634.1 422.1 599.7 441.6 575.5 455.3C551.3 469.0 522.5 485.3 511.5 491.5C500.5 497.7 485.7 506.1 478.5 510.2C471.4 514.4 465.4 517.6 465.2 517.5C464.9 517.2 470.7 503.1 505.7 419.5C511.5 405.7 519.7 385.9 524.0 375.4L531.8 356.3L524.0 335.9C516.1 314.9 477.8 215.6 474.1 206.2C473.0 203.4 472.2 201.0 472.5 201.0C472.7 201.0 474.4 201.8 476.2 202.9Z"/></svg>
            <div>
              <h1 className="font-sans font-semibold text-lg sm:text-xl text-[var(--ink)] tracking-wide">
                HELM.ALMANAC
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
              { id: 'almanac', label: 'Celestial Almanac', mobileLabel: 'Almanac', icon: Calendar },
              { id: 'stars', label: 'Interactive Star Chart', mobileLabel: 'Stars', icon: Compass },
              { id: 'compass', label: 'Compass Error', mobileLabel: 'Compass', icon: Navigation },
              { id: 'sight', label: 'Sight Calculation', mobileLabel: 'Sight', icon: Calculator },
              { id: 'myhelm', label: 'My Helm', mobileLabel: 'My Helm', icon: Bookmark },
              { id: 'about', label: 'About', mobileLabel: 'About', icon: Info }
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

          {/* RENDER ACTIVE SCREEN */}
          <div className="flex-1">
            <FeatureLoadErrorBoundary key={activeTab}>
              <Suspense fallback={<TabLoadingFallback />}>
                {activeTab === 'almanac' && (
                  <AlmanacTab
                    observer={observer}
                    selectedStarName={selectedStar}
                    onSelectStar={setSelectedStar}
                    onUseAzimuth={(body, azimuth) => {
                      setAzimuthTransfer({ body, azimuth, date: observer.date, time: observer.time, lat: observer.lat, lon: observer.lon });
                      setActiveTab('compass');
                    }}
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
                    azimuthTransfer={azimuthTransfer}
                    restoreRequest={restoreRequest}
                  />
                )}
                {activeTab === 'sight' && <SightCalculationTab observer={observer} restoreRequest={restoreRequest} />}
                {activeTab === 'myhelm' && (
                  <MyHelmTab observer={observer} onChangeObserver={setObserver} onRestoreCalculation={handleRestoreCalculation} />
                )}
                {activeTab === 'about' && <AboutTab observer={observer} onChangeObserver={setObserver} />}
              </Suspense>
            </FeatureLoadErrorBoundary>
          </div>

        </article>

        {/* APPLICATION STATUS FOOTER */}
        <footer className="bg-[var(--paper-dim)] border-t border-[var(--line)] px-4 py-2 flex flex-col sm:flex-row items-center justify-between text-[10px] font-mono text-[var(--ink-soft)] gap-1.5">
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
