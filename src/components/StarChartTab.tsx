import React, { useState } from 'react';
import { ObserverPosition, NAV_STARS, CelestialBody } from '../types';
import {
  getJulianDate,
  getGHAAries,
  getSunCoordinates,
  getMoonCoordinates,
  getPlanetCoordinates,
  getAltAz,
  norm360,
  formatNautical,
  toRad
} from '../utils/astronomy';
import { Search, Eye, EyeOff, Sparkles, Star as StarIcon } from 'lucide-react';
import { formatAngle } from '../utils/formatNautical';
import { getRecommendedStars, getSkyCondition, getStarObservability } from '../utils/starRecommendations';

interface StarChartTabProps {
  observer: ObserverPosition;
  selectedStarName: string;
  onSelectStar: (name: string) => void;
  onUseAzimuth?: (body: string, azimuth: number) => void;
}

export const StarChartTab: React.FC<StarChartTabProps> = ({
  observer,
  selectedStarName,
  onSelectStar,
  onUseAzimuth
}) => {
  const [search, setSearch] = useState("");
  const [filterVisible, setFilterVisible] = useState(true);

  // Compute astronomical positions
  const jdLocal = getJulianDate(observer.date, observer.time);
  const tzOffsetDays = observer.timezone / 24;
  const jdUTC = jdLocal - tzOffsetDays;

  const ghaAries = getGHAAries(jdUTC);
  const sunCoords = getSunCoordinates(jdUTC);
  const moonCoords = getMoonCoordinates(jdUTC);
  const venusCoords = getPlanetCoordinates('venus', jdUTC);
  const marsCoords = getPlanetCoordinates('mars', jdUTC);
  const jupiterCoords = getPlanetCoordinates('jupiter', jdUTC);
  const saturnCoords = getPlanetCoordinates('saturn', jdUTC);

  // Compile active data points
  const activeBodies: CelestialBody[] = [
    { name: "Sun", gha: sunCoords.gha, dec: sunCoords.dec, mag: -26.7, type: "sun" },
    { name: "Moon", gha: moonCoords.gha, dec: moonCoords.dec, mag: -12.7, type: "moon" },
    { name: "Venus", gha: venusCoords.gha, dec: venusCoords.dec, mag: venusCoords.mag, type: "planet" },
    { name: "Mars", gha: marsCoords.gha, dec: marsCoords.dec, mag: marsCoords.mag, type: "planet" },
    { name: "Jupiter", gha: jupiterCoords.gha, dec: jupiterCoords.dec, mag: jupiterCoords.mag, type: "planet" },
    { name: "Saturn", gha: saturnCoords.gha, dec: saturnCoords.dec, mag: saturnCoords.mag, type: "planet" },
  ];

  // Process stars
  const processedStars = NAV_STARS.map((star) => {
    const starGHA = norm360(ghaAries + star.sha);
    const { alt, az, lha } = getAltAz(starGHA, star.dec, observer.lat, observer.lon);
    return {
      ...star,
      gha: starGHA,
      alt,
      az,
      lha,
      type: "star" as const
    };
  });

  // Calculate coordinates for processed bodies
  const processedBodies = activeBodies.map((b) => {
    const { alt, az, lha } = getAltAz(b.gha, b.dec, observer.lat, observer.lon);
    return { ...b, alt, az, lha };
  });

  // Projection setup: center (150, 150), horizon radius 130
  const cx = 150;
  const cy = 150;
  const horizonR = 130;

  const getProjectionCoords = (alt: number, az: number) => {
    const r = horizonR * (1 - alt / 90);
    const theta = toRad(az - 90); // 0° Azimuth is North, pointing straight UP
    return {
      x: cx + r * Math.cos(theta),
      y: cy + r * Math.sin(theta)
    };
  };

  // Keep enlarged pointer targets inside the available space between plotted points.
  const visibleChartCoordinates = [
    ...processedBodies.filter((body) => body.alt !== undefined && body.alt >= -5 && body.az !== null)
      .map((body) => getProjectionCoords(body.alt as number, body.az as number)),
    ...processedStars.filter((star) => star.alt > 0 && star.az !== null)
      .map((star) => getProjectionCoords(star.alt, star.az as number)),
  ];
  const getSafeHitRadius = (x: number, y: number) => {
    const nearestDistance = visibleChartCoordinates.reduce((nearest, point) => {
      const distance = Math.hypot(point.x - x, point.y - y);
      return distance > 0.01 ? Math.min(nearest, distance) : nearest;
    }, Number.POSITIVE_INFINITY);
    return Number.isFinite(nearestDistance)
      ? Math.max(1, Math.min(10, nearestDistance / 2 - 1))
      : 10;
  };

  // Build list of star items for searching/filtering
  const allListItems = processedStars.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  const displayListItems = filterVisible
    ? allListItems.filter((s) => s.alt > 0)
    : allListItems;

  // Sorted list: visible ones at the top, then alphabetically
  const sortedListItems = [...displayListItems].sort((a, b) => {
    if (a.alt > 0 && b.alt <= 0) return -1;
    if (a.alt <= 0 && b.alt > 0) return 1;
    return a.name.localeCompare(b.name);
  });

  const selectedBody =
    processedStars.find((s) => s.name === selectedStarName) ||
    processedBodies.find((b) => b.name === selectedStarName);
  const selectedStar = processedStars.find((star) => star.name === selectedStarName);
  const recommendedStars = getRecommendedStars(processedStars);
  const sunAltitude = processedBodies.find((body) => body.name === 'Sun')?.alt ?? Number.NaN;
  const skyCondition = getSkyCondition(sunAltitude);

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 animate-fadeIn">
      {/* LEFT COLUMN: THE INTERACTIVE CELESTIAL CANVAS (7 cols) */}
      <div className="md:col-span-7 flex flex-col items-center">
        <div className="instrument-panel p-4 sm:p-5 w-full flex flex-col items-center shadow-none">
          <h2 className="instrument-section-heading mb-3 text-center">
            Sky View (Stereographic Polar Projection)
          </h2>

          <div className="w-full max-w-[340px] aspect-square relative rounded-full bg-[var(--surface-muted)] border border-[var(--line)] p-2">
            <p id="star-chart-description" className="sr-only">Interactive polar sky chart. Use Tab to focus a plotted celestial body or navigational star, then press Enter or Space to select it.</p>
            <svg aria-describedby="star-chart-description" viewBox="0 0 300 300" className="w-full h-full select-none">
              {/* Grid Lines */}
              {/* Outer Horizon Circle */}
              <circle
                cx={cx}
                cy={cy}
                r={horizonR}
                className="fill-none stroke-[var(--brass)] stroke-[1.5px]"
              />
              {/* 30° and 60° Altitude concentric circles */}
              <circle
                cx={cx}
                cy={cy}
                r={horizonR * (2 / 3)}
                className="fill-none stroke-[var(--line)] stroke-[1px] stroke-dasharray-[2,2]"
              />
              <circle
                cx={cx}
                cy={cy}
                r={horizonR * (1 / 3)}
                className="fill-none stroke-[var(--line)] stroke-[1px] stroke-dasharray-[2,2]"
              />

              {/* Azimuth Spokes (Compass directions) */}
              <line x1={cx} y1={cy - horizonR} x2={cx} y2={cy + horizonR} className="stroke-[var(--line)] stroke-[0.5px]" />
              <line x1={cx - horizonR} y1={cy} x2={cx + horizonR} y2={cy} className="stroke-[var(--line)] stroke-[0.5px]" />
              <line
                x1={cx - horizonR * Math.cos(toRad(45))}
                y1={cy - horizonR * Math.sin(toRad(45))}
                x2={cx + horizonR * Math.cos(toRad(45))}
                y2={cy + horizonR * Math.sin(toRad(45))}
                className="stroke-[var(--line)] stroke-[0.5px] stroke-dasharray-[1,3]"
              />
              <line
                x1={cx - horizonR * Math.cos(toRad(45))}
                y1={cy + horizonR * Math.sin(toRad(45))}
                x2={cx + horizonR * Math.cos(toRad(45))}
                y2={cy - horizonR * Math.sin(toRad(45))}
                className="stroke-[var(--line)] stroke-[0.5px] stroke-dasharray-[1,3]"
              />

              {/* Directional Labels */}
              <text x={cx} y={cy - horizonR - 4} className="fill-[var(--ink)] font-mono text-[10px] font-bold text-middle" textAnchor="middle">N</text>
              <text x={cx + horizonR + 8} y={cy + 3} className="fill-[var(--ink)] font-mono text-[10px] font-bold text-middle" textAnchor="middle">E</text>
              <text x={cx} y={cy + horizonR + 10} className="fill-[var(--ink)] font-mono text-[10px] font-bold text-middle" textAnchor="middle">S</text>
              <text x={cx - horizonR - 8} y={cy + 3} className="fill-[var(--ink)] font-mono text-[10px] font-bold text-middle" textAnchor="middle">W</text>
              <text x={cx + 3} y={cy - 3} className="fill-[var(--ink-soft)] font-mono text-[8px]">Z</text>

              {/* 1. Plot Celestial Bodies (Sun, Moon, Planets) */}
              {processedBodies.map((b) => {
                if (b.alt === undefined || b.alt < -5 || b.az === null) return null; // hide significantly below horizon
                const { x, y } = getProjectionCoords(b.alt, b.az);
                const isSelected = selectedStarName === b.name;

                let color = "fill-amber-500";
                const size = 6;
                if (b.type === "moon") color = "fill-slate-400";
                if (b.type === "planet") color = "fill-teal-600";

                return (
                  <g key={b.name} role="button" tabIndex={0} aria-label={`Select ${b.name}`} aria-pressed={isSelected} className="chart-point cursor-pointer" onClick={() => onSelectStar(b.name)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelectStar(b.name); } }}>
                    <circle cx={x} cy={y} r={getSafeHitRadius(x, y)} fill="transparent" aria-hidden="true" />
                    {isSelected && (
                      <circle cx={x} cy={y} r={size + 4} fill="none" stroke="var(--focus-ring)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" aria-hidden="true" />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={size}
                      className={`${color} hover:opacity-80 transition-all ${isSelected ? "stroke-[var(--focus-ring)] stroke-1" : ""}`}
                    />
                    <text
                      x={x + 7}
                      y={y + 3}
                      className={`font-mono text-[8px] ${
                        isSelected ? "fill-[var(--brass)] font-semibold" : "fill-[var(--ink-soft)]"
                      }`}
                      stroke="var(--card)" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke"
                    >
                      {b.name}
                    </text>
                  </g>
                );
              })}

              {/* 2. Plot Navigational Stars */}
              {processedStars.map((star) => {
                if (star.alt <= 0 || star.az === null) return null; // hide stars below horizon
                const { x, y } = getProjectionCoords(star.alt, star.az);
                const isSelected = selectedStarName === star.name;

                // Magnitude based scaling
                const r = Math.max(1.5, 3.5 - star.mag * 0.7);

                return (
                  <g key={star.name} role="button" tabIndex={0} aria-label={`Select ${star.name}`} aria-pressed={isSelected} className="chart-point cursor-pointer" onClick={() => onSelectStar(star.name)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelectStar(star.name); } }}>
                    <circle cx={x} cy={y} r={getSafeHitRadius(x, y)} fill="transparent" aria-hidden="true" />
                    {isSelected && (
                      <circle cx={x} cy={y} r={r + 4} fill="none" stroke="var(--focus-ring)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" aria-hidden="true" />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={r}
                      className={`transition-all hover:fill-[var(--brass)] ${
                        isSelected ? "fill-[var(--brass)]" : "fill-[var(--ink)] opacity-75"
                      }`}
                    />
                    {(isSelected || star.mag < 1.0) && (
                      <text
                        x={x + 5}
                        y={y - 3}
                        className={`font-mono text-[7px] ${
                          isSelected ? "fill-[var(--brass)] font-semibold text-[8px]" : "fill-[var(--ink-soft)]"
                        }`}
                        stroke="var(--card)" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke"
                      >
                        {star.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Shared selected-object readout for chart, recommendations and catalogue. */}
          {selectedBody && (
            <div className="w-full mt-4 bg-[var(--surface-muted)] border border-[var(--line)] rounded-lg p-3">
              <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                <div>
                  <div className="font-semibold text-sm text-[var(--ink)] flex items-center gap-1">
                    <StarIcon className="w-4 h-4 text-[var(--brass)]" /> {selectedBody.name}
                  </div>
                  <div className="text-[10px] font-mono text-[var(--ink-soft)]">
                    {selectedBody.alt !== undefined && selectedBody.alt > 0
                      ? 'Above horizon · ' + formatAngle(selectedBody.alt) + ' altitude'
                      : 'Below horizon'}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-[var(--ink-soft)]">
                  Magnitude {selectedBody.mag}
                  {selectedStar && <span className="block mt-1">{getStarObservability(selectedStar, sunAltitude)}</span>}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs">
                {selectedStar && (
                  <div>
                    <span className="block text-[9px] text-[var(--ink-soft)] uppercase mb-0.5">SHA</span>
                    <strong>{formatNautical(selectedStar.sha, false)}</strong>
                  </div>
                )}
                <div>
                  <span className="block text-[9px] text-[var(--ink-soft)] uppercase mb-0.5">GHA</span>
                  <strong>{formatNautical(selectedBody.gha, false)}</strong>
                </div>
                <div>
                  <span className="block text-[9px] text-[var(--ink-soft)] uppercase mb-0.5">LHA</span>
                  <strong>{formatNautical(selectedBody.lha, false)}</strong>
                </div>
                <div>
                  <span className="block text-[9px] text-[var(--ink-soft)] uppercase mb-0.5">Declination</span>
                  <strong>{formatNautical(selectedBody.dec, true)}</strong>
                </div>
                <div>
                  <span className="block text-[9px] text-[var(--ink-soft)] uppercase mb-0.5">Altitude (Hc)</span>
                  <strong>{selectedBody.alt !== undefined && selectedBody.alt > 0 ? formatAngle(selectedBody.alt) : '—'}</strong>
                </div>
                <div>
                  <span className="block text-[9px] text-[var(--ink-soft)] uppercase mb-0.5">Azimuth (Zn)</span>
                  <strong className="text-[var(--brass)]">{selectedBody.az !== null && selectedBody.az !== undefined ? formatAngle(selectedBody.az) + ' (T)' : '—'}</strong>
                </div>
              </div>
              {onUseAzimuth && selectedBody.alt !== undefined && selectedBody.alt > 0 && selectedBody.az !== null && selectedBody.az !== undefined && (
                <button
                  type="button"
                  onClick={() => onUseAzimuth(selectedBody.name, selectedBody.az as number)}
                  className="min-h-11 w-full mt-3 px-3 py-2 rounded-lg border border-[var(--brass)] text-[var(--brass)] text-xs font-mono font-semibold hover:bg-[var(--paper)] cursor-pointer transition-colors"
                >
                  Use azimuth for compass error
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: SEARCH CATALOGUE & STAR LIST (5 cols) */}
      <div className="md:col-span-5 flex flex-col space-y-3">
        <div className="instrument-panel p-3 sm:p-4 shadow-none" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="instrument-section-heading">Sky observability</h2>
            <span className="text-xs font-semibold text-[var(--brass)]">{skyCondition}</span>
          </div>
          <p className="mt-1 text-[10px] text-[var(--ink-soft)]">Sun altitude {Number.isFinite(sunAltitude) ? formatAngle(sunAltitude) : '—'} · Star visibility is indicative only.</p>
        </div>

        <div className="instrument-panel p-4 sm:p-5 shadow-none">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="instrument-section-heading flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Best stars to consider
            </h2>
            <span className="instrument-eyebrow">Top 5 · Above horizon</span>
          </div>
          <p className="text-[10px] text-[var(--ink-soft)] mb-2">Brightest navigational stars above the horizon, ranked by apparent magnitude.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {recommendedStars.map((star, index) => (
              <button
                key={star.name}
                type="button"
                aria-pressed={selectedStarName === star.name}
                onClick={() => onSelectStar(star.name)}
                className={selectedStarName === star.name ? "min-h-11 flex items-center justify-between gap-2 rounded border border-[var(--brass)] bg-[var(--paper-dim)] px-2.5 py-2 text-left" : "min-h-11 flex items-center justify-between gap-2 rounded border border-[var(--line)] hover:border-[var(--brass)] px-2.5 py-2 text-left"}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] text-[var(--ink-soft)] font-mono">{index + 1}.</span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold truncate">{star.name}</span>
                    <span className="block text-[10px] text-[var(--ink-soft)] font-mono">Alt {formatAngle(star.alt, undefined, 0)}</span>
                    <span className="block text-[10px] text-[var(--ink-soft)]">{getStarObservability(star, sunAltitude)}</span>
                  </span>
                </span>
                <span className="text-[10px] font-mono text-[var(--brass)] shrink-0">mag {star.mag}</span>
              </button>
            ))}
            {recommendedStars.length === 0 && (
              <p className="text-xs text-[var(--ink-soft)] col-span-full py-2">No navigational stars are currently above the horizon.</p>
            )}
          </div>
        </div>

        <div className="instrument-panel p-4 sm:p-5 shadow-none flex flex-col md:flex-1 md:min-h-[460px]">
          <h2 className="instrument-section-heading mb-3 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> Stars Catalogue
          </h2>

          {/* Filters and Search */}
          <div className="space-y-2 mb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--ink-soft)] absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search navigational stars..."
                aria-label="Search navigational stars"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full text-xs font-mono pl-9 pr-3 py-2 border border-[var(--line)] rounded bg-[var(--card)] text-[var(--ink)] focus:border-[var(--brass)] outline-none"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-[var(--ink-soft)]">
                {sortedListItems.length} Navigational Stars
              </span>
              <button
                aria-pressed={filterVisible}
                onClick={() => setFilterVisible(!filterVisible)}
                style={filterVisible ? { color: 'var(--on-primary)' } : undefined}
                className={`min-h-11 text-[10px] font-mono px-3 py-2 rounded border cursor-pointer transition-all flex items-center gap-1 ${
                  filterVisible
                    ? "bg-[var(--brass)] border-[var(--brass)]"
                    : "bg-[var(--paper-dim)] border-[var(--line)] text-[var(--ink-soft)]"
                }`}
              >
                {filterVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {filterVisible ? "Above Horizon Only" : "Show All Stars"}
              </button>
            </div>
          </div>

          {/* Star list elements */}
          <div className="divide-y divide-[var(--line)] pr-1 scrollbar-thin md:flex-1 md:overflow-y-auto">
            {sortedListItems.map((star) => {
              const isSelected = selectedStarName === star.name;
              return (
                <button
                  type="button"
                  key={star.name}
                  aria-pressed={isSelected}
                  onClick={() => onSelectStar(star.name)}
                  className={`min-h-11 w-full text-left py-2 px-2 flex justify-between items-center cursor-pointer hover:bg-[var(--paper-dim)] transition-colors rounded ${
                    isSelected ? "bg-[var(--paper-dim)]" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1 text-xs font-mono font-medium text-[var(--ink)]">
                      <span className={`inline-block w-1.5 h-1.5 rounded-full ${star.alt > 0 ? "bg-[var(--brass)]" : "bg-slate-300"}`}></span>
                      {star.name}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--ink-soft)]">
                      mag {star.mag} · Dec {formatNautical(star.dec, true)}
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs">
                    {star.alt > 0 ? (
                      <div className="text-[var(--brass)] font-semibold">
                        {formatAngle(star.alt, undefined, 0)} / {star.az === null ? '—' : formatAngle(star.az, undefined, 0)}
                      </div>
                    ) : (
                      <div className="text-[var(--ink-soft)] text-[10px] opacity-60">below horizon</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
