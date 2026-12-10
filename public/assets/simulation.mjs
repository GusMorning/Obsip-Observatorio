import { bindBulletin } from './simulation-bulletin.mjs';
import { buildoutScene, initializeNetwork } from './simulation-buildout.mjs';
import { drawSignals, interiorPoint, shape } from './simulation-chart.mjs';
import {
  firstYear, lastYear, firstMinute, lastMinute, incidentSignals,
  simulatedEvents, scenarioAccess, incidentReadings
} from './simulation-data.mjs';

const $ = id => document.getElementById(id);
const dialog = $('simulation');
const bulletin = bindBulletin($('sim-bulletin'));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const numbers = new Intl.NumberFormat('es', { maximumFractionDigits: 1, useGrouping: false });
const yearDuration = 8100;
const minuteDuration = 365;
const mapNodes = new Map();
const state = { year: firstYear, region: 'cusco', playing: false, replay: false, elapsed: 0, incidentElapsed: 0 };
let data, yearEvents, currentEvent, readings, chartCursor, markerLayer, scanLayer, nationalNetwork, buildout, wasReinforced, frame = 0, previousTime = null, renderedMinute;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function load(name) {
  const response = await fetch('data/' + name);
  if (!response.ok) throw new Error('No se pudo cargar ' + name);
  return response.json();
}

function regionFor(id) {
  return data.atlas.regions.find(region => region.id === id);
}

function eventFor(id) {
  return yearEvents.get(state.year)?.find(event => event.region.id === id);
}

function formatYearValue(row) {
  if (state.year <= data.trends.years.at(-1)) return row.values[data.trends.years.indexOf(state.year)];
  return scenarioAccess(row, data.trends.years.at(-1), state.year);
}

function mapColor(value) {
  if (value == null) return '#182536';
  const strength = Math.max(0, Math.min(1, (value - 15) / 85));
  return 'rgb(' + Math.round(12 + 77 * strength) + ',' + Math.round(34 + 147 * strength) + ',' +
    Math.round(54 + 185 * strength) + ')';
}

function buildMap() {
  const svg = shape('svg', { viewBox: '15 13 472 621', role: 'group', 'aria-label': 'Escenario de acceso por departamento' });
  const defs = shape('defs');
  defs.innerHTML = [
    '<pattern id="sim-map-dots" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(27)">',
    '<circle cx="1.25" cy="1.25" r=".41" fill="#e2f7ff"/><circle cx="3.75" cy="3.75" r=".4" fill="#e2f7ff"/></pattern>',
  ].join('');
  const departments = shape('g');
  const outline = Object.values(data.paths).join(' ');
  const texture = shape('path', {
    d: outline, fill: 'url(#sim-map-dots)', 'fill-rule': 'evenodd', class: 'sim-map-texture',
    'pointer-events': 'none', 'aria-hidden': 'true'
  });
  const clip = shape('clipPath', { id: 'sim-land' });
  clip.append(shape('path', { d: outline, 'clip-rule': 'evenodd' }));
  defs.append(clip);
  scanLayer = shape('g', { 'clip-path': 'url(#sim-land)', 'pointer-events': 'none', 'aria-hidden': 'true' });
  const networkLayer = shape('g', { class: 'sim-network', 'aria-hidden': 'true', 'pointer-events': 'none', 'clip-path': 'url(#sim-land)' });
  markerLayer = shape('g', { class: 'sim-map-pins', 'aria-hidden': 'true', 'pointer-events': 'none' });
  svg.append(defs, departments, texture, scanLayer, networkLayer, markerLayer);
  $('sim-map').replaceChildren(svg);
  mapNodes.clear();
  for (const region of data.atlas.regions) {
    const path = shape('path', {
      d: data.paths[region.id], class: 'sim-department', role: 'button', tabindex: 0,
      'fill-rule': 'evenodd', 'vector-effect': 'non-scaling-stroke'
    });
    const title = shape('title');
    path.append(title);
    path.addEventListener('click', () => chooseRegion(region.id));
    path.addEventListener('keydown', event => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      chooseRegion(region.id);
    });
    departments.append(path);
    mapNodes.set(region.id, { path, title, point: interiorPoint(path) });
  }
  nationalNetwork = initializeNetwork(networkLayer, new Map([...mapNodes].map(([id, { point }]) => [id, point])));
}

