const SESSION = 'parking-system-in';
const field = (label, input) => `<label>${label}${input}</label>`;
const options = (items, selected) =>
  items.map(([value, label]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`).join('');
const buttons = (label) =>
  `<div class="actions"><button class="btn primary">${label}</button><button type="button" class="btn" data-act="close">Cancel</button></div>`;

function setSession(on) {
  try {
    sessionStorage.setItem(SESSION, on ? '1' : '');
  } catch {}
  $('login').hidden = on;
  $('app').hidden = !on;
  if (on) render();
}

function toast(text, undo) {
  $('toast').innerHTML = `${text}${undo ? '<button id="undo" type="button">Undo</button>' : ''}`;
  $('toast').hidden = false;
  if (undo)
    $('undo').onclick = () => {
      undo();
      $('toast').hidden = true;
    };
  clearTimeout(toast.timer);
  toast.timer = setTimeout(
    () => {
      $('toast').hidden = true;
    },
    undo ? 5000 : 2400,
  );
}

function popup(html, onSubmit) {
  $('dialog').innerHTML = html;
  if (!$('dialog').open) $('dialog').showModal();
  const form = $('dialog').querySelector('form');
  if (form)
    form.onsubmit = (e) => {
      e.preventDefault();
      onSubmit(Object.fromEntries(new FormData(form)));
    };
}

function checkIn(slotId) {
  if (!freeSlots().length) return toast('No free slots right now');
  popup(
    `<form class="stack"><h2>New entry</h2>
    ${field('Plate number', '<input name="plate" maxlength="12" placeholder="ABC 1234" autocapitalize="characters" required>')}
    <div class="two">
      ${field('Vehicle type', `<select name="type">${options(TYPES.map((t) => [t, t]))}</select>`)}
      ${field(
        'Slot',
        `<select name="slot">${options(
          freeSlots().map((s) => [s.id, s.name]),
          slotId,
        )}</select>`,
      )}
    </div>
    ${field('Driver name (optional)', '<input name="name" maxlength="40">')}
    ${field('Phone (optional)', '<input name="phone" maxlength="20" inputmode="tel">')}${buttons('Issue ticket')}</form>`,
    (data) => {
      const plate = data.plate.trim().toUpperCase();
      if (!plate) return toast('Please enter a plate number');
      if (activeTickets().some((t) => t.plate === plate)) return toast(`${plate} is already parked`);
      const slot = findSlot(data.slot);
      const ticket = {
        id: uid(),
        no: `PK-${String(db.serial++).padStart(4, '0')}`,
        plate,
        type: data.type,
        name: data.name.trim(),
        phone: data.phone.trim(),
        slot: slot.id,
        slotName: slot.name,
        in: new Date().toISOString(),
        out: null,
        fee: 0,
        method: '',
      };
      db.tickets.push(ticket);
      $('dialog').close();
      save();
      toast(`${ticket.no} issued for ${plate}`);
    },
  );
}

function checkOut(id) {
  const t = findTicket(id);
  const now = new Date().toISOString();
  popup(
    `<form class="stack"><h2>Check out ${esc(t.plate)}</h2>
    <dl class="summary-list"><dt>Ticket</dt><dd>${t.no}</dd><dt>Vehicle</dt><dd>${esc(t.type)}, slot ${esc(t.slotName)}</dd>
    <dt>Entered</dt><dd>${fmtTime(t.in)}</dd><dt>Stay</dt><dd>${formatDuration(minutesBetween(t.in, now))}</dd></dl>
    <div class="total"><span>Amount due</span><strong>${peso(feeFor(t, now))}</strong></div>
    ${field('Payment method', `<select name="method">${options(METHODS.map((m) => [m, m]))}</select>`)}${buttons('Confirm payment')}</form>`,
    (data) => {
      const out = new Date().toISOString();
      Object.assign(t, { out, fee: feeFor(t, out), method: data.method });
      save();
      showReceipt(t.id);
    },
  );
}

function showReceipt(id) {
  popup(
    `${receiptHtml(findTicket(id))}<div class="actions"><button class="btn primary" data-act="print" data-id="${id}">Print receipt</button><button class="btn" data-act="close">Close</button></div>`,
  );
}

function slotForm(id) {
  const s = findSlot(id);
  popup(
    `<form class="stack"><h2>Edit slot</h2>
    ${field('Name', `<input name="name" value="${esc(s.name)}" maxlength="12" required>`)}
    ${field('Zone', `<input name="zone" value="${esc(s.zone)}" maxlength="8" required>`)}
    ${field(
      'Status',
      `<select name="status">${options(
        [
          ['ok', 'In service'],
          ['maintenance', 'Under maintenance'],
        ],
        s.status,
      )}</select>`,
    )}${buttons('Save')}</form>`,
    (data) => {
      if (ticketIn(s.id) && data.status === 'maintenance') return toast('This slot has a vehicle in it');
      Object.assign(s, { name: data.name.trim(), zone: data.zone.trim().toUpperCase() });
      s.status = data.status;
      activeTickets()
        .filter((t) => t.slot === s.id)
        .forEach((t) => {
          t.slotName = s.name;
        });
      $('dialog').close();
      save();
      toast('Saved');
    },
  );
}

function addSlots() {
  popup(
    `<form class="stack"><h2>Add slots</h2><p>Slots are named automatically, for example A-09, A-10.</p>
    ${field('Zone', '<input name="zone" maxlength="8" placeholder="A" required>')}
    ${field('How many', '<input name="count" type="number" min="1" max="50" value="1" required>')}${buttons('Add')}</form>`,
    (data) => {
      const zone = data.zone.trim().toUpperCase();
      let next = Math.max(0, ...db.slots.filter((s) => s.zone === zone).map((s) => parseInt(s.name.split('-')[1], 10) || 0));
      for (let i = 0; i < Number(data.count); i++)
        db.slots.push({ id: uid(), zone, name: `${zone}-${String(++next).padStart(2, '0')}`, status: 'ok' });
      $('dialog').close();
      save();
      toast(`${data.count} slot(s) added`);
    },
  );
}

function removeSlot(id) {
  if (ticketIn(id)) return toast('This slot has a vehicle in it');
  const backup = JSON.stringify(db);
  db.slots = db.slots.filter((s) => s.id !== id);
  save();
  toast('Slot deleted', () => {
    db = JSON.parse(backup);
    save();
  });
}

function printReceipt(id) {
  $('printArea').innerHTML = receiptHtml(findTicket(id));
  print();
}

const actions = {
  checkin: () => checkIn(),
  slot: (id) => {
    const state = slotState(findSlot(id));
    if (state === 'free') checkIn(id);
    else if (state === 'occupied') checkOut(ticketIn(id).id);
    else toast('This slot is under maintenance');
  },
  checkout: checkOut,
  receipt: showReceipt,
  print: printReceipt,
  addSlots,
  editSlot: slotForm,
  removeSlot,
  close: () => $('dialog').close(),
  logout: () => {
    setSession(false);
    location.hash = '';
  },
  openMenu: () => {
    $('sidebar').classList.add('open');
    $('scrim').hidden = false;
  },
  closeMenu: () => {
    $('sidebar').classList.remove('open');
    $('scrim').hidden = true;
  },
};

document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-act]');
  if (target) actions[target.dataset.act]?.(target.dataset.id);
  if (e.target.closest('#nav a')) actions.closeMenu();
});

$('loginForm').onsubmit = (e) => {
  e.preventDefault();
  const ok = $('user').value === 'admin' && $('pass').value === 'admin123';
  $('loginError').hidden = ok;
  if (ok) setSession(true);
};

$('settingsForm').onsubmit = (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  db.settings = {
    name: data.name.trim(),
    address: data.address.trim(),
    grace: Number(data.grace),
    cap: Number(data.cap),
    rates: Object.fromEntries(TYPES.map((type) => [type, Number(data[`rate-${type}`])])),
  };
  save();
  toast('Settings saved');
};

$('recordSearch').oninput = $('recordDate').oninput = () => renderers.records();
window.onhashchange = () => {
  window.scrollTo(0, 0);
  render();
};
setInterval(() => {
  if (!$('app').hidden && ['dashboard', 'parked'].includes(currentPage())) render();
}, 30000);
setSession(sessionStorage.getItem(SESSION) === '1');