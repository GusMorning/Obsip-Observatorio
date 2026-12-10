import { formatNumber } from './charts.mjs';
import { openTerritory } from './territory.mjs';

const $ = id => document.getElementById(id);
const ns = 'http://www.w3.org/2000/svg';
const frame = { x: 0, y: 17, width: 500, height: 621 };
const decimals = new Intl.NumberFormat('es', { maximumFractionDigits: 2, useGrouping: false });
const state = { data: null, paths: null, region: 'cusco', layer: 'coverage', tech: '4G', coverageType: 'total', order: 'high', zoom: 1 };
const formatPercent = value => value == null ? 'Sin datos' : decimals.format(value) + ' %';
const getRegion = id => state.data.regions.find(region => region.id === id);
const projectFor = id => state.data.projects.filter(project => id === 'all' || project.regions.includes(id));

function html(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function shape(tag, attrs) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
function link(label, url, className = 'atlas-source-link') {
  return Object.assign(html('a', label, className), { href: url, target: '_blank', rel: 'noopener noreferrer' });
}
const option = (id, label) => Object.assign(html('option', label), { value: id });

function coverage(region, technology = state.tech) {
  const pair = region.coverage[technology];
  const count = region.ruralSites;
  if (!count || !pair) return null;
  return { count, guaranteed: pair[0], extended: pair[1], share: pair[0] / count * 100 };
}

function nationalCoverage() {
  const totals = { ruralSites: 0, coverage: {} };
  for (const tech of state.data.technologies) totals.coverage[tech] = [0, 0];
  for (const region of state.data.regions) {
    totals.ruralSites += region.ruralSites;
    for (const tech of state.data.technologies) {
      const pair = region.coverage[tech] ?? [0, 0];
      totals.coverage[tech][0] += pair[0];
      totals.coverage[tech][1] += pair[1];
    }
  }
  return totals;
}

function regionalProjects(id) {
  return state.data.projects.filter(project => project.regions.length === 1 && project.regions[0] === id);
}
function metric(region) {
  if (state.layer === 'coverage') {
    const item = coverage(region);
    if (!item) return null;
    return state.coverageType === 'guaranteed' ? item.share : item.extended / item.count * 100;
  }
  const rows = regionalProjects(region.id);
  return rows.length ? rows.reduce((total, project) => total + project.sites, 0) : null;
}
function describe(value) {
  return state.layer === 'coverage' ? formatPercent(value) : value == null ? 'Sin dato' : formatNumber(value);
}
function bounds(regionId) {
  const path = state.pathNodes.get(regionId);
  return path ? path.getBBox() : frame;
}

function zoomMap() {
  const { x: left, y: top, width, height } = frame;
  const target = bounds(state.region);
  const w = width / state.zoom;
  const h = height / state.zoom;
  const centerX = target.x + target.width / 2;
  const centerY = target.y + target.height / 2;
  const x = Math.max(left, Math.min(left + width - w, centerX - w / 2));
  const y = Math.max(top, Math.min(top + height - h, centerY - h / 2));
  state.svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  $('zoom-in').disabled = state.zoom >= 3;
  $('zoom-out').disabled = state.zoom <= 1;
  updateCallout();
}

function updateCallout() {
  const overlay = document.querySelector('.atlas-callout');
  const line = overlay.firstElementChild;
  line.removeAttribute('d');
  const matrix = state.svg.getScreenCTM();
  if (!matrix || !state.anchor || !overlay.clientWidth) return;

  const point = state.anchor.matrixTransform(matrix);
  const map = state.svg.getBoundingClientRect();
  if (point.x < map.left || point.x > map.right || point.y < map.top || point.y > map.bottom) return;
  const scene = overlay.getBoundingClientRect();
  const detail = $('atlas-region-title').getBoundingClientRect();
  const x = point.x - scene.left;
  const y = point.y - scene.top;
  const endX = detail.left - scene.left - 12;
  const endY = detail.bottom - scene.top + 12;
  if (endX <= x) return;
  const elbow = Math.max(x + (endX - x) * .75, endX - 38);
  line.setAttribute('d', ['M', x, y, 'L', elbow, endY, 'H', endX].join(' '));
}

function renderMap() {
  for (const region of state.data.regions) {
    const path = state.pathNodes.get(region.id);
    path.setAttribute('aria-pressed', String(state.region === region.id));
    path.setAttribute('aria-label', region.name + ' · ' + describe(metric(region)));
  }

  const selected = state.pathNodes.get(state.region);
  const selectedPath = selected?.getAttribute('d') ?? '';
  for (const path of state.selectionPaths) path.setAttribute('d', selectedPath);
  state.anchor = selected ? regionAnchor(selected) : null;
  state.marker.toggleAttribute('hidden', !state.anchor);
  if (state.anchor) {
    const { x, y } = state.anchor;
    state.marker.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    state.skyLight.setAttribute('cx', x);
    state.skyLight.setAttribute('cy', y);
    state.skyLight.setAttribute('r', Math.max(25, Math.hypot(bounds(state.region).width, bounds(state.region).height) * .56));
  }
  zoomMap();
}

function regionAnchor(path) {
  const box = path.getBBox();
  const center = new DOMPoint(box.x + box.width / 2, box.y + box.height / 2);
  if (path.isPointInFill(center)) return center;
  let nearest = null;
  let distance = Infinity;
  for (let row = 1; row < 12; row += 1) {
    for (let column = 1; column < 12; column += 1) {
      const point = new DOMPoint(box.x + box.width * column / 12, box.y + box.height * row / 12);
      const offset = Math.hypot(point.x - center.x, point.y - center.y);
      if (offset < distance && path.isPointInFill(point)) {
        nearest = point;
        distance = offset;
      }
    }
  }
  return nearest;
}

function initMap() {
  const svg = shape('svg', { viewBox: Object.values(frame).join(' '), role: 'group', 'aria-label': 'Departamentos del Perú. Elige uno para ver sus indicadores.', preserveAspectRatio: 'xMidYMid meet' });
  const defs = shape('defs', {});
  defs.innerHTML = [
    '<pattern id="atlas-dots" patternUnits="userSpaceOnUse" width="4.8" height="4.8" patternTransform="rotate(27)">',
    '<circle cx="1.2" cy="1.2" r=".65" fill="white"/><circle cx="3.6" cy="1.2" r=".55" fill="white"/>',
    '<circle cx="1.2" cy="3.6" r=".6" fill="white"/><circle cx="3.6" cy="3.6" r=".7" fill="white"/>',
    '</pattern>',
    '<mask id="atlas-dot-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="500" height="655"><rect width="500" height="655" fill="url(#atlas-dots)"/></mask>',
    '<radialGradient id="atlas-graphite" cx="69%" cy="19%" r="76%">',
    '<stop stop-color="#929099"/><stop offset=".42" stop-color="#636169"/><stop offset="1" stop-color="#343338"/>',
    '</radialGradient>',
    '<radialGradient id="atlas-sky-light" gradientUnits="userSpaceOnUse">',
    '<stop stop-color="#d0f5ff"/><stop offset=".22" stop-color="#9ae7ff"/><stop offset=".58" stop-color="#47befb"/><stop offset="1" stop-color="#1966ad"/>',
    '</radialGradient>',
    '<radialGradient id="atlas-halo"><stop stop-color="#d0f5ff"/><stop offset="1" stop-color="#37caff" stop-opacity="0"/></radialGradient>',
  ].join('');
  const clip = shape('clipPath', { id: 'atlas-active-clip' });
  const clippingPath = shape('path', { 'clip-rule': 'evenodd' });
  clip.append(clippingPath);
  defs.append(clip);

  const land = shape('path', { d: Object.values(state.paths).join(' '), fill: 'currentColor', class: 'atlas-land', 'fill-rule': 'evenodd' });
  const texture = shape('path', { d: land.getAttribute('d'), fill: 'url(#atlas-graphite)', mask: 'url(#atlas-dot-mask)', 'fill-rule': 'evenodd' });
  const selection = shape('g', { 'clip-path': 'url(#atlas-active-clip)', 'pointer-events': 'none', 'aria-hidden': 'true' });
  selection.append(
    shape('rect', { width: 500, height: 655, class: 'atlas-selected-base' }),
    shape('rect', { width: 500, height: 655, fill: 'url(#atlas-sky-light)', mask: 'url(#atlas-dot-mask)' }),
  );
  const outline = shape('path', { class: 'atlas-outline', 'pointer-events': 'none', 'aria-hidden': 'true' });
  const marker = shape('g', { 'pointer-events': 'none', 'aria-hidden': 'true' });
  marker.append(
    shape('circle', { r: 12, fill: 'url(#atlas-halo)', opacity: '.63' }),
    shape('circle', { r: 3.6, fill: '#e4f8ff' }),
  );
  state.selectionPaths = [clippingPath, outline];
  state.marker = marker;
  state.skyLight = defs.querySelector('#atlas-sky-light');
  const group = shape('g', {});
  state.pathNodes = new Map();
  for (const region of state.data.regions) {
    const path = shape('path', { d: state.paths[region.id], class: 'atlas-shape', tabindex: '0', role: 'button', 'aria-haspopup': 'dialog', 'fill-rule': 'evenodd' });
    const explore = () => {
      selectRegion(region.id);
      openTerritory('project', region.id);
    };
    path.addEventListener('click', explore);
    path.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      explore();
    });
    const preview = () => {
      $('atlas-hover').textContent = region.name + ' · ' + describe(metric(region));
      $('atlas-hover').hidden = false;
    };
    const clearPreview = () => { $('atlas-hover').hidden = true; };
    path.addEventListener('pointerenter', preview);
    path.addEventListener('focus', preview);
    path.addEventListener('pointerleave', clearPreview);
    path.addEventListener('blur', clearPreview);
    state.pathNodes.set(region.id, path);
    group.append(path);
  }
  svg.append(defs, land, texture, selection, group, outline, marker);
  $('atlas-map').replaceChildren(svg);
  state.svg = svg;
}

