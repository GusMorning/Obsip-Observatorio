export const signals = {
  mains: { label: 'Alimentación externa', unit: '' },
  batteryPct: { label: 'Batería', unit: '%', range: [0, 100] },
  temperatureC: { label: 'Temperatura', unit: '°C', range: [-60, 150] },
  humidityPct: { label: 'Humedad', unit: '%', range: [0, 100] },
  voltageV: { label: 'Tensión de alimentación', unit: 'V', range: [0, 1000] },
  currentA: { label: 'Corriente', unit: 'A', range: [0, Number.MAX_VALUE] },
  sensorStatus: { label: 'Estado del sensor', unit: '' },
  primaryLinkUp: { label: 'Enlace principal', unit: '' },
  backupLinkUp: { label: 'Canal alterno', unit: '' },
  latencyMs: { label: 'Latencia al destino', unit: 'ms', range: [0, 120000] },
  lossPct: { label: 'Pérdida de paquetes', unit: '%', range: [0, 100] }
};
export const statuses = { stable: 'Sin alertas', attention: 'Requiere revisión', silent: 'Sin reporte reciente' };
export const provisionalLimits = { batteryPct: 25, temperatureC: 55, latencyMs: 150, lossPct: 5 };
const originalSignals = ['mains', 'batteryPct', 'temperatureC', 'latencyMs', 'lossPct'];
const booleanSignals = ['mains', 'primaryLinkUp', 'backupLinkUp'];
const reportNames = {
  temperatureC: 'temperature_c', humidityPct: 'humidity_pct', voltageV: 'voltage_v',
  currentA: 'current_a', latencyMs: 'latency_ms', lossPct: 'packet_loss_pct',
  sensorStatus: 'sensor_status', primaryLinkUp: 'primary_link_up', backupLinkUp: 'backup_link_up',
};

const nodeId = /^[a-z0-9_.-]{1,64}$/i;
const fullTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const mandatoryText = (value, length) => typeof value === 'string' && value.trim() && value.trim().length <= length;
const networkSignals = {
  connectedDevices: value => Number.isSafeInteger(value) && value >= 0,
  trafficMbps: value => Number.isFinite(value) && value >= 0,
};
const numeric = (key, value) => typeof value === 'number' && Number.isFinite(value)
  && value >= signals[key].range[0] && value <= signals[key].range[1];

function validateNode(item) {
  if (!item || !nodeId.test(item.id ?? '') || typeof item.id !== 'string' ||
    !mandatoryText(item.name, 120) || !mandatoryText(item.region, 80) ||
    !mandatoryText(item.locality, 120) ||
    !Number.isInteger(item.reportEverySeconds) || item.reportEverySeconds < 15 || item.reportEverySeconds > 86400) {
    throw new Error('El inventario tiene un nodo inválido. Revisa ID, nombre, departamento, localidad e intervalo.');
  }
  const limits = { ...provisionalLimits };
  for (const key of Object.keys(limits)) {
    const value = item.limits?.[key];
    if (value == null) continue;
    if (!numeric(key, value)) throw new Error('El umbral de ' + key + ' es inválido para ' + item.id + '.');
    limits[key] = value;
  }
  if (item.limits?.voltageV != null) {
    if (!numeric('voltageV', item.limits.voltageV)) throw new Error('El umbral de tensión es inválido para ' + item.id + '.');
    limits.voltageV = item.limits.voltageV;
  }
  let position;
  if (item.latitude != null || item.longitude != null) {
    const { latitude, longitude } = item;
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      throw new Error('Las coordenadas de ' + item.id + ' deben incluir latitud y longitud válidas.');
    }
    position = { latitude, longitude };
  }
  return { id: item.id, name: item.name.trim(), region: item.region.trim(), locality: item.locality.trim(), position,
    reportEverySeconds: item.reportEverySeconds, limits, probeTarget: mandatoryText(item.probeTarget, 120) ? item.probeTarget.trim() : '' };
}

