import { plot } from './charts.mjs';
import { advance, createSimulation, operatorView, resendLast, scenarios, topic, variables } from './nodo-simulado-data.mjs';

const $ = id => document.getElementById('sim-' + id);
const finalMinute = 12;
let simulation;
let timer = null;
const format = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });

function setTimeControl(playing) {
  $('play').textContent = playing ? 'Pausar' : 'Reproducir';
  $('play').setAttribute('aria-pressed', String(playing));
  $('step').disabled = playing || simulation.minute >= finalMinute;
  $('play').disabled = simulation.minute >= finalMinute;
}
function stop() {
  clearInterval(timer);
  timer = null;
  setTimeControl(false);
}
function element(name, text) {
  const node = document.createElement(name);
  if (text) node.textContent = text;
  return node;
}

function renderChart() {
  const key = $('variable').value;
  const [name, unit] = variables[key];
  const byMinute = new Map(simulation.records.map(record => [Number(record.payload.timestamp_utc.slice(14, 16)), record]));
  const values = Array.from({ length: simulation.minute + 1 }, (_, minute) => {
    const record = byMinute.get(minute);
    return { date: '12:' + String(minute).padStart(2, '0'), label: '12:' + String(minute).padStart(2, '0'),
      value: record?.payload[key], backfilled: record?.backfilled };
  });
  const present = values.filter(row => Number.isFinite(row.value));
  const numeric = present.map(row => row.value);
  const max = Math.max(1, ...numeric);
  const range = unit === '%' ? [0, 100] : [0, Math.ceil(max * 1.12 * 10) / 10];
  plot($('chart'), {
    label: name + ' (' + unit + ') por hora de muestreo UTC. La gráfica contiene las muestras que recibió el operador.',
    values, range, series: [{ key: 'value', color: '#ff9a65' }]
  });
  $('chart').querySelectorAll('circle').forEach((point, index) => {
    if (present[index].backfilled) point.classList.add('sim-backfill');
  });
  if (!present.length) $('chart').append(element('p', 'Sin muestras recibidas para esta variable.'));
}

function render() {
  const { signals, last, route, queue, records, minute, duplicates, recovered } = simulation;
  $('clock').textContent = 'Minuto ' + minute + ' / ' + finalMinute;
  $('sensors').textContent = signals.gateway
    ? format.format(signals.voltage) + ' V · ' + signals.temperature + ' °C'
    : 'Sin adquisición';
  $('gateway').textContent = signals.gateway
    ? (signals.power ? 'Activo' : 'Activo con respaldo simulado') + ' · ' + queue.length + ' en búfer'
    : 'Sin respuesta';
  $('path').textContent = route || 'Sin entrega';
  $('broker').textContent = records.length + ' registros únicos';
  const diagnosis = operatorView(simulation);
  $('operator').textContent = simulation.lastArrival === minute ? 'Reporte actualizado' : 'Sin reporte nuevo';
  $('diagnosis').replaceChildren(element('strong', diagnosis.title), element('p', diagnosis.evidence), element('p', diagnosis.action));
  $('delivery').textContent = recovered + ' recuperados del búfer · ' + duplicates + ' duplicados descartados';
  $('payload-state').textContent = !signals.gateway ? 'Último JSON generado · adquisición interrumpida' :
    route ? 'Último JSON generado · entregado por ' + route : 'Último JSON generado · guardado en el búfer';
  $('json').textContent = JSON.stringify(last, null, 2);
  $('resend').disabled = !route || !simulation.lastSent;
  $('events').replaceChildren(...simulation.events.slice().reverse().map(event => element('li', 'Min ' + event.minute + ' · ' + event.text)));
  renderChart();
  setTimeControl(timer !== null);
}
function step() {
  if (simulation.minute >= finalMinute) return;
  advance(simulation);
  if (simulation.minute === finalMinute) stop();
  render();
}
function reset() {
  simulation = advance(createSimulation($('scenario').value));
  stop();
  render();
}

for (const [key, title] of Object.entries(scenarios)) {
  $('scenario').add(new Option(title, key));
}
for (const [key, [title, unit]] of Object.entries(variables)) {
  $('variable').add(new Option(title + ' · ' + unit, key));
}
$('topic').textContent = topic;
$('step').addEventListener('click', step);
$('reset').addEventListener('click', reset);
$('scenario').addEventListener('change', reset);
$('variable').addEventListener('change', renderChart);
$('play').addEventListener('click', () => {
  if (timer !== null) {
    stop();
    return;
  }
  timer = setInterval(step, 950);
  setTimeControl(true);
});
$('resend').addEventListener('click', () => {
  resendLast(simulation);
  render();
});
reset();
