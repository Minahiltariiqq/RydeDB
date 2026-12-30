'use strict';

/* What each section stores. Field: [column, label, type, options, layout, hint] */
const RIDE = 'ride', H = 'half';
const YESNO = [['1', 'Yes'], ['0', 'No']];
const AVAIL = [['1', 'Available'], ['0', 'Unavailable']];
const METHODS = ['Cash', 'Card', 'Mobile wallet'];

const SECTIONS = {
  rides: {
    table: 'ride', id: 'rideID', one: 'ride', title: 'Rides',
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
    table: 'ride_history', id: 'RideHistoryID', one: 'history entry', title: 'Ride history',
    fields: [['rideID', 'Ride', 'ref', RIDE], ['passengerID', 'Passenger', 'ref', 'passenger'], ['driverID', 'Driver', 'ref', 'driver'], ['journey', 'Journey', 'area']],
    cols: [['Journey', r => r.journey], ['Passenger', r => name('passenger', r.passengerID)], ['Driver', r => name('driver', r.driverID), 'wide'], ['Ride', r => 'Ride ' + r.rideID, 'wide']]
  },
  payments: {
    table: 'payment', id: 'paymentID', one: 'payment', title: 'Payments',
    fields: [['rideID', 'Ride', 'ref', RIDE], ['amount', 'Amount (Rs)', 'number', { step: '0.01', min: 0 }, H], ['payment_status', 'Status', 'pick', ['Paid', 'Pending', 'Refunded'], H],
      ['payment_method', 'Method', 'pick', METHODS, H], ['payed_at', 'Date and time', 'datetime-local', 0, H]],
    cols: [['Ride', r => name('ride', r.rideID)], ['Method', r => r.payment_method, 'wide'], ['Date', r => day(r.payed_at), 'wide'], ['Amount', r => rs(r.amount), 'num'], ['Status', r => state(r.payment_status)]]
  },
  discounts: {
    table: 'promotion', id: 'promotionID', one: 'discount', title: 'Discounts',
    fields: [['promo_code', 'Code', 'text', 0, H], ['discount_percent', 'Percent off', 'number', { step: '0.01', min: 0, max: 100 }, H],
      ['valid_from', 'Starts', 'date', 0, H], ['valid_to', 'Ends', 'date', 0, H], ['status', 'Status', 'pick', ['Active', 'Paused', 'Expired']], ['description', 'What it is for', 'area']],
    cols: [['Code', r => r.promo_code], ['Percent off', r => +r.discount_percent + '%', 'num'], ['What it is for', r => r.description, 'wide'], ['Ends', r => day(r.valid_to), 'wide'], ['Status', r => state(r.status)]]
  },
  users: {
    table: 'user', id: 'userID', one: 'user', title: 'Users',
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
    table: 'vehicle', id: 'vehicleID', one: 'vehicle', title: 'Vehicles',
    fields: [['model', 'Model and year', 'text'], ['driverID', 'Driver', 'ref', 'driver'], ['vehicle_type', 'Type', 'pick', ['Hatchback', 'Sedan', 'SUV', 'Van', 'Rickshaw', 'Bike'], H], ['capacity', 'Seats', 'number', { min: 1, step: 1 }, H],
      ['Child_seat', 'Child seat', 'pick', YESNO, H], ['availability', 'Availability', 'pick', AVAIL, H]],
    cols: [['Vehicle', r => r.model], ['Type', r => r.vehicle_type, 'wide'], ['Seats', r => r.capacity, 'num wide'], ['Driver', r => name('driver', r.driverID)], ['Child seat', r => +r.Child_seat ? 'Yes' : 'No', 'wide'], ['Availability', r => avail(r.availability)]]
  },
  maintenance: {
    table: 'vehicle_maintenance', id: 'vehicle_maintenanceID', one: 'maintenance job', title: 'Maintenance',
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

let data = {}, sample = false, account = null, accounts = true;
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
  return h('span', { class: 'nowrap' }, new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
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
async function api(method, path, body) {
  const res = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (res.ok) return out;
  const err = new Error(out.error || 'Something went wrong. Try again.');
  err.status = res.status; err.configured = out.configured;
  if (res.status === 401 && account) { account = null; showAuth('login', 'You have been logged out. Log in to carry on.'); }
  throw err;
}
const says = err => err instanceof TypeError ? 'Could not reach the server. Check your connection and try again.' : err.message;
async function load() { data = await api('GET', '/api/data'); }
function openSample() {
  data = structuredClone(SAMPLE); sample = true; account = null;
  try { sessionStorage.setItem('sample', '1'); } catch { /* storage is off */ }
  showApp();
}
function leaveSample() { sample = false; try { sessionStorage.removeItem('sample'); } catch { /* storage is off */ } }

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
  if (!sample) { await api(isNew ? 'POST' : 'PUT', `/api/records/${s.table}` + (isNew ? '' : '/' + row[s.id]), row); await load(); return; }
  if (isNew) data[s.table].push(row); else Object.assign(find(s.table, row[s.id]), row);
}
async function remove(s, id) {
  if (!sample) { await api('DELETE', `/api/records/${s.table}/${id}`); await load(); return; }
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
    catch (err) { error.textContent = says(err); error.hidden = false; error.scrollIntoView({ block: 'nearest' }); }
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
const isEmpty = () => Object.values(data).every(list => !list.length);
function welcomePage() {
  const error = h('p', { class: 'error', role: 'alert', hidden: true });
  const fill = async e => {
    e.target.disabled = true;
    try { await api('POST', '/api/sample'); await load(); render(); toast('Sample records added'); }
    catch (err) { error.textContent = says(err); error.hidden = false; e.target.disabled = false; }
  };
  return [h('div', { class: 'head' }, h('div', null, h('h1', null, `Welcome, ${account.name}`), h('p', null, 'Your account is empty. Only you can see what you add here.'))),
    h('div', { class: 'empty' }, h('h2', null, 'Start with your own records'), h('p', null, 'Add people under Users, then make them drivers or passengers. After that you can add vehicles and rides.'),
      h('button', { class: 'btn main', type: 'button', onclick: () => openPanel('users') }, 'Add user')),
    h('div', { class: 'empty', style: 'margin-top:20px' }, h('h2', null, 'Or look around first'), h('p', null, 'Fill the account with made-up rides, drivers and payments. You can edit or delete them.'), error,
      h('button', { class: 'btn', type: 'button', onclick: fill }, 'Add sample records'))];
}

/* Account page */
function smallForm(title, fields, button, work, danger) {
  const error = h('p', { class: 'error', role: 'alert', hidden: true });
  const submit = h('button', { class: 'btn' + (danger ? ' danger' : ' main'), type: 'submit' }, button);
  const form = h('form', { class: 'small', onsubmit: async e => {
    e.preventDefault(); submit.disabled = true; error.hidden = true;
    try { await work(Object.fromEntries(new FormData(form)), form); } catch (err) { error.textContent = says(err); error.hidden = false; }
    submit.disabled = false;
  } }, h('h2', null, title), fields, error, submit);
  return form;
}
const input = (label, name, type, more, hint) => h('label', null, h('span', null, label), h('input', { name, type, required: true, ...more }), hint && h('small', null, hint));
function accountPage() {
  return [h('div', { class: 'head' }, h('div', null, h('h1', null, 'Your account'), h('p', null, account.email))),
    smallForm('Name', [input('Full name', 'name', 'text', { value: account.name, maxlength: 100, autocomplete: 'name' })], 'Save name', async v => { account = (await api('PUT', '/api/account', v)).account; render(); toast('Name saved'); }),
    smallForm('Password', [input('Current password', 'password', 'password', { autocomplete: 'current-password' }), input('New password', 'newPassword', 'password', { minlength: 8, autocomplete: 'new-password' }, 'At least 8 characters. Your other devices will be logged out.')], 'Change password', async (v, form) => { await api('PUT', '/api/account/password', v); form.reset(); toast('Password changed'); }),
    smallForm('Delete account', [h('p', { class: 'muted' }, 'This deletes your account and every record in it. It cannot be undone.'), input('Current password', 'password', 'password', { autocomplete: 'current-password' })], 'Delete account', async v => { await api('DELETE', '/api/account', v); account = null; showAuth('signup', 'Your account and its records were deleted.'); }, true)];
}

/* Log in and sign up */
function showAuth(kind, message) {
  if ($('panel').open) $('panel').close();
  leaveSample(); data = {};
  const signup = kind === 'signup';
  document.body.className = 'out';
  document.title = (signup ? 'Create account' : 'Log in') + ' | RydeDB';
  if (location.hash !== '#' + kind) history.replaceState(null, '', '#' + kind);
  const form = smallForm(signup ? 'Create your account' : 'Log in', [
    message && h('p', { class: 'info', role: 'status' }, message),
    signup && input('Full name', 'name', 'text', { autocomplete: 'name', maxlength: 100 }),
    input('Email', 'email', 'email', { autocomplete: 'email', maxlength: 190 }),
    input('Password', 'password', 'password', { autocomplete: signup ? 'new-password' : 'current-password', ...(signup ? { minlength: 8 } : {}) }, signup && 'At least 8 characters')],
  signup ? 'Create account' : 'Log in', async v => {
    account = (await api('POST', signup ? '/api/signup' : '/api/login', v)).account;
    await load(); history.replaceState(null, '', '#overview'); showApp();
  });
  form.append(h('p', null, signup ? 'Already have an account? ' : 'New to RydeDB? ', h('a', { href: signup ? '#login' : '#signup' }, signup ? 'Log in' : 'Create an account')),
    h('p', { class: 'aside' }, 'Not ready to sign up? ', h('button', { class: 'link', type: 'button', onclick: () => { history.replaceState(null, '', '#overview'); openSample(); } }, 'Look around with sample data')));
  const old = data; data = SAMPLE;
  const lines = SAMPLE.ride.filter(r => [7, 9, 3].includes(r.rideID)).map(r => h('li', null, routeLine(r)));
  data = old;
  $('auth').replaceChildren(h('div', { class: 'pitch' }, h('div', { class: 'mark' }, h('img', { src: '/favicon.svg', alt: '', width: 28, height: 28 }), 'RydeDB'),
    h('div', null, h('p', { class: 'big' }, 'Run every ride from pickup to payment'), h('p', null, 'Drivers, passengers, vehicles and fares, kept together in your own private account.')), h('ul', { 'aria-hidden': 'true' }, lines)), h('main', null, form));
  form.querySelector('input').focus();
}
function showApp() { document.body.className = ''; $('auth').replaceChildren(); render(); }
async function logOut() {
  try { await api('POST', '/api/logout'); account = null; showAuth('login', 'You are logged out.'); } catch (err) { toast(says(err)); }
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
          h('span', { class: 'fare' }, rs(r.price), h('small', null, +r.proximity + ' km')), state(r.status)))))
          : h('p', { class: 'muted', style: 'padding:14px 0' }, needs(SECTIONS.rides))),
      h('div', null,
        h('section', null, h('div', { class: 'sec' }, h('h2', null, 'Needs attention')), h('ul', { class: 'plain' }, attention.length ? attention.map(a => item(...a)) : h('li', { class: 'none' }, 'Nothing is waiting on you.'))),
        h('section', null, h('div', { class: 'sec' }, h('h2', null, 'Drivers available'), h('a', { href: '#drivers' }, 'See all drivers')), h('ul', { class: 'plain' }, free.length ? free.slice(0, 5).map(d => item('drivers', d, name('user', d.userID), d.Current_Location)) : h('li', { class: 'none' }, 'No drivers are available.')))))];
}
function render() {
  const want = location.hash.slice(1);
  const key = SECTIONS[want] || (want === 'account' && account) ? want : 'overview';
  $('nav').replaceChildren(...MENU.map(g => h('ul', null, g.map(k => h('li', null, h('a', { href: '#' + k, 'aria-current': k === key ? 'page' : null }, k === 'overview' ? 'Overview' : SECTIONS[k].title, k !== 'overview' && h('span', null, String(data[SECTIONS[k].table].length))))))));
  $('nav').append(h('ul', { class: 'me' }, account
    ? [h('li', null, h('a', { href: '#account', 'aria-current': key === 'account' ? 'page' : null }, account.name)), h('li', null, h('button', { type: 'button', onclick: logOut }, 'Log out'))]
    : accounts ? [h('li', null, h('a', { href: '#login' }, 'Log in')), h('li', null, h('a', { href: '#signup' }, 'Create account'))] : []));
  $('nav').classList.remove('on'); $('menu').setAttribute('aria-expanded', 'false');
  $('notice').hidden = !sample;
  $('notice').replaceChildren('You are looking at sample data. Changes you make stay in this tab and are gone when you reload. ', ...(accounts ? [h('a', { href: '#signup' }, 'Create an account'), ' to keep your own.'] : []));
  $('main').replaceChildren(...(key === 'account' ? accountPage() : key !== 'overview' ? sectionPage(key) : account && isEmpty() ? welcomePage() : overviewPage()));
  document.title = (key === 'overview' ? 'Overview' : key === 'account' ? 'Your account' : SECTIONS[key].title) + ' | RydeDB';
}
async function start() {
  let wasSample = false;
  try { wasSample = sessionStorage.getItem('sample') === '1'; } catch { /* storage is off */ }
  const want = location.hash.slice(1);
  try {
    account = (await api('GET', '/api/session')).account;
    if (account) { leaveSample(); await load(); showApp(); }
    else if (wasSample && want !== 'login' && want !== 'signup') openSample();
    else showAuth(want === 'signup' ? 'signup' : 'login');
  } catch (err) {
    if (err.configured === false) { accounts = false; openSample(); return; }
    if (err.status === 401) return;
    document.body.className = '';
    $('main').replaceChildren(h('div', { class: 'empty' }, h('h1', null, 'Records could not be loaded'), h('p', null, says(err)), h('button', { class: 'btn main', type: 'button', onclick: start }, 'Try again')));
  }
}
$('menu').addEventListener('click', () => { const on = $('nav').classList.toggle('on'); $('menu').setAttribute('aria-expanded', String(on)); });
window.addEventListener('hashchange', () => {
  const want = location.hash.slice(1);
  if (accounts && !account && (want === 'login' || want === 'signup')) { showAuth(want); return; }
  if (data.ride) { render(); window.scrollTo(0, 0); } else if (!account) showAuth('login');
});
start();
