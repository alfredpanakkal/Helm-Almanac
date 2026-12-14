import React, { useState } from 'react';
import { formatAngle } from '../utils/formatNautical';

interface SightPZXDiagramProps {
  latitudeDegrees: number;
  declinationDegrees: number;
  lhaDegrees: number;
  altitudeDegrees: number;
  azimuthDegrees: number | null;
  interceptNm?: number;
  interceptDirection?: 'towards' | 'away' | 'on';
}

type DiagramView = 'triangle' | 'position';

function angleLabel(value: number): string {
  return formatAngle(Math.abs(value));
}

export const SightPZXDiagram: React.FC<SightPZXDiagramProps> = ({
  latitudeDegrees,
  declinationDegrees,
  lhaDegrees,
  altitudeDegrees,
  azimuthDegrees,
  interceptNm,
  interceptDirection,
}) => {
  const [view, setView] = useState<DiagramView>('triangle');
  const polarAngle = Math.min(lhaDegrees, 360 - lhaDegrees);
  const zenithDistance = 90 - altitudeDegrees;
  const polarDistance = 90 - Math.sign(latitudeDegrees || 1) * declinationDegrees;
  const coLatitude = 90 - Math.abs(latitudeDegrees);

  const azimuthRadians = azimuthDegrees === null ? null : azimuthDegrees * Math.PI / 180;
  const interceptScale = Math.min(Math.abs(interceptNm ?? 0) * 1.4, 45);
  const interceptSign = interceptDirection === 'away' ? -1 : 1;
  const pointX = azimuthRadians === null ? 150 :
    150 + Math.sin(azimuthRadians) * interceptScale * interceptSign;
  const pointY = azimuthRadians === null ? 122 :
    122 - Math.cos(azimuthRadians) * interceptScale * interceptSign;
  const lineAngle = azimuthRadians === null ? null : azimuthRadians + Math.PI / 2;
  const lineStart = lineAngle === null ? null : {
    x: pointX - Math.sin(lineAngle) * 58,
    y: pointY + Math.cos(lineAngle) * 58,
  };
  const lineEnd = lineAngle === null ? null : {
    x: pointX + Math.sin(lineAngle) * 58,
    y: pointY - Math.cos(lineAngle) * 58,
  };

  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 sm:p-4" aria-label="Interactive PZX and position-line diagram">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ink)]">PZX / Position geometry</h3>
          <p className="text-[10px] text-[var(--ink-soft)]">Schematic · not to scale</p>
        </div>
        <div className="inline-flex rounded-lg border border-[var(--line)] p-0.5" role="group" aria-label="Diagram view">
          <button type="button" onClick={() => setView('triangle')} aria-pressed={view === 'triangle'}
            className={'rounded-md px-2.5 py-1.5 text-xs ' + (view === 'triangle' ? 'bg-[var(--primary-soft)] text-[var(--ink)] font-semibold' : 'text-[var(--ink-soft)]')}>
            Triangle
          </button>
          <button type="button" onClick={() => setView('position')} aria-pressed={view === 'position'}
            className={'rounded-md px-2.5 py-1.5 text-xs ' + (view === 'position' ? 'bg-[var(--primary-soft)] text-[var(--ink)] font-semibold' : 'text-[var(--ink-soft)]')}>
            Position line
          </button>
        </div>
      </div>

      {view === 'triangle' ? (
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.2fr)_minmax(150px,0.8fr)] gap-3 items-center">
          <svg viewBox="0 0 300 220" className="w-full h-auto max-h-52" role="img"
            aria-label={'Spherical PZX triangle. Polar angle ' + angleLabel(polarAngle) + ', co-latitude ' + angleLabel(coLatitude) + ', polar distance ' + angleLabel(polarDistance) + ', zenith distance ' + angleLabel(zenithDistance) + '.'}>
            <path d="M42 28 L42 184 L254 112 Z" fill="none" stroke="var(--primary)" strokeWidth="2.2" strokeLinejoin="round"/>
            <path d="M42 28 L42 184" stroke="var(--ink-soft)" strokeWidth="1.2" strokeDasharray="4 4"/>
            <path d="M42 28 Q58 45 61 64" fill="none" stroke="var(--brass)" strokeWidth="1.5"/>
            <path d="M42 184 Q60 165 80 174" fill="none" stroke="var(--brass)" strokeWidth="1.5"/>
            <circle cx="42" cy="28" r="4" fill="var(--primary)"/>
            <circle cx="42" cy="184" r="4" fill="var(--primary)"/>
            <circle cx="254" cy="112" r="4" fill="var(--primary)"/>
            <text x="26" y="20" fill="var(--ink)" fontSize="13" fontWeight="700">P</text>
            <text x="25" y="203" fill="var(--ink)" fontSize="13" fontWeight="700">Z</text>
            <text x="266" y="116" fill="var(--ink)" fontSize="13" fontWeight="700">X</text>
            <text x="54" y="105" fill="var(--ink-soft)" fontSize="10">PZ</text>
            <text x="142" y="58" fill="var(--ink-soft)" fontSize="10">PX</text>
            <text x="153" y="164" fill="var(--ink-soft)" fontSize="10">ZX</text>
            <text x="68" y="38" fill="var(--brass)" fontSize="10">P</text>
          </svg>
          <dl className="grid grid-cols-2 sm:grid-cols-1 gap-x-3 gap-y-2 text-xs">
            <div><dt className="text-[var(--ink-soft)]">Polar angle</dt><dd className="font-mono font-semibold">{angleLabel(polarAngle)}</dd></div>
            <div><dt className="text-[var(--ink-soft)]">Co-latitude</dt><dd className="font-mono font-semibold">{angleLabel(coLatitude)}</dd></div>
            <div><dt className="text-[var(--ink-soft)]">Polar distance</dt><dd className="font-mono font-semibold">{angleLabel(polarDistance)}</dd></div>
            <div><dt className="text-[var(--ink-soft)]">Zenith distance</dt><dd className="font-mono font-semibold">{angleLabel(zenithDistance)}</dd></div>
            <div><dt className="text-[var(--ink-soft)]">LHA</dt><dd className="font-mono font-semibold">{formatAngle(lhaDegrees, undefined, 3)}</dd></div>
          </dl>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_160px] gap-3 items-center">
          <svg viewBox="0 0 300 245" className="w-full h-auto max-h-56" role="img"
            aria-label={'Position line diagram. Azimuth ' + (azimuthDegrees === null ? 'undefined' : azimuthDegrees.toFixed(1) + ' degrees') + ', intercept ' + (interceptNm === undefined ? 'not available' : interceptNm.toFixed(1) + ' nautical miles ' + interceptDirection) + '.'}>
            <circle cx="150" cy="122" r="91" fill="none" stroke="var(--line)" strokeWidth="1.4"/>
            <path d="M150 20 V224 M48 122 H252" stroke="var(--line)" strokeWidth="1" strokeDasharray="3 5"/>
            <text x="150" y="13" textAnchor="middle" fill="var(--ink-soft)" fontSize="10">N</text>
            <text x="150" y="239" textAnchor="middle" fill="var(--ink-soft)" fontSize="10">S</text>
            <text x="260" y="125" fill="var(--ink-soft)" fontSize="10">E</text>
            <text x="32" y="125" fill="var(--ink-soft)" fontSize="10">W</text>
            {lineStart && lineEnd && (
              <line x1={lineStart.x} y1={lineStart.y} x2={lineEnd.x} y2={lineEnd.y}
                stroke="var(--primary)" strokeWidth="3" strokeLinecap="round"/>
            )}
            {azimuthRadians !== null && (
              <>
                <line x1="150" y1="122" x2={150 + Math.sin(azimuthRadians) * 72}
                  y2={122 - Math.cos(azimuthRadians) * 72} stroke="var(--brass)" strokeWidth="2"
                  strokeLinecap="round"/>
                <circle cx={pointX} cy={pointY} r="5" fill="var(--primary)" stroke="var(--card)" strokeWidth="2"/>
              </>
            )}
            <circle cx="150" cy="122" r="4" fill="var(--ink)"/>
            <text x="159" y="136" fill="var(--ink)" fontSize="10">DR</text>
            {azimuthDegrees === null && <text x="150" y="116" textAnchor="middle" fill="var(--ink-soft)" fontSize="10">Azimuth unavailable</text>}
          </svg>
          <dl className="grid grid-cols-2 sm:grid-cols-1 gap-x-3 gap-y-2 text-xs">
            <div><dt className="text-[var(--ink-soft)]">True azimuth</dt><dd className="font-mono font-semibold">{azimuthDegrees === null ? '—' : formatAngle(azimuthDegrees, undefined, 2)}</dd></div>
            <div><dt className="text-[var(--ink-soft)]">Intercept</dt><dd className="font-mono font-semibold">{interceptNm === undefined ? '—' : Math.abs(interceptNm).toFixed(2) + ' NM ' + interceptDirection}</dd></div>
            <div><dt className="text-[var(--ink-soft)]">LOP bearing</dt><dd className="font-mono font-semibold">{azimuthDegrees === null ? '—' : formatAngle((azimuthDegrees + 90) % 360, undefined, 2)}</dd></div>
          </dl>
        </div>
      )}
    </section>
  );
};
