const incidents = [3, 4, 5, 6, 8];
const shares = [15, 20, 30, 40];
const npv = [
  [-59086, -43955, -13693, 16569],
  [-43955, -23781, 16569, 56918],
  [-28824, -3606, 46830, 97267],
  [-13693, 16569, 77092, 137616],
  [16569, 56918, 137616, 218314]
];
const presets = [
  { label: 'Pesimista', row: 0, column: 0, visits: 14, saving: 17614, flow: 5992, irr: -47.5 },
  { label: 'Base', row: 2, column: 2, visits: 45, saving: 58713, flow: 47091, irr: 40.3 },
  { label: 'Favorable', row: 4, column: 3, visits: 96, saving: 125254, flow: 113633, irr: 141.7 },
];
const integer = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('es', { maximumFractionDigits: 1 });
const matrix = document.getElementById('pilot-matrix');
const result = document.getElementById('pilot-result');
const scenarios = document.getElementById('pilot-presets');

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

const currency = value => (value < 0 ? '−' : '') + 'S/ ' + integer.format(Math.abs(value));
const key = (row, column) => row + ':' + column;

function choose(row, column) {
  const selected = presets.find(item => item.row === row && item.column === column);
  for (const control of [...matrix.querySelectorAll('button'), ...scenarios.querySelectorAll('button')]) {
    control.setAttribute('aria-pressed', String(control.value === key(row, column)));
  }
  const outcome = npv[row][column];
  const heading = element('h3', (selected?.label ?? 'Sensibilidad') + ' · ' + incidents[row] + ' incidencias · ' + shares[column] + ' % evitable');
  const values = [
    ['VAN a 3 años', currency(outcome), outcome >= 0 ? 'VAN positivo en este escenario.' : 'VAN negativo en este escenario.'],
    ['Visitas evitadas al año', integer.format(selected?.visits ?? Math.round(30 * incidents[row] * shares[column] / 100)),
      'Estimación para 30 nodos.'],
  ];
  if (selected) values.push(
    ['TIR a 3 años', percent.format(selected.irr) + ' %', 'Tasa interna de retorno estimada.'],
    ['Flujo neto anual', currency(selected.flow), 'Ahorro estimado de ' + currency(selected.saving) + ' antes del costo operativo.']
  );
  result.replaceChildren(heading, ...values.map(([label, value, note]) => {
    const item = element('article');
    item.append(element('h4', label), element('strong', value), element('p', note));
    return item;
  }));
}

const table = element('table');
const header = table.createTHead().insertRow();
for (const text of ['Incidencias por nodo / año', ...shares.map(value => value + ' %')]) {
  const th = element('th', text);
  th.scope = 'col';
  header.append(th);
}
const body = table.createTBody();
for (const [row, count] of incidents.entries()) {
  const tr = body.insertRow();
  const th = element('th', count);
  th.scope = 'row';
  tr.append(th);
  for (const [column, share] of shares.entries()) {
    const value = npv[row][column];
    const button = Object.assign(element('button', integer.format(value)), { type: 'button', value: key(row, column) });
    button.dataset.outcome = value < 0 ? 'negative' : 'positive';
    button.setAttribute('aria-label', count + ' incidencias por nodo, ' + share + ' % evitable, VAN ' + currency(value));
    button.addEventListener('click', () => choose(row, column));
    tr.insertCell().append(button);
  }
}
matrix.append(table);
for (const { label, row, column } of presets) {
  const button = Object.assign(element('button', label), { type: 'button', value: key(row, column) });
  button.addEventListener('click', () => choose(row, column));
  scenarios.append(button);
}
choose(2, 2);
