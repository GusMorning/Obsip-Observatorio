const day = 86_400_000;
export const kinds = ['paper', 'patent', 'news'];
export const kindNames = { paper: 'Artículo', patent: 'Patente', news: 'Noticia' };
export const palette = { paper: '#007962', patent: '#6144ad', news: '#317eb0', stock: '#007962', reference: '#6144ad' };
export const iso = date => new Date(date).toISOString().slice(0, 10);
export const addDays = (date, count) => iso(Date.parse(date) + count * day);
export const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && iso(Date.parse(value)) === value;
export const getYear = date => Number(date.slice(0, 4));

export function monthStart(date, offset = 0) {
  const [year, month] = date.split('-').map(Number);
  return iso(Date.UTC(year, month - 1 + offset, 1));
}

export function normalize(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export function https(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function canonicalUrl(value) {
  const url = new URL(value);
  url.search = '';
  url.hash = '';
  return url.href.replace(/\/$/, '').toLowerCase();
}

export function mergeRecords(...lists) {
  const ids = new Set();
  const urls = new Set();
  const records = [];
  for (const record of lists.flat()) {
    if (!record || !kinds.includes(record.kind) || !record.id || !record.title ||
      !isDate(record.date) || !https(record.url) || !Array.isArray(record.topics)) continue;
    const id = String(record.id).toLowerCase();
    const url = canonicalUrl(record.url);
    if (ids.has(id) || urls.has(url)) continue;
    ids.add(id);
    urls.add(url);
    records.push(record);
  }
  return records.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

export function filterRecords(records, { topic, search, start, end }) {
  const words = normalize(search).trim().split(/\s+/).filter(Boolean);
  return records.filter(record => {
    if (record.date < start || record.date > end || (topic !== 'all' && !record.topics.includes(topic))) return false;
    const searchable = normalize([record.title, record.source, record.organization, record.id, ...record.topics].join(' '));
    return words.every(word => searchable.includes(word));
  });
}

export function monthly(records, date, months) {
  const buckets = new Map(Array.from({ length: months }, (_, index) => [
    monthStart(date, 1 - months + index).slice(0, 7), { paper: 0, patent: 0, news: 0 }
  ]));
  for (const record of records) {
    const bucket = buckets.get(record.date.slice(0, 7));
    if (bucket && kinds.includes(record.kind)) bucket[record.kind]++;
  }
  return Array.from(buckets, ([month, counts]) => ({ month, ...counts }));
}

export function radarCounts(records, topics, today) {
  const recentStart = addDays(today, -89);
  const previousStart = addDays(today, -179);
  return topics.map(topic => {
    const matched = records.filter(record => record.topics.includes(topic.id) && record.date <= today);
    const recent = matched.filter(record => record.date >= recentStart).length;
    const previous = matched.filter(record => record.date >= previousStart && record.date < recentStart).length;
    return { ...topic, recent, previous, difference: recent - previous };
  }).sort((a, b) => b.recent - a.recent || b.previous - a.previous);
}

export function relatedRecords(records, milestone, today) {
  const start = addDays(milestone.start, -30);
  const end = addDays(milestone.end, 30);
  return records.filter(record => record.date >= start && record.date <= end && record.date <= today
    && (!milestone.topics.length || milestone.topics.some(topic => record.topics.includes(topic))));
}

export function csvCell(value) {
  const text = String(value ?? '');
  const safe = /^[\s]*[=+\-@\t\r]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function parseMarketCSV(content) {
  const [header, ...rows] = content.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const columns = header.toLowerCase().split(',').map(column => column.trim());
  const dateIndex = columns.indexOf('date');
  const symbolIndex = columns.indexOf('symbol');
  const closeIndex = columns.indexOf('close');
  if ([dateIndex, symbolIndex, closeIndex].includes(-1)) throw new Error('El CSV debe incluir date,symbol,close.');
  const series = new Map();
  for (const row of rows) {
    if (!row.trim()) continue;
    const cells = row.split(',').map(cell => cell.trim().replace(/^"|"$/g, ''));
    const date = cells[dateIndex];
    const symbol = cells[symbolIndex]?.toUpperCase();
    const close = Number(cells[closeIndex]);
    if (!isDate(date) || !/^[A-Z0-9.\-]{1,12}$/.test(symbol ?? '') || !Number.isFinite(close) || close <= 0) {
      throw new Error('El CSV contiene una fecha, símbolo o cierre inválido.');
    }
    if (!series.has(symbol)) series.set(symbol, new Map());
    const prices = series.get(symbol);
    if (prices.has(date) && prices.get(date) !== close) throw new Error('Hay cierres distintos para el mismo símbolo y fecha.');
    prices.set(date, close);
  }
  if (!series.size) throw new Error('El CSV no contiene cierres.');
  return series;
}

export function alignedPrices(stock, reference, today) {
  const common = [...stock.keys()].filter(date => date <= today && (!reference || reference.has(date))).sort();
  return common.map(date => ({ date, stock: stock.get(date), reference: reference?.get(date) }));
}

export function marketEvent(rows, event, sessions, today) {
  if (!event || event.precision !== 'día' || event.start > today) return null;
  const center = rows.findIndex(row => row.date >= event.start);
  if (center < sessions || center + sessions >= rows.length) return null;
  if (Date.parse(rows[center].date) - Date.parse(event.start) > 7 * day) return null;
  const window = rows.slice(center - sessions, center + sessions + 1);
  const first = window[0];
  const last = window.at(-1);
  return {
    eventDate: rows[center].date, from: first.date, to: last.date,
    stock: (last.stock / first.stock - 1) * 100,
    reference: first.reference ? (last.reference / first.reference - 1) * 100 : null,
    rows: window
  };
}
