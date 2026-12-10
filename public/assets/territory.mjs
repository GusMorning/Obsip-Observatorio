import { drawDepartment, projectPoint } from './territory-map.mjs';
import { demoSnapshot, parseSnapshot } from './rural-data.mjs';

const numbers = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const decimals = new Intl.NumberFormat('es', { maximumFractionDigits: 1, useGrouping: false });
const pointDate = new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Lima' });
const newsDate = new Intl.DateTimeFormat('es-PE', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const newsMonth = new Intl.DateTimeFormat('es-PE', { year: 'numeric', month: 'long', timeZone: 'UTC' });
const networkFields = {
  connectedDevices: { label: 'Dispositivos conectados', unit: 'dispositivos' },
  trafficMbps: { label: 'Tráfico de red', unit: 'Mbps' },
};
const districtCache = new Map();
const state = { kind: 'project', region: '', metric: 'connectedDevices', demo: null, telemetry: [], source: 'Fuente del proyecto', request: 0, opening: 0 };
let dialog, data, map, locations, regionNews;

const $ = id => dialog.querySelector('#' + id);
const regionKey = value => value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
const projectMode = () => state.kind === 'project';

function element(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function link(text, href) {
  return Object.assign(element('a', text), { href, target: '_blank', rel: 'noopener noreferrer' });
}

async function load(name) {
  const response = await fetch('data/' + name);
  if (!response.ok) throw new Error('No se pudo cargar ' + name);
  return response.json();
}

async function bundle() {
  const [atlas, paths, activity, trends] = await Promise.all([
    load('atlas-rural.json'), load('peru-adm1.json'),
    load('actividad-territorial.json'), load('tendencias-departamentales.json')
  ]);
  return { atlas, paths, activity, trends };
}

function getDistricts(id) {
  if (!districtCache.has(id)) {
    const request = load('distritos/' + encodeURIComponent(id) + '.json').catch(error => {
      districtCache.delete(id);
      throw error;
    });
    districtCache.set(id, request);
  }
  return districtCache.get(id);
}

function buildDialog() {
  dialog = element('dialog', undefined, 'territory-dialog');
  dialog.setAttribute('aria-labelledby', 'territory-title');
  dialog.innerHTML = [
    '<header class="territory-header">',
    '  <div><p id="territory-kind"></p><h2 id="territory-title">Vista departamental</h2></div>',
    '  <div class="territory-nav">',
    '    <button type="button" id="territory-prev" aria-label="Departamento anterior">←</button>',
    '    <label><span class="territory-sr">Departamento</span><select id="territory-region"></select></label>',
    '    <button type="button" id="territory-next" aria-label="Departamento siguiente">→</button>',
    '  </div>',
    '  <form method="dialog"><button id="territory-close" autofocus aria-label="Cerrar vista departamental">Cerrar <span aria-hidden="true">×</span></button></form>',
    '</header>',
    '<div class="territory-layout">',
    '  <article class="territory-map-panel" aria-labelledby="territory-layer-title">',
    '    <header class="territory-map-head"><h3 id="territory-layer-title"></h3>',
    '      <div id="territory-metrics" role="group" aria-label="Variable de red">',
    '        <button type="button" value="connectedDevices" aria-pressed="true">Dispositivos</button>',
    '        <button type="button" value="trafficMbps" aria-pressed="false">Tráfico</button>',
    '      </div>',
    '    </header>',
    '    <div id="territory-map"></div>',
    '    <p id="territory-caption" aria-live="polite"></p>',
    '    <div class="territory-scale" id="territory-scale" hidden><div></div><span id="territory-min"></span><span id="territory-max"></span></div>',
    '    <div class="territory-map-meta"><div id="territory-heat-note" aria-live="polite"></div><button type="button" id="territory-demo" aria-pressed="false">Ver simulación</button></div>',
    '    <div id="territory-boundaries"></div>',
    '  </article>',
    '  <aside class="territory-news" aria-labelledby="territory-news-title">',
    '    <h3 id="territory-news-title">Noticias</h3>',
    '    <p class="territory-copy">Publicaciones seleccionadas de fuentes oficiales.</p>',
    '    <div id="territory-news"></div>',
    '  </aside>',
    '  <aside class="territory-trends" aria-labelledby="territory-trends-title">',
    '    <h3 id="territory-trends-title">Tendencias</h3><div id="territory-trends"></div><div id="territory-inventory"></div>',
    '  </aside>',
    '</div>'
  ].join('');
  document.body.append(dialog);
  $('territory-region').addEventListener('change', event => renderRegion(event.target.value));
  for (const [button, offset] of [['territory-prev', -1], ['territory-next', 1]]) {
    $(button).addEventListener('click', () => {
      const regions = data.atlas.regions;
      const current = regions.findIndex(region => region.id === state.region);
      renderRegion(regions[(current + offset + regions.length) % regions.length].id);
    });
  }
  for (const button of $('territory-metrics').querySelectorAll('button')) {
    button.addEventListener('click', () => {
      state.metric = button.value;
      renderHeat();
    });
  }
  $('territory-demo').addEventListener('click', () => {
    state.demo = state.demo ? null : parseSnapshot(demoSnapshot());
    if (state.demo && !state.demo.some(node => regionKey(node.region) === state.region)) {
      renderRegion('ayacucho');
    } else {
      renderHeat();
    }
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    state.request += 1;
    state.opening += 1;
    map = null;
  });
}

function selectDistrict(id) {
  if (!map) return;
  const district = locations.get(id);
  if (!district) return;
  const selected = state.district === id ? '' : id;
  state.district = selected;
  map.select(selected);
  for (const button of $('territory-news').querySelectorAll('button[data-district]')) {
    const active = button.dataset.district === selected;
    button.setAttribute('aria-pressed', String(active));
    button.closest('article').classList.toggle('selected', active);
  }
  const caption = $('territory-caption');
  caption.replaceChildren();
  if (!selected) return;
  const news = regionNews.find(item => item.districts.includes(selected));
  caption.append(district.name + ' · ' + district.province + ' ');
  if (news) caption.append(link('Leer noticia ↗', news.url));
}

function renderNews() {
  const root = $('territory-news');
  root.replaceChildren();
  if (!regionNews.length) {
    root.append(element('p', 'Sin noticias verificadas en la selección actual.', 'territory-copy'));
    return;
  }
  for (const news of regionNews) {
    const item = element('article', undefined, 'territory-story');
    const yearMonthOnly = news.date.length === 7;
    const date = new Date(news.date + (yearMonthOnly ? '-01' : '') + 'T00:00:00Z');
    const label = (yearMonthOnly ? newsMonth : newsDate).format(date);
    item.append(element('p', news.source + ' · ' + label, 'territory-date'));
    const heading = element('h4');
    heading.append(link(news.title + ' ↗', news.url));
    item.append(heading, element('p', news.summary, 'territory-copy'));
    for (const id of news.districts) {
      const district = locations.get(id);
      if (!district) continue;
      const button = Object.assign(element('button', '↗ ' + district.name, 'territory-locate'), { type: 'button' });
      button.dataset.district = id;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => selectDistrict(id));
      item.append(button);
    }
    root.append(item);
  }
}

function trendChart(years, row) {
  const article = element('article', undefined, 'territory-trend');
  article.append(element('h4', row.name));
  article.append(element('strong', decimals.format(row.values.at(-1)) + ' %'));
  const difference = row.values.at(-1) - row.values[0];
  article.append(element('p', (difference > 0 ? '+' : '') + decimals.format(difference) + ' pp · ' +
    years[0] + '–' + years.at(-1), 'territory-copy'));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 240 65');
  svg.setAttribute('role', 'img');
  const label = years.map((year, index) => year + ': ' + decimals.format(row.values[index]) + ' %').join('; ');
  svg.setAttribute('aria-label', label);
  const title = document.createElementNS(svg.namespaceURI, 'title');
  title.textContent = label;
  svg.append(title);
  const path = document.createElementNS(svg.namespaceURI, 'polyline');
  path.setAttribute('points', row.values.map((value, index) =>
    (4 + 232 * index / (row.values.length - 1)) + ',' + (61 - value * .57)).join(' '));
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(path);
  article.append(svg);
  return article;
}

function renderTrends(id) {
  const root = $('territory-trends');
  const trends = data.trends.regions[id];
  root.replaceChildren(element('p', 'Hogares con acceso a internet · INEI / ENAHO', 'territory-copy'));
  if (trends?.length) {
    root.append(...trends.map(row => trendChart(data.trends.years, row)), link('Serie del INEI ↗', data.trends.source));
  }

  const inventory = $('territory-inventory');
  const projects = data.atlas.projects.filter(project => project.regions.includes(id));
  inventory.replaceChildren(element('h4', 'Cartera PRONATEL'), element('p', data.atlas.projectPeriod, 'territory-date'));
  if (projects.length) {
    for (const project of projects) {
      const row = element('p', undefined, 'territory-copy');
      row.append(element('strong', project.name), element('span', project.status + ' · ' +
        numbers.format(project.sites) + ' localidades' + (project.regions.length > 1 ? ' en conjunto' : '')));
      inventory.append(row);
    }
  } else {
    inventory.append(element('p', 'Sin proyectos asociados en este inventario.', 'territory-copy'));
  }
  inventory.append(link('Inventario MTC / PRONATEL ↗', data.atlas.sources.projects));
}

function projectPoints() {
  return [...locations.values()].flatMap(district => {
    const matching = data.activity.initiatives.filter(item => item.districts.includes(district.id));
    return matching.length ? [{
      point: district.point, value: matching.length, label: district.name + ' · ' + matching.map(item => item.title).join(', '),
      district, matching
    }] : [];
  });
}

function networkPoints() {
  const now = Date.now();
  return (state.demo ?? state.telemetry).flatMap(node => {
    if (!node.position || regionKey(node.region) !== state.region) return [];
    const last = node.history.at(-1);
    const value = last?.[state.metric];
    if (!Number.isFinite(value) || now - last.time > node.reportEverySeconds * 3000) return [];
    return [{ point: projectPoint(node.position), value, label: node.name, time: last.time }];
  });
}

function renderHeat() {
  const project = projectMode();
  $('territory-metrics').hidden = !project;
  $('territory-demo').hidden = !project;
  $('territory-demo').setAttribute('aria-pressed', String(Boolean(state.demo)));
  $('territory-demo').textContent = state.demo ? 'Volver a campo' : 'Ver simulación';
  $('territory-layer-title').textContent = project ? 'Actividad de la red' : 'Proyectos e iniciativas';
  for (const button of $('territory-metrics').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.value === state.metric));
  }
  if (!map) return;
  const points = map.showHeat(project ? networkPoints() : projectPoints());
  const note = $('territory-heat-note');
  const readingsOpen = note.querySelector('details')?.open ?? false;
  $('territory-scale').hidden = !points.some(point => point.value > 0);
  const max = Math.max(0, ...points.map(point => point.value));
  const unit = project ? networkFields[state.metric].unit : max === 1 ? 'iniciativa' : 'iniciativas';
  $('territory-min').textContent = '0';
  $('territory-max').textContent = numbers.format(max) + ' ' + unit;
  if (project) {
    const label = networkFields[state.metric].label.toLowerCase();
    const origin = state.demo ? 'Simulación · nodos y lecturas ficticios.' : state.source + '.';
    const observations = points.length ?
      points.length + (points.length === 1 ? ' nodo con reporte reciente. ' : ' nodos con reporte reciente. ') +
      'Última lectura: ' + pointDate.format(new Date(Math.max(...points.map(point => point.time)))) + ' (Lima). Escala relativa al departamento.' :
      'Sin reportes recientes georreferenciados de ' + label + ' en este departamento.';
    note.textContent = origin + ' ' + observations;
    if (!points.length && !state.demo) {
      const configuration = element('a', ' Abrir supervisión FWA ↗');
      configuration.href = '?modo=campo#operacion';
      note.append(configuration);
    }
    if (points.length) {
      const readings = element('details');
      readings.open = readingsOpen;
      readings.append(element('summary', 'Ver lecturas de los nodos'));
      for (const point of points) readings.append(element('span', point.label + ' · ' + numbers.format(point.value) + ' ' + unit));
      note.append(readings);
    }
  } else {
    note.textContent = points.length ?
      points.length + (points.length === 1 ? ' distrito con iniciativas documentadas.' : ' distritos con iniciativas documentadas.') +
      ' Intensidad por número de iniciativas distintas en cada distrito.' :
      'El catálogo aún no tiene iniciativas ubicadas por distrito en este departamento.';
    if (points.length) {
      const projects = element('details');
      projects.append(element('summary', 'Ver iniciativas por distrito'));
      for (const point of points) {
        const row = element('div');
        row.append(element('strong', point.district.name));
        for (const entry of point.matching) row.append(link(entry.title + ' ↗', entry.url));
        projects.append(row);
      }
      note.append(projects);
    }
  }
}