function selectRegion(regionId) {
  state.region = regionId;
  $('atlas-region').value = regionId;
  $('atlas-explore').disabled = regionId === 'all';
  for (const item of $('atlas-rank').querySelectorAll('[data-region]')) {
    item.setAttribute('aria-pressed', String(item.dataset.region === regionId));
  }
  renderDetails();
  renderMap();
}

function segment(value, max) {
  const bar = html('span', undefined, 'atlas-bar');
  bar.setAttribute('aria-hidden', 'true');
  const fill = html('i', undefined, 'atlas-fill');
  fill.style.width = Math.min(100, Math.max(0, 100 * (value ?? 0) / max)) + '%';
  bar.append(fill);
  return bar;
}

function renderDetails() {
  const region = getRegion(state.region);
  $('atlas-region-title').textContent = region?.name ?? 'Todo el Perú';
  const box = $('atlas-detail');
  const projects = projectFor(state.region);
  if (state.layer === 'coverage') {
    const stats = coverage(region ?? nationalCoverage());
    const content = [html('p', 'Cobertura ' + state.tech, 'atlas-detail-label')];
    if (stats) {
      const values = html('p', undefined, 'atlas-values');
      values.append(
        html('span', formatPercent(stats.extended / stats.count * 100) + ' total'),
        html('span', formatPercent(stats.share) + ' garantizada'),
      );
      content.push(values);
      const mainProject = region && regionalProjects(region.id).sort((a, b) => b.sites - a.sites)[0];
      if (mainProject) {
        content.push(html('p', formatNumber(mainProject.sites) + ' localidades · ' + mainProject.name.split(' · ')[0], 'atlas-context'));
      }
    } else {
      content.push(html('p', 'Sin datos para esta selección', 'atlas-values'), link('Fuente OSIPTEL ↗', state.data.sources.coverage));
    }
    box.replaceChildren(...content);
    return;
  }

  const single = region ? regionalProjects(region.id) : projects;
  const sites = region ? single.reduce((total, item) => total + item.sites, 0) : state.data.publishedProjects.sites;
  const content = [html('p', 'Proyectos de conectividad', 'atlas-detail-label')];
  content.push(html('p', single.length ? formatNumber(sites) + ' localidades' :
    projects.length ? 'Alcance compartido' : 'Sin datos para esta selección', 'atlas-values'));
  content.push(html('p', (region && single.length ? 'Proyectos de un solo departamento · ' : '') +
    state.data.projectPeriod, 'atlas-context'));

  if (projects.length) {
    const list = html('ul', undefined, 'atlas-project-list');
    const rows = region ? projects : projects.slice().sort((a, b) => b.sites - a.sites).slice(0, 4);
    if (!region) content.push(html('p', 'Cuatro proyectos con más localidades en el inventario.', 'atlas-context'));
    for (const project of rows) {
      const item = html('li', project.name);
      item.append(html('small', project.status + ' · ' + formatNumber(project.sites) + ' localidades' +
        (project.regions.length > 1 ? ' en conjunto' : '') + ' · ' + formatNumber(project.institutions) + ' instituciones'));
      if (project.note) item.append(html('small', project.note));
      list.append(item);
    }
    content.push(list);
  }
  box.replaceChildren(...content, link('Inventario MTC / PRONATEL ↗', state.data.sources.projects));
}

