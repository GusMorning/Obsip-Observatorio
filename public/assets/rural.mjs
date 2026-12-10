import { plot, formatNumber } from './charts.mjs';
import { updateTerritoryTelemetry } from './territory.mjs';
import { demoSnapshot, diagnose, observationMetrics, parseSnapshot, signals, statuses } from './rural-data.mjs';

const $ = id => document.getElementById(id);
const parameter = new URLSearchParams(location.search);
const state = { field: [], imported: null, demo: [], selected: '', request: 0, pending: false, lastRead: null, loaded: false };
const clock = new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Lima' });
const timeOnly = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' });
const refreshSeconds = 60;

function element(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}
const option = (id, label) => Object.assign(element('option', label), { value: id });
const mode = () => $('mode').value;
const dataset = () => mode() === 'demo' ? state.demo : state.imported ?? state.field;
const asTime = date => clock.format(new Date(date)) + ' (Lima)';
function table(headers, rows) {
  const result = element('table');
  const headings = result.createTHead().insertRow();
  for (const title of headers) {
    const header = element('th', title);
    header.scope = 'col';
    headings.append(header);
  }
  const body = result.createTBody();
  for (const row of rows) {
    const target = body.insertRow();
    for (const value of row) target.insertCell().textContent = value;
  }
  return result;
}

function changeRegions() {
  const selected = $('region').value;
  const regions = [...new Set(dataset().map(node => node.region))].sort((a, b) => a.localeCompare(b, 'es'));
  $('region').replaceChildren(option('all', 'Todos'), ...regions.map(name => option('region:' + name, name)));
  $('region').value = regions.some(name => 'region:' + name === selected) ? selected : 'all';
  $('region').disabled = !regions.length;
}

