import {
  kindNames, kinds, palette, iso, isDate, monthStart, getYear, mergeRecords, filterRecords,
  monthly, radarCounts, relatedRecords, csvCell, parseMarketCSV, alignedPrices, marketEvent, https
} from './analytics.mjs';
import { plot, formatNumber } from './charts.mjs';
import { liveTasks, runTasks, webJSON } from './feeds.mjs';
import { startGlobe, updateGlobeActivity } from './globe.mjs';

const $ = id => document.getElementById(id);
const today = iso(Date.now());
const dateLabel = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'UTC' });
const monthLabel = new Intl.DateTimeFormat('es-PE', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const percent = value => (value > 0 ? '+' : '') + formatNumber(value) + ' %';
const localKey = 'obsip:news-review:v1';
const refreshKey = 'obsip:live:v1';
const marketSymbols = { ERIC: 'NASDAQ:ERIC', QCOM: 'NASDAQ:QCOM', NOK: 'NYSE:NOK', VZ: 'NYSE:VZ' };
const reviews = ['Por revisar', 'Revisada', 'Corroborada', 'Descartada'];
const state = { kind: 'all', limit: 12, events: [], newsReviews: readLocal(localKey, {}),
  live: readLocal(refreshKey, {}), priceSeries: new Map(), provider: '', milestone: 'field-call', funding: {}, marketEpoch: 0 };

function readLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function saveLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}
function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}
function link(text, url) {
  const safe = https(url);
  if (!safe) return node('span', text);
  const item = node('a', text);
  item.href = safe;
  item.target = '_blank';
  item.rel = 'noopener noreferrer';
  return item;
}
function fullDate(date) { return dateLabel.format(new Date(date)); }
function option(value, label = value) {
  const item = node('option', label);
  item.value = value;
  return item;
}
function table(headers, rows) {
  const result = node('table');
  const head = result.createTHead().insertRow();
  for (const text of headers) {
    const cell = node('th', text);
    cell.scope = 'col';
    head.append(cell);
  }
  const body = result.createTBody();
  for (const row of rows) {
    const element = body.insertRow();
    for (const value of row) element.insertCell().textContent = value;
  }
  return result;
}
function reviewFor(record) {
  return state.newsReviews[record.id] ?? { status: record.review ?? 'Por revisar', note: '' };
}
function corpus() {
  return mergeRecords(state.catalog.records, ...Object.values(state.snapshot).map(run => run.records ?? []),
    ...Object.values(state.live).map(run => run.records ?? []));
}
function visibleCorpus() {
  return corpus().filter(record => record.kind !== 'news' || reviewFor(record).status !== 'Descartada');
}
function filtered() {
  return filterRecords(state.kind === 'news' ? corpus() : visibleCorpus(), {
    topic: $('topic').value, search: $('search').value,
    start: monthStart(today, 1 - Number($('period').value)), end: today
  });
}
function currentResults() {
  return filtered().filter(record => state.kind === 'all' || state.kind === record.kind);
}
function renderTrends() {
  const records = filtered().filter(record => record.kind !== 'news' || reviewFor(record).status !== 'Descartada');
  const bins = monthly(records, today, Number($('period').value));
  const counts = Object.fromEntries(kinds.map(kind => [kind, records.filter(record => record.kind === kind).length]));
  for (const kind of kinds) $('count-' + kind).textContent = counts[kind];
  updateGlobeActivity(counts, bins);
  plot($('trend-chart'), {
    values: bins.map(row => ({ ...row, label: monthLabel.format(new Date(row.month + '-01')) })),
    label: 'Conteos por mes de artículos, patentes y noticias. Los valores exactos están en la tabla.',
    series: kinds.map(key => ({ key, color: palette[key] })), integer: true
  });
  $('trend-table').replaceChildren(table(['Mes', 'Artículos', 'Patentes', 'Noticias'],
    bins.slice().reverse().map(row => [row.month, row.paper, row.patent, row.news])));

  const radar = radarCounts(visibleCorpus(), state.config.topics, today);
  const maximum = Math.max(1, ...radar.map(row => row.recent));
  $('radar-list').replaceChildren(...radar.map(row => {
    const button = node('button', undefined, 'radar-row');
    button.type = 'button';
    button.setAttribute('aria-pressed', String($('topic').value === row.id));
    const label = node('span');
    label.append(node('span', row.name), node('small', `${row.recent} · anterior ${row.previous} · Δ ${row.difference > 0 ? '+' : ''}${row.difference}`));
    const bar = node('progress');
    bar.max = maximum;
    bar.value = row.recent;
    bar.setAttribute('aria-label', row.name + ', registros de los últimos 90 días');
    button.append(label, bar);
    button.addEventListener('click', () => {
      $('topic').value = $('topic').value === row.id ? 'all' : row.id;
      renderAll();
      $('radar-list').querySelectorAll('button')[radar.indexOf(row)]?.focus();
    });
    return button;
  }));
}
function topicsLabel(record) {
  return record.topics.map(id => state.config.topics.find(topic => topic.id === id)?.name ?? id).join(' · ');
}
function makeReview(record) {
  const control = node('div', undefined, 'review');
  const label = node('label', 'Revisión local');
  const select = node('select');
  select.append(...reviews.map(value => option(value)));
  select.value = reviewFor(record).status;
  label.append(select);
  const noteLabel = node('label', 'Nota de revisión');
  const note = node('textarea');
  note.rows = 2;
  note.maxLength = 500;
  note.value = reviewFor(record).note;
  noteLabel.append(note);
  const result = node('small', undefined, 'muted');
  result.setAttribute('role', 'status');
  function update() {
    state.newsReviews[record.id] = { status: select.value, note: note.value.trim() };
    result.textContent = saveLocal(localKey, state.newsReviews) ? 'Guardada' : 'Guardada para esta sesión';
    renderTrends();
    renderEvent();
    // Keep focus on the decision that was just edited. Filters and CSV use the new state immediately.
  }
  select.addEventListener('change', update);
  note.addEventListener('change', update);
  control.append(label, noteLabel, result);
  return control;
}
function renderEvidence() {
  const results = currentResults();
  $('evidence-count').textContent = `${results.length} registros`;
  $('more').hidden = results.length <= state.limit;
  if (!results.length) {
    $('evidence-list').replaceChildren(node('p', 'No hay registros en esta selección. Prueba otro periodo o tecnología.', 'empty'));
    return;
  }
  $('evidence-list').replaceChildren(...results.slice(0, state.limit).map(record => {
    const article = node('article', undefined, 'record');
    const content = node('div');
    const tags = node('div', undefined, 'tags');
    const stamp = node('time', fullDate(record.date));
    stamp.dateTime = record.date;
    tags.append(node('span', kindNames[record.kind], 'chip ' + record.kind), stamp, node('span', record.source));
    const title = node('h3');
    title.append(link(record.title, record.url));
    const meta = [record.organization, record.kind === 'news' ? '' : record.id, topicsLabel(record)].filter(Boolean).join(' · ');
    content.append(tags, title);
    if (meta) content.append(node('p', meta));
    if (record.note) content.append(node('p', record.note));
    if (record.secondary) {
      const verify = node('p');
      verify.append(link('Cobertura independiente ↗', record.secondary));
      content.append(verify);
    }
    article.append(content);
    if (record.kind === 'news') article.append(makeReview(record));
    return article;
  }));
}
function selectedMilestone() { return state.events.find(event => event.id === state.milestone); }
function renderGantt(focusId) {
  state.events = state.catalog.milestones.filter(event => $('topic').value === 'all' || !event.topics.length || event.topics.includes($('topic').value));
  $('count-roadmap').textContent = state.events.length;
  if (!selectedMilestone()) state.milestone = state.events.find(event => event.symbols.length)?.id ?? state.events[0]?.id;
  if (!state.events.length) {
    $('gantt').replaceChildren(node('p', 'No hay hitos para esta selección.', 'empty'));
    return;
  }
  const first = Math.min(...state.events.map(event => getYear(event.start)));
  const last = Math.max(...state.events.map(event => getYear(event.end)));
  const years = last - first + 1;
  const scale = node('div', undefined, 'gantt-scale');
  scale.style.gridTemplateColumns = `repeat(${years}, 1fr)`;
  for (let year = first; year <= last; year++) scale.append(node('span', year));
  const ruler = node('div', undefined, 'gantt-row');
  ruler.append(node('div', 'Hito / fase', 'gantt-label'), scale);
  const grid = node('div', undefined, 'gantt-grid');
  grid.append(ruler);
  const origin = Date.UTC(first, 0, 1);
  const duration = Date.UTC(last + 1, 0, 1) - origin;
  for (const event of state.events) {
    const row = node('div', undefined, 'gantt-row');
    const label = node('div', event.title, 'gantt-label');
    label.append(node('small', event.type === 'previsto' ? 'Previsto' : 'Documentado'));
    const track = node('div', undefined, 'track');
    track.style.setProperty('--year-step', (100 / years) + '%');
    const bar = node('button');
    bar.type = 'button';
    bar.dataset.type = event.type;
    bar.dataset.eventId = event.id;
    bar.title = event.title;
    bar.setAttribute('aria-label', event.title);
    bar.setAttribute('aria-pressed', String(state.milestone === event.id));
    const start = (Date.parse(event.start) - origin) / duration * 100;
    bar.style.left = `min(${start}%, calc(100% - 16px))`;
    bar.style.width = (100 * (Date.parse(event.end) - Date.parse(event.start) + 86_400_000) / duration) + '%';
    bar.addEventListener('click', () => {
      state.milestone = event.id;
      if (event.symbols.length && !event.symbols.includes($('symbol').value)) $('symbol').value = event.symbols[0];
      renderGantt(event.id);
      renderEvent();
      renderMarket();
    });
    track.append(bar);
    row.append(label, track);
    grid.append(row);
  }
  $('gantt').replaceChildren(grid);
  if (focusId) [...grid.querySelectorAll('button')].find(button => button.dataset.eventId === focusId)?.focus();
}
function renderEvent() {
  const box = $('event');
  const event = selectedMilestone();
  box.replaceChildren();
  if (!event) return;
  const records = relatedRecords(visibleCorpus(), event, today);
  box.append(node('h3', event.title));
  const dates = event.precision === 'día' ? fullDate(event.start) :
    `${monthLabel.format(new Date(event.start))} – ${monthLabel.format(new Date(event.end))}`;
  const lead = node('p');
  lead.append(dates + ' · ', link('Fuente del hito ↗', event.url));
  const counts = kinds.map(kind => records.filter(record => record.kind === kind).length);
  const mix = `${counts[0]} artículos · ${counts[1]} publicaciones de patentes · ${counts[2]} noticias`;
  box.append(lead, node('p', event.note), node('p', mix + ' en la ventana del hito.'));
  if (records.length) {
    const list = node('ul');
    for (const record of records.slice(0, 5)) {
      const item = node('li');
      item.append(kindNames[record.kind] + ' · ', link(record.title, record.url));
      list.append(item);
    }
    box.append(list);
  }
  const button = node('button', 'Ver contexto bursátil ↓', 'secondary');
  button.type = 'button';
  button.addEventListener('click', () => {
    $('mercado').scrollIntoView();
    $('symbol').focus({ preventScroll: true });
  });
  box.append(button);
}
function eventSummary(box, result, symbol, benchmark, label) {
  box.append(node('p', `${label}. Sesión del evento ${fullDate(result.eventDate)} · ${fullDate(result.from)} a ${fullDate(result.to)}.`));
  const comparison = result.reference === null ? '' :
    ` · ${benchmark} ${percent(result.reference)} · Diferencia ${formatNumber(result.stock - result.reference)} pp`;
  box.append(node('p', `${symbol} ${percent(result.stock)}${comparison}`));
}
function widget(symbol) {
  const target = $('market-widget');
  if (target.dataset.symbol === symbol) return;
  target.replaceChildren();
  target.dataset.symbol = symbol;
  const body = node('div', undefined, 'tradingview-widget-container__widget');
  const config = node('script');
  config.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
  config.async = true;
  config.textContent = JSON.stringify({
    autosize: true, symbol: marketSymbols[symbol], interval: 'D', timezone: 'America/Lima',
    theme: 'light', style: '3', locale: 'es', allow_symbol_change: false, hide_side_toolbar: true,
    hide_top_toolbar: false, calendar: false, support_host: 'https://www.tradingview.com'
  });
  const attribution = node('div', undefined, 'tradingview-widget-copyright');
  attribution.append(link(symbol + ' en TradingView ↗', 'https://www.tradingview.com/symbols/' + marketSymbols[symbol].replace(':', '-') + '/'));
  target.append(body, attribution, config);
}
function renderMarket() {
  const chart = $('market-chart');
  const marketBox = $('market-event');
  const symbol = $('symbol').value;
  const benchmark = state.priceSeries.has('NASDAQCOM') ? 'NASDAQCOM' : 'QQQ';
  const stock = state.priceSeries.get(symbol);
  const ref = state.priceSeries.get(benchmark);
  const event = selectedMilestone();
  const sessions = Number($('market-window').value);
  const rows = stock ? alignedPrices(stock, ref, today) : [];
  const companyEvent = event?.symbols.includes(symbol);
  const summary = companyEvent ? marketEvent(rows, event, sessions, today) : null;
  const published = state.funding.events?.[`${event?.id}:${symbol}:${sessions}`];
  const hasLocal = rows.length > 0;
  marketBox.replaceChildren(node('h3', event ? event.title : 'Ventana del evento'));
  $('market-data').hidden = !hasLocal;
  $('market-legend').hidden = !hasLocal;
  $('market-widget').hidden = hasLocal;
  if (!hasLocal) widget(symbol);
  chart.replaceChildren();
  $('market-table').replaceChildren();
  $('market-status').textContent = hasLocal ?
    `${state.provider} · ${rows.length} cierres ${ref ? 'compartidos con ' + benchmark : 'de ' + symbol}.` :
    'Gráfico de TradingView sujeto a la disponibilidad del proveedor.' +
    (state.funding.asOf ? ' Comparaciones históricas de Nasdaq y FRED con corte al ' + fullDate(state.funding.asOf) + '.' : '');
  if (stock && ref && !rows.length) $('market-status').textContent = 'Las series cargadas carecen de fechas comunes.';
  if (hasLocal) {
    const visible = summary?.rows ?? rows.slice(-100);
    const anchor = visible[0];
    const series = [{ key: 'stock', color: palette.stock }];
    if (ref) series.push({ key: 'reference', color: palette.reference });
    plot(chart, {
      label: 'Cierres normalizados de ' + symbol + (ref ? ' y ' + benchmark : '') + ', base 100.',
      values: visible.map(row => ({ date: row.date, label: row.date.slice(5), stock: row.stock / anchor.stock * 100,
        reference: ref ? row.reference / anchor.reference * 100 : undefined })),
      series, markedIndex: summary ? visible.findIndex(row => row.date === summary.eventDate) : -1
    });
    const labels = [[symbol, 'paper'], ...(ref ? [[benchmark, 'patent']] : [])];
    $('market-legend').replaceChildren(...labels.map(([label, tone]) => {
      const item = node('span');
      item.append(node('i', undefined, 'dot ' + tone), label);
      return item;
    }));
    $('market-table').replaceChildren(table(['Fecha', symbol, ...(ref ? [benchmark] : [])],
      visible.map(row => [row.date, formatNumber(row.stock), ...(ref ? [formatNumber(row.reference)] : [])])));
  }
  if (summary) eventSummary(marketBox, summary, symbol, benchmark, state.provider);
  else if (companyEvent && published) eventSummary(marketBox, {
    ...published, from: published.fromDate, to: published.toDate
  }, symbol, state.funding.benchmark, 'Cálculo histórico de referencia');
  else marketBox.append(node('p', companyEvent ? 'Faltan cierres para la ventana seleccionada.' :
    'El cálculo se habilita para anuncios fechados de la empresa seleccionada.'));
  if (published || summary) {
    const paragraph = node('p');
    paragraph.append('Coincidencia temporal. ', link('Histórico en Nasdaq ↗', 'https://www.nasdaq.com/market-activity/stocks/' + symbol.toLowerCase() + '/historical'));
    marketBox.append(paragraph);
  }
}
function renderAll() {
  state.limit = 12;
  renderTrends();
  renderEvidence();
  renderGantt();
  renderEvent();
  renderMarket();
}
function reportStatus() {
  const runs = { ...state.snapshot, ...state.live };
  const active = Object.values(runs).filter(run => run.checked && !run.error);
  const latestFailures = Object.entries(runs).filter(([id, run]) => run.error && !id.startsWith('crossref-history:'));
  const errors = [...new Set(latestFailures.map(([id]) => id.startsWith('crossref:') ? 'Crossref (algunas consultas)' :
    id.startsWith('epo:') ? 'EPO OPS (algunas consultas)' : id.slice(5)))];
  const last = active.map(run => run.checked).sort().at(-1);
  const epo = Object.entries(state.snapshot).some(([id, run]) => id.startsWith('epo:') && run.checked);
  $('feed-status').textContent = `Catálogo verificado al ${fullDate(state.catalog.updated)}. ` +
    (last ? `Fuentes consultadas al ${fullDate(last.slice(0, 10))}. ` : '') +
    (epo ? 'Incluye registros de EPO OPS. ' : 'Patentes del catálogo verificado. ') +
    (errors.length ? 'Sin actualización: ' + errors.join(', ') + '.' : '');
}
function exportEvidence() {
  const rows = [['tipo', 'fecha', 'id', 'titulo', 'fuente', 'organizacion', 'tecnologias', 'url', 'revision', 'nota', 'nota_local']];
  for (const row of currentResults()) {
    const review = row.kind === 'news' ? reviewFor(row) : {};
    rows.push([kindNames[row.kind], row.date, row.id, row.title, row.source, row.organization, row.topics.join('|'),
      row.url, review.status, row.note, review.note]);
  }
  const url = URL.createObjectURL(new Blob(['\uFEFF', rows.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const download = node('a');
  download.href = url;
  download.download = 'obsip-evidencia-' + today + '.csv';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function dailyPrices(symbol, key) {
  const result = await webJSON('https://www.alphavantage.co/query', { function: 'TIME_SERIES_DAILY', symbol, outputsize: 'compact', apikey: key });
  const entries = result['Time Series (Daily)'];
  if (!entries || typeof entries !== 'object') throw new Error('Alpha Vantage no devolvió cierres. Comprueba la clave y el cupo.');
  const prices = new Map(Object.entries(entries).flatMap(([date, row]) => {
    const close = Number(row['4. close']);
    return isDate(date) && Number.isFinite(close) && close > 0 ? [[date, close]] : [];
  }));
  if (!prices.size) throw new Error('Los cierres de Alpha Vantage no son válidos.');
  return prices;
}
async function connectMarket(event) {
  event.preventDefault();
  const key = $('market-key').value.trim();
  if (!key) { $('market-status').textContent = 'Ingresa una clave de Alpha Vantage.'; return; }
  const symbol = $('symbol').value;
  const epoch = ++state.marketEpoch;
  $('market-status').textContent = 'Consultando ' + symbol + ' y QQQ…';
  $('market-key').value = '';
  const results = await Promise.allSettled([dailyPrices(symbol, key), dailyPrices('QQQ', key)]);
  if (epoch !== state.marketEpoch) return;
  if (results[0].status === 'rejected') { $('market-status').textContent = results[0].reason.message; return; }
  state.priceSeries = new Map([[symbol, results[0].value]]);
  if (results[1].status === 'fulfilled') state.priceSeries.set('QQQ', results[1].value);
  state.provider = 'Alpha Vantage';
  renderMarket();
  if (results[1].status === 'rejected') $('market-status').textContent += ' La solicitud de QQQ falló.';
}
async function importMarket(event) {
  const file = event.target.files[0];
  if (!file) return;
  const epoch = ++state.marketEpoch;
  try {
    if (file.size > 2_000_000) throw new Error('El CSV supera los 2 MB.');
    const series = parseMarketCSV(await file.text());
    if (epoch !== state.marketEpoch) return;
    const available = Object.keys(marketSymbols).filter(symbol => series.has(symbol));
    if (!available.length) throw new Error('Incluye cierres de ERIC, QCOM, NOK o VZ.');
    state.priceSeries = series;
    state.provider = 'CSV importado · ' + file.name;
    if (!series.has($('symbol').value)) $('symbol').value = available[0];
    renderMarket();
  } catch (error) {
    if (epoch === state.marketEpoch) $('market-status').textContent = error.message;
  } finally { event.target.value = ''; }
}
async function jsonFile(path, fallback) {
  try {
    const response = await fetch('data/' + path, { cache: 'no-cache' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } catch (error) {
    if (fallback !== undefined) return fallback;
    throw error;
  }
}
async function refresh() {
  const button = $('refresh');
  button.disabled = true;
  $('feed-status').textContent = 'Consultando artículos y noticias…';
  try {
    const [snapshot, live] = await Promise.all([
      jsonFile('feeds.json', { sources: state.snapshot }), runTasks(liveTasks(state.config, today), state.live)
    ]);
    state.snapshot = snapshot.sources;
    state.live = live;
    saveLocal(refreshKey, live);
    reportStatus();
    renderAll();
  } finally { button.disabled = false; }
}
async function start() {
  const [config, catalog, snapshot, funding] = await Promise.all([
    jsonFile('config.json'), jsonFile('catalogo.json'), jsonFile('feeds.json', { sources: {} }), jsonFile('market-baseline.json', {})
  ]);
  Object.assign(state, { config, catalog, snapshot: snapshot.sources, funding });
  $('topic').append(...config.topics.map(topic => option(topic.id, topic.name)));
  $('refresh').addEventListener('click', refresh);
  $('topic').addEventListener('change', renderAll);
  $('period').addEventListener('change', renderAll);
  $('search').addEventListener('input', () => { state.limit = 12; renderTrends(); renderEvidence(); });
  $('tabs').addEventListener('click', event => {
    const button = event.target.closest('button[data-kind]');
    if (!button) return;
    state.kind = button.dataset.kind;
    state.limit = 12;
    for (const tab of $('tabs').querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab === button));
    renderEvidence();
  });
  $('more').addEventListener('click', () => {
    const priorLimit = state.limit;
    state.limit += 12;
    renderEvidence();
    const next = $('evidence-list').children[priorLimit]?.querySelector('a');
    next?.focus();
  });
  $('export').addEventListener('click', exportEvidence);
  $('symbol').addEventListener('change', renderMarket);
  $('market-window').addEventListener('change', renderMarket);
  $('market-form').addEventListener('submit', connectMarket);
  $('market-file').addEventListener('change', importMarket);
  reportStatus();
  renderAll();
}
startGlobe(id => {
  const event = state.catalog?.milestones.find(item => item.id === id);
  if (!event) return;
  if (!state.events.includes(event)) $('topic').value = 'all';
  state.milestone = id;
  if (event.symbols.length && !event.symbols.includes($('symbol').value)) $('symbol').value = event.symbols[0];
  renderAll();
  $('hoja-ruta').scrollIntoView();
  [...$('gantt').querySelectorAll('button')].find(button => button.dataset.eventId === id)?.focus({ preventScroll: true });
});

start().catch(error => {
  $('feed-status').textContent = 'No pudimos cargar el catálogo. Sirve la carpeta public por HTTP y vuelve a intentarlo.';
  console.error(error);
});
