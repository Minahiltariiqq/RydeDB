'use strict';

/* What each section stores. Field: [column, label, type, options, layout, hint] */
const RIDE = 'ride', H = 'half';
const YESNO = [['1', 'Yes'], ['0', 'No']];
const AVAIL = [['1', 'Available'], ['0', 'Unavailable']];
const METHODS = ['Cash', 'Card', 'Mobile wallet'];

const SECTIONS = {
  rides: {
    table: 'ride', id: 'rideID', one: 'ride', title: 'Rides', snake: true,
    fields: [
      ['pickup_location', 'Pickup', 'text'], ['dropoff_location', 'Drop-off', 'text'],
      ['passengerID', 'Passenger', 'ref', 'passenger'], ['driverID', 'Driver', 'ref', 'driver'], ['vehicleID', 'Vehicle', 'ref', 'vehicle'],
      ['booking_date', 'Date', 'date', 0, H], ['status', 'Status', 'pick', ['Requested', 'Underway', 'Completed', 'Cancelled'], H],
      ['proximity', 'Distance (km)', 'number', { step: 'any', min: 0 }, H], ['price', 'Fare (Rs)', 'number', { step: '0.01', min: 0 }, H],
      ['promotionID', 'Discount', 'ref', 'promotion', 0, 'Every ride needs one. Add a 0% discount for full-fare rides.'],
      ['preference', 'Passenger preference', 'text', 0, H], ['availability', 'Open for booking', 'pick', YESNO, H]],
    cols: [['Ride', r => routeLine(r)], ['Passenger', r => name('passenger', r.passengerID), 'wide'], ['Driver', r => name('driver', r.driverID), 'wide'],
      ['Date', r => day(r.booking_date), 'wide'], ['Fare', r => rs(r.price), 'num'], ['Status', r => state(r.status)]]
  },
  history: {
    table: 'ride_history', id: 'RideHistoryID', one: 'history entry', title: 'Ride history', snake: true,
    fields: [['rideID', 'Ride', 'ref', RIDE], ['passengerID', 'Passenger', 'ref', 'passenger'], ['driverID', 'Driver', 'ref', 'driver'], ['journey', 'Journey', 'area']],
    cols: [['Journey', r => r.journey], ['Passenger', r => name('passenger', r.passengerID)], ['Driver', r => name('driver', r.driverID), 'wide'], ['Ride', r => 'Ride ' + r.rideID, 'wide']]
  },
  payments: {
    table: 'payment', id: 'paymentID', one: 'payment', title: 'Payments', snake: true,
    fields: [['rideID', 'Ride', 'ref', RIDE], ['amount', 'Amount (Rs)', 'number', { step: '0.01', min: 0 }, H], ['payment_status', 'Status', 'pick', ['Paid', 'Pending', 'Refunded'], H],
      ['payment_method', 'Method', 'pick', METHODS, H], ['payed_at', 'Date and time', 'datetime-local', 0, H]],
    cols: [['Ride', r => name('ride', r.rideID)], ['Method', r => r.payment_method, 'wide'], ['Date', r => day(r.payed_at), 'wide'], ['Amount', r => rs(r.amount), 'num'], ['Status', r => state(r.payment_status)]]
  },
  discounts: {
    table: 'promotion', id: 'promotionID', one: 'discount', title: 'Discounts', snake: true,
    fields: [['promo_code', 'Code', 'text', 0, H], ['discount_percent', 'Percent off', 'number', { step: '0.01', min: 0, max: 100 }, H],
      ['valid_from', 'Starts', 'date', 0, H], ['valid_to', 'Ends', 'date', 0, H], ['status', 'Status', 'pick', ['Active', 'Paused', 'Expired']], ['description', 'What it is for', 'area']],
    cols: [['Code', r => r.promo_code], ['Percent off', r => +r.discount_percent + '%', 'num'], ['What it is for', r => r.description, 'wide'], ['Ends', r => day(r.valid_to), 'wide'], ['Status', r => state(r.status)]]
  },
  users: {
    table: 'user', id: 'userID', one: 'user', title: 'Users', addPath: '/add_user',
    fields: [['name', 'Full name', 'text'], ['phoneNo', 'Phone number', 'tel', { pattern: '\\d{10,15}', title: '10 to 15 digits, no dashes or spaces' }, 0, '10 to 15 digits, no dashes or spaces'], ['Email', 'Email', 'email']],
    cols: [['Name', r => r.name], ['Phone', r => r.phoneNo], ['Email', r => r.Email, 'wide'], ['Role', r => role(r.userID), 'wide']]
  },
  drivers: {
    table: 'driver', id: 'driverID', one: 'driver', title: 'Drivers',
    fields: [['userID', 'User', 'ref', 'user', 0, 'Add the person under Users first.'], ['license', 'Licence number', 'text', 0, H], ['insurance_doc', 'Insurance document', 'text', 0, H],
      ['Current_Location', 'Current location', 'text'], ['driver_rating', 'Rating out of 5', 'number', { step: '0.01', min: 0, max: 5 }, H], ['availability', 'Availability', 'pick', AVAIL, H]],
    cols: [['Driver', r => name('user', r.userID)], ['Location', r => r.Current_Location, 'wide'], ['Licence', r => r.license, 'wide'], ['Rating', r => (+r.driver_rating).toFixed(1), 'num'], ['Availability', r => avail(r.availability)]]
  },
  passengers: {
    table: 'passenger', id: 'passengerID', one: 'passenger', title: 'Passengers',
    fields: [['userID', 'User', 'ref', 'user', 0, 'Add the person under Users first.'], ['location', 'Usual location', 'text'], ['passenger_rating', 'Rating out of 5', 'number', { step: '0.01', min: 0, max: 5 }, H], ['payment_preference', 'Prefers to pay by', 'pick', METHODS, H]],
    cols: [['Passenger', r => name('user', r.userID)], ['Location', r => r.location], ['Pays by', r => r.payment_preference, 'wide'], ['Rating', r => (+r.passenger_rating).toFixed(1), 'num']]
  },
  vehicles: {
    table: 'vehicle', id: 'vehicleID', one: 'vehicle', title: 'Vehicles', snake: true,
    fields: [['model', 'Model and year', 'text'], ['driverID', 'Driver', 'ref', 'driver'], ['vehicle_type', 'Type', 'pick', ['Hatchback', 'Sedan', 'SUV', 'Van', 'Rickshaw', 'Bike'], H], ['capacity', 'Seats', 'number', { min: 1, step: 1 }, H],
      ['Child_seat', 'Child seat', 'pick', YESNO, H], ['availability', 'Availability', 'pick', AVAIL, H]],
    cols: [['Vehicle', r => r.model], ['Type', r => r.vehicle_type, 'wide'], ['Seats', r => r.capacity, 'num wide'], ['Driver', r => name('driver', r.driverID)], ['Child seat', r => +r.Child_seat ? 'Yes' : 'No', 'wide'], ['Availability', r => avail(r.availability)]]
  },
  maintenance: {
    table: 'vehicle_maintenance', id: 'vehicle_maintenanceID', one: 'maintenance job', title: 'Maintenance', snake: true, path: 'maintenance', addPath: '/submit_vehicle_maintenance',
    fields: [['vehicleID', 'Vehicle', 'ref', 'vehicle'], ['date_of_maintainence', 'Date', 'date', 0, H], ['cost', 'Cost (Rs)', 'number', { step: '0.01', min: 0 }, H], ['description', 'Work done', 'area'], ['records', 'Paperwork', 'area']],
    cols: [['Work done', r => r.description], ['Vehicle', r => name('vehicle', r.vehicleID)], ['Date', r => day(r.date_of_maintainence), 'wide'], ['Paperwork', r => r.records, 'wide'], ['Cost', r => rs(r.cost), 'num']]
  },
  support: {
    table: 'support_request', id: 'reqID', one: 'support request', title: 'Support requests',
    fields: [['rideID', 'Ride', 'ref', RIDE], ['passengerID', 'Passenger', 'ref', 'passenger'], ['driverID', 'Driver', 'ref', 'driver'], ['description', 'What happened', 'area'], ['status', 'Status', 'pick', ['Open', 'In progress', 'Resolved'], H], ['submitted_at', 'Date', 'date', 0, H]],
    cols: [['Request', r => r.description], ['Passenger', r => name('passenger', r.passengerID), 'wide'], ['Ride', r => name('ride', r.rideID), 'wide'], ['Date', r => day(r.submitted_at), 'wide'], ['Status', r => state(r.status)]]
  },
  feedback: {
    table: 'feedback', id: 'feedbackID', one: 'feedback', title: 'Feedback',
    fields: [['rideID', 'Ride', 'ref', RIDE], ['passengerID', 'Passenger', 'ref', 'passenger'], ['driverID', 'Driver', 'ref', 'driver'], ['rating', 'Rating out of 5', 'number', { min: 1, max: 5, step: 1 }], ['review', 'Review', 'area'], ['insights', 'Note for the team', 'area']],
    cols: [['Review', r => r.review], ['Rating', r => r.rating + ' of 5', 'num'], ['Passenger', r => name('passenger', r.passengerID), 'wide'], ['Driver', r => name('driver', r.driverID), 'wide'], ['Team note', r => r.insights, 'wide']]
  }
};
const MENU = [['overview'], ['rides', 'history', 'payments', 'discounts'], ['users', 'drivers', 'passengers'], ['vehicles', 'maintenance'], ['support', 'feedback']];
const byTable = Object.fromEntries(Object.entries(SECTIONS).map(([key, s]) => [s.table, { key, ...s }]));
const SNAKE = { rideID: 'ride_id', driverID: 'driver_id', passengerID: 'passenger_id', vehicleID: 'vehicle_id', promotionID: 'promotion_id', paymentID: 'payment_id', RideHistoryID: 'ride_history_id', vehicle_maintenanceID: 'maintenance_id', Child_seat: 'child_seat' };