function renderRanking() {
  const rank = state.data.regions.slice();
  if (state.order === 'high') rank.sort((a,b) => (metric(b) ?? -1) - (metric(a) ?? -1));
  const max = state.layer === 'coverage' ? 100 : Math.max(1, ...rank.map(region => metric(region) ?? 0));
  $('atlas-rank').replaceChildren(...rank.map(region => {
    const value = metric(region);
    const button = html('button', undefined, 'atlas-rank-row');
    button.type = 'button';
    button.dataset.region = region.id;
    button.setAttribute('aria-pressed', String(state.region === region.id));
    button.append(html('span', region.name), segment(value, max), html('span', describe(value)));
    button.addEventListener('click', () => selectRegion(region.id));
    return button;
  }));
}
function renderSources() {
  const blocks = [
    ['OSIPTEL · cobertura móvil declarada',
      'Se conserva un registro por centro poblado clasificado como rural. Por tecnología, el indicador divide los que tienen un porcentaje de cobertura garantizada mayor a cero con al menos un operador entre todos los centros rurales del archivo. La cobertura ampliada suma el alcance con capacidad adicional de red. La ficha se consultó el 8 de diciembre de 2026. El CSV carece de fecha de medición por fila.',
      state.data.sources.coverage],
    ['MTC / PRONATEL · cartera a junio de 2026',
      'La capa regional suma únicamente localidades consignadas en proyectos de un solo departamento. Los proyectos compartidos figuran en sus departamentos con el alcance conjunto y en el total nacional una sola vez. Se conserva el estado publicado, incluidas las notas sobre interrupciones. Las cifras son beneficiarios previstos o reportados según la etapa del proyecto.',
      state.data.sources.projects],
    ['geoBoundaries · límites departamentales',
      'Geometría simplificada ADM1. Para corresponder con la clasificación de OSIPTEL, Lima Metropolitana y el departamento de Lima se muestran bajo Lima. Callao se mantiene separado.',
      state.data.sources.map],
  ];
  $('atlas-sources-list').replaceChildren(...blocks.map(([title, method, url]) => {
    const item = html('article');
    item.append(html('h3', title), html('p', method), link('Abrir fuente ↗', url));
    if (url === state.data.sources.coverage) {
      const local = html('p');
      local.append(link('Consultar cobertura por localidad ↗', 'https://checatusenal.osiptel.gob.pe/'));
      item.append(local);
    }
    return item;
  }));
}

