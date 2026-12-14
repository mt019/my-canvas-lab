// Normalize only rendered SVG coordinates. Statistical calculations retain full precision.
// macOS and Linux transcendental functions can differ below a trillionth of a pixel.
export function svgValue(value) {
  const round = n => Number.isFinite(n) ? Math.round(n * 1e6) / 1e6 : n;
  if (typeof value === 'number') return round(value);
  if (typeof value !== 'string') return value;
  return value.replace(/[+-]?(?:\d+\.\d*|\.\d+|\d+)(?:e[+-]?\d+)?/gi, n => String(round(Number(n))));
}
