import React, { useState, useEffect } from 'react';
import { ObserverPosition } from './types';
import { HeaderControls } from './components/HeaderControls';
import { AlmanacTab } from './components/AlmanacTab';
import { StarChartTab } from './components/StarChartTab';
import { CompassTab } from './components/CompassTab';
import { AccuracyTab } from './components/AccuracyTab';
import { formatNautical } from './utils/astronomy';
import { Sun, Moon, Compass, MapPin, Calendar, Clock, Anchor, Ship, Info, Navigation, Award } from 'lucide-react';

export default function App() {
  const [theme, setTheme] = useState<'day' | 'night'>('day');
  const [activeTab, setActiveTab] = useState<'almanac' | 'stars' | 'compass' | 'accuracy'>('almanac');
  const [selectedStar, setSelectedStar] = useState<string>('Vega');
  const [userEmail, setUserEmail] = useState<string | null>(null);

  // Fetch the logged-in user's email from the API endpoint
  useEffect(() => {
    fetch('/api/user-email')
      .then(res => res.json())
      .then(data => {
        if (data.email) {
          setUserEmail(data.email);
        }
      })
      .catch(err => {
        console.error('Failed to load user email:', err);
      });
  }, []);

  // Initialize observer state to Cochin Port, India (10° 04.2' N, 76° 21.6' E) as in the mock
  const [observer, setObserver] = useState<ObserverPosition>({
    lat: 10.07, // 10° 04.2' N
    lon: 76.36, // 76° 21.6' E
    date: '2026-07-19',
    time: '13:04:19',
    timezone: 5.5, // UTC+5:30
  });

  // Apply theme to document element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <div className="min-h-screen flex flex-col transition-all bg-[var(--paper)]">
      {/* Full-screen Celestial App Wrapper */}
      <div className="w-full flex-1 bg-[var(--paper)] overflow-hidden flex flex-col min-h-screen transition-colors duration-300">
        
        {/* UPPER SHIP HEADER */}
        <div className="bg-[var(--paper-dim)] border-b border-[var(--line)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Ship className="w-6 h-6 text-[var(--brass)]" />
            <div>
              <h1 className="font-serif font-semibold text-lg sm:text-xl text-[var(--ink)] tracking-tight">
                Nautical Almanac Calculator
              </h1>
              <p className="text-[10px] font-mono text-[var(--ink-soft)] uppercase tracking-widest">
                Celestial Navigation Bridge Assistant
              </p>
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

            {/* Red Night Vision Theme Toggle */}
            <button
              onClick={() => setTheme(theme === 'day' ? 'night' : 'day')}
              className="p-2 rounded-full border border-[var(--line)] bg-[var(--card)] hover:border-[var(--brass)] cursor-pointer transition-all flex items-center justify-center gap-1.5"
              title="Toggle Night Vision Red Shield"
            >
              {theme === 'day' ? (
                <>
                  <Moon className="w-4 h-4 text-slate-700" />
                  <span className="text-[10px] font-mono font-semibold text-[var(--ink-soft)] hidden xs:inline">Night Vision</span>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 text-amber-500 animate-pulse" />
                  <span className="text-[10px] font-mono font-semibold text-[var(--ink-soft)] hidden xs:inline">Day Vision</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* MAIN BODY LAYOUT */}
        <div className="flex-1 p-3 sm:p-5 flex flex-col space-y-4">
          
          {/* ASSUMED Observer Controls */}
          <HeaderControls observer={observer} onChange={setObserver} />

          {/* TAB NAVIGATION ROW */}
          <div className="flex border-b border-[var(--line)] pb-1.5 gap-1.5 sm:gap-2 overflow-x-auto">
            {[
              { id: 'almanac', label: 'Celestial Almanac', icon: Calendar },
              { id: 'stars', label: 'Interactive Star Chart', icon: Compass },
              { id: 'compass', label: 'Compass Error Calc', icon: Navigation },
              { id: 'accuracy', label: 'Accuracy Benchmark', icon: Award }
            ].filter(tab => tab.id !== 'accuracy' || userEmail === 'yoursalfred@gmail.com').map((tab) => {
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
                  <span className="sm:hidden">{tab.label.split(' ').slice(-1)[0]}</span>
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
            {activeTab === 'accuracy' && userEmail === 'yoursalfred@gmail.com' && (
              <AccuracyTab
                observer={observer}
                onChangeObserver={setObserver}
              />
            )}
          </div>

        </div>

        {/* SHIP BOARDING TELEMETRY FOOTER */}
        <div className="bg-[var(--paper-dim)] border-t border-[var(--line)] px-4 py-2 flex flex-col sm:flex-row items-center justify-between text-[10px] font-mono text-[var(--ink-soft)] gap-1.5">
          <div className="flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-[var(--brass)]" />
            <span>Astronomical Epoch: J2000.0 Propagator Active</span>
          </div>
          <div>
            <span>UTC Clock: {new Date().toISOString().substring(11,19)} UTC</span>
          </div>
        </div>

      </div>
    </div>
  );
}