let data = {}, sample = false;
const $ = id => document.getElementById(id);

/* Small helpers */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter(k => k != null && k !== false));
  return el;
}
const cap = s => s[0].toUpperCase() + s.slice(1);
const rs = n => 'Rs ' + Number(n).toLocaleString('en-PK', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
function day(v) {
  if (!v) return '';
  const [y, m, d] = String(v).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
const find = (table, id) => data[table].find(r => String(r[byTable[table].id]) === String(id));
function name(table, id) {
  const r = find(table, id);
  if (!r) return `${cap(byTable[table].one)} ${id}`;
  if (table === 'user') return r.name;
  if (table === 'driver' || table === 'passenger') return name('user', r.userID);
  if (table === 'vehicle') return r.model;
  if (table === 'promotion') return `${r.promo_code} (${+r.discount_percent}%)`;
  return `${r.pickup_location} to ${r.dropoff_location}`;
}
function role(userID) {
  const roles = ['driver', 'passenger'].filter(t => data[t].some(r => r.userID === userID)).map(cap);
  return roles.join(' and ') || 'No role yet';
}
const kind = s => {
  s = String(s).toLowerCase();
  if (/cancel|expired|refund|unavail/.test(s)) return 'bad';
  if (/under|progress|ongoing|pending|unpaid/.test(s)) return 'busy';
  if (/complete|paid|resolved|^active|^available/.test(s)) return 'good';
  return /request|open/.test(s) ? 'new' : 'wait';
};
const state = s => h('span', { class: 'state ' + kind(s) }, String(s));
const avail = v => state(+v ? 'Available' : 'Unavailable');
const phase = s => { s = String(s).toLowerCase(); return /cancel/.test(s) ? 'cancelled' : /complete/.test(s) ? 'done' : /under|progress|ongoing/.test(s) ? 'under' : 'requested'; };
function routeLine(r) {
  const longest = Math.max(1, ...data.ride.map(x => +x.proximity || 0));
  const width = 45 + 55 * Math.min(1, (+r.proximity || 0) / longest);
  return h('span', { class: 'route ' + phase(r.status), style: `display:block;width:${width}%` },
    h('span', { class: 'track', style: 'display:block', 'aria-hidden': 'true' }, h('i'), h('b')),
    h('span', { class: 'ends' }, h('span', null, r.pickup_location), h('span', { style: 'text-align:right' }, r.dropoff_location)));
}
let toastTimer;
function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3000);
}