function drawWave() {
  const canvas = $('atlas-wave');
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.scale(scale, scale);

  const step = width < 700 ? 2.8 : 3.2;
  const waveEnd = width < 700 ? .94 : .76;
  const waveHeight = height * (width < 700 ? .66 : 1);
  for (let row = 0; row * step < height; row += 1) {
    for (let column = 0; column * step < width * waveEnd; column += 1) {
      const x = column * step + (row % 2) * step / 2;
      const y = row * step;
      const u = x / width;
      const v = y / waveHeight;
      const crest = .48 + u * 1.1 + .055 * Math.sin(u * 8);
      const fold = .59 + u * .85 + .04 * Math.sin(u * 13);
      const ridge = .86 * Math.exp(-((v - crest) ** 2) / .015);
      const wake = .5 * Math.exp(-((v - fold) ** 2) / .034);
      const envelope = Math.max(0, 1 - u / waveEnd) ** 1.4;
      const density = Math.min(1, (ridge + wake) * envelope * (width < 700 ? .7 : 1));
      if (density < .045) continue;
      context.beginPath();
      context.arc(x, y, .16 + .76 * density, 0, Math.PI * 2);
      context.fillStyle = 'rgba(' + Math.round(35 + 29 * density) + ',' + Math.round(145 + 48 * density) + ',255,' + Math.min(.53, density * .59) + ')';
      context.fill();
    }
  }
}

