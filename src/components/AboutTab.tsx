import React, { useState, useEffect } from 'react';
import { Anchor, Code, Heart, ShieldAlert, BookOpen, ExternalLink, Activity, ShieldCheck } from 'lucide-react';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { ObserverPosition } from '../types';
import { FeedbackSection } from './FeedbackSection';

interface AboutTabProps {
  onOpenAdmin?: () => void;
  isAdmin?: boolean;
  user?: User | null;
  userEmail?: string | null;
  onLogin?: () => void;
  observer?: ObserverPosition;
}

export const AboutTab: React.FC<AboutTabProps> = ({ 
  onOpenAdmin, 
  isAdmin,
  user = null,
  userEmail = null,
  onLogin = () => {},
  observer = { lat: 10.07, lon: 76.36, date: '2026-07-19', time: '12:00:00', timezone: 5.5 }
}) => {
  const [totalVisits, setTotalVisits] = useState<number | null>(null);

  useEffect(() => {
    const fetchVisits = async () => {
      try {
        const statsDoc = await getDoc(doc(db, 'logs', 'site_stats'));
        if (statsDoc.exists()) {
          setTotalVisits(statsDoc.data().totalVisits);
        }
      } catch (err) {
        console.error('Failed to load visit count:', err);
      }
    };
    fetchVisits();
  }, []);

  return (
    <div className="h-full flex flex-col gap-6 p-4 sm:p-6 overflow-y-auto animate-fade-in">
      
      {/* HEADER HERO */}
      <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-5 text-[var(--brass)] pointer-events-none">
          <Anchor className="w-48 h-48 rotate-12" />
        </div>
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--brass)]/10 border border-[var(--brass)]/20 text-[var(--brass)] text-xs font-mono mb-3">
            <Anchor className="w-3.5 h-3.5" />
            <span>Nautical Calculator</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--ink)] tracking-tight mb-2">
            Nautical Calculator
          </h2>
          <p className="text-sm sm:text-base text-[var(--ink-soft)] leading-relaxed font-sans">
            A Calculator with Nautical almanac built on the almost same math as a paper almanac — for navigators, hobbyist astronomers, and anyone who still trusts a sextant.
          </p>
        </div>
      </div>

      {/* THREE BENTO CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* AUTHOR & OPEN-SOURCE */}
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--line)]">
            <div className="p-2 bg-[var(--brass)]/10 rounded-lg text-[var(--brass)]">
              <Anchor className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">About the Author</h3>
              <p className="text-[10px] font-mono text-[var(--ink-soft)]">THE MARINER'S CRAFT</p>
            </div>
          </div>
          <div className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed space-y-3">
            <p>
              Built by <strong className="text-[var(--ink)] font-medium">Alfred Panakkal</strong>, a merchant navy officer who wanted the rigor of manual sight reduction without the manual labor. Open-source under MIT — verify the math, don't just trust it.
            </p>
          </div>
        </div>

        {/* TECH STACK */}
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--line)]">
            <div className="p-2 bg-[var(--brass)]/10 rounded-lg text-[var(--brass)]">
              <Code className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">Technical Stack</h3>
              <p className="text-[10px] font-mono text-[var(--ink-soft)]">SYSTEM INSTRUMENTS</p>
            </div>
          </div>
          <div className="text-xs font-mono space-y-2 text-[var(--ink-soft)]">
            <div className="flex justify-between py-1 border-b border-[var(--line)]/50">
              <span className="text-[var(--ink)]">Astronomy Engine</span>
              <span className="text-[var(--brass)]">v2.1.19</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--line)]/50">
              <span className="text-[var(--ink)]">Framework</span>
              <span>React 18 + TS</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--line)]/50">
              <span className="text-[var(--ink)]">Bundler / Dev server</span>
              <span>Vite</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[var(--line)]/50">
              <span className="text-[var(--ink)]">Styling Engine</span>
              <span>Tailwind CSS</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-[var(--ink)]">Cloud Storage & Auth</span>
              <span>Firebase</span>
            </div>
          </div>
          <div className="pt-2 border-t border-[var(--line)]/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <p className="text-[11px] text-[var(--ink-soft)] leading-normal flex-1">
              Uses Astronomy Engine for geocentric, topocentric, and refraction-adjusted positions. Accuracy target: sub-arcminute.
            </p>
            {isAdmin && onOpenAdmin && (
              <button
                onClick={onOpenAdmin}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border border-[var(--brass)] bg-[var(--paper-dim)] text-[var(--brass)] hover:bg-[var(--brass)] hover:text-[var(--bg-dark)] transition-all cursor-pointer shadow-sm"
                title="Access Admin Dashboard & Accuracy Benchmark"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Dashboard</span>
              </button>
            )}
          </div>
        </div>

      </div>

      {/* DISCLAIMER & APPRECIATION */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* DISCLAIMER */}
        <div className="bg-[var(--card)] border border-red-500/10 rounded-xl p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-red-500 pb-2 border-b border-red-500/10">
            <ShieldAlert className="w-4 h-4" />
            <h3 className="font-serif font-semibold text-sm">Navigational Disclaimer</h3>
          </div>
          <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
            Educational and reference use only. This is not a certified replacement for official Nautical or Air Almanacs. Keep your approved paper charts and equipment as primary at sea.
          </p>
        </div>

        {/* THANKS / APPRECIATION */}
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-[var(--brass)] pb-2 border-b border-[var(--line)]">
            <Heart className="w-4 h-4" />
            <h3 className="font-serif font-semibold text-sm">Special Gratitude</h3>
          </div>
          <div className="text-xs sm:text-sm text-[var(--ink-soft)] space-y-2.5 leading-relaxed">
            <p>
              Thanks to Don Cross for the astronomy-engine library this runs on. Built with respect for everyone still keeping sextant navigation alive in a GPS world
            </p>
          </div>
        </div>

      </div>

      {/* FEEDBACK, QUESTIONS & CONTRIBUTIONS FORM */}
      <FeedbackSection
        user={user}
        userEmail={userEmail}
        onLogin={onLogin}
        observer={observer}
      />

      {/* SITE STATS */}
      <div className="bg-[var(--card)] border border-[var(--line)] rounded-xl p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--line)]">
          <div className="flex items-center gap-2 text-[var(--brass)]">
            <Activity className="w-4 h-4" />
            <h3 className="font-serif font-semibold text-sm">Log Keeping</h3>
          </div>
          {totalVisits !== null && (
            <div className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--brass)]/10 text-[var(--brass)] text-xs font-mono">
              Live
            </div>
          )}
        </div>
        <div className="text-sm text-[var(--ink-soft)] space-y-1">
          {totalVisits !== null ? (
            <p>
              Total Instrument Accesses: <strong className="text-[var(--ink)] font-mono">{totalVisits.toLocaleString()}</strong>
            </p>
          ) : (
            <p className="animate-pulse">Accessing logs...</p>
          )}
        </div>
      </div>

      {/* LINKTREE LINK FOOTER */}
      <div className="mt-4 flex justify-center">
        <a 
          href="https://linktr.ee/capt.alfred"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--ink-soft)] hover:text-[var(--brass)] transition-colors py-2 px-4 rounded bg-[var(--card)] border border-[var(--line)]"
        >
          <Anchor className="w-3.5 h-3.5 text-[var(--brass)]" />
          <span>Capt. Alfred on Linktree</span>
          <ExternalLink className="w-3 h-3 ml-0.5" />
        </a>
      </div>

    </div>
  );
};
