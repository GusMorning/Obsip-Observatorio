const svgNS = 'http://www.w3.org/2000/svg';
const number = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });
export const formatNumber = value => number.format(value);

export function plot(root, { label, values, series, integer = false, markedIndex = -1, range, timeKey }) {
  root.replaceChildren();
  const width = 680;
  const height = 214;
  const margin = { left: 42, right: 18, top: 14, bottom: 31 };
  const horizontal = width - margin.left - margin.right;
  const vertical = height - margin.top - margin.bottom;
  const yValues = series.flatMap(({ key }) => values.map(row => row[key])).filter(Number.isFinite);
  if (!yValues.length) return;
  const minimum = range?.[0] ?? (integer ? 0 : Math.floor(Math.min(...yValues, 100) - 1));
  const maximum = range?.[1] ?? (integer ? Math.max(4, Math.ceil(Math.max(...yValues) / 4) * 4) : Math.ceil(Math.max(...yValues, 100) + 1));
  const positions = timeKey ? values.map(row => Date.parse(row[timeKey])) : values.map((_, index) => index);
  const first = positions[0];
  const span = positions.at(-1) - first;
  const x = index => margin.left + (span ? horizontal * (positions[index] - first) / span : horizontal / 2);
  const y = value => margin.top + vertical * (maximum - value) / (maximum - minimum);
  const svg = document.createElementNS(svgNS, 'svg');
  function element(tag, attributes, text = '') {
    const node = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (text) node.textContent = text;
    svg.append(node);
    return node;
  }

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  for (let tick = 0; tick <= 4; tick++) {
    const value = minimum + (maximum - minimum) * tick / 4;
    const row = y(value);
    element('line', { x1: margin.left, x2: width - margin.right, y1: row, y2: row, class: 'gridline' });
    element('text', { x: margin.left - 7, y: row + 4, 'text-anchor': 'end' }, formatNumber(value));
  }
  const stride = Math.max(1, Math.ceil(values.length / 6));
  for (let index = 0; index < values.length; index += stride) {
    element('text', { x: x(index), y: height - 8, 'text-anchor': index ? 'middle' : 'start' }, values[index].label);
  }
  if (markedIndex >= 0) {
    element('line', { x1: x(markedIndex), x2: x(markedIndex), y1: margin.top, y2: height - margin.bottom, stroke: '#48615d', 'stroke-dasharray': '4 4' });
  }
  for (const { key, color } of series) {
    const points = values.flatMap((row, index) => Number.isFinite(row[key]) ? [[x(index), y(row[key]), row]] : []);
    if (!points.length) continue;
    const segments = [[]];
    values.forEach((row, index) => {
      if (Number.isFinite(row[key])) segments.at(-1).push(`${x(index)},${y(row[key])}`);
      else if (segments.at(-1).length) segments.push([]);
    });
    for (const segment of segments.filter(segment => segment.length > 1)) {
      element('polyline', { points: segment.join(' '), fill: 'none', stroke: color, 'stroke-width': 2.4, 'stroke-linejoin': 'round' });
    }
    for (const [px, py, row] of points) {
      const point = element('circle', { cx: px, cy: py, r: values.length > 50 ? 1.4 : 2.6, fill: color });
      const title = document.createElementNS(svgNS, 'title');
      title.textContent = `${row.date ?? row.month}: ${formatNumber(row[key])}`;
      point.append(title);
    }
  }
  root.append(svg);
}
