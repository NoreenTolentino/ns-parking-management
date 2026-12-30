const KEY = 'parking-system';
const TYPES = ['Car', 'SUV', 'Motorcycle', 'Van'];
const METHODS = ['Cash', 'GCash', 'Card'];
const DEFAULT_SETTINGS = { name: 'City Center Parking', address: '', grace: 15, cap: 500, rates: { Car: 50, SUV: 70, Motorcycle: 20, Van: 90 } };

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const uid = () => Math.random().toString(36).slice(2, 9);
const dayOf = (date) => new Date(date).toLocaleDateString('en-CA');
const fmtTime = (iso) => new Date(iso).toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const minutesBetween = (from, to) => Math.max(1, Math.ceil((new Date(to) - new Date(from)) / 60000));

const wholePeso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
const exactPeso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const peso = (n) => (Number.isInteger(Math.round(n * 100) / 100) ? wholePeso : exactPeso).format(n);

function formatDuration(minutes) {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  return [days && `${days} d`, hours && `${hours} h`, (mins || (!days && !hours)) && `${mins} min`].filter(Boolean).join(' ');
}

function defaultSlots() {
  const make = (zone, count) =>
    Array.from({ length: count }, (_, i) => ({ id: uid(), zone, name: `${zone}-${String(i + 1).padStart(2, '0')}`, status: 'ok' }));
  return [...make('A', 8), ...make('B', 4)];
}

const freshData = () => ({ slots: defaultSlots(), tickets: [], settings: DEFAULT_SETTINGS, serial: 1 });

let db = freshData();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && Array.isArray(saved.slots) && Array.isArray(saved.tickets)) {
    db = { ...db, ...saved, settings: { ...DEFAULT_SETTINGS, ...saved.settings, rates: { ...DEFAULT_SETTINGS.rates, ...saved.settings?.rates } } };
  }
} catch {}

const activeTickets = () => db.tickets.filter((t) => !t.out);
const doneTickets = () => db.tickets.filter((t) => t.out);
const ticketIn = (slotId) => activeTickets().find((t) => t.slot === slotId);
const findSlot = (id) => db.slots.find((s) => s.id === id);
const findTicket = (id) => db.tickets.find((t) => t.id === id);
const slotState = (slot) => (slot.status === 'maintenance' ? 'maintenance' : ticketIn(slot.id) ? 'occupied' : 'free');
const freeSlots = () => db.slots.filter((s) => slotState(s) === 'free');

function feeFor(ticket, to) {
  const { grace, cap, rates } = db.settings;
  const minutes = minutesBetween(ticket.in, to);
  if (minutes <= grace) return 0;
  const days = Math.floor(minutes / 1440);
  const rest = Math.ceil((minutes % 1440) / 60) * rates[ticket.type];
  return days * cap + Math.min(cap, rest);
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
  render();
}