async function renderRegion(id) {
  const region = data.atlas.regions.find(item => item.id === id);
  const request = ++state.request;
  state.region = region.id;
  state.district = '';
  $('territory-region').value = region.id;
  $('territory-title').textContent = region.name;
  $('territory-caption').textContent = '';
  $('territory-news').replaceChildren();
  $('territory-map').replaceChildren(element('p', 'Cargando mapa…', 'territory-copy'));
  $('territory-heat-note').textContent = '';
  $('territory-scale').hidden = true;
  map = null;
  renderTrends(id);
  renderHeat();

  regionNews = data.activity.news.filter(item => item.regions.includes(id)).sort((a, b) => b.date.localeCompare(a.date));
  const { outline, districts } = await getDistricts(id).catch(() => ({ districts: [] }));
  if (request !== state.request || !dialog.open) return;

  locations = new Map(districts.map(district => [district.id, district]));
  const markers = [...locations.values()].flatMap(district => {
    const count = regionNews.filter(news => news.districts.includes(district.id)).length;
    return count ? [{ district, count }] : [];
  });
  map = drawDepartment($('territory-map'), {
    name: region.name, outline: outline ?? data.paths[id], districts, markers, onSelect: selectDistrict
  });
  renderNews();
  renderHeat();
  $('territory-boundaries').replaceChildren(link('Cartografía: INEI / Peru-maps ↗', data.activity.boundarySource));
  if (!districts.length) $('territory-boundaries').prepend('División distrital temporalmente no disponible. ');
}

