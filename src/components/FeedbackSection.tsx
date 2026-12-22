import React from 'react';

export const FeedbackSection: React.FC = () => (
  <section className="py-5 space-y-3" aria-labelledby="feedback-heading">
    <h3 id="feedback-heading" className="font-serif font-semibold text-base text-[var(--ink)]">Feedback</h3>
    <p className="text-base text-[var(--ink-soft)] leading-relaxed">
      Report a calculation issue, suggest an improvement, or contribute to the project. Feedback opens the public GitHub issue tracker; nothing is submitted from this app.
    </p>
    <a
      href="https://github.com/alfredpanakkal/Helm-Almanac/issues/new/choose"
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-2 px-4 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] text-sm font-sans font-semibold text-[var(--ink)] hover:border-[var(--brass)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brass)]"
    >
      Open issue tracker
    </a>
  </section>
);
