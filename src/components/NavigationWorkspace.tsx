import React, { lazy, Suspense, useEffect, useState } from 'react';
import { ObserverPosition, SavedCalculation } from '../types';

const CompassTab = lazy(() =>
  import('./CompassTab').then(({ CompassTab }) => ({ default: CompassTab }))
);
const SightCalculationTab = lazy(() =>
  import('./SightCalculationTab').then(({ SightCalculationTab }) => ({ default: SightCalculationTab }))
);

type NavigationView = 'compass' | 'sight';

interface NavigationWorkspaceProps {
  observer: ObserverPosition;
  azimuthTransfer: { body: string; azimuth: number; date: string; time: string; lat: number; lon: number } | null;
  restoreRequest: SavedCalculation | null;
}

export const NavigationWorkspace: React.FC<NavigationWorkspaceProps> = ({
  observer,
  azimuthTransfer,
  restoreRequest,
}) => {
  const [view, setView] = useState<NavigationView>(() => restoreRequest?.type === 'sight' ? 'sight' : 'compass');

  useEffect(() => {
    if (restoreRequest?.type === 'sight') setView('sight');
    else if (restoreRequest?.type === 'compass') setView('compass');
  }, [restoreRequest?.id, restoreRequest?.type]);

  return (
    <section className="space-y-4" aria-label="Navigation workspace">
      <nav aria-label="Navigation tools" className="inline-flex gap-1 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] p-1">
        <button type="button" aria-pressed={view === 'compass'} onClick={() => setView('compass')}
          className={`min-h-11 rounded-md px-4 text-xs font-medium transition-colors ${view === 'compass' ? 'bg-[var(--card)] text-[var(--brass)] shadow-sm' : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}>
          Compass Error
        </button>
        <button type="button" aria-pressed={view === 'sight'} onClick={() => setView('sight')}
          className={`min-h-11 rounded-md px-4 text-xs font-medium transition-colors ${view === 'sight' ? 'bg-[var(--card)] text-[var(--brass)] shadow-sm' : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}>
          Sight Reduction
        </button>
      </nav>
      <Suspense fallback={<div className="min-h-48 flex items-center justify-center text-xs font-mono text-[var(--ink-soft)]" role="status">Loading navigation tool…</div>}>
        <div hidden={view !== 'compass'}>
          <CompassTab observer={observer} azimuthTransfer={azimuthTransfer}
            restoreRequest={restoreRequest?.type === 'compass' ? restoreRequest : null} />
        </div>
        <div hidden={view !== 'sight'}>
          <SightCalculationTab observer={observer}
            restoreRequest={restoreRequest?.type === 'sight' ? restoreRequest : null} />
        </div>
      </Suspense>
    </section>
  );
};
