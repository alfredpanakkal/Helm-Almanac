import React from 'react';
import { ObserverPosition } from '../types';
import { AccuracyTab } from './AccuracyTab';
import {
  Anchor,
  BookOpen,
  Clock,
  Code,
  Compass,
  ExternalLink,
  Heart,
  MapPin,
  Navigation,
  ShieldAlert,
  Star,
  Sun
} from 'lucide-react';
import { FeedbackSection } from './FeedbackSection';

interface AboutTabProps {
  observer: ObserverPosition;
  onChangeObserver: (newObs: ObserverPosition) => void;
}

const FeatureCard: React.FC<{
  icon: React.ElementType;
  title: string;
  children: React.ReactNode;
}> = ({ icon: Icon, title, children }) => (
  <section className="instrument-panel p-4 sm:p-5 shadow-none">
    <div className="flex items-center gap-2.5 mb-2">
      <span className="p-2 rounded-lg bg-[var(--brass)]/10 text-[var(--brass)]">
        <Icon className="w-4 h-4" />
      </span>
      <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">{title}</h3>
    </div>
    <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">{children}</p>
  </section>
);

export const AboutTab: React.FC<AboutTabProps> = ({ observer, onChangeObserver }) => (
  <div className="h-full flex flex-col gap-5 p-3 sm:p-5 overflow-y-auto animate-fadeIn">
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
          Helm Almanac is a browser-based set of calculation tools for celestial navigation. Use it to inspect celestial positions, work with sight-reduction data, check compass error and review daily Sun, Moon and twilight information.
        </p>
      </div>
    </section>

    <section className="instrument-panel p-5 shadow-none" aria-labelledby="getting-started-heading">
      <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
        <BookOpen className="w-4 h-4 text-[var(--brass)]" />
        <h3 id="getting-started-heading" className="font-serif font-semibold text-base text-[var(--ink)]">Getting started</h3>
      </div>
      <ol className="list-decimal pl-5 space-y-2 text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
        <li><strong className="text-[var(--ink)]">Set the observer position.</strong> Enter latitude and longitude, or use the location control if you want the browser to supply your position. Check the coordinates before using the results.</li>
        <li><strong className="text-[var(--ink)]">Set the date, time and UTC offset.</strong> The offset converts the entered local time to UTC for the astronomical calculations. Check the date and offset whenever you change time zones.</li>
        <li><strong className="text-[var(--ink)]">Choose a tool.</strong> Open Celestial Almanac for daily data, Interactive Star Chart to inspect stars, or Compass Error for compass calculations.</li>
        <li><strong className="text-[var(--ink)]">Check the inputs before relying on a result.</strong> Confirm the body, time, position, units and any corrections required by your navigation method.</li>
      </ol>
    </section>

    <section aria-labelledby="features-heading" className="space-y-3">
      <div className="flex items-center gap-2">
        <Compass className="w-4 h-4 text-[var(--brass)]" />
        <h3 id="features-heading" className="font-serif font-semibold text-base text-[var(--ink)]">Tools in the application</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FeatureCard icon={Sun} title="Celestial Almanac">
          View GHA and declination for the Sun, Moon and navigational planets, along with altitude, azimuth, meridian passage, rise and set times, twilight and Moon phase.
        </FeatureCard>
        <FeatureCard icon={Star} title="Interactive Star Chart">
          Search the listed navigational stars and inspect their positions for the selected observer settings.
        </FeatureCard>
        <FeatureCard icon={Navigation} title="Compass Error">
          Work through quick, amplitude and azimuth methods. Enter gyro and compass observations, variation and deviation data, then save a calculation to My Helm.
        </FeatureCard>
        <FeatureCard icon={MapPin} title="My Helm">
          Keep saved positions, vessel details, calculations and recent history in this browser. You can also adjust preferences and export or restore a local backup.
        </FeatureCard>
      </div>
    </section>

    <section className="instrument-panel p-5 shadow-none" aria-labelledby="author-heading">
      <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
        <Anchor className="w-4 h-4 text-[var(--brass)]" />
        <h3 id="author-heading" className="font-serif font-semibold text-sm text-[var(--ink)]">Who built it</h3>
      </div>
      <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
        Alfred Panakkal, a merchant navy officer, built Helm Almanac as a practical way to work with celestial navigation calculations in a browser. The project is released under the MIT licence. The source code is available for inspection; compare its output with the publications and methods you use on board.
      </p>
    </section>

    <section className="instrument-panel p-5 shadow-none" aria-labelledby="technical-heading">
      <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
        <Code className="w-4 h-4 text-[var(--brass)]" />
        <h3 id="technical-heading" className="font-serif font-semibold text-sm text-[var(--ink)]">How it is built</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs font-mono text-[var(--ink-soft)]">
        <div className="flex justify-between gap-3 border-b border-[var(--line)]/50 py-1"><span className="text-[var(--ink)]">Astronomy Engine</span><span>v2.1.19</span></div>
        <div className="flex justify-between gap-3 border-b border-[var(--line)]/50 py-1"><span className="text-[var(--ink)]">Application</span><span>React 19 + TypeScript</span></div>
        <div className="flex justify-between gap-3 border-b border-[var(--line)]/50 py-1"><span className="text-[var(--ink)]">Build tool</span><span>Vite</span></div>
        <div className="flex justify-between gap-3 border-b border-[var(--line)]/50 py-1"><span className="text-[var(--ink)]">Styles</span><span>Tailwind CSS</span></div>
        <div className="flex justify-between gap-3 border-b border-[var(--line)]/50 py-1"><span className="text-[var(--ink)]">Saved settings</span><span>Browser storage</span></div>
      </div>
      <p className="mt-3 text-xs text-[var(--ink-soft)] leading-relaxed">
        Observer settings and My Helm records stay in the browser's local storage. They are not an account-based cloud sync, so export a backup before clearing browser data or moving to another device.
      </p>
    </section>

    <section className="instrument-panel p-5 shadow-none" aria-labelledby="safety-heading">
      <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
        <ShieldAlert className="w-4 h-4 text-[var(--brass)]" />
        <h3 id="safety-heading" className="font-serif font-semibold text-sm text-[var(--ink)]">Use at sea</h3>
      </div>
      <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
        Helm Almanac is an independent calculation aid for learning, checking and reference. It is not a certified replacement for the official Nautical Almanac, approved charts, shipboard procedures or navigational equipment. Do not use its output as the sole basis for a navigational decision. Check the inputs and verify results against the publications and methods required on your vessel.
      </p>
    </section>

    <details className="instrument-panel p-5 shadow-none" id="accuracy-verification">
      <summary className="cursor-pointer list-none flex items-center justify-between gap-3">
        <span className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--brass)]" />
          <span className="font-serif font-semibold text-sm text-[var(--ink)]">Accuracy &amp; Verification</span>
        </span>
        <span className="text-xs text-[var(--ink-soft)]">Open comparison tools</span>
      </summary>
      <p className="mt-3 mb-4 text-xs text-[var(--ink-soft)] leading-relaxed">
        The comparisons below are diagnostic checks, not a certification of the application. Review the reference data and its source before drawing conclusions from a difference value.
      </p>
      <AccuracyTab observer={observer} onChangeObserver={onChangeObserver} />
    </details>

    <section className="instrument-panel p-5 shadow-none">
      <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[var(--line)]">
        <Heart className="w-4 h-4 text-[var(--brass)]" />
        <h3 className="font-serif font-semibold text-sm text-[var(--ink)]">Credits</h3>
      </div>
      <p className="text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
        Helm Almanac uses the Astronomy Engine library by Don Cross. Thanks to its author and the people who maintain the astronomical references and tools that make this work possible.
      </p>
    </section>

    <FeedbackSection />

    <div className="flex justify-center">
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