export function parseSnapshot(data, now = Date.now()) {
  if (!Array.isArray(data?.nodes) || !Array.isArray(data.readings)) {
    throw new Error('El JSON debe contener los arreglos nodes y readings.');
  }
  if (data.nodes.length > 1000 || data.readings.length > 30000) throw new Error('La captura es demasiado grande para mostrarla en el panel.');
  const inventory = new Map();
  for (const item of data.nodes) {
    const node = validateNode(item);
    if (inventory.has(node.id)) throw new Error('ID de nodo duplicado: ' + node.id + '.');
    inventory.set(node.id, { ...node, history: [] });
  }
  const reports = new Map();
  for (const reading of data.readings) {
    const node = inventory.get(reading?.nodeId ?? reading?.node_id);
    const timestamp = reading?.timestamp ?? reading?.timestamp_utc;
    const time = Date.parse(timestamp);
    if (!node || typeof timestamp !== 'string' || !fullTimestamp.test(timestamp) ||
      !Number.isFinite(time) || time > now + 5000) {
      throw new Error('Hay una medición con nodo desconocido, fecha inválida o fecha futura.');
    }
    const key = node.id + ':' + time;
    const record = { timestamp: new Date(time).toISOString(), time };
    for (const field of Object.keys(signals)) {
      const alias = reportNames[field];
      const value = reading[field] ?? (alias ? reading[alias] : undefined);
      if (value == null) continue;
      const valid = field === 'sensorStatus' ? mandatoryText(value, 80) :
        booleanSignals.includes(field) ? typeof value === 'boolean' : numeric(field, value);
      if (!valid) {
        throw new Error('La señal ' + field + ' contiene un valor inválido para ' + node.id + '.');
      }
      record[field] = value;
    }
    for (const [field, valid] of Object.entries(networkSignals)) {
      const value = reading[field];
      if (value == null) continue;
      if (!valid(value)) throw new Error('La señal ' + field + ' contiene un valor inválido para ' + node.id + '.');
      record[field] = value;
    }
    if (Object.keys(record).length === 2) {
      throw new Error('Hay una medición sin datos de energía, ambiente ni red.');
    }
    const payload = JSON.stringify(record);
    if (reports.has(key)) {
      if (reports.get(key) !== payload) throw new Error('Hay lecturas distintas para el mismo nodo y marca temporal.');
      continue;
    }
    reports.set(key, payload);
    node.history.push(record);
  }
  for (const node of inventory.values()) node.history.sort((a, b) => a.time - b.time);
  return [...inventory.values()];
}

function possibleCause(node, last, silent) {
  const { limits, history } = node;
  const lowVoltage = row => limits.voltageV != null && row?.voltageV != null && row.voltageV <= limits.voltageV;
  const previous = history.at(-2);
  const nearPrevious = previous && last.time - previous.time <= node.reportEverySeconds * 1500;

  if (last.mains === false || nearPrevious && lowVoltage(last) && lowVoltage(previous)) return {
    title: 'Posible corte de energía comercial',
    evidence: last.mains === false ? 'La última lectura marcó la alimentación externa como interrumpida.' :
      'Las dos últimas lecturas de tensión estuvieron bajo el umbral del sitio.',
    response: 'Revisar autonomía y mantener seguimiento remoto mientras el nodo siga operando.'
  };
  if (silent && nearPrevious && last.temperatureC >= limits.temperatureC && previous.temperatureC < last.temperatureC) return {
    title: 'Posible sobrecalentamiento previo al silencio',
    evidence: 'La temperatura aumentó en las últimas dos lecturas y alcanzó el umbral antes de perder el contacto.',
    response: 'Contrastar la ventilación y el estado del equipo antes de priorizar una visita.'
  };
  if (!silent && last.primaryLinkUp === false && last.backupLinkUp === true) return {
    title: 'Enlace principal caído · canal alterno disponible',
    evidence: 'El último reporte registró el enlace principal caído y el alterno activo.',
    response: 'Revisar a distancia el transporte y el equipo de radio. Evaluar una visita si el enlace sigue caído.'
  };
  if (last.primaryLinkUp === false && last.backupLinkUp === false) return {
    title: 'Ambos enlaces caídos · causa por confirmar',
    evidence: 'El último reporte registró ambos enlaces caídos.',
    response: 'Contrastar el gateway y su alimentación con fuentes independientes antes de asignar la causa.'
  };
  return null;
}

