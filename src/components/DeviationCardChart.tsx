import React from 'react';
import { DeviationCardPoint, interpolateDeviationCard } from '../utils/compassError';

interface DeviationCardChartProps {
  points: DeviationCardPoint[];
  title?: string;
}

export const DeviationCardChart: React.FC<DeviationCardChartProps> = ({ points, title }) => {
  const limit = Math.max(5, Math.ceil(Math.max(...points.map(point => Math.abs(point.deviation))) / 5) * 5);
  const x = (value: number) => 44 + ((value + limit) / (2 * limit)) * 296;
  const y = (heading: number) => 18 + (heading / 360) * 300;
  const curve = Array.from({ length: 361 }, (_, heading) => {
    try { return `${x(interpolateDeviationCard(heading, points))},${y(heading)}`; }
    catch { return ''; }
  }).filter(Boolean).join(' ');
  return (
    <div className="w-full min-w-0" role="img" aria-label={title ? `Deviation curve for ${title}` : 'Ship deviation curve'}>
      <svg viewBox="0 0 360 340" className="w-full h-auto" preserveAspectRatio="xMidYMid meet">
        {Array.from({ length: 11 }, (_, index) => {
          const value = -limit + (2 * limit * index) / 10;
          return <g key={index}>
            <line x1={x(value)} y1="18" x2={x(value)} y2="318" stroke="currentColor" opacity={value === 0 ? .45 : .14} />
            <text x={x(value)} y="333" textAnchor="middle" fontSize="8" fill="currentColor">{value.toFixed(0)}</text>
          </g>;
        })}
        {Array.from({ length: 9 }, (_, index) => {
          const heading = index * 45;
          return <g key={heading}>
            <line x1="44" y1={y(heading)} x2="340" y2={y(heading)} stroke="currentColor" opacity=".14" />
            <text x="38" y={y(heading) + 3} textAnchor="end" fontSize="8" fill="currentColor">{String(heading).padStart(3, '0')}</text>
          </g>;
        })}
        <polyline points={curve} fill="none" stroke="#c66b50" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map(point => <circle key={point.heading} cx={x(point.deviation)} cy={y(point.heading)} r="3" fill="#173b60" stroke="currentColor" strokeWidth=".5" />)}
        <text x="44" y="10" fontSize="8" fill="currentColor">W (−)</text>
        <text x="340" y="10" textAnchor="end" fontSize="8" fill="currentColor">E (+)</text>
      </svg>
      <p className="text-[10px] text-[var(--ink-soft)] text-center">Compass heading ↓ · Deviation (°) →</p>
    </div>
  );
};