/* Data */
async function load() {
  const res = await fetch('/api/data');
  if (res.ok) { data = await res.json(); sample = false; return; }
  const info = await res.json().catch(() => ({}));
  if (info.configured === false) { data = structuredClone(window.SAMPLE); sample = true; return; }
  throw new Error('The database did not answer. Check that it is running, then try again.');
}
async function send(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (res.ok) return;
  if (res.status === 409) throw new Error('Another record already uses this number, email or code. Change it and save again.');
  throw new Error('This was not saved. Check your connection and the values above, then try again.');
}
const outgoing = (s, row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [s.snake && SNAKE[k] || k, v]));

/* Everything the database removes along with a record */
function attached(table, id, seen = new Set()) {
  for (const s of Object.values(SECTIONS)) for (const f of s.fields) {
    if (f[2] !== 'ref' || f[3] !== table) continue;
    for (const r of data[s.table]) {
      const key = s.table + ':' + r[s.id];
      if (String(r[f[0]]) === String(id) && !seen.has(key)) { seen.add(key); attached(s.table, r[s.id], seen); }
    }
  }
  return seen;
}
async function save(s, row, isNew) {
  if (!sample) { await send(isNew ? s.addPath || '/submit_' + s.table : '/update_' + (s.path || s.table), outgoing(s, row)); await load(); return; }
  if (isNew) data[s.table].push(row); else Object.assign(find(s.table, row[s.id]), row);
}
async function remove(s, id) {
  if (!sample) { await send('/delete_' + (s.path || s.table), outgoing(s, { [s.id]: id })); await load(); return; }
  const gone = attached(s.table, id).add(s.table + ':' + id);
  for (const t of Object.values(SECTIONS)) data[t.table] = data[t.table].filter(r => !gone.has(t.table + ':' + r[t.id]));
}

