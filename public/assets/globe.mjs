import { createGlobe } from './globe-canvas.mjs';
import { formatNumber } from './charts.mjs';
import { https } from './analytics.mjs';

const $ = id => document.getElementById(id);
const defaultSite = 'lima';
const countLabels = { paper: 'Publicaciones', patent: 'Patentes', news: 'Noticias' };
const date = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
let active = defaultSite;
let markers = [];

function element(tag, text, className) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  if (className) item.className = className;
  return item;
}

function xml(tag, attrs) {
  const item = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) item.setAttribute(name, value);
  return item;
}

async function json(path) {
  const reply = await fetch('data/' + path);
  if (!reply.ok) throw new Error(path);
  return reply.json();
}

export function updateGlobeActivity(counts, bins) {
  const rows = [];
  const peak = Math.max(1, ...Object.values(counts));
  for (const [key, label] of Object.entries(countLabels)) {
    const row = element('div');
    const labelNode = element('dt', label);
    labelNode.prepend(element('span', undefined, 'globe-count-dot globe-' + key));
    const bar = element('span', undefined, 'globe-count-bar globe-' + key);
    bar.style.setProperty('--share', counts[key] / peak * 100 + '%');
    bar.setAttribute('aria-hidden', 'true');
    row.append(labelNode, element('dd', formatNumber(counts[key])), bar);
    rows.push(row);
  }
  $('globe-counts').replaceChildren(...rows);

  const values = bins.slice(-8).map(row => row.paper + row.patent + row.news);
  if (values.length < 2) return;
  const width = 212, height = 51;
  const max = Math.max(1, ...values);
  const line = values.map((value, index) =>
    [3 + (width - 6) * index / (values.length - 1), height - 3 - value / max * (height - 9)]
  );
  const points = line.map(([x, y]) => x + ',' + y).join(' ');
  const svg = xml('svg', {
    viewBox: '0 0 ' + width + ' ' + height, role: 'img',
    'aria-label': 'Registros en los últimos ocho meses del filtro: ' + values.join(', ')
  });
  for (const y of [12, 30, 49]) {
    svg.append(xml('line', { x1: 0, x2: width, y1: y, y2: y, class: 'globe-spark-grid' }));
  }
  svg.append(
    xml('polygon', { points: '3,' + height + ' ' + points + ' ' + (width - 3) + ',' + height, class: 'globe-spark-fill' }),
    xml('polyline', { points, class: 'globe-spark-stroke' }),
    xml('circle', { cx: line.at(-1)[0], cy: line.at(-1)[1], r: 2.6, class: 'globe-spark-point' })
  );
  $('globe-activity').replaceChildren(svg);
}

export function startGlobe(onMilestone) {
  const siteSelect = $('globe-site');
  const spinButton = $('globe-spin');
  const status = $('globe-status');
  let sites = [];

  const view = createGlobe($('globe-canvas'), {
    onFrame({ point, zoom }) {
      $('globe-out').disabled = zoom <= view.zoomBounds[0];
      $('globe-in').disabled = zoom >= view.zoomBounds[1];
      const focusInside = markers.some(({ button }) => button === document.activeElement);
      for (const { site, button } of markers) {
        const position = point(site.coordinates);
        button.hidden = position == null;
        if (!position) continue;
        button.style.transform = 'translate(' + position.x + 'px,' + position.y + 'px)';
        button.dataset.side = position.side;
      }
      if (focusInside && document.activeElement === document.body) $('globe-canvas').focus({ preventScroll: true });
    },
    onSpinChange(value) { spinButton.setAttribute('aria-pressed', String(value)); }
  });

  function showSite(id, focus = true) {
    const site = sites.find(item => item.id === id);
    if (!site) return;
    active = id;
    siteSelect.value = id;
    for (const { site: entry, button } of markers) button.setAttribute('aria-pressed', String(entry.id === id));
    if (focus) view?.centre(site.coordinates);

    const city = element('h3', site.city);
    const country = element('p', site.country, 'globe-country');
    const category = element('p', site.category + (site.date ? ' · ' + date.format(new Date(site.date)) : ''), 'globe-category');
    const event = element('p', site.headline, 'globe-event-title');
    const summary = element('p', site.summary, 'globe-summary');
    const links = element('div', undefined, 'globe-site-links');
    const url = https(site.url);
    if (url) {
      links.append(Object.assign(element('a', site.source + ' ↗'), { href: url, target: '_blank', rel: 'noopener noreferrer' }));
    }
    if (site.action === 'territory' || site.milestone) {
      const action = Object.assign(element('button', site.action === 'territory' ? 'Abrir atlas del Perú ↗' : 'Ver en la hoja de ruta ↓', 'globe-site-action'),
        { type: 'button' });
      action.addEventListener('click', () => {
        if (site.action === 'territory') document.querySelector('[data-open-territory="observatory"]').click();
        else onMilestone(site.milestone);
      });
      if (site.action === 'territory') action.setAttribute('aria-haspopup', 'dialog');
      links.append(action);
    }
    $('globe-detail').replaceChildren(city, country, category, event, summary, links);
  }

  siteSelect.addEventListener('change', () => showSite(siteSelect.value));
  spinButton.addEventListener('click', () => view?.spin(spinButton.getAttribute('aria-pressed') !== 'true'));
  $('globe-out').addEventListener('click', () => view?.zoom(1 / 1.18));
  $('globe-in').addEventListener('click', () => view?.zoom(1.18));
  $('globe-reset').addEventListener('click', () => {
    showSite(defaultSite, false);
    view?.reset();
  });

  Promise.allSettled([json('mundo-natural-earth.json'), json('globo-hitos.json')]).then(([map, places]) => {
    const messages = [];
    if (!view) {
      messages.push('El renderizado del globo no está disponible. Puedes consultar los lugares desde el selector.');
      $('globe-controls').hidden = true;
    } else if (map.status === 'fulfilled') view.setGeography(map.value);
    else messages.push('No se pudo cargar la cartografía. Los controles siguen funcionando.');

    if (places.status === 'fulfilled') {
      sites = places.value;
      siteSelect.replaceChildren(...sites.map(({ id, city, country }) =>
        Object.assign(element('option', city + ' · ' + country), { value: id })));
      siteSelect.disabled = false;
      if (view) {
        markers = sites.map(site => {
          const button = Object.assign(element('button', undefined, 'globe-pin'), { type: 'button', hidden: true });
          button.setAttribute('aria-label', site.city + ' · ' + site.country);
          button.append(element('span', site.city, 'globe-pin-label'));
          button.addEventListener('click', () => showSite(site.id));
          return { site, button };
        });
        $('globe-markers').replaceChildren(...markers.map(item => item.button));
      }
      showSite(active, false);
      view?.refresh();
    } else $('globe-detail').replaceChildren(element('p', 'No se pudieron cargar las fichas geográficas.', 'status'));
    status.textContent = messages.join(' ');
    status.hidden = !messages.length;
  });
}