function showRegion() {
  const region = regionFor(state.region);
  const series = data.trends.regions[region.id];
  const items = series.map(row => {
    const item = element('div', undefined, 'sim-access-value');
    const baseline = data.trends.years.at(-1);
    const value = formatYearValue(row);
    item.append(element('span', row.name),
      element('strong', numbers.format(value) + ' %'),
      element('small', state.year <= baseline ? 'INEI / ENAHO · ' + state.year :
        'Escenario · +' + numbers.format(value - row.values.at(-1)) + ' pp desde ' + baseline));
    return item;
  });
  $('sim-access').replaceChildren(...items);
  $('sim-region').value = state.region;
  $('sim-incident-place').textContent = region.name + ' · ' + state.year;
  $('sim-buildout-place').textContent = region.name + ' · ' + state.year + ' · Escena esquemática';
}

function showYearMap(animate) {
  nationalNetwork(state.year - data.trends.years.at(-1), animate);
  const incidents = yearEvents.get(state.year) ?? [];
  const affected = new Set(incidents.map(event => event.region.id));
  for (const region of data.atlas.regions) {
    const { path, title } = mapNodes.get(region.id);
    const rows = data.trends.regions[region.id];
    const value = rows.length === 1 ? formatYearValue(rows[0]) : null;
    const label = region.name + ' · ' + (value == null ? 'Dos series de acceso' : numbers.format(value) + ' % de hogares con acceso') +
      (affected.has(region.id) ? ' · Incidencia simulada' : '');
    path.style.fill = mapColor(value);
    path.classList.toggle('sim-affected', affected.has(region.id));
    path.setAttribute('aria-pressed', String(region.id === state.region));
    path.setAttribute('aria-label', label);
    title.textContent = label;
  }
  markerLayer.replaceChildren(...incidents.map(({ region }, index) => {
    const { point } = mapNodes.get(region.id);
    const active = region.id === state.region;
    const pulse = shape('g', {
      transform: 'translate(' + point.x + ' ' + point.y + ')',
      class: 'sim-map-node' + (active ? ' sim-current-node' : '')
    });
    const rings = active ? [0, 1, 2] : [0];
    for (const ring of rings) {
      pulse.append(shape('circle', {
        class: 'sim-pulse', r: active ? 23 : 15,
        style: 'animation-delay:' + (ring * -.62 - (index % 4) * .27) + 's'
      }));
    }
    pulse.append(
      shape('circle', { class: 'sim-pin-halo', r: active ? 18 : 11 }),
      shape('circle', { class: 'sim-pin', r: active ? 10 : 6.5 }),
      shape('circle', { class: 'sim-pin-center', r: active ? 3 : 2 }),
    );
    if (active) {
      const side = point.x > 320 ? -1 : 1;
      pulse.append(
        shape('path', { d: 'M' + 12 * side + ',-9 L' + 27 * side + ',-26 H' + 48 * side, class: 'sim-pin-leader' }),
        shape('text', { x: 53 * side, y: -22, 'text-anchor': side < 0 ? 'end' : 'start', class: 'sim-pin-label' }, region.name),
      );
    }
    return pulse;
  }));
  if (animate && !reducedMotion.matches) {
    const sweep = shape('rect', { x: 15, y: 0, width: 472, height: 45, class: 'sim-scan-sweep' });
    scanLayer.replaceChildren(sweep);
    sweep.animate([{ opacity: .18, transform: 'translateY(-45px)' }, { opacity: 1, offset: .22 },
      { opacity: 0, transform: 'translateY(640px)' }], { duration: 1550, easing: 'ease-out', fill: 'forwards' });
  } else {
    scanLayer.replaceChildren();
  }

  const eventList = $('sim-year-events');
  eventList.replaceChildren(element('h4', incidents.length ?
    incidents.length + ' incidencias simuladas en ' + state.year : 'Sin incidencias simuladas en ' + state.year));
  for (const event of incidents) {
    const button = Object.assign(element('button', event.region.name, 'sim-event-button'), { type: 'button' });
    button.title = event.name;
    button.setAttribute('aria-pressed', String(event.region.id === state.region));
    button.addEventListener('click', () => {
      chooseRegion(event.region.id);
      $('sim-replay').focus({ preventScroll: true });
    });
    eventList.append(button);
  }
}

