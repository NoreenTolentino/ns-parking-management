const PAGES = {
  dashboard: ['Dashboard', 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z'],
  parked: ['Parked now', 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v5l3 2'],
  slots: ['Slots', 'M4 4h16v16H4zM10 17V8h3a2.5 2.5 0 0 1 0 5h-3'],
  records: ['Records', 'M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6'],
  reports: ['Reports', 'M3 3v18h18M7 14l4-4 4 4 5-5'],
  settings: ['Settings', 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4'],
};
const ICONS = {
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
  trash: 'M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6',
  print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M6 14h12v7H6z',
};
const EMPTY = (text) => `<p class="empty">${text}</p>`;

const icon = (path) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const iconButton = (act, id, glyph, label) =>
  `<button class="icon-btn" data-act="${act}" data-id="${id}" aria-label="${label}">${icon(ICONS[glyph])}</button>`;
const stat = (label, value, note = '') => `<div class="stat"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`;
const table = (head, rows) =>
  `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map((cell, i) => `<td data-label="${head[i]}">${cell}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
const currentPage = () => (PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard');
const revenueOn = (day) =>
  doneTickets()
    .filter((t) => dayOf(t.out) === day)
    .reduce((total, t) => total + t.fee, 0);

const renderers = {
  dashboard() {
    const total = db.slots.length;
    const occupied = db.slots.filter((s) => slotState(s) === 'occupied').length;
    const entriesToday = db.tickets.filter((t) => dayOf(t.in) === dayOf(new Date())).length;
    $('stats').innerHTML =
      stat('Available', freeSlots().length, `of ${total} slots`) +
      stat('Occupied', occupied, total ? `${Math.round((occupied / total) * 100)}% full` : '') +
      stat('Revenue today', peso(revenueOn(dayOf(new Date()))), 'from completed exits') +
      stat('Entries today', entriesToday, 'vehicles');

    const zones = [...new Set(db.slots.map((s) => s.zone))];
    $('map').innerHTML =
      zones
        .map(
          (zone) =>
            `<div class="zone"><h3>Zone ${esc(zone)}</h3><div class="slots">${db.slots
              .filter((s) => s.zone === zone)
              .map(tile)
              .join('')}</div></div>`,
        )
        .join('') || EMPTY('No slots yet. Add some on the Slots page.');
  },

  parked() {
    const rows = activeTickets()
      .sort((a, b) => a.in.localeCompare(b.in))
      .map((t) => [
        `<b>${esc(t.plate)}</b>`,
        esc(t.type),
        esc(t.slotName),
        fmtTime(t.in),
        formatDuration(minutesBetween(t.in, new Date())),
        peso(feeFor(t, new Date())),
        `<button class="btn small primary" data-act="checkout" data-id="${t.id}">Check out</button>`,
      ]);
    $('parkedTable').innerHTML = rows.length
      ? table(['Plate', 'Type', 'Slot', 'Entered', 'Stay', 'Fee so far', ''], rows)
      : EMPTY('No vehicles are parked right now.');
  },

  slots() {
    const rows = db.slots.map((s) => [
      `<b>${esc(s.name)}</b>`,
      esc(s.zone),
      `<span class="badge ${slotState(s)}">${{ free: 'Free', occupied: 'Occupied', maintenance: 'Maintenance' }[slotState(s)]}</span>`,
      `<span class="row-actions">${iconButton('editSlot', s.id, 'edit', 'Edit slot')}${iconButton('removeSlot', s.id, 'trash', 'Delete slot')}</span>`,
    ]);
    $('slotsTable').innerHTML = rows.length ? table(['Slot', 'Zone', 'Status', ''], rows) : EMPTY('No slots yet. Select Add slots.');
  },

  records() {
    const query = $('recordSearch').value.trim().toLowerCase();
    const day = $('recordDate').value;
    const rows = doneTickets()
      .filter((t) => `${t.no} ${t.plate} ${t.name}`.toLowerCase().includes(query) && (!day || dayOf(t.out) === day))
      .sort((a, b) => b.out.localeCompare(a.out))
      .map((t) => [
        t.no,
        `<b>${esc(t.plate)}</b>`,
        esc(t.type),
        esc(t.slotName),
        fmtTime(t.in),
        fmtTime(t.out),
        formatDuration(minutesBetween(t.in, t.out)),
        peso(t.fee),
        iconButton('receipt', t.id, 'print', 'Receipt'),
      ]);
    $('recordsTable').innerHTML = rows.length
      ? table(['Ticket', 'Plate', 'Type', 'Slot', 'In', 'Out', 'Stay', 'Fee', ''], rows)
      : EMPTY('No completed visits match.');
  },

  reports() {
    const done = doneTickets();
    const month = dayOf(new Date()).slice(0, 7);
    const average = done.length ? Math.round(done.reduce((n, t) => n + minutesBetween(t.in, t.out), 0) / done.length) : 0;
    $('reportStats').innerHTML =
      stat('Revenue today', peso(revenueOn(dayOf(new Date())))) +
      stat('Revenue this month', peso(done.filter((t) => dayOf(t.out).startsWith(month)).reduce((n, t) => n + t.fee, 0))) +
      stat('Vehicles served', done.length) +
      stat('Average stay', done.length ? formatDuration(average) : '-');

    const days = Array.from({ length: 7 }, (_, i) => dayOf(new Date(Date.now() - (6 - i) * 864e5)));
    const most = Math.max(1, ...days.map(revenueOn));
    $('revenueBars').innerHTML = days
      .map(
        (day) =>
          `<div><small>${revenueOn(day) ? peso(revenueOn(day)) : ''}</small><i style="height:${(revenueOn(day) / most) * 100}%"></i><span>${new Date(day + 'T00:00').toLocaleDateString('en', { weekday: 'short' })}</span></div>`,
      )
      .join('');

    $('byType').innerHTML = TYPES.map((type) => {
      const list = done.filter((t) => t.type === type);
      return `<div class="type-row"><span>${type}</span><b>${peso(list.reduce((n, t) => n + t.fee, 0))}</b><small>${list.length} ${list.length === 1 ? 'visit' : 'visits'}</small></div>`;
    }).join('');
  },

  settings() {
    const form = $('settingsForm');
    const { name, address, grace, cap, rates } = db.settings;
    Object.entries({ name, address, grace, cap }).forEach(([key, value]) => {
      form.elements[key].value = value;
    });
    $('rateFields').innerHTML = TYPES.map(
      (type) => `<label>${type} per hour (PHP)<input name="rate-${type}" type="number" min="0" step="1" value="${rates[type]}" required></label>`,
    ).join('');
  },
};

function tile(slot) {
  const state = slotState(slot);
  const ticket = ticketIn(slot.id);
  const note = { free: 'Free', maintenance: 'Maintenance', occupied: ticket ? esc(ticket.plate) : '' }[state];
  const stay = ticket ? `<small>${formatDuration(minutesBetween(ticket.in, new Date()))}</small>` : '';
  return `<button class="slot ${state}" data-act="slot" data-id="${slot.id}"><b>${esc(slot.name)}</b><span>${note}</span>${stay}</button>`;
}

function receiptHtml(t) {
  return `<div class="receipt"><h2>${esc(db.settings.name)}</h2><p>${esc(db.settings.address)}</p>
    <dl><dt>Ticket</dt><dd>${t.no}</dd><dt>Plate</dt><dd>${esc(t.plate)}</dd><dt>Vehicle</dt><dd>${esc(t.type)}</dd><dt>Slot</dt><dd>${esc(t.slotName)}</dd>
    <dt>Entered</dt><dd>${fmtTime(t.in)}</dd><dt>Exited</dt><dd>${fmtTime(t.out)}</dd><dt>Stay</dt><dd>${formatDuration(minutesBetween(t.in, t.out))}</dd>
    <dt>Payment</dt><dd>${esc(t.method)}</dd></dl><div class="total"><span>Total</span><strong>${peso(t.fee)}</strong></div><p>Thank you. Drive safely.</p></div>`;
}

function showPage() {
  const page = currentPage();
  $('pageTitle').textContent = PAGES[page][0];
  $('brandName').textContent = db.settings.name;
  $('nav').innerHTML = Object.entries(PAGES)
    .map(([key, [label, path]]) => `<a class="nav-link ${key === page ? 'on' : ''}" href="#${key}">${icon(path)}${label}</a>`)
    .join('');
  document.querySelectorAll('.page').forEach((el) => {
    el.hidden = el.dataset.page !== page;
  });
  renderers[page]();
}

function render() {
  showPage();
}