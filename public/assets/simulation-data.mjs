import { signals } from './rural-data.mjs';

export const firstYear = 2026;
export const lastYear = 2035;
export const firstMinute = -6;
export const lastMinute = 10;

export const incidentSignals = [
  { key: 'voltageV', label: 'Tensión', color: '#b2efff', ceiling: 250 },
  { key: 'temperatureC', label: 'Temperatura', color: '#b1a9ff', ceiling: 80 },
  { key: 'latencyMs', label: 'Latencia', color: '#63c1ff', ceiling: 280 },
  { key: 'lossPct', label: 'Pérdida', color: '#e4b7ff', ceiling: 100 },
].map(item => ({ ...item, unit: signals[item.key].unit }));

const incidents = [
  {
    name: 'Caída del enlace principal',
    before: 'Suben la latencia y la pérdida de paquetes mientras la tensión y la temperatura siguen estables.',
    during: 'El canal alterno sigue reportando. Las pruebas al destino principal dejan de recibir respuesta.',
    type: 'link',
  },
  {
    name: 'Corte de energía comercial',
    before: 'La tensión cae mientras la temperatura permanece casi constante.',
    during: 'El enlace principal cae. El canal alterno reporta por un tiempo y luego se agota la autonomía simulada.',
    type: 'power',
  },
  {
    name: 'Sobrecalentamiento del equipo',
    before: 'La temperatura sube antes del corte. La tensión permanece estable.',
    during: 'Se interrumpe la telemetría por ambos canales. Queda una brecha hasta que el equipo vuelve a reportar.',
    type: 'temperature',
  },
  {
    name: 'Enlace intermitente',
    before: 'Los picos de latencia se alternan con pérdidas de paquetes.',
    during: 'El enlace principal cae y vuelve varias veces. El alterno envía reportes durante cada caída.',
    type: 'flapping',
  },
];

export function simulatedEvents(regions) {
  const years = new Map();
  for (let year = firstYear; year <= lastYear; year += 1) years.set(year, []);
  regions.forEach((region, index) => {
    for (const offset of [0, 4]) {
      const year = firstYear + (index + 3 + offset) % years.size;
      const incident = incidents[(index + 1 + offset / 4) % incidents.length];
      years.get(year).push({ region, year, ...incident });
    }
  });
  return years;
}

export function scenarioAccess(series, baselineYear, year) {
  const baseline = series.values.at(-1);
  // The exercise closes 6% of the remaining access gap each year.
  return baseline + (100 - baseline) * (1 - .94 ** (year - baselineYear));
}

export function incidentReadings(event) {
  return Array.from({ length: lastMinute - firstMinute + 1 }, (_, index) => {
    const minute = firstMinute + index;
    const noise = (index % 3) - 1;
    const approaching = Math.max(0, minute + 4);
    const during = minute >= 0 && minute < 6;
    const causes = event.type;
    const hopping = causes === 'flapping';
    const primaryDown = during && (!hopping || minute % 2 === 0);
    const backupDown = primaryDown && (causes === 'temperature' || causes === 'power' && minute >= 3);
    const unstable = primaryDown || hopping && during || minute >= -4 && minute < 0 && causes === 'link';
    const primary = primaryDown ? 'down' : unstable ? 'degraded' : 'up';
    const alternate = backupDown ? 'down' : primaryDown ? 'up' : 'standby';

    return {
      minute, primary, alternate,
      route: !primaryDown ? 'primary' : backupDown ? 'none' : 'backup',
      voltageV: backupDown ? null : causes === 'power' && minute >= -3 && minute < 6 ?
        Math.max(0, 165 - (minute + 3) * 65) : 220 + noise,
      temperatureC: backupDown ? null : causes === 'temperature' && minute < 0 ?
        35 + Math.max(0, minute + 6) * 6 : (minute >= 6 && causes === 'temperature' ? 44 - (minute - 6) * 2 : 34) + noise,
      latencyMs: primaryDown ? null : unstable ? 58 + approaching * 17 + noise * 9 : 47 + noise * 4,
      lossPct: backupDown ? null : primaryDown ? 100 : unstable ? Math.min(75, 4 + approaching * 7) : Math.max(0, 1 + noise),
    };
  });
}
