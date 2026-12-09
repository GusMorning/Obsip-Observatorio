import { formatNumber } from './charts.mjs';

const $ = id => document.getElementById(id);
const ns = 'http://www.w3.org/2000/svg';
const sizes = { width: 500, height: 655 };
const palette = ['#244044','#23575a','#287566','#47a977','#a6e77c'];
const noData = '#263136';
const coverageSteps = [0, 10, 25, 50, 75];
const projectSteps = [0, 100, 300, 600, 1000];
const state = { data: null, paths: null, region: 'all', layer: 'coverage', tech: '4G', coverageType: 'total', order: 'high', zoom: 1 };
const formatPercent = value => value == null ? 'Sin datos' : formatNumber(value) + ' %';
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
function color(value) {
  if (value == null) return noData;
  const steps = state.layer === 'coverage' ? coverageSteps : projectSteps;
  return palette[steps.findLastIndex(step => value >= step)];
}

function bounds(regionId) {
  const path = state.pathNodes.get(regionId);
  const fallback = { x: 0, y: 0, width: sizes.width, height: sizes.height };
  if (!path) return fallback;
  try { return path.getBBox(); }
  catch { return fallback; }
}

function zoomMap() {
  const { width, height } = sizes;
  const target = bounds(state.region);
  const w = width / state.zoom;
  const h = height / state.zoom;
  const centerX = target.x + target.width / 2;
  const centerY = target.y + target.height / 2;
  const x = Math.max(0, Math.min(width - w, centerX - w / 2));
  const y = Math.max(0, Math.min(height - h, centerY - h / 2));
  state.svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  $('zoom-in').disabled = state.zoom >= 3;
  $('zoom-out').disabled = state.zoom <= 1;
}

function renderMap() {
  for (const region of state.data.regions) {
    const path = state.pathNodes.get(region.id);
    const value = metric(region);
    path.setAttribute('fill', color(value));
    path.classList.toggle('selected', state.region === region.id);
    path.setAttribute('aria-pressed', String(state.region === region.id));
    const label = region.name + ' · ' + describe(value);
    path.setAttribute('aria-label', label);
    path.firstElementChild.textContent = label;
  }
  const selected = getRegion(state.region);
  $('atlas-hover').textContent = selected ? selected.name + ' · ' + describe(metric(selected)) :
    state.layer === 'coverage' ? state.tech + (state.coverageType === 'guaranteed' ? ' · cobertura garantizada rural' : ' · cobertura total rural') : 'Localidades en proyectos departamentales';
  zoomMap();
}

function initMap() {
  const svg = shape('svg', { viewBox: '0 0 500 655', role: 'group', 'aria-label': 'Departamentos del Perú. Elige uno para ver sus indicadores.', preserveAspectRatio: 'xMidYMid meet' });
  const group = shape('g', {});
  state.pathNodes = new Map();
  for (const region of state.data.regions) {
    const path = shape('path', { d: state.paths[region.id], class: 'atlas-shape', tabindex: '0', role: 'button', 'fill-rule': 'evenodd' });
    path.append(shape('title', {}));
    path.addEventListener('click', () => selectRegion(region.id));
    path.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      selectRegion(region.id);
    });
    const preview = () => { $('atlas-hover').textContent = region.name + ' · ' + describe(metric(region)); };
    path.addEventListener('mouseenter', preview);
    path.addEventListener('focus', preview);
    path.addEventListener('mouseleave', renderMap);
    path.addEventListener('blur', renderMap);
    state.pathNodes.set(region.id, path);
    group.append(path);
  }
  svg.append(group);
  $('atlas-map').replaceChildren(svg);
  state.svg = svg;
}

