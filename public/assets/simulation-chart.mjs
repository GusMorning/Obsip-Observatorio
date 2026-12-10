import { firstMinute, lastMinute, incidentSignals } from './simulation-data.mjs';

export const width = 560;
const height = 330;
const left = 116;
const right = width - 12;
const rowHeight = 66;
const top = 17;
const bottom = top + rowHeight * incidentSignals.length;
const labelAt = minute => minute === 0 ? 'Corte' : minute < 0 ? '−' + Math.abs(minute) : '+' + minute;
const x = minute => left + (right - left) * (minute - firstMinute) / (lastMinute - firstMinute);
const y = (index, fraction) => top + index * rowHeight + 7 + (1 - fraction) * 46;

export function shape(tag, attributes = {}, text) {
  const item = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) item.setAttribute(name, value);
  if (text !== undefined) item.textContent = text;
  return item;
}

export function drawSignals(root, samples, onSeek) {
  const svg = shape('svg', { viewBox: [0, 0, width, height].join(' '), role: 'img',
    'aria-label': 'Cuatro señales alineadas por minuto. Usa el control de minuto para inspeccionar las lecturas.' });
  svg.append(shape('rect', { x: x(0), y: top, width: x(6) - x(0), height: bottom - top, class: 'sim-interruption' }));
  for (const minute of [firstMinute, -3, 0, 3, 6, lastMinute]) {
    svg.append(
      shape('line', { x1: x(minute), x2: x(minute), y1: top, y2: bottom, class: minute === 0 ? 'sim-cut-line' : 'sim-chart-grid' }),
      shape('text', { x: x(minute), y: bottom + 22, class: 'sim-chart-tick', 'text-anchor': minute === lastMinute ? 'end' : 'middle' },
        labelAt(minute))
    );
  }
  const dots = [];
  incidentSignals.forEach((signal, index) => {
    svg.append(
      shape('text', { x: 0, y: y(index, .63), class: 'sim-chart-label', fill: signal.color }, signal.label),
      shape('text', { x: 0, y: y(index, .22), class: 'sim-chart-tick' }, '0–' + signal.ceiling + ' ' + signal.unit),
      shape('line', { x1: left, x2: right, y1: y(index, 0), y2: y(index, 0), class: 'sim-chart-grid' })
    );
    let segment = [];
    const segments = [segment];
    for (const sample of samples) {
      const value = sample[signal.key];
      if (value == null) {
        if (segment.length) {
          segment = [];
          segments.push(segment);
        }
      } else {
        segment.push(x(sample.minute) + ',' + y(index, value / signal.ceiling));
      }
    }
    for (const points of segments) {
      if (points.length < 2) continue;
      svg.append(shape('polyline', { points: points.join(' '), stroke: signal.color, class: 'sim-signal-trace' }));
    }
    const dot = shape('circle', { r: 5, fill: signal.color, class: 'sim-chart-dot' });
    dots.push(dot);
  });
  const cursor = shape('line', { y1: top, y2: bottom, class: 'sim-chart-cursor' });
  svg.append(cursor, ...dots);
  svg.append(shape('text', { x: (left + right) / 2, y: height - 4, 'text-anchor': 'middle', class: 'sim-chart-tick' }, 'Minutos respecto al inicio de la incidencia'));
  svg.addEventListener('click', event => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (point.x < left || point.x > right) return;
    onSeek(Math.round(firstMinute + (lastMinute - firstMinute) * (point.x - left) / (right - left)));
  });
  root.replaceChildren(svg);
  return (minute, sample) => {
    cursor.setAttribute('x1', x(minute));
    cursor.setAttribute('x2', x(minute));
    dots.forEach((dot, index) => {
      const signal = incidentSignals[index];
      const value = sample[signal.key];
      dot.style.display = value == null ? 'none' : '';
      if (value == null) return;
      dot.setAttribute('cx', x(sample.minute));
      dot.setAttribute('cy', y(index, value / signal.ceiling));
    });
  };
}

export function interiorPoint(path) {
  const bounds = path.getBBox();
  const center = new DOMPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  if (path.isPointInFill(center)) return center;
  let best = center;
  let distance = Infinity;
  for (let row = 1; row < 12; row += 1) {
    for (let col = 1; col < 12; col += 1) {
      const point = new DOMPoint(bounds.x + bounds.width * col / 12, bounds.y + bounds.height * row / 12);
      const gap = Math.hypot(point.x - center.x, point.y - center.y);
      if (gap < distance && path.isPointInFill(point)) {
        best = point;
        distance = gap;
      }
    }
  }
  return best;
}