function watchDetails(id) {
  const hash = '#' + id;
  for (const link of document.querySelectorAll('a[href="' + hash + '"]')) {
    link.addEventListener('click', () => { $(id).open = true; });
  }
  const openFromHash = () => {
    if (location.hash === hash) $(id).open = true;
  };
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
}

async function start() {
  watchDetails('fuentes-atlas');
  watchDetails('comparacion');
  const waveObserver = new ResizeObserver(drawWave);
  waveObserver.observe($('atlas-wave'));

  const get = async name => {
    const response = await fetch('data/' + name);
    if (!response.ok) throw new Error('No se pudo cargar ' + name);
    return response.json();
  };
  [state.data, state.paths] = await Promise.all([get('atlas-rural.json'), get('peru-adm1.json')]);
  $('atlas-region').append(...state.data.regions.map(region => option(region.id, region.name)));
  $('atlas-region').disabled = false;
  $('atlas-explore').addEventListener('click', () => openTerritory('project', state.region));
  const technologies = state.data.technologies.map(tech => Object.assign(html('button', tech), { type: 'button', value: tech }));
  $('atlas-tech').append(...technologies);
  const layers = [...$('atlas-layer').querySelectorAll('button')];
  const updateFilters = () => {
    const isCoverage = state.layer === 'coverage';
    for (const button of layers) {
      button.disabled = false;
      button.setAttribute('aria-pressed', String(button.value === state.layer));
    }
    for (const button of technologies) {
      button.disabled = !isCoverage;
      button.setAttribute('aria-pressed', String(button.value === state.tech));
    }
    $('atlas-coverage-label').hidden = !isCoverage;
    renderRanking();
    selectRegion(state.region);
  };
  $('atlas-region').addEventListener('change', event => selectRegion(event.target.value));
  for (const button of layers) button.addEventListener('click', () => {
    state.layer = button.value;
    updateFilters();
  });
  for (const button of technologies) button.addEventListener('click', () => {
    state.tech = button.value;
    updateFilters();
  });
  $('atlas-coverage').addEventListener('change', event => {
    state.coverageType = event.target.value;
    updateFilters();
  });
  $('atlas-order').addEventListener('change', event => { state.order = event.target.value; renderRanking(); });
  $('zoom-in').addEventListener('click', () => { state.zoom = Math.min(3, state.zoom * 1.4); zoomMap(); });
  $('zoom-out').addEventListener('click', () => { state.zoom = Math.max(1, state.zoom / 1.4); zoomMap(); });
  $('zoom-reset').addEventListener('click', () => { state.zoom = 1; zoomMap(); });
  initMap();
  renderSources();
  updateFilters();
  const calloutObserver = new ResizeObserver(updateCallout);
  calloutObserver.observe(state.svg);
  calloutObserver.observe($('atlas-region-title'));
}
start().catch(error => {
  $('atlas-detail').replaceChildren(html('p', 'No se pudo cargar el atlas. Consulta las fuentes oficiales.'));
  console.error(error);
});
