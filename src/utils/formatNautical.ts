/** Format decimal degrees as nautical degrees and decimal minutes. */
export function formatNautical(v: number, isLat: boolean): string {
  const sign = v < 0 ? -1 : 1;
  const absolute = Math.abs(v);
  let degrees = Math.floor(absolute);
  const wholeMinutes = (absolute - degrees) * 60;
  let minutes = wholeMinutes.toFixed(1);

  // Carry rounded 60.0 minutes into the degree value.
  if (minutes === "60.0") {
    degrees += 1;
    minutes = "0.0";
  }

  const direction = isLat
    ? (sign >= 0 ? "N" : "S")
    : (sign >= 0 ? "E" : "W");

  return degrees + "° " + minutes + "′ " + direction;
}
