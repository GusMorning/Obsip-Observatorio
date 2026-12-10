const svgNS = 'http://www.w3.org/2000/svg';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function shape(tag, attributes = {}) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

function title(text) {
  const node = shape('title');
  node.textContent = text;
  return node;
}

export function projectPoint({ longitude, latitude }) {
  return [
    (longitude + 81.8) * 31 + 27,
    -Math.log(Math.tan(Math.PI / 4 + latitude * Math.PI / 360)) * 1780 + 25
  ];
}

export function drawDepartment(root, { name, outline, districts, markers, onSelect }) {
  const svg = shape('svg', { role: 'group', 'aria-label': 'Mapa de ' + name });
  const defs = shape('defs');
  defs.innerHTML = [
    '<pattern id="territory-dot" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(27)">',
    '<circle cx="1.5" cy="1.5" r=".45" fill="#88838b"/><circle cx="4.5" cy="4.5" r=".36" fill="#78737b"/></pattern>',
    '<radialGradient id="territory-heat">',
    '<stop stop-color="#cff5ff"/><stop offset=".24" stop-color="#7cdeff" stop-opacity=".82"/>',
    '<stop offset=".55" stop-color="#23aaff" stop-opacity=".38"/><stop offset="1" stop-color="#1754b1" stop-opacity="0"/>',
    '</radialGradient>'
  ].join('');

  const base = shape('g', { 'aria-hidden': 'true' });
  const borders = shape('g', { 'aria-hidden': 'true' });
  const texture = shape('g', { 'aria-hidden': 'true' });
  const mask = shape('clipPath', { id: 'territory-land' });
  const districtPaths = new Map();
  if (!districts.length) {
    const selection = shape('path', { d: outline, 'fill-rule': 'evenodd' });
    base.append(selection);
    mask.append(selection.cloneNode());
  }
  for (const district of districts) {
    const fill = shape('path', { d: district.path, 'fill-rule': 'evenodd' });
    base.append(fill);
    mask.append(shape('path', { d: district.path, 'clip-rule': 'evenodd' }));
    const border = shape('path', {
      d: district.path, 'fill-rule': 'evenodd', 'vector-effect': 'non-scaling-stroke'
    });
    borders.append(border);
    districtPaths.set(district.id, border);
  }
  defs.append(mask);

  base.classList.add('territory-land');
  borders.classList.add('territory-borders');
  const heat = shape('g', { 'clip-path': 'url(#territory-land)', 'aria-hidden': 'true', class: 'territory-heat' });
  const pins = shape('g', { class: 'territory-pins' });
  const sites = shape('g', { class: 'territory-sites', 'aria-hidden': 'true' });
  const perimeter = shape('path', {
    d: outline, class: 'territory-perimeter', 'vector-effect': 'non-scaling-stroke', 'aria-hidden': 'true'
  });
  svg.append(defs, base, texture, heat, borders, perimeter, sites, pins);
  root.replaceChildren(svg);
  const { x, y, width, height } = base.getBBox();
  const span = Math.max(width, height);
  const padding = span * .085;
  svg.setAttribute('viewBox', [x - padding, y - padding, width + 2 * padding, height + 2 * padding].join(' '));
  const dots = defs.querySelector('#territory-dot');
  const spacing = span / 525;
  dots.setAttribute('patternTransform', 'rotate(27) scale(' + spacing + ')');
  texture.append(shape('rect', { x, y, width, height, fill: 'url(#territory-dot)', 'clip-path': 'url(#territory-land)' }));

  const landShapes = [...base.children].map(path => ({ path, bounds: path.getBBox() }));
  const scale = span / 430;
  const pinNodes = new Map();
  for (const { district, count } of markers) {
    const [px, py] = district.point;
    const pin = shape('g', {
      role: 'button', tabindex: '0', 'aria-pressed': 'false',
      'aria-label': district.name + ' · ' + count + (count === 1 ? ' noticia' : ' noticias'),
      transform: 'translate(' + px + ' ' + py + ') scale(' + scale + ')'
    });
    pin.append(
      shape('circle', { r: 16, class: 'territory-pin-target' }),
      shape('circle', { r: 3, class: 'territory-pin-anchor' }),
      shape('path', { d: 'M2,-2 12,-12 M5,-12 H12 V-5', class: 'territory-pin-arrow' }),
      title(district.name + ' · ' + count + (count === 1 ? ' noticia' : ' noticias')),
    );
    pin.addEventListener('click', () => onSelect(district.id));
    pin.addEventListener('keydown', event => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      onSelect(district.id);
    });
    pinNodes.set(district.id, pin);
    pins.append(pin);
  }

  if (!reducedMotion.matches) {
    svg.animate([
      { transform: 'scale(.76)', opacity: .2 },
      { transform: 'scale(1)', opacity: 1 }
    ], { duration: 440, easing: 'cubic-bezier(.18,.72,.25,1)' });
  }

  return {
    select(id) {
      for (const [district, path] of districtPaths) path.classList.toggle('selected', district === id);
      for (const [district, pin] of pinNodes) pin.setAttribute('aria-pressed', String(district === id));
    },
    showHeat(points) {
      const inside = points.filter(({ point }) => {
        const location = new DOMPoint(...point);
        return landShapes.some(({ path, bounds }) =>
          location.x >= bounds.x && location.x <= bounds.x + bounds.width &&
          location.y >= bounds.y && location.y <= bounds.y + bounds.height &&
          path.isPointInFill(location)
        );
      });
      const max = Math.max(0, ...inside.map(item => item.value));
      heat.replaceChildren(...inside.filter(({ value }) => value > 0).map(({ point, value }) => {
        const intensity = Math.sqrt(value / max);
        return shape('circle', {
          cx: point[0], cy: point[1], r: span * (.024 + .053 * intensity),
          fill: 'url(#territory-heat)', opacity: .24 + .56 * intensity
        });
      }));
      sites.replaceChildren(...inside.map(({ point, label }) => {
        const site = shape('circle', { cx: point[0], cy: point[1], r: scale * 2.8, class: 'territory-site' });
        site.append(title(label));
        return site;
      }));
      return inside;
    }
  };
}
