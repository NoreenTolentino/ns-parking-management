const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const peso = (n) => '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });
const when = (t) =>
  new Date(t).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
const stay = (m) => `${Math.floor(m / 60)}h ${Math.round(m % 60)}m`;
const dayKey = (t) => new Date(t).toLocaleDateString('en-CA');
const sum = (list) => list.reduce((total, v) => total + v.fee, 0);
const btn = (act, id, label, style = 'ghost') =>
  `<button class="btn ${style}" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
const table = (heads, rows) =>
  rows.length
    ? `<div class="scroll"><table><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`
    : '<p class="panel">No entries yet.</p>';
const stat = (label, value, note = '') =>
  `<div class="panel"><p>${label}</p><strong>${value}</strong><p>${note}</p></div>`;
const zones = () => [...new Set(data.slots.map((s) => s.zone))].sort();
let view = 'map';
const search = { text: '', date: '' };
function recordRows() {
  const q = search.text.toLowerCase();
  const list = completed().filter(
    (v) =>
      `${v.plate} ${v.ticket} ${v.driver}`.toLowerCase().includes(q) &&
      (!search.date || dayKey(v.out) === search.date),
  );
  return table(
    ['Ticket', 'Plate', 'Driver', 'Checked out', 'Paid', 'Method', ''],
    list
      .reverse()
      .map((v) => [
        v.ticket,
        esc(v.plate),
        esc(v.driver),
        when(v.out),
        peso(v.fee),
        v.method,
        btn('receipt', v.id, 'Receipt') + btn('remove', v.id, 'Delete'),
      ]),
  );
}
const views = {
  map() {
    const used = parked().length;
    const down = data.slots.filter((s) => s.maintenance).length;
    const free = data.slots.length - used - down;
    const today = dayKey(Date.now());
    const revenue = sum(completed().filter((v) => dayKey(v.out) === today));
    const entries = data.visits.filter((v) => dayKey(v.in) === today).length;
    const full = data.slots.length ? Math.round((used / data.slots.length) * 100) : 0;
    const bay = (s) => {
      const v = occupant(s.id);
      const state = v ? 'busy' : s.maintenance ? 'down' : 'free';
      return `<button class="bay ${state}" data-act="${v ? 'checkout' : 'enter'}" data-id="${s.id}" ${state === 'down' ? 'disabled' : ''}><b>${esc(s.name)}</b><span>${v ? `${esc(v.plate)}<br>${v.hours || 0} hrs · ${peso(estimateFee(v.type, Number(v.hours || 0), v.rate))}` : state === 'down' ? 'Maintenance' : 'Free'}</span></button>`;
    };
    return `<header><h1>Dashboard</h1>${btn('enter', '', '+ New entry', '')}</header>
      <div class="stats">
        ${stat('Available', free, `of ${data.slots.length} slots`)}
        ${stat('Occupied', used, `${full}% full`)}
        ${stat('Revenue today', peso(revenue), 'from completed exits')}
        ${stat('Entries today', entries, 'vehicles')}
      </div>
      <div class="panel meter"><div class="ring" style="--full: ${full}"><b>${full}%</b></div><div><h3>Occupancy</h3><p>${used} of ${data.slots.length} slots in use right now</p></div></div>
      <h3>Parking rates</h3>
      <div class="stats">${TYPES.map((type) => stat(type, peso(data.rates[type]), 'per hour')).join('')}</div>
      <p class="note">The booked hours are charged even if you leave early. Maximum of ${peso(data.dailyMax)} per 24 hours. Maximum parking time is ${data.maxHours} hours.</p>
      <div class="legend"><h3>Parking map</h3><span class="free">Free</span><span class="busy">Occupied</span><span class="down">Maintenance</span></div>
      ${zones()
        .map(
          (zone) =>
            `<h4>Zone ${esc(zone)}</h4><div class="bays">${data.slots
              .filter((s) => s.zone === zone)
              .map(bay)
              .join('')}</div>`,
        )
        .join('')}`;
  },
  parked() {
    return (
      '<h1>Parked now</h1>' +
      table(
        ['Ticket', 'Plate', 'Type', 'Slot', 'Stay', 'Amount to pay', ''],
        parked().map((v) => [
          v.ticket,
          esc(v.plate) + `<br><small>${esc(v.driver)} · ${esc(v.contact)}</small>`,
          v.type,
          esc(v.slot),
          stay(minutes(v)) +
            (minutes(v) > data.maxHours * 60 ? ' <b class="error">Over limit</b>' : ''),
          peso(chargeFor(v)),
          btn('checkout', v.id, 'Check out', '') +
            btn('edit', v.id, 'Edit') +
            btn('remove', v.id, 'Cancel'),
        ]),
      )
    );
  },
  records() {
    return `<h1>Records</h1><div class="filters"><input id="text" type="search" placeholder="Plate, ticket, or name" value="${esc(search.text)}"><input id="date" type="date" value="${search.date}"></div><div id="rows">${recordRows()}</div>`;
  },
  reports() {
    const done = completed();
    const today = dayKey(Date.now());
    const week = [6, 5, 4, 3, 2, 1, 0]
      .map((n) => dayKey(Date.now() - n * 864e5))
      .map((day) => [day, sum(done.filter((v) => dayKey(v.out) === day))]);
    const top = Math.max(1, ...week.map((w) => w[1]));
    const average = done.length ? done.reduce((t, v) => t + minutes(v), 0) / done.length : 0;
    return `<h1>Reports</h1><div class="stats">${stat('Revenue today', peso(sum(done.filter((v) => dayKey(v.out) === today))))}${stat('This month', peso(sum(done.filter((v) => dayKey(v.out).startsWith(today.slice(0, 7))))))}${stat('Average stay', stay(average))}</div><h3>Last 7 days</h3><div class="panel">${week.map(([day, total]) => `<div class="bar"><span>${day.slice(5)}</span><i style="height: ${(total / top) * 130 + 4}px"></i>${peso(total)}</div>`).join('')}</div><h3>By vehicle type</h3>${table(
      ['Type', 'Visits', 'Revenue'],
      TYPES.map((type) => {
        const list = done.filter((v) => v.type === type);
        return [type, list.length, peso(sum(list))];
      }),
    )}`;
  },
  settings() {
    const field = (name, label, value) =>
      `<label>${label}<input name="${name}" type="number" min="0" value="${value}" required></label>`;
    return `<h1>Settings</h1><form id="rules" class="panel"><h3>Fee rules</h3>${TYPES.map((t) => field(t, t + ' rate per hour', data.rates[t])).join('')}${field('dailyMax', 'Daily maximum fee', data.dailyMax)}${field('maxHours', 'Maximum parking hours', data.maxHours)}<button class="btn">Save rules</button></form><h3>Slots</h3>${btn('slots', '', 'Add slots', '')}${table(
      ['Slot', 'Zone', 'Status', ''],
      data.slots.map((s) => [
        esc(s.name),
        esc(s.zone),
        occupant(s.id) ? 'Occupied' : s.maintenance ? 'Maintenance' : 'Free',
        btn('editSlot', s.id, 'Edit') +
          btn('maintain', s.id, s.maintenance ? 'Reopen' : 'Maintenance') +
          btn('dropSlot', s.id, 'Delete'),
      ]),
    )}`;
  },
};
function render() {
  $('view').innerHTML = views[view]();
  document
    .querySelectorAll('[data-view]')
    .forEach((b) => b.classList.toggle('on', b.dataset.view === view));
}