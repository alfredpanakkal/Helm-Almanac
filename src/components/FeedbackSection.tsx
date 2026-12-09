import React from 'react';
import { MessageSquarePlus, ExternalLink } from 'lucide-react';

export const FeedbackSection: React.FC = () => (
  <section className="instrument-panel p-5 sm:p-6 flex flex-col gap-3 shadow-none">
    <div className="flex items-start gap-3">
      <div className="p-2.5 bg-[var(--brass)]/10 rounded-lg text-[var(--brass)] shrink-0">
        <MessageSquarePlus className="w-5 h-5" />
      </div>
      <div>
        <h3 className="font-serif font-bold text-base sm:text-lg text-[var(--ink)]">Feedback, Questions & Contributions</h3>
        <p className="mt-1 text-xs sm:text-sm text-[var(--ink-soft)] leading-relaxed">
          Report a calculation issue, suggest an improvement, or contribute to the project. Feedback opens the public GitHub issue tracker; nothing is submitted from this app.
        </p>
      </div>
    </div>
    <a href="https://github.com/alfredpanakkal/Helm-Almanac/issues/new/choose" target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] text-xs font-mono text-[var(--ink)] hover:border-[var(--brass)] self-start">
      Open issue tracker <ExternalLink className="w-3.5 h-3.5" />
    </a>
  </section>
);