const channelLabels = { up: 'Activo', standby: 'En espera', degraded: 'Inestable', down: 'Caído' };
const routeLabels = {
  primary: 'Hay reportes por el enlace principal.',
  backup: 'El canal alterno conserva la telemetría.',
  none: 'Silencio de telemetría · ambos canales caídos.',
};

function showBulletin(event, sample) {
  const changed = bulletin.report(regionFor(state.region).name, state.year, event, sample, {
    announce: state.playing || state.replay,
    animate: !reducedMotion.matches,
  });
  const phase = $('sim-bulletin').dataset.phase;
  dialog.dataset.phase = phase;
  if (wasReinforced || phase === 'recovered') dialog.dataset.reinforced = 'true';
  else delete dialog.dataset.reinforced;
  if (!changed || reducedMotion.matches || !['outage', 'reroute', 'intermittent'].includes(phase)) return;
  const node = markerLayer.querySelector('.sim-current-node .sim-pin-halo');
  node?.animate([
    { transform: 'scale(.82)', opacity: .35 },
    { transform: 'scale(1.85)', opacity: 1, offset: .28 },
    { transform: 'scale(1)', opacity: .72 }
  ], { duration: 760, easing: 'ease-out' });
}

function renderMinute(minute) {
  if (!readings) return;
  const moment = Math.min(lastMinute, Math.max(firstMinute, minute));
  const wholeMinute = Math.floor(moment);
  const sample = readings[wholeMinute - firstMinute];
  chartCursor(moment, sample);
  if (sample.minute === renderedMinute) return;
  renderedMinute = sample.minute;
  $('sim-minute').value = sample.minute;
  $('sim-minute-value').textContent = (sample.minute < 0 ? '−' : sample.minute > 0 ? '+' : '') + Math.abs(sample.minute) + ' min';
  $('sim-minute').setAttribute('aria-valuetext', sample.minute === 0 ? 'Inicio de la incidencia' :
    Math.abs(sample.minute) + (sample.minute < 0 ? ' minutos antes' : ' minutos después'));
  for (const [id, channel] of [['sim-primary', sample.primary], ['sim-backup', sample.alternate]]) {
    const route = $(id);
    route.dataset.state = channel;
    route.querySelector('strong').textContent = channelLabels[channel];
  }
  const status = $('sim-report-status');
  status.textContent = routeLabels[sample.route];
  status.dataset.route = sample.route;
  dialog.dataset.route = sample.route;
  showBulletin(currentEvent, sample);
  $('sim-readings').replaceChildren(...incidentSignals.map(signal => {
    const item = element('div', undefined, 'sim-reading');
    item.append(element('span', signal.label),
      element('strong', sample[signal.key] == null ? 'Sin lectura' : numbers.format(sample[signal.key]) + ' ' + signal.unit));
    item.style.setProperty('--signal-color', signal.color);
    return item;
  }));
  const during = $('sim-during');
  during.hidden = sample.minute < 0;
}

