export const nodeId = 'FWA-DEMO-01';
export const topic = 'nodo/' + nodeId + '/telemetria';
export const scenarios = {
  normal: 'Operación normal',
  energy: 'Corte de energía comercial',
  fwa: 'Caída del enlace principal',
  thermal: 'Aumento de temperatura y silencio',
  channels: 'Pérdida de ambos canales de telemetría'
};
export const variables = {
  voltage_v: ['Tensión de red', 'V'],
  current_a: ['Corriente de red', 'A'],
  temperature_c: ['Temperatura', '°C'],
  humidity_pct: ['Humedad', '%'],
  latency_ms: ['Latencia FWA', 'ms'],
  packet_loss_pct: ['Pérdida FWA', '%']
};
const epoch = Date.UTC(2026, 0, 1, 12);
const timestampFor = minute => new Date(epoch + minute * 60000).toISOString();
const queueCapacity = 12;

export function createSimulation(scenario) {
  if (!Object.hasOwn(scenarios, scenario)) throw new Error('Caso desconocido.');
  return { scenario, minute: -1, queue: [], records: [], events: [], keys: new Set(), last: null,
    lastArrival: null, lastSent: null, lastDiagnostic: null, duplicates: 0, recovered: 0, dropped: 0, route: '', signals: null };
}

function conditions(scenario, minute) {
  const incident = minute >= 3 && minute < 7;
  const thermal = scenario === 'thermal';
  const gateway = !(thermal && minute >= 5 && minute < 7);
  const power = !(scenario === 'energy' && incident);
  const fwa = !(scenario === 'fwa' && incident);
  const primary = fwa && !(scenario === 'channels' && incident);
  const alternate = !(scenario === 'channels' && incident);
  return {
    gateway, power, fwa, primary, alternate,
    temperature: thermal && minute >= 2 && minute < 7 ? 37 + (minute - 2) * 9 : 32 + minute % 3,
    voltage: power ? 219 + minute % 4 : 0,
    current: power ? (40 + minute % 3) / 100 : 0
  };
}

function sample(minute, signals) {
  return {
    node_id: nodeId,
    timestamp_utc: timestampFor(minute),
    temperature_c: signals.temperature,
    humidity_pct: 61 + minute % 4,
    voltage_v: signals.voltage,
    current_a: signals.current,
    latency_ms: signals.fwa ? 38 + minute % 4 * 5 : null,
    packet_loss_pct: signals.fwa ? minute % 2 : 100,
    sensor_status: 'ok'
  };
}

function diagnose(payload) {
  if (payload.voltage_v < 190) return {
    title: 'Posible corte de energía comercial',
    evidence: 'Tensión de red por debajo de 190 V. La telemetría sigue llegando mientras el gateway permanece activo.',
    action: 'Revisar la autonomía y confirmar el suministro. Priorizar visita si el nodo deja de operar.'
  };
  if (payload.temperature_c >= 55) return {
    title: 'Temperatura elevada',
    evidence: 'Se superó el umbral de 55 °C de la simulación.',
    action: 'Revisar el gabinete y el sensor. Si se pierde el contacto, evaluar una visita con el repuesto probable.'
  };
  if (payload.packet_loss_pct === 100) return {
    title: 'Posible falla del enlace principal',
    evidence: 'La sonda FWA no obtuvo respuesta. La tensión y la temperatura siguen en rango y la telemetría llega por LTE.',
    action: 'Revisar a distancia el enlace o el equipo de radio. Escalar si no se recupera.'
  };
  return { title: 'Lecturas dentro de umbrales', evidence: 'Las señales recibidas están en rango para el caso simulado.',
    action: 'Continuar la supervisión.' };
}

function log(state, text) {
  state.events.push({ minute: state.minute, text });
  if (state.events.length > 24) state.events.shift();
}

function receive(state, payload, route, backfilled) {
  const key = payload.node_id + '/' + payload.timestamp_utc;
  state.lastSent = { payload, route, backfilled };
  if (state.keys.has(key)) {
    state.duplicates++;
    log(state, 'El receptor descartó un mensaje repetido por nodo y hora.');
    return;
  }
  state.keys.add(key);
  state.records.push({ payload, route, backfilled });
  if (backfilled) {
    state.recovered++;
  } else {
    state.lastArrival = state.minute;
    state.lastDiagnostic = diagnose(payload);
  }
}

export function advance(state) {
  state.minute++;
  const signals = conditions(state.scenario, state.minute);
  const route = !signals.gateway ? '' : signals.primary ? 'Principal' : signals.alternate ? 'LTE' : '';
  if (state.signals && state.route !== route) {
    log(state, route ? 'Telemetría por el canal ' + route + '.' : 'El receptor dejó de recibir telemetría.');
  }
  state.signals = signals;
  state.route = route;
  if (!signals.gateway) return state;

  const payload = sample(state.minute, signals);
  state.last = payload;
  if (!route) {
    if (state.queue.length === queueCapacity) {
      state.queue.shift();
      state.dropped++;
      log(state, 'Búfer lleno: se perdió la muestra más antigua.');
    }
    state.queue.push(payload);
    log(state, 'Muestra guardada en el búfer local.');
    return state;
  }

  if (state.queue.length) {
    const pending = state.queue.splice(0);
    for (const queued of pending) receive(state, queued, route, true);
    log(state, 'El receptor recuperó ' + pending.length + ' muestras históricas del búfer.');
  }
  const prior = state.lastDiagnostic?.title;
  receive(state, payload, route, false);
  if (state.lastDiagnostic.title !== prior) log(state, state.lastDiagnostic.title + '.');
  return state;
}

export function resendLast(state) {
  if (state.lastSent && state.route) receive(state, state.lastSent.payload, state.route, false);
  return state;
}

export function operatorView(state) {
  const minutes = state.minute - (state.lastArrival ?? -1);
  if (minutes === 0 && state.lastDiagnostic) return state.lastDiagnostic;
  return {
    title: minutes >= 2 ? 'Sin telemetría reciente · causa indeterminada' : 'Esperando el siguiente reporte',
    evidence: minutes + ' min desde la última recepción. ' +
      (state.lastDiagnostic ? 'Última lectura: ' + state.lastDiagnostic.title.toLowerCase() + '.' : ''),
    action: 'Contrastar energía, enlace y gateway por un medio independiente. El operador decide si requiere una visita.'
  };
}