function readingValue(row, key) {
  const value = row?.[key];
  if (value == null) return 'Sin dato';
  if (key === 'mains') return value ? 'Presente' : 'Interrumpida';
  if (typeof value === 'boolean') return value ? 'Activo' : 'Caído';
  if (typeof value === 'string') return value;
  return formatNumber(value) + ' ' + signals[key].unit;
}
function renderHistory(node) {
  const variable = $('variable').value;
  const values = node.history.slice(-72).map(reading => ({
    timestamp: reading.timestamp, date: asTime(reading.timestamp), label: timeOnly.format(new Date(reading.time)), value: reading[variable]
  }));
  const numeric = values.map(item => item.value).filter(Number.isFinite);
  const root = $('telemetry-chart');
  const reading = signals[variable];
  $('history-note').textContent = numeric.length ?
    numeric.length + ' mediciones de ' + reading.label.toLowerCase() + ' · ' + reading.unit + ' · hora de Lima.' :
    'Este nodo no tiene mediciones de ' + reading.label.toLowerCase() + '.';
  if (numeric.length) {
    const minimum = Math.min(...numeric);
    const maximum = Math.max(...numeric);
    const pad = Math.max(1, Math.ceil((maximum - minimum) * .15));
    plot(root, {
      label: reading.label + ' en ' + reading.unit,
      values, timeKey: 'timestamp', range: [Math.max(reading.range[0], minimum - pad), Math.min(reading.range[1], maximum + pad)],
      series: [{ key: 'value', color: '#60cdff' }]
    });
  } else root.replaceChildren();
  $('telemetry-table').replaceChildren(table(['Hora', reading.label + ' (' + reading.unit + ')'],
    values.slice().reverse().map(value => [value.date, Number.isFinite(value.value) ? formatNumber(value.value) : 'Sin dato'])));
}
function renderNode(node, diagnosis) {
  $('node-name').textContent = node.name;
  $('node-location').textContent = node.id + ' · ' + node.locality + ', ' + node.region +
    (node.probeTarget ? ' · Destino: ' + node.probeTarget : '');
  $('node-status').textContent = statuses[diagnosis.state];
  $('node-status').className = 'mode-badge node-' + diagnosis.state;
  const core = ['mains', 'batteryPct', 'temperatureC', 'latencyMs', 'lossPct'];
  $('node-readings').replaceChildren(...Object.keys(signals).filter(key =>
    core.includes(key) || node.history.some(row => row[key] != null)).map(key => {
    const tile = element('div', undefined, 'reading');
    tile.append(element('span', signals[key].label), element('strong', readingValue(diagnosis.last, key)));
    return tile;
  }));
  const diagnostic = $('diagnostic');
  diagnostic.replaceChildren();
  diagnostic.append(element('h3', 'Revisión operativa'));
  diagnostic.append(element('p', diagnosis.last ? 'Último reporte: ' + asTime(diagnosis.last.time) : 'Todavía no hay reportes.'));
  if (diagnosis.findings.length) {
    const list = element('ul');
    list.append(...diagnosis.findings.map(finding => element('li', finding)));
    diagnostic.append(list);
  }
  if (diagnosis.hypothesis) {
    const hypothesis = element('div', undefined, 'report-hypothesis');
    hypothesis.append(element('strong', diagnosis.hypothesis.title), element('p', diagnosis.hypothesis.evidence),
      element('p', diagnosis.hypothesis.response));
    diagnostic.append(hypothesis);
  } else {
    diagnostic.append(element('p', diagnosis.action));
  }
  const summary = observationMetrics(node);
  const metrics = [
    ['Completitud de reportes', summary.expected ? formatNumber(summary.received / summary.expected * 100) + ' %' : 'Sin datos',
      summary.expected ? summary.received + ' de ' + summary.expected + ' intervalos en la ventana observada, hasta 72 h' : 'Ventana de hasta 72 horas'],
    ['Disponibilidad observada del enlace', summary.samples ? formatNumber(summary.available / summary.samples * 100) + ' %' : 'Sin datos',
      summary.available + ' de ' + summary.samples + ' muestras con estado explícito este mes'],
    ['Tiempo medio de recuperación', summary.recoveryMinutes == null ? 'Sin datos' : formatNumber(summary.recoveryMinutes) + ' min',
      summary.recoveries + (summary.recoveries === 1 ? ' episodio observado y cerrado este mes' : ' episodios observados y cerrados este mes')]
  ];
  $('node-continuity').replaceChildren(...metrics.map(([label, value, note]) => {
    const item = element('article');
    item.append(element('h4', label), element('strong', value), element('p', note));
    return item;
  }));
  renderHistory(node);
}
function renderFleet(restoreFocus = false) {
  const selectedRegion = $('region').value;
  const all = dataset();
  updateTerritoryTelemetry(all, mode() === 'demo' ? 'Simulación en supervisión FWA' :
    state.imported !== null ? 'Captura importada' : 'Fuente del proyecto');
  const filtered = selectedRegion === 'all' ? all : all.filter(item => 'region:' + item.region === selectedRegion);
  $('mode-badge').textContent = mode() === 'demo' ? 'Simulación' : state.imported !== null ? 'Captura importada' :
    state.lastRead ? 'Fuente del proyecto' : state.loaded ? 'Fuente sin conectar' : 'Esperando datos';
  $('mode-badge').className = 'mode-badge' + (mode() === 'demo' ? ' demo' : '');
  $('region-label').hidden = !all.length;
  $('upload-label').hidden = mode() === 'demo';
  $('refresh-fleet').textContent = mode() === 'demo' ? 'Reiniciar simulación' : state.imported !== null ? 'Volver a la fuente del proyecto' : 'Consultar ahora';
  $('fleet-empty').hidden = !!all.length || state.pending || !state.loaded && state.imported === null;
  $('fleet-metrics').hidden = !all.length;
  $('fleet-details').hidden = !filtered.length;
  if (!filtered.length) return;
  const evaluated = filtered.map(node => ({ node, diagnosis: diagnose(node) }));
  const order = { silent: 0, attention: 1, stable: 2 };
  evaluated.sort((a, b) => order[a.diagnosis.state] - order[b.diagnosis.state] || a.node.id.localeCompare(b.node.id));
  $('count-total').textContent = filtered.length;
  for (const status of Object.keys(statuses)) {
    $('count-' + status).textContent = evaluated.filter(item => item.diagnosis.state === status).length;
  }
  const current = evaluated.find(item => item.node.id === state.selected) ?? evaluated[0];
  state.selected = current.node.id;
  $('inventory').replaceChildren(...evaluated.map(({ node, diagnosis }) => {
    const button = element('button', undefined, 'inventory-item');
    button.type = 'button';
    button.dataset.nodeId = node.id;
    button.setAttribute('aria-pressed', String(state.selected === node.id));
    const status = element('span');
    status.append(element('i', undefined, 'state-dot ' + diagnosis.state), statuses[diagnosis.state]);
    button.append(element('strong', node.name), element('small', node.id + ' · ' + node.region), status);
    button.addEventListener('click', () => {
      state.selected = node.id;
      renderFleet(true);
    });
    return button;
  }));
  renderNode(current.node, current.diagnosis);
  if (restoreFocus) [...$('inventory').querySelectorAll('button')].find(button => button.dataset.nodeId === state.selected)?.focus();
}
function status(message) {
  $('fleet-status').textContent = message;
}
async function refresh({ manual = false } = {}) {
  if (mode() !== 'field' || state.imported !== null || state.pending) return;
  const request = ++state.request;
  state.pending = true;
  $('refresh-fleet').disabled = true;
  if (manual || !state.loaded) status('Consultando el inventario y las mediciones del proyecto…');
  try {
    const endpoint = new URL(document.querySelector('meta[name="obsip-telemetry"]').content, document.baseURI);
    if (endpoint.username || endpoint.password || (endpoint.origin !== location.origin && endpoint.protocol !== 'https:')) {
      throw new Error('Configura una URL del mismo sitio o una API HTTPS sin credenciales en la URL.');
    }
    const response = await fetch(endpoint, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const inventory = parseSnapshot(await response.json());
    if (request !== state.request) return;
    state.field = inventory;
    state.loaded = true;
    state.lastRead = Date.now();
    status('Fuente consultada a las ' + timeOnly.format(new Date(state.lastRead)) + ' (Lima) · comprobación cada minuto mientras el panel está visible.');
  } catch (error) {
    if (request !== state.request) return;
    status('No se pudo consultar la fuente. ' + (state.lastRead ? 'Se conserva la última captura de las ' + timeOnly.format(new Date(state.lastRead)) + ' (Lima). ' : 'Puedes importar una captura o abrir la simulación. ') + error.message);
    state.loaded = true;
  } finally {
    if (request === state.request) {
      state.pending = false;
      $('refresh-fleet').disabled = false;
      changeRegions();
      renderFleet(document.activeElement?.classList.contains('inventory-item'));
    }
  }
}
function switchMode() {
  state.request++;
  state.pending = false;
  state.selected = '';
  $('refresh-fleet').disabled = false;
  if (mode() === 'demo') {
    state.demo = parseSnapshot(demoSnapshot());
    status('Demostración con cinco nodos ficticios. Los casos y valores solo sirven para probar el flujo de diagnóstico.');
  } else if (state.imported !== null) status('Captura de campo importada. Los datos se conservan solo en esta sesión.');
  changeRegions();
  renderFleet();
  if (mode() === 'field' && state.imported === null) refresh({ manual: true });
}
async function importSnapshot(event) {
  const file = event.target.files[0];
  if (!file) return;
  const request = ++state.request;
  state.pending = false;
  $('refresh-fleet').disabled = false;
  try {
    if (file.size > 5_000_000) throw new Error('La captura supera 5 MB.');
    const parsed = parseSnapshot(JSON.parse(await file.text()));
    if (request !== state.request || mode() !== 'field') return;
    state.imported = parsed;
    state.selected = '';
    status('Captura importada de ' + file.name + ' · los datos se conservan solo en esta sesión.');
    changeRegions();
    renderFleet();
  } catch (error) {
    if (request === state.request) status('Importación rechazada. ' + error.message);
  } finally { event.target.value = ''; }
}
async function national() {
  try {
    const response = await fetch('data/conectividad-peru.json');
    if (!response.ok) throw new Error('No se pudo consultar la serie.');
    const data = await response.json();
    if (!Array.isArray(data.series) || data.series.length < 2) throw new Error('La serie oficial está incompleta.');
    const recent = data.series.at(-1);
    $('public-rural').textContent = formatNumber(recent.rural) + ' %';
    $('public-national').textContent = formatNumber(recent.national) + ' %';
    $('public-gap').textContent = formatNumber(recent.national - recent.rural) + ' pp';
    const previous = data.series.at(-2);
    const change = recent.rural - previous.rural;
    const variation = (change >= 0 ? '+' : '−') + formatNumber(Math.abs(change));
    plot($('national-chart'), {
      label: 'Hogares con servicio de internet: Perú y área rural, porcentajes por año.',
      values: data.series.map(row => ({ ...row, label: String(row.year), date: String(row.year) })),
      range: [0, 100], series: [{ key: 'rural', color: '#8fecae' }, { key: 'national', color: '#75c2f1' }]
    });
    $('national-table').replaceChildren(table(['Año', 'Área rural', 'Nacional'],
      data.series.map(row => [row.year, formatNumber(row.rural) + ' %', formatNumber(row.national) + ' %'])));
    $('national-reading').textContent = formatNumber(recent.rural) + ' % rural frente a ' +
      formatNumber(recent.national) + ' % nacional en el II trimestre de ' + recent.year + ' · ' + variation +
      ' puntos porcentuales rurales frente al mismo trimestre de ' + previous.year + (data.preliminary ? ' · cifra preliminar.' : '.');
  } catch (error) {
    $('national-reading').textContent = error.message + ' Consulta el boletín del INEI.';
  }
}

$('export-node-log').addEventListener('click', () => {
  const node = dataset().find(item => item.id === state.selected);
  if (!node) return;
  const now = Date.now();
  const { history, ...inventory } = node;
  const snapshot = {
    source: mode() === 'demo' ? 'Simulación' : state.imported !== null ? 'Captura importada' : 'Fuente del proyecto',
    generatedAt: new Date(now).toISOString(),
    nodes: [{ ...inventory, ...inventory.position, position: undefined }],
    readings: history.map(({ time, ...reading }) => ({ nodeId: node.id, ...reading })),
    diagnosis: diagnose(node, now),
    observations: observationMetrics(node, now),
  };
  const file = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const download = Object.assign(element('a'), { href: url, download: 'obsip-bitacora-' + node.id + '.json' });
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
for (const link of document.querySelectorAll('a[href="#operacion"]')) {
  link.addEventListener('click', () => { $('operacion').open = true; });
}
window.addEventListener('hashchange', () => {
  if (location.hash === '#operacion') $('operacion').open = true;
});

$('mode').addEventListener('change', switchMode);
$('region').addEventListener('change', () => renderFleet());
$('open-demo').addEventListener('click', () => {
  $('mode').value = 'demo';
  switchMode();
  $('mode').focus();
});
$('variable').addEventListener('change', () => {
  const node = dataset().find(item => item.id === state.selected);
  if (node) renderHistory(node);
});
$('upload').addEventListener('change', importSnapshot);
$('refresh-fleet').addEventListener('click', () => {
  if (mode() === 'demo') { switchMode(); return; }
  state.imported = null;
  refresh({ manual: true });
});
setInterval(() => {
  if (!document.hidden && mode() === 'field') {
    if (state.imported === null) refresh();
    else renderFleet(document.activeElement?.classList.contains('inventory-item'));
  }
}, refreshSeconds * 1000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && mode() === 'field' && state.imported === null) refresh();
});
$('mode').value = parameter.get('modo') === 'demo' ? 'demo' : 'field';
if (mode() === 'demo' || location.hash === '#operacion') $('operacion').open = true;
switchMode();
national();
