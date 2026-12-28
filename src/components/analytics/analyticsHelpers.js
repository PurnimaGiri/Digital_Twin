export const PERIOD_OPTIONS = [
  { label: 'Last 24 Hours', hours: 24 },
  { label: 'Last 7 Days', hours: 168 },
  { label: 'Last 30 Days', hours: 720 },
];

export function buildSmoothPath(points, yKey = 'y') {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0][yKey]}`;

  let path = `M ${points[0].x} ${points[0][yKey]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cpx1 = p0.x + (p1.x - p0.x) * 0.4;
    const cpy1 = p0[yKey];
    const cpx2 = p0.x + (p1.x - p0.x) * 0.6;
    const cpy2 = p1[yKey];
    path += ` C ${cpx1} ${cpy1}, ${cpx2} ${cpy2}, ${p1.x} ${p1[yKey]}`;
  }
  return path;
}