function showIncident(playFromStart) {
  const event = currentEvent = eventFor(state.region);
  wasReinforced = [...yearEvents].some(([year, events]) =>
    year < state.year && events.some(item => item.region.id === state.region));
  $('sim-case').hidden = !event;
  $('sim-replay').hidden = !event;
  $('sim-no-incident').hidden = Boolean(event);
  state.incidentElapsed = playFromStart ? 0 : -firstMinute * minuteDuration;
  renderedMinute = undefined;
  if (!event) {
    readings = null;
    delete dialog.dataset.route;
    showBulletin(null, null);
    $('sim-incident-title').textContent = 'Línea de tiempo de la incidencia';
    $('sim-no-note').textContent = state.year < firstYear ? 'La línea base muestra observaciones de acceso. Las incidencias se simulan desde 2026.' :
      'No hay una incidencia programada para este departamento en ' + state.year + '.';
    return;
  }
  $('sim-incident-title').textContent = event.name;
  $('sim-before').textContent = event.before;
  $('sim-during').textContent = event.during;
  readings = incidentReadings(event);
  chartCursor = drawSignals($('sim-signals'), readings, seekMinute);
  renderMinute(playFromStart ? firstMinute : 0);
}

function updateScene(playFromStart, follow) {
  if (follow && $('sim-follow').checked && !eventFor(state.region)) {
    state.region = yearEvents.get(state.year)?.[0]?.region.id ?? state.region;
  }
  $('sim-year').value = state.year;
  $('sim-year').setAttribute('aria-valuetext', state.year + (state.year < firstYear ? ' · Datos de referencia' : ' · Escenario simulado'));
  const yearValue = $('sim-year-value');
  yearValue.textContent = state.year;
  if (state.playing && !reducedMotion.matches) {
    yearValue.animate([{ opacity: .48, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
      { duration: 420, easing: 'ease-out' });
  }
  updateProgress();
  $('sim-year-prev').disabled = state.year <= data.trends.years.at(-1);
  $('sim-year-next').disabled = state.year >= lastYear;
  showRegion();
  showYearMap(playFromStart);
  showIncident(playFromStart);
  updateBuildout(playFromStart ? 0 : .55);
  updateControls();
}

function updateControls() {
  dialog.dataset.playing = String(state.playing || state.replay);
  $('sim-play').textContent = state.playing ? 'Pausar proyección' : 'Reproducir años';
  $('sim-play').setAttribute('aria-pressed', String(state.playing));
  $('sim-replay').textContent = state.replay ? 'Pausar incidencia' : 'Reproducir incidencia';
  $('sim-replay').setAttribute('aria-pressed', String(state.replay));
}

function pause() {
  state.playing = false;
  state.replay = false;
  bulletin.stop();
  cancelAnimationFrame(frame);
  frame = 0;
  previousTime = null;
  updateControls();
}

function chooseRegion(id) {
  pause();
  $('sim-follow').checked = false;
  state.region = id;
  updateScene(false, false);
}

function chooseYear(year) {
  pause();
  state.year = year;
  state.elapsed = 0;
  updateScene(false, true);
}

function seekMinute(minute) {
  pause();
  state.incidentElapsed = (minute - firstMinute) * minuteDuration;
  renderMinute(minute);
  updateBuildout((minute - firstMinute) / (lastMinute - firstMinute));
}

function updateBuildout(progress) {
  buildout.update(state.year, data.trends.years.at(-1), progress);
}

function updateProgress() {
  const baseline = data.trends.years.at(-1);
  const progress = Math.min(1, (state.year - baseline + state.elapsed / yearDuration) / (lastYear - baseline));
  dialog.style.setProperty('--simulation-progress', progress * 100 + '%');
}

function advance(time) {
  frame = 0;
  const elapsed = previousTime == null ? 0 : Math.min(time - previousTime, 100);
  previousTime = time;
  if (state.playing) {
    state.elapsed += elapsed;
    updateProgress();
    if (state.elapsed >= yearDuration) {
      state.elapsed = 0;
      if (state.year === lastYear) {
        pause();
        return;
      }
      state.year += 1;
      updateScene(true, true);
    }
  }

  if (state.playing) updateBuildout(state.elapsed / yearDuration);
  if ((state.playing || state.replay) && readings) {
    state.incidentElapsed += elapsed;
    renderMinute(firstMinute + state.incidentElapsed / minuteDuration);
    if (state.replay) updateBuildout(state.incidentElapsed / ((lastMinute - firstMinute) * minuteDuration));
    if (state.replay && state.incidentElapsed >= (lastMinute - firstMinute) * minuteDuration) {
      pause();
      return;
    }
  }
  queueFrame();
}

function queueFrame() {
  if (!frame && (state.playing || state.replay)) frame = requestAnimationFrame(advance);
}

function playYears(reset) {
  pause();
  if (reset || state.year === lastYear) {
    state.year = firstYear;
    state.elapsed = 0;
    updateScene(true, true);
  }
  state.playing = true;
  updateControls();
  queueFrame();
}

function replayIncident() {
  const wasReplaying = state.replay;
  pause();
  if (wasReplaying) return;
  state.replay = true;
  state.incidentElapsed = 0;
  renderMinute(firstMinute);
  updateBuildout(0);
  updateControls();
  queueFrame();
}

function nextIncident() {
  const candidates = [...yearEvents.values()].flat().filter(event => event.region.id === state.region);
  const event = candidates.find(item => item.year > state.year) ?? candidates[0];
  if (!event) return;
  chooseYear(event.year);
  if (!reducedMotion.matches) replayIncident();
}

async function open() {
  if (dialog.open) return;
  dialog.showModal();
  dialog.scrollTop = 0;
  if (!data) {
    $('sim-content').hidden = true;
    $('sim-load').hidden = false;
    $('sim-load').textContent = 'Cargando escenario…';
    try {
      const [atlas, paths, trends] = await Promise.all([
        load('atlas-rural.json'), load('peru-adm1.json'), load('tendencias-departamentales.json')
      ]);
      data = { atlas, paths, trends };
    } catch {
      $('sim-load').textContent = 'No se pudo cargar el escenario. Cierra la simulación y vuelve a abrirla para reintentar.';
      return;
    }
  }
  if (!dialog.open) return;
  $('sim-content').hidden = false;
  $('sim-load').hidden = true;
  yearEvents = simulatedEvents(data.atlas.regions);
  const selected = $('atlas-region').value;
  state.region = regionFor(selected)?.id ?? 'cusco';
  state.year = firstYear;
  state.elapsed = 0;
  $('sim-follow').checked = true;
  const baseline = data.trends.years.at(-1);
  $('sim-year').min = baseline;
  $('sim-year-labels').replaceChildren(...[baseline, firstYear, 2030, lastYear].map(year => {
    const label = element('span', year);
    label.style.setProperty('--year-position', (year - baseline) / (lastYear - baseline) * 100 + '%');
    return label;
  }));
  $('sim-region').replaceChildren(...data.atlas.regions.map(region =>
    Object.assign(element('option', region.name), { value: region.id })));
  buildMap();
  buildout ??= buildoutScene($('sim-buildout-scene'), $('sim-buildout-status'));
  updateScene(!reducedMotion.matches, false);
  if (!reducedMotion.matches) playYears(false);
}

$('simulate-incident').addEventListener('click', open);
dialog.addEventListener('close', () => {
  pause();
  bulletin.reset();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
reducedMotion.addEventListener('change', event => { if (event.matches) pause(); });
$('sim-play').addEventListener('click', () => state.playing ? pause() : playYears(false));
$('sim-replay').addEventListener('click', replayIncident);
$('sim-next-incident').addEventListener('click', nextIncident);
$('sim-region').addEventListener('change', event => chooseRegion(event.target.value));
$('sim-year').addEventListener('input', event => chooseYear(Number(event.target.value)));
$('sim-year-prev').addEventListener('click', () => chooseYear(state.year - 1));
$('sim-year-next').addEventListener('click', () => chooseYear(state.year + 1));
$('sim-minute').addEventListener('input', event => seekMinute(Number(event.target.value)));