/* Add and edit panel */
function openPanel(key, row) {
  const s = SECTIONS[key], isNew = !row, box = $('panel');
  const id = isNew ? Math.max(0, ...data[s.table].map(r => +r[s.id])) + 1 : row[s.id];
  const error = h('p', { class: 'error', role: 'alert', hidden: true });
  const inputs = {};

  const control = ([col, , type, opt]) => {
    let value = row ? row[col] ?? '' : '';
    if (type === 'area') return h('textarea', { name: col, required: true, value });
    if (type === 'ref' || type === 'pick') {
      const list = type === 'ref' ? data[opt].map(r => { const v = String(r[byTable[opt].id]); return [v, opt === 'ride' ? `${v}: ${name(opt, v)}` : name(opt, v)]; }) : opt.map(o => Array.isArray(o) ? o : [o, o]);
      value = String(value);
      if (value && !list.some(o => o[0] === value)) list.push([value, value]);
      return h('select', { name: col, required: true, value }, h('option', { value: '' }, list.length ? 'Choose' : 'Nothing to choose yet'), list.map(o => h('option', { value: o[0], selected: o[0] === value }, o[1])));
    }
    if (type === 'date') value = value ? String(value).slice(0, 10) : isNew ? today() : '';
    if (type === 'datetime-local') value = value ? String(value).slice(0, 16).replace(' ', 'T') : today() + 'T12:00';
    return h('input', { name: col, type, required: true, value, ...(opt || {}) });
  };
  const fields = s.fields.map(f => {
    inputs[f[0]] = control(f);
    return h('label', { class: f[4] || null }, h('span', null, f[1]), inputs[f[0]], f[5] && h('small', null, f[5]));
  });

  // Choosing a ride or driver fills in what the app already knows
  const fill = (col, v) => { if (inputs[col] && !inputs[col].value && v != null) inputs[col].value = v; };
  inputs.rideID?.addEventListener('change', e => {
    const r = find('ride', e.target.value); if (!r) return;
    if (inputs.passengerID) inputs.passengerID.value = r.passengerID;
    if (inputs.driverID) inputs.driverID.value = r.driverID;
    const promo = find('promotion', r.promotionID);
    fill('amount', (r.price * (1 - (promo ? promo.discount_percent : 0) / 100)).toFixed(2));
  });
  if (inputs.vehicleID) inputs.driverID?.addEventListener('change', e => { const v = data.vehicle.find(x => String(x.driverID) === e.target.value); if (v) inputs.vehicleID.value = v.vehicleID; });

  const run = async (work, done) => {
    form.querySelectorAll('footer button').forEach(b => { b.disabled = true; });
    try { await work(); box.close(); render(); toast(done); }
    catch (err) { error.textContent = err instanceof TypeError ? 'Could not reach the server. Check your connection and try again.' : err.message; error.hidden = false; error.scrollIntoView({ block: 'nearest' }); }
    form.querySelectorAll('footer button').forEach(b => { b.disabled = false; });
  };
  const footer = h('footer');
  const normal = () => footer.replaceChildren(...[
    h('button', { class: 'btn main', type: 'submit' }, isNew ? 'Add ' + s.one : 'Save changes'),
    h('button', { class: 'btn', type: 'button', onclick: () => box.close() }, 'Cancel'),
    !isNew && h('button', { class: 'btn danger push', type: 'button', onclick: askDelete }, 'Delete')].filter(Boolean));
  const askDelete = () => {
    const n = attached(s.table, id).size;
    footer.replaceChildren(
      h('p', null, `Delete this ${s.one}?` + (n ? ` ${plural(n, 'linked record')} will be deleted too.` : '') + ' This cannot be undone.'),
      h('button', { class: 'btn danger main', type: 'button', onclick: () => run(() => remove(s, id), cap(s.one) + ' deleted') }, 'Delete ' + s.one),
      h('button', { class: 'btn', type: 'button', onclick: normal }, 'Keep it'));
    footer.querySelector('button').focus();
  };
  const form = h('form', {
    onsubmit: e => {
      e.preventDefault();
      const next = { [s.id]: id };
      for (const [col, , type] of s.fields) {
        const v = inputs[col].value.trim();
        next[col] = type === 'datetime-local' ? v.replace('T', ' ') + ':00' : type === 'ref' || type === 'number' || (type === 'pick' && /^[01]$/.test(v)) ? Number(v) : v;
      }
      if (next.valid_to && next.valid_to < next.valid_from) { error.textContent = 'The end date is before the start date.'; error.hidden = false; return; }
      run(() => save(s, next, isNew), isNew ? cap(s.one) + ' added' : 'Changes saved');
    }
  },
  h('header', null, h('h2', { id: 'panel-title' }, isNew ? 'Add ' + s.one : `${cap(s.one)} ${id}`), h('button', { class: 'btn', type: 'button', onclick: () => box.close() }, 'Close')),
  h('div', { class: 'fields' }, error, fields), footer);
  normal();
  box.replaceChildren(form);
  box.showModal();
  if (isNew) inputs[s.fields[0][0]].focus();
}
function today() { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); }

