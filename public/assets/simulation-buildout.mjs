import { shape } from './simulation-chart.mjs';

// Projected positions in the schematic, not geographic coordinates.
const sites = [
  { anchor: [237, 217], size: [44, 29, 32], kind: 'house' },
  { anchor: [336, 225], size: [53, 39, 32], kind: 'school' },
  { anchor: [276, 273], size: [42, 27, 26], kind: 'house' },
  { anchor: [175, 190], size: [49, 30, 30], kind: 'house' },
  { anchor: [390, 198], size: [42, 32, 37], kind: 'house' },
  { anchor: [168, 237], size: [43, 33, 33], kind: 'school' },
  { anchor: [396, 265], size: [37, 31, 34], kind: 'house' },
  { anchor: [123, 158], size: [38, 26, 26], kind: 'house' },
  { anchor: [456, 221], size: [34, 29, 32], kind: 'house' },
  { anchor: [200, 138], size: [36, 32, 43], kind: 'school' },
  { anchor: [291, 132], size: [46, 30, 30], kind: 'house' },
  { anchor: [95, 204], size: [42, 30, 29], kind: 'house' },
  { anchor: [355, 148], size: [48, 33, 44], kind: 'school' },
  { anchor: [496, 191], size: [35, 25, 30], kind: 'house' },
];

const hub = [312, 184];

function wire(points, className) {
  return shape('polyline', { points: points.map(point => point.join(',')).join(' '), class: className, pathLength: 1 });
}

function building({ anchor: [x, y], size: [width, depth, height], kind }) {
  const footprint = [[0, 0], [width, -width / 2], [width + depth, (depth - width) / 2], [depth, depth / 2]];
  const roof = footprint.map(([px, py]) => [px, py - height]);
  const face = (points, className) => shape('polygon', { points: points.join(' '), class: className });
  const site = shape('g', { transform: 'translate(' + x + ' ' + y + ')', class: 'build-site' });
  const piece = shape('g', { class: 'build-piece' });

  site.append(face(footprint, 'build-foundation'));
  piece.append(
    face([footprint[0], footprint[3], roof[3], roof[0]], 'build-front-face'),
    face([footprint[3], footprint[2], roof[2], roof[3]], 'build-side-face'),
  );
  if (kind === 'house') {
    const ridgeLeft = [depth / 2, depth / 4 - height - 10];
    const ridgeRight = [width + depth / 2, depth / 4 - width / 2 - height - 10];
    piece.append(
      face([roof[0], roof[1], ridgeRight, ridgeLeft], 'build-roof-far'),
      face([roof[0], ridgeLeft, roof[3]], 'build-roof-gable'),
      face([ridgeLeft, ridgeRight, roof[2], roof[3]], 'build-roof'),
    );
  } else {
    piece.append(face(roof, 'build-roof'));
  }
  for (let index = 1; index <= 3; index += 1) {
    const px = depth * index / 4 - 3;
    const py = px / 2 - height * .7;
    piece.append(face([[px, py], [px + 5, py + 2.5], [px + 5, py + 10.5], [px, py + 8]], 'build-window'));
  }
  if (kind === 'school') {
    const px = width / 2 + depth / 2;
    const py = (depth - width) / 4 - height;
    piece.append(
      shape('path', { d: 'M' + px + ',' + py + 'v-12m-4,4h8', class: 'build-public-antenna' }),
      shape('circle', { cx: px, cy: py - 12, r: 2.6, class: 'build-public-signal' }),
    );
  }
  site.append(piece);
  return site;
}

function tower() {
  const node = shape('g', { transform: 'translate(' + hub.join(' ') + ')', class: 'build-tower' });
  node.append(
    shape('path', { d: 'M-34,-3 -2,-20 32,-3 2,17Z', class: 'build-tower-pad' }),
    shape('path', { d: 'M-12,4 0,-100 15,3M-7,-44 10,-29M-9,-20 6,-47M-4,-67 5,-51M1,-84 8,-69', class: 'build-tower-frame' }),
    shape('path', { d: 'M-4,-92h8m-21,-4q17,-18 34,0m-25,3q8,-9 16,0', class: 'build-tower-aerial' }),
    shape('circle', { cx: 0, cy: -100, r: 8, class: 'build-tower-beacon' }),
    shape('circle', { cx: 0, cy: -100, r: 3.1, class: 'build-tower-core' }),
    shape('path', { d: 'M8,-65 27,-75m-2,-4 6,7m-6,0 4,-8', class: 'build-reinforcement' }),
  );
  return node;
}

