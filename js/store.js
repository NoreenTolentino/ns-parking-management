const KEY = 'nsParking';
const TYPES = ['Motorcycle', 'Car', 'Van'];
const defaults = () => ({
  slots: ['A', 'B'].flatMap((zone) =>
    [1, 2, 3, 4, 5, 6].map((n) => ({ id: zone + n, name: zone + n, zone, maintenance: false })),
  ),
  visits: [],
  rates: { Motorcycle: 20, Car: 40, Van: 60 },
  dailyMax: 300,
  ticket: 1,
});
const isValid = (d) => d && Array.isArray(d.slots) && Array.isArray(d.visits) && d.rates;
let data;
try {
  data = JSON.parse(localStorage.getItem(KEY));
} catch (error) {
  data = null;
}
if (!isValid(data)) data = defaults();
data.maxHours = data.maxHours || 24;
const estimateFee = (type, hours, rate) =>
  computeFee({ type, rate, in: 1, out: 1 + hours * 3600000 });
const chargeFor = (visit) => {
  return Math.max(estimateFee(visit.type, Number(visit.hours || 0), visit.rate), computeFee(visit));
};
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (error) {
    alert('Unable to save data in this browser.');
  }
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const parked = () => data.visits.filter((v) => !v.out);
const completed = () => data.visits.filter((v) => v.out);
const occupant = (slotId) => parked().find((v) => v.slotId === slotId);
const minutes = (visit) => Math.max(0, Math.floor(((visit.out || Date.now()) - visit.in) / 60000));
function computeFee(visit) {
  const total = minutes(visit);
  const days = Math.floor(total / 1440);
  const rest = Math.ceil((total % 1440) / 60) * (visit.rate || data.rates[visit.type]);
  return days * data.dailyMax + Math.min(rest, data.dailyMax);
}