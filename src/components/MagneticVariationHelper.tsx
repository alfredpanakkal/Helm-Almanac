import React, { useEffect, useRef, useState } from 'react';
import { Calculator, ChevronDown, ChevronUp } from 'lucide-react';
import { calculateMagneticVariation, type MagneticDirection } from '../utils/magneticVariation';
import { formatAngle } from '../utils/formatNautical';

interface MagneticVariationHelperProps {
  variation: string;
  direction: MagneticDirection;
  onApply: (variation: string, direction: MagneticDirection) => void;
}

const fieldClass = 'w-full min-w-0 rounded border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-xs font-mono text-[var(--ink)] focus:border-[var(--brass)] outline-none';

function decimalDegreesToParts(value: string): { degrees: string; minutes: string } {
  const decimalDegrees = Number(value);
  if (!value.trim() || !Number.isFinite(decimalDegrees) || decimalDegrees < 0 || decimalDegrees > 180) {
    return { degrees: '0', minutes: '0' };
  }

  const totalMinutes = decimalDegrees * 60;
  let degrees = Math.floor(totalMinutes / 60);
  let minutes = Number((totalMinutes - degrees * 60).toFixed(3));
  if (minutes >= 60) {
    degrees += 1;
    minutes = 0;
  }
  return { degrees: String(degrees), minutes: minutes.toFixed(3).replace(/\.?(0+)$/, '') };
}

function formatVariation(degrees: number, minutes: number, direction: MagneticDirection): string {
  const roundedTotalMinutes = Math.round((degrees * 60 + minutes) * 10) / 10;
  const roundedDegrees = Math.floor(roundedTotalMinutes / 60);
  const roundedMinutes = roundedTotalMinutes - roundedDegrees * 60;
  return `${formatAngle(roundedDegrees + roundedMinutes / 60)} ${direction}`;
}

