const ACCOUNTS = { admin: { password: 'admin123' }, cashier: { password: 'cashier123' } };
const ADMIN_ONLY = [
  'reports',
  'settings',
  'edit',
  'remove',
  'slots',
  'editSlot',
  'maintain',
  'dropSlot',
];
let role = '';
let timer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').className = 'show';
  clearTimeout(timer);
  timer = setTimeout(() => ($('toast').className = ''), 2500);
}
function commit(message) {
  save();
  render();
  toast(message);
}
const input = (name, label, value = '', extra = 'required') =>
  `<label>${label}<input name="${name}" value="${esc(value)}" maxlength="30" ${extra}></label>`;
const select = (name, label, options, value) =>
  `<label>${label}<select name="${name}">${options.map(([key, text]) => `<option value="${esc(key)}" ${key === value ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
const same = (list) => list.map((item) => [item, item]);
function openForm(title, body, onSave) {
  $('modal').innerHTML =
    `<form><h2>${title}</h2>${body}<p class="error"></p><button class="btn">Confirm</button> <button type="button" class="btn ghost" data-act="close">Close</button></form>`;
  $('modal').querySelector('form').onsubmit = (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    Object.keys(values).forEach((key) => (values[key] = values[key].trim()));
    const error = onSave(values);
    if (error) $('modal').querySelector('.error').textContent = error;
  };
  if (!$('modal').open) $('modal').showModal();
}
function vehicleForm(visit, slotId) {
  editing = visit;
  const free = data.slots.filter(
    (s) => (!s.maintenance && !occupant(s.id)) || s.id === visit?.slotId,
  );
  if (!free.length) return toast('No free slots available.');
  openForm(
    visit ? 'Edit vehicle' : 'Vehicle entry',
    input('plate', 'Plate number', visit?.plate) +
      input(
        'hours',
        'How many hours',
        visit?.hours || 2,
        `type="number" min="1" max="${data.maxHours}" required`,
      ) +
      '<p id="estimate" class="note"></p>' +
      select('type', 'Vehicle type', same(TYPES), visit?.type || 'Car') +
      input('driver', 'Driver name', visit?.driver) +
      input('contact', 'Contact number', visit?.contact, 'type="tel"') +
      select(
        'slotId',
        'Slot',
        free.map((s) => [s.id, s.name]),
        visit?.slotId || slotId,
      ),
    (values) => {
      values.plate = values.plate.toUpperCase();
      if (!values.plate || !values.driver) return 'Plate number and driver name are required.';
      if (parked().some((v) => v.plate === values.plate && v !== visit))
        return 'That vehicle is already parked.';
      values.rate =
        visit?.type === values.type && visit.rate ? visit.rate : data.rates[values.type];
      values.slot = data.slots.find((s) => s.id === values.slotId).name;
      if (visit) Object.assign(visit, values);
      else
        data.visits.push({
          ...values,
          id: uid(),
          ticket: 'T-' + String(data.ticket++).padStart(4, '0'),
          in: Date.now(),
          out: null,
          fee: 0,
        });
      $('modal').close();
      commit(visit ? 'Vehicle updated.' : 'Ticket issued.');
    },
  );
  showEstimate();
}
let editing;
function showEstimate() {
  const form = $('modal').querySelector('form');
  if (!form?.elements.hours) return;
  const { type, hours } = form.elements;
  const rate = editing?.type === type.value && editing.rate ? editing.rate : data.rates[type.value];
  $('estimate').textContent =
    `${peso(rate)} per hour. Amount to pay: ${peso(estimateFee(type.value, Number(hours.value), rate))}`;
}
$('modal').addEventListener('input', showEstimate);
function receipt(v) {
  $('modal').innerHTML =
    `<div class="receipt"><h2>N’s Parking Management</h2><p>Ticket ${v.ticket}</p><p>Plate ${esc(v.plate)} (${v.type})</p><p>Driver ${esc(v.driver)}</p><p>Slot ${esc(v.slot)}</p><p>Served by ${v.cashier || 'admin'}</p><p>Contact ${esc(v.contact)}</p><p>Booked: ${v.hours || 0} hrs</p><p>In: ${when(v.in)}</p><p>Out: ${when(v.out)}</p><p>Stay: ${stay(minutes(v))}</p><h3>Paid ${peso(v.fee)} via ${v.method}</h3></div>${btn('print', '', 'Print', '')} ${btn('close', '', 'Close')}`;
  if (!$('modal').open) $('modal').showModal();
}
function checkout(visit) {
  const out = Date.now();
  const fee = chargeFor({ ...visit, out });
  openForm(
    'Check out ' + esc(visit.plate),
    `<p>Stay: ${stay(minutes(visit))}</p><h3>Amount due: ${peso(fee)}</h3>` +
      select('method', 'Payment method', same(['Cash', 'GCash', 'Card'])),
    (values) => {
      Object.assign(visit, { out, fee, cashier: role, method: values.method });
      commit('Payment recorded.');
      receipt(visit);
    },
  );
}
function slotForm(slot) {
  const body = slot
    ? input('name', 'Slot name', slot.name) + input('zone', 'Zone', slot.zone)
    : input('zone', 'Zone', 'C') +
      input('count', 'How many slots', 5, 'type="number" min="1" max="50" required');
  openForm(slot ? 'Edit slot' : 'Add slots', body, (values) => {
    const zone = values.zone.toUpperCase();
    const taken = (name) =>
      data.slots.some((s) => s !== slot && s.name.toUpperCase() === name.toUpperCase());
    if (!zone) return 'Zone is required.';
    if (slot) {
      if (!values.name || taken(values.name)) return 'Enter a unique slot name.';
      Object.assign(slot, { name: values.name, zone });
      const visit = occupant(slot.id);
      if (visit) visit.slot = slot.name;
    } else {
      for (let added = 0, n = 1; added < Number(values.count); n++) {
        if (taken(zone + n)) continue;
        data.slots.push({ id: uid(), name: zone + n, zone, maintenance: false });
        added++;
      }
    }
    $('modal').close();
    commit('Slots saved.');
  });
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const { view: next, act, id } = button.dataset;
  if (role === 'cashier' && (ADMIN_ONLY.includes(next) || ADMIN_ONLY.includes(act))) return;
  if (next) {
    view = next;
    render();
  }
  if (!act) return;
  const visit = data.visits.find((v) => v.id === id);
  const slot = data.slots.find((s) => s.id === id);
  if (act === 'close') $('modal').close();
  if (act === 'print') print();
  if (act === 'logout') {
    $('app').hidden = true;
    $('login').hidden = false;
    $('login').reset();
  }
  if (act === 'enter') vehicleForm(null, id);
  if (act === 'edit') vehicleForm(visit);
  if (act === 'checkout') checkout(visit || occupant(id));
  if (act === 'receipt') receipt(visit);
  if (act === 'remove' && confirm('Remove this entry permanently?')) {
    data.visits = data.visits.filter((v) => v !== visit);
    commit('Entry removed.');
  }
  if (act === 'slots') slotForm();
  if (act === 'editSlot') slotForm(slot);
  if (act === 'maintain') {
    if (occupant(id)) return toast('Check out the vehicle first.');
    slot.maintenance = !slot.maintenance;
    commit('Slot updated.');
  }
  if (act === 'dropSlot') {
    if (occupant(id)) return toast('Check out the vehicle first.');
    if (confirm(`Delete slot ${slot.name}?`)) {
      data.slots = data.slots.filter((s) => s !== slot);
      commit('Slot deleted.');
    }
  }
});
document.addEventListener('input', (event) => {
  if (!['text', 'date'].includes(event.target.id)) return;
  search[event.target.id] = event.target.value;
  $('rows').innerHTML = recordRows();
});
document.addEventListener('submit', (event) => {
  if (event.target.id === 'login') {
    event.preventDefault();
    const { user, pass } = event.target.elements;
    const account = ACCOUNTS[user.value];
    if (!account || account.password !== pass.value) return toast('Wrong username or password.');
    role = user.value;
    view = 'map';
    $('app').dataset.role = role;
    $('login').hidden = true;
    $('app').hidden = false;
    render();
  }
  if (event.target.id === 'rules') {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    TYPES.forEach((type) => (data.rates[type] = Number(values[type])));
    data.dailyMax = Number(values.dailyMax);
    data.maxHours = Math.max(1, Number(values.maxHours));
    commit('Fee rules saved.');
  }
});
setInterval(() => {
  if (!$('app').hidden && view === 'parked' && !$('modal').open) render();
}, 60000);
let animation;
function playEntrance() {
  clearTimeout(animation);
  $('view').classList.remove('enter');
  void $('view').offsetWidth;
  $('view').classList.add('enter');
  countUp();
  animation = setTimeout(() => $('view').classList.remove('enter'), 900);
}
document.addEventListener('click', (event) => {
  if (event.target.closest('[data-view]')) playEntrance();
});
$('login').addEventListener('submit', () => {
  if (!$('app').hidden) playEntrance();
});
document.addEventListener('pointermove', (event) => {
  const card = event.target.closest('.panel, .bays, .signin, aside');
  if (!card) return;
  const box = card.getBoundingClientRect();
  card.style.setProperty('--x', `${event.clientX - box.left}px`);
  card.style.setProperty('--y', `${event.clientY - box.top}px`);
});
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function countUp() {
  if (calm.matches) return;
  document.querySelectorAll('.stats strong').forEach((element) => {
    const text = element.textContent;
    const parts = text.match(/^(₱?)([\d,]+(?:\.\d+)?)$/);
    if (!parts) return;
    const target = Number(parts[2].replaceAll(',', ''));
    const decimals = text.includes('.') ? 2 : 0;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / 900);
      const value = target * (1 - (1 - progress) ** 3);
      element.textContent =
        progress < 1
          ? parts[1] +
            value.toLocaleString('en-PH', {
              minimumFractionDigits: decimals,
              maximumFractionDigits: decimals,
            })
          : text;
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
document.addEventListener('pointerdown', (event) => {
  const button = event.target.closest('button');
  if (!button || calm.matches) return;
  const box = button.getBoundingClientRect();
  const ripple = document.createElement('i');
  ripple.className = 'ripple';
  ripple.style.left = `${event.clientX - box.left}px`;
  ripple.style.top = `${event.clientY - box.top}px`;
  button.append(ripple);
  setTimeout(() => ripple.remove(), 600);
});