function selectRegion(regionId) {
  state.region = regionId;
  $('atlas-region').value = regionId;
  for (const item of $('atlas-rank').querySelectorAll('[data-region]')) {
    item.setAttribute('aria-pressed', String(item.dataset.region === regionId));
  }
  renderMap();
  renderDetails();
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
  const current = region ?? nationalCoverage();
  $('atlas-region-code').textContent = region ? 'DEPARTAMENTO' : 'PERÚ / NACIONAL';
  $('atlas-region-title').textContent = region?.name ?? 'Todo el Perú';
  const box = $('atlas-detail');
  const mobility = html('section', undefined, 'atlas-metric');
  const stats = coverage(current);
  const totalSelected = state.coverageType === 'total';
  mobility.append(html('h4', state.tech + (totalSelected ? ' · cobertura total declarada' : ' · cobertura garantizada')));
  if (stats) {
    const primary = totalSelected ? stats.extended : stats.guaranteed;
    const secondary = totalSelected ? stats.guaranteed : stats.extended;
    mobility.append(html('strong', formatPercent(primary / stats.count * 100)));
    mobility.append(html('p', formatNumber(primary) + ' de ' + formatNumber(stats.count) + ' centros poblados rurales del archivo registran esta cobertura en al menos una parte de la localidad.'));
    mobility.append(html('p', (totalSelected ? 'Solo cobertura garantizada: ' : 'Incluyendo capacidad adicional de red: ') +
      formatPercent(secondary / stats.count * 100) + ' (' + formatNumber(secondary) + ' centros poblados).'));
    mobility.append(html('p', 'Cobertura garantizada por tecnología'));
    const bars = html('div', undefined, 'atlas-ramp');
    for (const technology of state.data.technologies) {
      const value = coverage(current, technology)?.share;
      const row = html('div', undefined, 'atlas-ramp-row');
      row.append(html('span', technology), segment(value, 100), html('span', formatPercent(value)));
      bars.append(row);
    }
    mobility.append(bars);
  } else {
    mobility.append(html('strong', 'Sin datos'));
    mobility.append(html('p', 'El archivo de OSIPTEL carece de registros clasificados como rurales para esta selección.'));
  }
  mobility.append(link('OSIPTEL · descarga y ficha de cobertura ↗', state.data.sources.coverage));
  const projects = html('section', undefined, 'atlas-metric');
  const all = projectFor(state.region);
  const single = region ? regionalProjects(region.id) : all;
  const shared = region ? all.length - single.length : 0;
  const sites = region ? single.reduce((total, item) => total + item.sites, 0) : state.data.publishedProjects.sites;
  projects.append(html('h4', 'Proyectos de conectividad · PRONATEL'));
  projects.append(html('strong', single.length ? formatNumber(sites) : shared ? 'Alcance compartido' : 'Sin registro'));
  if (single.length) projects.append(html('p', 'Localidades beneficiarias de ' + single.length + ' ' + (region ? 'proyecto(s) departamental(es)' : 'proyectos del inventario nacional') + ' · junio de 2026.'));
  if (shared) projects.append(html('p', 'Además, ' + shared + ' proyecto(s) compartido(s) con otras regiones. Su total se muestra en la ficha conjunta.'));
  if (!all.length) projects.append(html('p', 'El inventario consultado carece de un proyecto listado para esta región.'));
  const list = html('ul', undefined, 'atlas-project-list');
  const rows = region ? all : all.slice().sort((a,b) => b.sites - a.sites).slice(0,4);
  for (const project of rows) {
    const item = html('li', project.name);
    item.append(html('small', project.status + ' · ' + formatNumber(project.sites) + ' localidades' +
      (project.regions.length > 1 ? ' en conjunto' : '') + ' · ' + formatNumber(project.institutions) + ' instituciones'));
    if (project.note) item.append(html('small', project.note));
    list.append(item);
  }
  if (!region && rows.length) projects.append(html('p', 'Cuatro proyectos con mayor número de localidades en el inventario.'));
  projects.append(list, link('MTC · inventario de proyectos ↗', state.data.sources.projects));
  box.replaceChildren(mobility, projects, link('Consultar cobertura de una localidad ↗', 'https://checatusenal.osiptel.gob.pe/'));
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
function renderLegend() {
  const labels = state.layer === 'coverage' ? ['0–<10 %', '10–<25 %', '25–<50 %', '50–<75 %', '75–100 %'] :
    ['0–99', '100–299', '300–599', '600–999', '1 000+'];
  const items = [...labels, 'Sin registros'].map((label, index) => {
    const node = html('span');
    const swatch = html('i');
    swatch.style.backgroundColor = palette[index] ?? noData;
    node.append(swatch, label);
    return node;
  });
  const selectedType = state.coverageType === 'guaranteed' ? 'CG' : 'CG + CAR';
  const title = html('strong', state.layer === 'coverage' ? 'Centros poblados con ' + selectedType : 'Localidades por proyecto departamental');
  $('atlas-legend').replaceChildren(title,...items);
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
    item.append(html('h3', title), html('p', method), link('Abrir fuente ↗',url));
    return item;
  }));
}

async function start() {
  const get = async name => {
    const response = await fetch('data/' + name);
    if (!response.ok) throw new Error('No se pudo cargar ' + name);
    return response.json();
  };
  [state.data, state.paths] = await Promise.all([get('atlas-rural.json'), get('peru-adm1.json')]);
  $('atlas-region').append(...state.data.regions.map(region => option(region.id, region.name)));
  $('atlas-tech').append(...state.data.technologies.map(tech => option(tech,tech)));
  $('atlas-tech').value = state.tech;
  $('atlas-region').addEventListener('change', event => selectRegion(event.target.value));
  $('atlas-layer').addEventListener('change', event => {
    state.layer = event.target.value;
    $('atlas-tech').disabled = state.layer !== 'coverage';
    $('atlas-coverage').disabled = state.layer !== 'coverage';
    renderRanking();
    renderLegend();
    selectRegion(state.region);
  });
  $('atlas-tech').addEventListener('change', event => {
    state.tech = event.target.value;
    renderRanking();
    selectRegion(state.region);
  });
  $('atlas-coverage').addEventListener('change', event => {
    state.coverageType = event.target.value;
    renderRanking();
    renderLegend();
    selectRegion(state.region);
  });
  $('atlas-order').addEventListener('change', event => { state.order = event.target.value; renderRanking(); });
  $('zoom-in').addEventListener('click', () => { state.zoom = Math.min(3, state.zoom * 1.4); zoomMap(); });
  $('zoom-out').addEventListener('click', () => { state.zoom = Math.max(1, state.zoom / 1.4); zoomMap(); });
  $('zoom-reset').addEventListener('click', () => { state.zoom = 1; zoomMap(); });
  initMap();
  renderLegend();
  renderRanking();
  renderSources();
  selectRegion('all');
}
start().catch(error => {
  $('atlas-detail').replaceChildren(html('p', error.message + '. Consulta las fuentes oficiales.'));
  console.error(error);
});
