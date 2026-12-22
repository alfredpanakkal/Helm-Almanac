import React from 'react';
import { ObserverPosition } from '../types';
import { AccuracyTab } from './AccuracyTab';
import { FeedbackSection } from './FeedbackSection';

interface AboutTabProps {
  observer: ObserverPosition;
  onChangeObserver: (newObs: ObserverPosition) => void;
}

export const AboutTab: React.FC<AboutTabProps> = ({ observer, onChangeObserver }) => (
  <div className="h-full flex flex-col p-3 sm:p-5 overflow-y-auto animate-fadeIn">
    <header className="w-full max-w-[70ch] mx-auto pb-5">
      <h2 className="instrument-heading text-2xl sm:text-3xl mb-2">About Helm Almanac</h2>
      <p className="text-sm sm:text-base text-[var(--ink-soft)] leading-relaxed">
        Helm Almanac is a browser-based set of tools for celestial navigation. Calculate celestial data, inspect stars, work through compass error and review daily Sun, Moon and twilight information.
      </p>
    </header>

    <main className="w-full max-w-[70ch] mx-auto divide-y divide-[var(--line)]">
      <section className="py-5 first:pt-0" aria-labelledby="getting-started-heading">
        <h3 id="getting-started-heading" className="font-serif font-semibold text-base text-[var(--ink)] mb-3">Getting started</h3>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-[var(--ink-soft)] leading-relaxed">
          <li><strong className="text-[var(--ink)]">Set your position and time.</strong> Enter latitude, longitude, date, local time and UTC offset. Check them before calculating.</li>
          <li><strong className="text-[var(--ink)]">Choose a tool.</strong> Use the application tabs for the almanac, star chart, compass error and your saved records.</li>
          <li><strong className="text-[var(--ink)]">Verify the result.</strong> Check the body, inputs, units and required corrections against the method and publications used on board.</li>
        </ol>
      </section>

      <section className="py-5" aria-labelledby="safety-heading">
        <div className="instrument-panel p-4 sm:p-5">
          <h3 id="safety-heading" className="font-serif font-semibold text-base text-[var(--ink)] mb-2">Use at sea</h3>
          <p className="text-sm text-[var(--ink-soft)] leading-relaxed">
            Helm Almanac is an independent calculation aid, not a certified replacement for the official Nautical Almanac, approved charts, shipboard procedures or navigational equipment. Never use its output as the sole basis for a navigational decision. Check inputs and verify results using the publications and methods required on your vessel.
          </p>
        </div>
      </section>

      <section className="py-5" aria-labelledby="offline-heading">
        <h3 id="offline-heading" className="font-serif font-semibold text-base text-[var(--ink)] mb-3">Offline use and saved data</h3>
        <div className="space-y-2 text-sm text-[var(--ink-soft)] leading-relaxed">
          <p>
            Open Helm Almanac once while connected and allow it to finish loading. The browser then caches the application for later visits, so its local calculations can work without an internet connection.
          </p>
          <p>
            Saved settings and My Helm records stay in this browser. Do not clear the site's stored data if you want to keep them and the offline copy. Browser location and external links may still need a connection; you can enter coordinates manually.
          </p>
        </div>
      </section>

      <section className="py-5" aria-labelledby="accuracy-heading">
        <div className="instrument-panel p-4 sm:p-5" id="accuracy-verification">
          <details className="group">
            <summary className="min-h-11 cursor-pointer list-none flex items-center justify-between gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brass)]">
              <span id="accuracy-heading" className="font-serif font-semibold text-base text-[var(--ink)]">Accuracy &amp; verification</span>
              <span className="text-sm text-[var(--ink-soft)]"><span className="group-open:hidden">Open comparison tools</span><span className="hidden group-open:inline">Close comparison tools</span></span>
            </summary>
            <div id="accuracy-verification-content">
              <p className="mt-3 mb-4 text-sm text-[var(--ink-soft)] leading-relaxed">
                These comparisons are diagnostic checks, not a certification of the application. Review each reference and its source before drawing conclusions from a difference.
              </p>
              <AccuracyTab observer={observer} onChangeObserver={onChangeObserver} />
            </div>
          </details>
        </div>
      </section>

      <section className="py-5" aria-labelledby="library-heading">
        <h3 id="library-heading" className="font-serif font-semibold text-base text-[var(--ink)] mb-2">Maritime reading library</h3>
        <p className="text-sm text-[var(--ink-soft)] leading-relaxed">
          Read the practical navigation guides and concise knowledge articles covering celestial coordinates, sight reduction, compass corrections and observation planning.
        </p>
        <a href="https://almanac.helmology.com/guides/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center mt-3 px-4 rounded-lg border border-[var(--line)] text-sm font-semibold text-[var(--brass)] hover:bg-[var(--brass)]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brass)]">
          Browse guides and knowledge articles
        </a>
      </section>

      <FeedbackSection />

      <section className="py-5 text-sm text-[var(--ink-soft)]" aria-labelledby="credits-heading">
        <h3 id="credits-heading" className="font-serif font-semibold text-base text-[var(--ink)] mb-2">Credits and licence</h3>
        <p className="leading-relaxed">
          Built by Alfred Panakkal, a merchant navy officer. Helm Almanac uses the Astronomy Engine library by Don Cross and is released under the PolyForm Noncommercial License 1.0.0.
        </p>
      </section>
    </main>
  </div>
);