export function diagnose(node, now = Date.now()) {
  const last = node.history.at(-1);
  const silent = !last || now - last.time > node.reportEverySeconds * 3000;
  const hypothesis = last ? possibleCause(node, last, silent) : null;
  if (silent) {
    return {
      state: 'silent', last, hypothesis,
      findings: [last ? 'Pasaron más de tres intervalos de reporte. Las lecturas visibles son históricas.' : 'Este nodo está en el inventario y todavía carece de mediciones.'],
      action: 'Contrastar alimentación local, enlace y canal de telemetría con fuentes independientes.'
    };
  }
  const { batteryPct, temperatureC, latencyMs, lossPct, mains, voltageV, primaryLinkUp, backupLinkUp } = last;
  const { limits } = node;
  const energy = mains === false || batteryPct != null && batteryPct <= limits.batteryPct ||
    limits.voltageV != null && voltageV != null && voltageV <= limits.voltageV;
  const heat = temperatureC != null && temperatureC >= limits.temperatureC;
  const network = latencyMs != null && latencyMs >= limits.latencyMs || lossPct != null && lossPct >= limits.lossPct ||
    primaryLinkUp === false || backupLinkUp === false;
  const findings = [];
  if (mains === false) findings.push('La alimentación externa figura interrumpida.');
  if (limits.voltageV != null && voltageV != null && voltageV <= limits.voltageV) findings.push('La tensión está en el umbral del sitio o por debajo.');
  if (batteryPct != null && batteryPct <= limits.batteryPct) findings.push('Batería en el umbral de revisión o por debajo.');
  if (heat) findings.push('La temperatura alcanzó el umbral configurado.');
  if (latencyMs != null && latencyMs >= limits.latencyMs) findings.push('La latencia alcanzó el umbral configurado.');
  if (lossPct != null && lossPct >= limits.lossPct) findings.push('La pérdida de paquetes alcanzó el umbral configurado.');
  if (primaryLinkUp === false) findings.push('El enlace principal figura caído.');
  if (backupLinkUp === false) findings.push('El canal alterno figura caído.');
  if (['error', 'warning'].includes(last.sensorStatus?.trim().toLowerCase())) findings.push('El sensor registró una advertencia o error.');
  // The original schema and the report's sensor schema have different electrical fields.
  const required = voltageV != null || last.currentA != null || last.humidityPct != null ?
    ['voltageV', 'currentA', 'temperatureC', 'humidityPct', 'latencyMs', 'lossPct', 'sensorStatus'] : originalSignals;
  const missing = required.filter(key => last[key] == null);
  if (missing.length) findings.push('Faltan señales en el último reporte: ' + missing.map(key => signals[key].label).join(', ') + '.');
  const actions = [];
  if (energy) actions.push('Revisar alimentación y autonomía.');
  if (heat) actions.push('Verificar gabinete, ventilación y sensor.');
  if (network) actions.push('Contrastar el destino de la prueba, el enlace FWA y el transporte.');
  if (missing.length) actions.push('Completar las señales que faltan antes de cerrar la revisión.');
  return {
    state: findings.length ? 'attention' : 'stable', last, findings, hypothesis,
    action: actions.join(' ') || 'Mantener seguimiento de las señales.'
  };
}

