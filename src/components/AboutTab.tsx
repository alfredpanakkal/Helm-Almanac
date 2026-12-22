import React from 'react';
import { ObserverPosition } from '../types';
import { AccuracyTab } from './AccuracyTab';
import {
  Anchor,
  BookOpen,
  Clock,
  Compass,
  Heart,
  ShieldAlert
} from 'lucide-react';
import { FeedbackSection } from './FeedbackSection';

interface AboutTabProps {
  observer: ObserverPosition;
  onChangeObserver: (newObs: ObserverPosition) => void;
}

export const AboutTab: React.FC<AboutTabProps> = ({ observer, onChangeObserver }) => (
  <div className="h-full flex flex-col gap-4 sm:gap-5 p-3 sm:p-5 overflow-y-auto animate-fadeIn">
    <section className="instrument-panel p-5 sm:p-6 relative overflow-hidden">
      <div className="absolute top-0 right-0 p-8 opacity-5 text-[var(--brass)] pointer-events-none">
        <Anchor className="w-48 h-48 rotate-12" />
      </div>
      <div className="relative z-10 max-w-3xl">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--brass)]/10 border border-[var(--brass)]/20 text-[var(--brass)] text-xs font-mono mb-3">
          <Anchor className="w-3.5 h-3.5" />
          <span>Celestial navigation tools</span>
        </div>
        <h2 className="instrument-heading text-2xl sm:text-3xl mb-2">About Helm Almanac</h2>
        <p className="text-sm sm:text-base text-[var(--ink-soft)] leading-relaxed">
          Helm Almanac is a browser-based set of tools for celestial navigation. Calculate celestial data, inspect stars, work through compass error and review daily Sun, Moon and twilight information.
        </p>
      </div>
    </section>

    <div
      className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch"
      data-about-group="getting-started"
    >
      <section className="instrument-panel min-w-0 p-4 sm:p-5 shadow-none" aria-labelledby="getting-started-heading">
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
          <BookOpen className="w-4 h-4 text-[var(--brass)]" />
          <h3 id="getting-started-heading" className="font-serif font-semibold text-base text-[var(--ink)]">Getting started</h3>
        </div>
        <ol className="list-decimal pl-5 space-y-2 text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
          <li><strong className="text-[var(--ink)]">Set your position and time.</strong> Enter latitude, longitude, date, local time and UTC offset. Check them before calculating.</li>
          <li><strong className="text-[var(--ink)]">Choose a tool.</strong> Use the application tabs for the almanac, star chart, compass error and your saved records.</li>
          <li><strong className="text-[var(--ink)]">Verify the result.</strong> Check the body, inputs, units and required corrections against the method and publications used on board.</li>
        </ol>
      </section>

      <section className="instrument-panel min-w-0 p-4 sm:p-5 shadow-none" aria-labelledby="library-heading">
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
          <BookOpen className="w-4 h-4 text-[var(--brass)]" />
          <h3 id="library-heading" className="font-serif font-semibold text-sm text-[var(--ink)]">Maritime reading library</h3>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
          Read the practical navigation guides and concise knowledge articles covering celestial coordinates, sight reduction, compass corrections and observation planning.
        </p>
        <a href="https://almanac.helmology.com/guides/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center mt-3 px-4 rounded-lg border border-[var(--line)] text-sm font-semibold text-[var(--brass)] hover:bg-[var(--brass)]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brass)]">
          Browse guides and knowledge articles
        </a>
      </section>
    </div>

    <div
      className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch"
      data-about-group="offline-safety"
    >
      <section className="instrument-panel min-w-0 p-4 sm:p-5 shadow-none" aria-labelledby="offline-heading">
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
          <Compass className="w-4 h-4 text-[var(--brass)]" />
          <h3 id="offline-heading" className="font-serif font-semibold text-sm text-[var(--ink)]">Use Helm Almanac offline</h3>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
          Open Helm Almanac once while connected and allow it to finish loading. The browser then caches the application for later visits, so its local calculations can work without an internet connection.
        </p>
        <p className="mt-2 text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
          Saved settings and My Helm records stay in this browser. Do not clear the site's stored data if you want to keep them and the offline copy. Browser location and external links may still need a connection; you can enter coordinates manually.
        </p>
      </section>

      <section className="instrument-panel min-w-0 p-4 sm:p-5 shadow-none lg:col-span-2" aria-labelledby="safety-heading">
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
          <ShieldAlert className="w-4 h-4 text-[var(--brass)]" />
          <h3 id="safety-heading" className="font-serif font-semibold text-sm text-[var(--ink)]">Use at sea</h3>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
          Helm Almanac is an independent calculation aid, not a certified replacement for the official Nautical Almanac, approved charts, shipboard procedures or navigational equipment. Never use its output as the sole basis for a navigational decision. Check inputs and verify results using the publications and methods required on your vessel.
        </p>
      </section>
    </div>

    <details className="instrument-panel group p-4 sm:p-5 shadow-none" id="accuracy-verification">
      <summary
        className="min-h-11 cursor-pointer list-none flex items-center justify-between gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brass)]"
        aria-controls="accuracy-verification-content"
      >
        <span className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--brass)]" />
          <span className="font-serif font-semibold text-sm text-[var(--ink)]">Accuracy &amp; Verification</span>
        </span>
        <span className="text-xs text-[var(--ink-soft)]"><span className="group-open:hidden">Open comparison tools</span><span className="hidden group-open:inline">Close comparison tools</span></span>
      </summary>
      <div id="accuracy-verification-content">
        <p className="mt-3 mb-4 text-xs text-[var(--ink-soft)] leading-relaxed">
          These comparisons are diagnostic checks, not a certification of the application. Review each reference and its source before drawing conclusions from a difference.
        </p>
        <AccuracyTab observer={observer} onChangeObserver={onChangeObserver} />
      </div>
    </details>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
      <section className="instrument-panel min-w-0 p-4 sm:p-5 shadow-none" aria-labelledby="credits-heading">
        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
          <Heart className="w-4 h-4 text-[var(--brass)]" />
          <h3 id="credits-heading" className="font-serif font-semibold text-sm text-[var(--ink)]">Credits</h3>
        </div>
        <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
          Built by Alfred Panakkal, a merchant navy officer. Helm Almanac uses the Astronomy Engine library by Don Cross and is released under the PolyForm Noncommercial License 1.0.0.
        </p>
      </section>

      <FeedbackSection />
    </div>
  </div>
);