export const MagneticVariationHelper: React.FC<MagneticVariationHelperProps> = ({
  variation,
  direction,
  onApply
}) => {
  const now = new Date();
  const [isOpen, setIsOpen] = useState(false);
  const wasOpen = useRef(false);
  const [referenceYear, setReferenceYear] = useState(String(now.getFullYear()));
  const [initialDegrees, setInitialDegrees] = useState(() => decimalDegreesToParts(variation).degrees);
  const [initialMinutes, setInitialMinutes] = useState(() => decimalDegreesToParts(variation).minutes);
  const [initialDirection, setInitialDirection] = useState<MagneticDirection>(direction);
  const [annualChange, setAnnualChange] = useState('0');
  const [annualDirection, setAnnualDirection] = useState<MagneticDirection>('E');
  const [targetYear, setTargetYear] = useState(String(now.getFullYear()));
  const [targetMonth, setTargetMonth] = useState(String(now.getMonth() + 1));
  const [result, setResult] = useState<ReturnType<typeof calculateMagneticVariation> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      wasOpen.current = false;
      return;
    }
    if (wasOpen.current) return;

    wasOpen.current = true;
    const parts = decimalDegreesToParts(variation);
    setInitialDegrees(parts.degrees);
    setInitialMinutes(parts.minutes);
    setInitialDirection(direction);
    setResult(null);
    setError(null);
  }, [isOpen, variation, direction]);

  const invalidateResult = () => {
    setResult(null);
    setError(null);
  };

  const calculate = () => {
    try {
      if (!referenceYear.trim() || !targetYear.trim() || !initialDegrees.trim() ||
          !initialMinutes.trim() || !annualChange.trim()) {
        throw new Error('Complete all variation and date fields.');
      }

      const calculated = calculateMagneticVariation({
        referenceYear: Number(referenceYear),
        targetYear: Number(targetYear),
        targetMonth: Number(targetMonth),
        initialDegrees: Number(initialDegrees),
        initialMinutes: Number(initialMinutes),
        initialDirection,
        annualChangeMinutes: Number(annualChange),
        annualChangeDirection: annualDirection
      });
      setResult(calculated);
      setError(null);
    } catch (calculationError) {
      setResult(null);
      setError(calculationError instanceof Error ? calculationError.message : 'Unable to calculate magnetic variation.');
    }
  };

  const apply = () => {
    if (!result) return;
    const decimalDegrees = result.degrees + result.minutes / 60;
    onApply(decimalDegrees.toFixed(6).replace(/\.?(0+)$/, ''), result.direction);
    setIsOpen(false);
  };

  const elapsedLabel = result
    ? `${Math.trunc(Math.abs(result.elapsedMonths) / 12)} yr ${Math.abs(result.elapsedMonths) % 12} mo${result.elapsedMonths < 0 ? ' before reference' : ' after reference'}`
    : '';

  return (
    <div className="mt-1.5">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="magnetic-variation-helper-panel"
        onClick={() => setIsOpen(open => !open)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[var(--line)] px-3 py-2 text-xs font-mono text-[var(--ink-soft)] hover:border-[var(--brass-line)] hover:text-[var(--ink)]"
      >
        <Calculator className="h-3.5 w-3.5" />
        Calculate from chart
        {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
      </button>

      {isOpen && (
        <div id="magnetic-variation-helper-panel" className="mt-2 rounded-lg border border-[var(--line)] bg-[var(--paper-dim)] p-3 sm:p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-2">
            <label className="block text-[10px] font-mono text-[var(--ink-soft)]">
              Reference year
              <input type="number" inputMode="numeric" value={referenceYear} onChange={event => { setReferenceYear(event.target.value); invalidateResult(); }} className={fieldClass} />
            </label>
            <label className="block text-[10px] font-mono text-[var(--ink-soft)]">
              Target year
              <input type="number" inputMode="numeric" value={targetYear} onChange={event => { setTargetYear(event.target.value); invalidateResult(); }} className={fieldClass} />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 md:gap-2">
            <label className="block text-[10px] font-mono text-[var(--ink-soft)]">
              Chart variation (°)
              <input type="number" min="0" max="180" step="1" inputMode="decimal" value={initialDegrees} onChange={event => { setInitialDegrees(event.target.value); invalidateResult(); }} className={fieldClass} />
            </label>
            <label className="block text-[10px] font-mono text-[var(--ink-soft)]">
              Minutes (′)
              <input type="number" min="0" max="59.999" step="0.1" inputMode="decimal" value={initialMinutes} onChange={event => { setInitialMinutes(event.target.value); invalidateResult(); }} className={fieldClass} />
            </label>
            <label className="block text-[10px] font-mono text-[var(--ink-soft)]">
              Initial direction
              <select value={initialDirection} onChange={event => { setInitialDirection(event.target.value as MagneticDirection); invalidateResult(); }} className={fieldClass}>
                <option value="E">E</option>
                <option value="W">W</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto] gap-3 md:gap-2">
            <label className="block text-[10px] font-mono text-[var(--ink-soft)]">
              Annual change (′/year)
              <input type="number" min="0" step="0.1" inputMode="decimal" value={annualChange} onChange={event => { setAnnualChange(event.target.value); invalidateResult(); }} className={fieldClass} />
            </label>
            <label className="block text-[10px] font-mono text-[var(--ink-soft)]">
              Change direction
              <select value={annualDirection} onChange={event => { setAnnualDirection(event.target.value as MagneticDirection); invalidateResult(); }} className={fieldClass}>
                <option value="E">E</option>
                <option value="W">W</option>
              </select>
            </label>
            <label className="block text-[10px] font-mono text-[var(--ink-soft)]">
              Target month
              <select value={targetMonth} onChange={event => { setTargetMonth(event.target.value); invalidateResult(); }} className={fieldClass}>
                {Array.from({ length: 12 }, (_, index) => (
                  <option key={index + 1} value={String(index + 1)}>
                    {new Date(2024, index, 1).toLocaleString(undefined, { month: 'short' })}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="text-[10px] leading-relaxed text-[var(--ink-soft)]">
            The reference epoch is January of the reference year. Each elapsed month counts as 1/12 year.
          </p>

          <button type="button" onClick={calculate} className="min-h-11 w-full rounded-md bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-[var(--background)] hover:opacity-90 md:w-auto">
            Calculate variation
          </button>

          {error && <p role="alert" className="text-[11px] text-[var(--accent-red)]">{error}</p>}

          {result && (
            <div className="rounded-md border border-[var(--line)] bg-[var(--card)] p-3 space-y-2" aria-live="polite">
              <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wide text-[var(--ink-soft)]">Calculated variation</span>
                <strong className="text-base font-mono text-[var(--ink)]">{formatVariation(result.degrees, result.minutes, result.direction)}</strong>
              </div>
              <div className="text-[10px] text-[var(--ink-soft)]">
                {elapsedLabel} · Annual adjustment {Math.abs(result.appliedChangeMinutes).toFixed(2)}′ {result.appliedChangeMinutes < 0 ? 'W' : 'E'}
              </div>
              <button type="button" onClick={apply} className="min-h-9 w-full rounded-md border border-[var(--brass-line)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--accent-green)]">
                Use value
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