export function observationMetrics(node, now = Date.now()) {
  const interval = node.reportEverySeconds * 1000;
  const measurements = node.history.filter(row => row.time <= now);
  const recent = measurements.filter(row => row.time >= now - 72 * 3600000);
  const first = recent[0]?.time;
  const expected = first == null ? 0 : Math.floor((now - first) / interval) + 1;
  const seen = new Set(recent.map(row => Math.floor((row.time - first) / interval)));
  // UTC−5 is constant in Peru. Compute the start of the local calendar month.
  const lima = new Date(now - 5 * 3600000);
  const month = Date.UTC(lima.getUTCFullYear(), lima.getUTCMonth(), 1, 5);
  const samples = measurements.filter(row => row.time >= month && typeof row.primaryLinkUp === 'boolean');
  const available = samples.filter(row => row.primaryLinkUp).length;
  const recoveries = [];
  let previous, downSince;
  for (const sample of samples) {
    if (!previous || sample.time - previous.time > interval * 1.5) {
      downSince = undefined;
    } else if (previous.primaryLinkUp && !sample.primaryLinkUp) {
      downSince = sample.time;
    } else if (sample.primaryLinkUp && downSince != null) {
      recoveries.push((sample.time - downSince) / 60000);
      downSince = undefined;
    }
    previous = sample;
  }
  return {
    received: seen.size, expected, samples: samples.length, available,
    recoveries: recoveries.length,
    recoveryMinutes: recoveries.length ? recoveries.reduce((total, duration) => total + duration, 0) / recoveries.length : null
  };
}

export function demoSnapshot(now = Date.now()) {
  const variations = [
    ['LAB-01', 'Nodo estable', 'Ayacucho', 'Sitio de ejemplo A', [true, 87, 34, 49, 1]],
    ['LAB-02', 'Nodo con batería baja', 'Puno', 'Sitio de ejemplo B', [false, 21, 40, 66, 2]],
    ['LAB-03', 'Nodo con enlace degradado', 'Cajamarca', 'Sitio de ejemplo C', [true, 80, 36, 220, 9]],
    ['LAB-04', 'Nodo sin reporte', 'Ayacucho', 'Sitio de ejemplo D', [true, 74, 39, 77, 3]],
    ['LAB-05', 'Aumento de temperatura antes del silencio', 'Arequipa', 'Sitio de ejemplo E', [true, 72, 63, 52, 1]]
  ];
  const positions = [[-13.16, -74.22], [-15.82, -70.03], [-7.16, -78.51], [-13.6, -74.12], [-16.39, -71.52]];
  const nodes = variations.map(([id, name, region, locality], index) => ({
    id, name, region, locality, latitude: positions[index][0], longitude: positions[index][1],
    reportEverySeconds: 60, probeTarget: 'Destino simulado del operador',
    limits: { voltageV: 185 }
  }));
  const readings = variations.flatMap(([nodeId, , , , values], index) =>
    Array.from({ length: 13 }, (_, step) => {
      const [mains, batteryPct, temperatureC, latencyMs, lossPct] = values;
      const minutes = 12 - step + (index >= 3 ? 15 : 1);
      const ramp = step / 12;
      const noise = (step % 3 - 1);
      return {
        nodeId, timestamp: new Date(now - minutes * 60000).toISOString(),
        mains: index === 1 && step < 7 ? true : mains,
        batteryPct: index === 1 ? Math.round(86 - (86 - batteryPct) * ramp) : batteryPct + noise,
        temperatureC: index === 4 ? 34 + (temperatureC - 34) * ramp : temperatureC + noise,
        voltageV: index === 1 && step >= 7 ? 28 : 220 + noise,
        currentA: .2 + index * .03,
        humidityPct: 51 + index * 3 + noise,
        sensorStatus: 'OK',
        primaryLinkUp: !(index === 2 && step >= 7 || index === 3 && step === 12 || index === 0 && step >= 3 && step < 6),
        backupLinkUp: !(index === 3 && step === 12),
        connectedDevices: [32, 18, 53, 9, 26][index] + noise * 2,
        trafficMbps: [47, 12, 61, 8, 35][index] + noise * 1.3,
        latencyMs: index === 2 ? Math.round(52 + (latencyMs - 52) * ramp) : latencyMs + noise * 5,
        lossPct: index === 2 ? Math.round(1 + (lossPct - 1) * ramp) : Math.max(0, lossPct + noise)
      };
    }));
  return { nodes, readings };
}