export async function openTerritory(kind, id) {
  if (!dialog) buildDialog();
  const opening = ++state.opening;
  state.kind = kind;
  state.demo = null;
  $('territory-kind').textContent = projectMode() ? 'Proyecto / Conectividad rural' : 'Observatorio / Vigilancia territorial';
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (!data) {
    $('territory-title').textContent = 'Vista departamental';
    $('territory-map').textContent = 'Cargando mapa…';
    $('territory-region').disabled = $('territory-prev').disabled = $('territory-next').disabled = true;
    try { data = await bundle(); }
    catch {
      if (opening !== state.opening) return;
      $('territory-map').textContent = 'No se pudo cargar la vista departamental. Cierra la vista y vuelve a abrirla para reintentar.';
      return;
    }
    $('territory-region').replaceChildren(...data.atlas.regions.map(region =>
      Object.assign(element('option', region.name), { value: region.id })));
    $('territory-region').disabled = $('territory-prev').disabled = $('territory-next').disabled = false;
  }
  if (dialog.open && opening === state.opening) renderRegion(data.atlas.regions.some(region => region.id === id) ? id : 'cusco');
}

export function updateTerritoryTelemetry(nodes, source) {
  state.telemetry = nodes;
  state.source = source;
  if (dialog?.open && projectMode() && !state.demo) renderHeat();
}

document.querySelector('[data-open-territory="observatory"]')?.addEventListener('click', () => openTerritory('observatory'));
