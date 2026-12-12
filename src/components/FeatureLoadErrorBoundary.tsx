import { Component, type ReactNode } from 'react';

interface FeatureLoadErrorBoundaryProps {
  children: ReactNode;
}

interface FeatureLoadErrorBoundaryState {
  hasError: boolean;
}

/** Keeps an unavailable lazy feature from taking down the rest of the app. */
export class FeatureLoadErrorBoundary extends Component<
  FeatureLoadErrorBoundaryProps,
  FeatureLoadErrorBoundaryState
> {
  declare readonly props: Readonly<FeatureLoadErrorBoundaryProps>;

  state: FeatureLoadErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): FeatureLoadErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.warn('[Almanac] Feature could not be loaded:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section role="alert" className="instrument-panel p-5 sm:p-6 space-y-3">
          <h2 className="instrument-heading text-base">This view could not be loaded</h2>
          <p className="text-sm text-[var(--ink-soft)] leading-relaxed">
            If you are offline and have not opened this tool on this device before, it needs one initial download. Connect to the internet and retry. The Almanac and previously opened tools remain available offline.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-10 px-3 py-2 rounded border border-[var(--brass)] text-[var(--brass)] text-xs font-mono hover:bg-[var(--paper-dim)]"
          >
            Retry download
          </button>
        </section>
      );
    }
    return this.props.children;
  }
}
