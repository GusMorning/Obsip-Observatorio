export const signals = {
  mains: { label: 'Alimentación externa', unit: '' },
  batteryPct: { label: 'Batería', unit: '%', range: [0, 100] },
  temperatureC: { label: 'Temperatura', unit: '°C', range: [-60, 150] },
  latencyMs: { label: 'Latencia al destino', unit: 'ms', range: [0, 120000] },
  lossPct: { label: 'Pérdida de paquetes', unit: '%', range: [0, 100] }
};
export const statuses = { stable: 'Sin alertas', attention: 'Requiere revisión', silent: 'Sin reporte reciente' };
export const provisionalLimits = { batteryPct: 25, temperatureC: 55, latencyMs: 150, lossPct: 5 };
const nodeId = /^[a-z0-9_.-]{1,64}$/i;
const fullTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const mandatoryText = (value, length) => typeof value === 'string' && value.trim() && value.trim().length <= length;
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
  return { id: item.id, name: item.name.trim(), region: item.region.trim(), locality: item.locality.trim(),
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
  const timestamps = new Set();
  for (const reading of data.readings) {
    const node = inventory.get(reading?.nodeId);
    const time = Date.parse(reading?.timestamp);
    if (!node || typeof reading.timestamp !== 'string' || !fullTimestamp.test(reading.timestamp) ||
      !Number.isFinite(time) || time > now + 5000) {
      throw new Error('Hay una medición con nodo desconocido, fecha inválida o fecha futura.');
    }
    const key = node.id + ':' + time;
    if (timestamps.has(key)) throw new Error('Hay mediciones repetidas de un nodo para la misma hora.');
    timestamps.add(key);
    const record = { timestamp: new Date(time).toISOString(), time };
    for (const field of Object.keys(signals)) {
      const value = reading[field];
      if (value == null) continue;
      if (field === 'mains' ? typeof value !== 'boolean' : !numeric(field, value)) {
        throw new Error('La señal ' + field + ' contiene un valor inválido para ' + node.id + '.');
      }
      record[field] = value;
    }
    if (!Object.keys(signals).some(field => Object.hasOwn(record, field))) {
      throw new Error('Hay una medición sin datos de energía, ambiente ni red.');
    }
    node.history.push(record);
  }
  for (const node of inventory.values()) node.history.sort((a, b) => a.time - b.time);
  return [...inventory.values()];
}

export function diagnose(node, now = Date.now()) {
  const last = node.history.at(-1);
  if (!last || now - last.time > node.reportEverySeconds * 3000) {
    return {
      state: 'silent', last,
      findings: [last ? 'Pasaron más de tres intervalos de reporte. Las lecturas visibles son históricas.' : 'Este nodo está en el inventario y todavía carece de mediciones.'],
      action: 'Contrastar alimentación local, enlace y canal de telemetría con fuentes independientes.'
    };
  }
  const { batteryPct, temperatureC, latencyMs, lossPct, mains } = last;
  const { limits } = node;
  const energy = mains === false || batteryPct != null && batteryPct <= limits.batteryPct;
  const heat = temperatureC != null && temperatureC >= limits.temperatureC;
  const network = latencyMs != null && latencyMs >= limits.latencyMs || lossPct != null && lossPct >= limits.lossPct;
  const findings = [];
  if (mains === false) findings.push('La alimentación externa figura interrumpida.');
  if (batteryPct != null && batteryPct <= limits.batteryPct) findings.push('Batería en el umbral de revisión o por debajo.');
  if (heat) findings.push('La temperatura alcanzó el umbral configurado.');
  if (latencyMs != null && latencyMs >= limits.latencyMs) findings.push('La latencia alcanzó el umbral configurado.');
  if (lossPct != null && lossPct >= limits.lossPct) findings.push('La pérdida de paquetes alcanzó el umbral configurado.');
  const missing = Object.keys(signals).filter(key => last[key] == null);
  if (missing.length) findings.push('Faltan señales en el último reporte: ' + missing.map(key => signals[key].label).join(', ') + '.');
  const actions = [];
  if (energy) actions.push('Revisar alimentación y autonomía.');
  if (heat) actions.push('Verificar gabinete, ventilación y sensor.');
  if (network) actions.push('Contrastar el destino de la prueba, el enlace FWA y el transporte.');
  if (missing.length) actions.push('Completar las señales que faltan antes de cerrar la revisión.');
  return {
    state: findings.length ? 'attention' : 'stable', last, findings,
    action: actions.join(' ') || 'Mantener seguimiento de las señales.'
  };
}

export function demoSnapshot(now = Date.now()) {
  const variations = [
    ['LAB-01', 'Nodo estable', 'Ayacucho', 'Sitio de ejemplo A', [true, 87, 34, 49, 1]],
    ['LAB-02', 'Nodo con batería baja', 'Puno', 'Sitio de ejemplo B', [false, 21, 40, 66, 2]],
    ['LAB-03', 'Nodo con enlace degradado', 'Cajamarca', 'Sitio de ejemplo C', [true, 80, 36, 220, 9]],
    ['LAB-04', 'Nodo sin reporte', 'Ayacucho', 'Sitio de ejemplo D', [true, 74, 39, 77, 3]]
  ];
  const nodes = variations.map(([id, name, region, locality]) => ({
    id, name, region, locality, reportEverySeconds: 300, probeTarget: 'Destino simulado del operador'
  }));
  const readings = variations.flatMap(([nodeId, , , , values], index) =>
    Array.from({ length: 13 }, (_, step) => {
      const [mains, batteryPct, temperatureC, latencyMs, lossPct] = values;
      const minutes = (12 - step) * 5 + (index === 3 ? 52 : 2);
      const ramp = step / 12;
      const noise = (step % 3 - 1);
      return {
        nodeId, timestamp: new Date(now - minutes * 60000).toISOString(),
        mains: index === 1 && step < 7 ? true : mains,
        batteryPct: index === 1 ? Math.round(86 - (86 - batteryPct) * ramp) : batteryPct + noise,
        temperatureC: temperatureC + noise,
        latencyMs: index === 2 ? Math.round(52 + (latencyMs - 52) * ramp) : latencyMs + noise * 5,
        lossPct: index === 2 ? Math.round(1 + (lossPct - 1) * ramp) : Math.max(0, lossPct + noise)
      };
    }));
  return { nodes, readings };
}