/* Pages */
function sectionPage(key) {
  const s = SECTIONS[key], rows = [...data[s.table]].reverse();
  const count = h('p', null);
  const body = h('tbody');
  const draw = q => {
    const shown = rows.map(r => {
      const cells = s.cols.map(([, get, cls], i) => {
        const v = get(r);
        const inner = i === 0 ? h('button', { class: 'open', type: 'button', style: key === 'rides' ? 'width:100%;color:inherit' : null }, v) : typeof v === 'string' ? h('span', { class: 'long' }, v) : v;
        return h('td', { class: cls || null }, inner);
      });
      return h('tr', { onclick: () => openPanel(key, r) }, cells);
    }).filter(tr => !q || tr.textContent.toLowerCase().includes(q));
    body.replaceChildren(...shown);
    count.textContent = q ? `${shown.length} of ${rows.length} match "${q}"` : plural(rows.length, 'record');
  };
  draw('');
  const add = () => h('button', { class: 'btn main', type: 'button', onclick: () => openPanel(key) }, 'Add ' + s.one);
  return [
    h('div', { class: 'head' }, h('div', null, h('h1', null, s.title), count),
      rows.length > 0 && h('div', { class: 'tools' }, h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search ' + s.title.toLowerCase(), oninput: e => draw(e.target.value.trim().toLowerCase()) }), add())),
    rows.length
      ? h('div', { class: 'scroll' }, h('table', null, h('thead', null, h('tr', null, s.cols.map(([label, , cls], i) => h('th', { class: cls || null, scope: 'col', style: i === 0 && key === 'rides' ? 'width:42%' : null }, label)))), body))
      : h('div', { class: 'empty' }, h('h2', null, `No ${s.title.toLowerCase()} yet`), h('p', null, needs(s)), add())];
}
function needs(s) {
  const missing = [...new Set(s.fields.filter(f => f[2] === 'ref' && !data[f[3]].length).map(f => byTable[f[3]].title.toLowerCase()))];
  return missing.length ? `Add ${new Intl.ListFormat('en').format(missing)} first. Each ${s.one} is linked to them.` : `Add the first ${s.one} to start the list.`;
}
function overviewPage() {
  const rides = data.ride, is = p => rides.filter(r => phase(r.status) === p).length;
  const sum = re => data.payment.filter(p => re.test(p.payment_status)).reduce((t, p) => t + +p.amount, 0);
  const order = { under: 0, requested: 1, done: 2, cancelled: 3 };
  const board = [...rides].sort((a, b) => order[phase(a.status)] - order[phase(b.status)] || b.rideID - a.rideID).slice(0, 7);
  const attention = [
    ...data.support_request.filter(r => !/resolved|closed/i.test(r.status)).map(r => ['support', r, r.description, `${r.status}, from ${name('passenger', r.passengerID)}`]),
    ...data.payment.filter(p => /pending|unpaid/i.test(p.payment_status)).map(p => ['payments', p, `${rs(p.amount)} not paid yet`, name('ride', p.rideID)]),
    ...data.feedback.filter(f => f.rating <= 2).map(f => ['feedback', f, `Rated ${f.rating} of 5`, f.review])].slice(0, 6);
  const free = data.driver.filter(d => +d.availability);
  const item = (key, r, a, b) => h('li', null, h('button', { type: 'button', onclick: () => openPanel(key, r) }, h('strong', null, a), h('span', null, b)));
  return [
    h('div', { class: 'head' }, h('div', null,
      h('h1', null, rides.length ? `${plural(is('under'), 'ride')} underway, ${is('requested')} waiting to start` : 'No rides yet'),
      h('p', null, `${rs(sum(/^paid|complete/i))} collected and ${rs(sum(/pending|unpaid/i))} still to collect`)),
      h('div', { class: 'tools' }, h('button', { class: 'btn main', type: 'button', onclick: () => openPanel('rides') }, 'Add ride'))),
    h('div', { class: 'over' },
      h('section', null, h('div', { class: 'sec' }, h('h2', null, 'Rides'), h('a', { href: '#rides' }, 'See all rides')),
        board.length ? h('ul', { class: 'board' }, board.map(r => h('li', null, h('button', { type: 'button', onclick: () => openPanel('rides', r) },
          h('span', { class: 'route-wrap route' }, routeLine(r), h('span', { class: 'who' }, `${name('passenger', r.passengerID)} with ${name('driver', r.driverID)}`)),
          h('span', { class: 'fare' }, rs(r.price), h('small', null, r.proximity + ' km')), state(r.status)))))
          : h('p', { class: 'muted', style: 'padding:14px 0' }, needs(SECTIONS.rides))),
      h('div', null,
        h('section', null, h('div', { class: 'sec' }, h('h2', null, 'Needs attention')), h('ul', { class: 'plain' }, attention.length ? attention.map(a => item(...a)) : h('li', { class: 'none' }, 'Nothing is waiting on you.'))),
        h('section', null, h('div', { class: 'sec' }, h('h2', null, 'Drivers available'), h('a', { href: '#drivers' }, 'See all drivers')), h('ul', { class: 'plain' }, free.length ? free.slice(0, 5).map(d => item('drivers', d, name('user', d.userID), d.Current_Location)) : h('li', { class: 'none' }, 'No drivers are available.')))))];
}
function render() {
  const key = SECTIONS[location.hash.slice(1)] ? location.hash.slice(1) : 'overview';
  $('nav').replaceChildren(...MENU.map(g => h('ul', null, g.map(k => h('li', null, h('a', { href: '#' + k, 'aria-current': k === key ? 'page' : null }, k === 'overview' ? 'Overview' : SECTIONS[k].title, k !== 'overview' && h('span', null, String(data[SECTIONS[k].table].length))))))));
  $('nav').classList.remove('on'); $('menu').setAttribute('aria-expanded', 'false');
  $('notice').hidden = !sample;
  $('notice').textContent = 'You are looking at sample data. Changes you make stay in this tab and are gone when you reload.';
  $('main').replaceChildren(...(key === 'overview' ? overviewPage() : sectionPage(key)));
  document.title = (key === 'overview' ? 'Overview' : SECTIONS[key].title) + ' | RydeDB';
}
async function start() {
  try { await load(); render(); }
  catch (err) {
    $('main').replaceChildren(h('div', { class: 'empty' }, h('h1', null, 'Records could not be loaded'),
      h('p', null, err instanceof TypeError ? 'The server could not be reached. Check your connection.' : err.message), h('button', { class: 'btn main', type: 'button', onclick: start }, 'Try again')));
  }
}
$('menu').addEventListener('click', () => { const on = $('nav').classList.toggle('on'); $('menu').setAttribute('aria-expanded', String(on)); });
window.addEventListener('hashchange', () => { if (data.ride) { render(); window.scrollTo(0, 0); } });
start();