export function buildoutScene(root, caption) {
  const svg = shape('svg', { viewBox: '0 24 610 282', role: 'img', 'aria-label': 'Escena esquemática de una comunidad conectándose a su torre y a dos rutas' });
  const defs = shape('defs');
  for (const [id, x, y] of [['build-main-cut', 195, 145], ['build-alternate-cut', 445, 131]]) {
    const mask = shape('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 610, height: 316 });
    mask.append(shape('rect', { width: 610, height: 316, fill: 'white' }), shape('circle', { cx: x, cy: y, r: 16, fill: 'black' }));
    defs.append(mask);
  }
  const terrain = shape('g', { class: 'build-terrain', 'aria-hidden': 'true' });
  terrain.append(shape('path', { d: 'M22,171 268,51 592,166 348,298Z', class: 'build-land' }),
    shape('path', { d: 'M22,171 348,298 592,166v14L348,312 22,186Z', class: 'build-land-edge' }));
  for (let i = 1; i < 7; i += 1) {
    terrain.append(
      wire([[22 + 35 * i, 171 - 17 * i], [348 + 35 * i, 298 - 19 * i]], 'build-gridline'),
      wire([[22 + 46 * i, 171 + 18 * i], [268 + 46 * i, 51 + 16 * i]], 'build-gridline'),
    );
  }
  const feeder = shape('g', { 'aria-hidden': 'true' });
  feeder.append(
    wire([[29, 122], [133, 122], [221, 155], hub], 'build-backhaul build-main'),
    wire([[580, 103], [491, 103], [422, 145], hub], 'build-backhaul build-alternate'),
    shape('circle', { cx: 29, cy: 122, r: 5, class: 'build-backhaul-inlet build-main-inlet' }),
    shape('circle', { cx: 580, cy: 103, r: 5, class: 'build-backhaul-inlet build-alternate-inlet' }),
    shape('path', { d: 'M187,137l16,16m0,-16l-16,16', class: 'build-break build-break-main' }),
    shape('path', { d: 'M437,123l16,16m0,-16l-16,16', class: 'build-break build-break-alternate' }),
    shape('text', { x: 28, y: 105, class: 'build-svg-label' }, 'Principal'),
    shape('text', { x: 584, y: 87, 'text-anchor': 'end', class: 'build-svg-label' }, 'Alterna'),
  );

  const distribution = shape('g', { class: 'build-distribution', 'aria-hidden': 'true' });
  const village = shape('g', { 'aria-hidden': 'true' });
  const rows = sites.map(site => ({
    link: wire([hub, [(site.anchor[0] + hub[0]) / 2, hub[1] + 15], [site.anchor[0] + 12, site.anchor[1] + 4]], 'build-service-link'),
    building: building(site),
    stage: '',
    anchor: site.anchor,
  }));
  distribution.append(...rows.map(row => row.link));
  const structures = [...rows, { anchor: hub, building: tower() }];
  village.append(...structures.sort((a, b) => a.anchor[1] - b.anchor[1]).map(row => row.building));
  svg.append(defs, terrain, feeder, distribution, village);
  root.replaceChildren(svg);

  let current = '';
  return {
    update(year, baseline, progress) {
      const planned = Math.min(rows.length, 3 + Math.max(0, year - baseline));
      const buildingNow = year > baseline && progress < .85 ? 1 : 0;
      const completed = planned - buildingNow;
      const stage = progress < .3 ? 'foundation' : progress < .58 ? 'frame' : 'commissioning';
      const key = [completed, planned, stage].join(':');
      if (key === current) return;
      current = key;
      rows.forEach((row, index) => {
        const next = index < completed ? 'built' : index < planned ? stage : 'future';
        if (row.stage === next) return;
        row.stage = next;
        row.building.dataset.stage = next;
        row.link.dataset.stage = next;
        if (next === 'built' && index === planned - 1) {
          row.building.classList.remove('build-activated');
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches && buildingNow === 0 && progress < 1) {
            row.building.classList.add('build-activated');
          }
        }
      });
      const message = buildingNow ? { foundation: 'Preparando terreno', frame: 'Levantando estructura', commissioning: 'Conectando al nodo' }[stage] : 'Despliegue del año completado';
      caption.textContent = message;
    },
  };
}

export function initializeNetwork(layer, points) {
  const pending = [...points.entries()];
  const connected = [];
  // Start with three widely separated anchors, then attach the closest remaining site.
  for (const id of ['piura', 'lima', 'puno']) {
    const index = pending.findIndex(([key]) => key === id);
    if (index >= 0) {
      const point = pending.splice(index, 1)[0][1];
      connected.push({ point, parent: connected.at(-1)?.point, yearOffset: 0 });
    }
  }
  while (pending.length) {
    let best = { index: 0, distance: Infinity };
    for (const [index, [, point]] of pending.entries()) {
      for (const parent of connected) {
        const distance = Math.hypot(parent.point.x - point.x, parent.point.y - point.y);
        if (distance < best.distance) best = { index, distance, parent };
      }
    }
    const [, point] = pending.splice(best.index, 1)[0];
    connected.push({ point, parent: best.parent.point, yearOffset: Math.ceil((connected.length - 2) / 2) });
  }

  return function drawNetwork(yearOffset, animate) {
    layer.replaceChildren(...connected.flatMap(({ point, parent, yearOffset: start }) => {
      if (start > yearOffset) return [];
      const path = parent ? shape('path', {
        d: 'M' + parent.x + ',' + parent.y + ' L' + point.x + ',' + point.y,
        class: 'sim-network-link' + (animate && start === yearOffset ? ' sim-network-new' : ''),
        pathLength: 1
      }) : null;
      const node = shape('circle', {
        cx: point.x, cy: point.y, r: 3.6,
        class: 'sim-network-site' + (animate && start === yearOffset ? ' sim-network-new' : '')
      });
      return path ? [path, node] : [node];
    }));
  };
}
