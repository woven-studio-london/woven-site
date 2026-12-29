import { day, el, memory, pounds, seats, time } from './api.js?v=3';
import { ask, saveFile } from './drive.js?v=4';
import { overlay, photoWall, waiting, wallTitle } from './photos.js?v=8';
import { dayMonth, events, weekday } from './events.js?v=4';

const slug = document.body.dataset.event;
const act = document.querySelector('#act');
const menu = document.querySelector('#menu');
const jump = document.querySelector('#jump');
const afterMenu = document.querySelector('#after-menu');

function readLink() {
  const link = new URLSearchParams(location.hash.slice(1));
  let found = false;
  for (const kind of ['seat', 'guest']) if (link.get(kind)) { memory.set(`${kind}-${slug}`, link.get(kind)); found = kind; }
  if (found) history.replaceState(null, '', location.pathname);
  return found;
}

const newToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const fact = (name, value, small) => el('div', {}, el('dt', {}, name), el('dd', {}, value, small && el('small', {}, small)));
const cost = (event, party) => {
  if (event.costPence == null) return ['To be confirmed', 'Only what it takes to cover the evening. Pay Lam directly, not here.'];
  if (event.costPence === 0) return ['Nothing to pay'];
  return party > 1
    ? [`${pounds(event.costPence * party)} for ${party}`, `${pounds(event.costPence)} a person. Lam will be in touch about paying.`]
    : [`${pounds(event.costPence)} a person`, 'Pay Lam directly, not here.'];
};
// The count comes from the script, a moment after the page.
const left = (event) => (event.seatsLeft == null ? `${event.capacity} at the table` : event.seatsLeft ? `${event.seatsLeft} of ${event.capacity} left` : 'Full, but there’s a waiting list');
const when = (event) => fact('When', day(event.starts), `${time(event.starts)}${event.till ? ` till ${event.till}` : ''}`);
const facts = (event, { where = event.area, whereNote, party = 1, seat } = {}) => el('dl', { class: 'facts' },
  when(event), fact('Where', where, whereNote),
  fact('Cost', ...cost(event, party)), fact('Seats', seat ?? left(event)));

const invite = (event) => (event.seatsLeft === 0 ? 'Join the waiting list' : 'Save me a seat');

function field(name, label, control, hint) {
  const id = `f-${name}`;
  control.id = id;
  control.name = name;
  if (hint) control.setAttribute('aria-describedby', `${id}-hint`);
  return el('div', { class: 'field' }, el('label', { for: id }, label), hint && el('div', { class: 'hint', id: `${id}-hint` }, hint), control);
}
const partySelect = (value = 1, max = 6) => {
  const s = el('select', {}, Array.from({ length: max }, (_, i) => el('option', { value: i + 1 }, i ? `${i + 1} people` : 'Just me')));
  s.value = value;
  return s;
};
const mobileInput = (value = '') => { const i = el('input', { type: 'tel', maxlength: 40, autocomplete: 'tel' }); i.value = value; return i; };
const mobileField = (input) => field('mobile', 'Mobile number (optional)', input, 'So Lam can send your confirmation and reminders on WhatsApp. Outside the UK, start with + and the country code.');
const dietary = (value = '') => { const t = el('textarea', { rows: 3, maxlength: 600 }); t.value = value; return t; };
const dietHint = 'Allergies, diets and anything you avoid, for everyone in your group.';

async function busy(button, message, work) {
  button.disabled = true;
  message.textContent = '';
  try { return await work(); } catch (e) { message.textContent = e.message; } finally { button.disabled = false; }
}

// Points out a missing name or email, or a mobile number that can't be right, and returns the first field to fix.
function missing(form, name, email, mobile) {
  form.querySelectorAll('.bad').forEach((b) => b.remove());
  let first;
  for (const [input, words] of [[name, 'Add your name.'], [email, 'Add an email address, like name@example.com.']]) {
    const ok = input.value.trim() && input.checkValidity();
    input.setAttribute('aria-invalid', String(!ok));
    if (!ok) { input.after(el('p', { class: 'bad', role: 'alert' }, words)); first ??= input; }
  }
  const fine = !mobile.value.trim() || /^(\+|0)[\d\s().-]{9,}$/.test(mobile.value.trim());
  mobile.setAttribute('aria-invalid', String(!fine));
  if (!fine) { mobile.after(el('p', { class: 'bad', role: 'alert' }, 'Check your mobile number, or leave it empty.')); first ??= mobile; }
  return first;
}

function invitation(event) {
  const name = el('input', { required: true, maxlength: 80, autocomplete: 'name' });
  const email = el('input', { required: true, type: 'email', maxlength: 200, autocomplete: 'email' });
  const mobile = mobileInput();
  const party = partySelect();
  const diet = dietary();
  const message = el('p', { class: 'msg', role: 'alert' });
  const button = el('button', { class: 'btn' }, invite(event));
  const title = el('h3', {}, invite(event));
  const token = newToken();
  const form = el('form', { class: 'card', novalidate: true },
    title,
    field('name', 'Your name', name), field('email', 'Email', email, 'The address and details go here.'), mobileField(mobile),
    field('party', 'How many of you?', party), field('dietary', 'Tell me what you can’t eat', diet, dietHint),
    message, el('div', { class: 'row' }, button),
    el('p', { class: 'note' }, 'Only Lam sees this, and it’s deleted 90 days after the party.'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const wrong = missing(form, name, email, mobile);
    if (wrong) return wrong.focus();
    const seat = await busy(button, message, () => ask('request', {
      event: slug, seat: token, name: name.value, email: email.value.trim(), mobile: mobile.value, party: Number(party.value), dietary: diet.value,
    }));
    if (!seat) return;
    memory.set(`seat-${slug}`, token);
    jumpTo('#act', 'Your seat');
    showSeat(event, seat, token, true);
  });
  act.replaceChildren(el('div', { class: 'wrap invite' },
    el('div', {}, el('h2', {}, 'Come hungry'),
      el('p', { class: 'lead' }, 'A long table, a lot of courses and glasses that don’t stay empty.'),
      facts(event, { whereNote: 'You’ll get the full address when Lam confirms your seat.' })), form));
  jumpTo('#act', invite(event));
  ask('seats').then((list) => {
    event.seatsLeft = list.find((e) => e.slug === slug)?.seatsLeft;
    if (!form.isConnected) return;
    act.querySelector('.facts > :last-child dd').textContent = left(event);
    title.textContent = button.textContent = invite(event);
    jumpTo('#act', invite(event));
  }).catch(() => { /* The form works without a count. */ });
}

async function yourSeat(event, token) {
  const lead = el('p', { class: 'lead' }, 'Finding your seat.');
  jumpTo('#act', 'Your seat');
  act.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, 'Come hungry'), lead, el('dl', { class: 'facts' }, when(event), fact('Where', event.area))));
  try { await showSeat(event, await ask('seat', { event: slug, as: token }), token); } catch (e) {
    if (e.status === 404) return invitation(event);
    lead.textContent = e.message;
    lead.after(el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => yourSeat(event, token) }, 'Try again')));
  }
}

const status = {
  requested: ['Lam’s looking at the list', 'You’ve asked for a seat. Once Lam says yes, we’ll email you the address.'],
  waitlist: ['You’re on the waiting list', 'The table’s full for now. If a seat opens up, we’ll email you.'],
  approved: ['You’re in', 'Your seat is saved. Come hungry.'],
  declined: ['No seat this time', 'Lam couldn’t fit you in for this one, sorry.'],
  cancelled: ['Your seat is cancelled', 'Thanks for telling us. We’ll miss you.'],
};

async function mark() {
  const box = el('div', { class: 'tongue', 'aria-hidden': 'true' });
  try {
    const svg = new DOMParser().parseFromString(await (await fetch(new URL('brand/mark-on-light.svg', import.meta.url))).text(), 'image/svg+xml').documentElement;
    box.append(document.importNode(svg, true));
    const tongue = box.querySelector('path[fill="#e23b2e"]');
    tongue?.classList.add('lick');
    if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      tongue?.animate(['0deg', '-5deg', '4deg', '0deg'].map((r) => ({ transform: `rotate(${r})` })), { duration: 600, delay: 400, easing: 'ease-in-out' });
    }
  } catch { box.remove(); }
  return box;
}

async function showSeat(event, seat, token, isNew = false) {
  const [title, words] = status[seat.status];
  const heading = el('h2', { tabindex: '-1' }, title);
  const card = el('div', { class: 'card' });
  const live = ['requested', 'waitlist', 'approved'].includes(seat.status);
  if (live) {
    const party = partySelect(seat.party, seat.status === 'approved' ? seat.party : 6);
    const diet = dietary(seat.dietary);
    const mobile = mobileInput(seat.mobile);
    const message = el('p', { class: 'msg', role: 'status' });
    const save = el('button', { class: 'btn' }, 'Save changes');
    const cancel = el('button', { class: 'link', type: 'button' }, 'Cancel my seat');
    const change = (body) => ask('change', { event: slug, as: token, ...body });
    let sure = false;
    cancel.addEventListener('click', async () => {
      if (!sure) { sure = true; cancel.textContent = 'Yes, cancel my seat'; message.textContent = 'This gives your seat away. Press again to cancel.'; return; }
      const next = await busy(cancel, message, () => change({ cancel: true }));
      if (next) { memory.set(`seat-${slug}`, null); showSeat(event, next, token, true); }
    });
    const form = el('form', {}, el('h3', {}, 'Change your details'), field('party', 'How many of you?', party, seat.status === 'approved' ? 'To add more people, ask Lam first.' : null),
      mobileField(mobile), field('dietary', 'Tell me what you can’t eat', diet, dietHint), message, el('div', { class: 'row' }, save, cancel));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = await busy(save, message, () => change({ party: Number(party.value), dietary: diet.value, mobile: mobile.value }));
      if (next) { await showSeat(event, next, token); act.querySelector('.card .msg').textContent = 'Saved.'; }
    });
    card.append(form);
  } else {
    card.append(el('h3', {}, 'Changed your mind?'), el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => { memory.set(`seat-${slug}`, null); start(); } }, 'Ask for a seat')));
  }
  const trouble = el('p', { class: 'msg', role: 'alert' });
  const calendar = seat.status === 'approved' && el('button', { class: 'btn quiet', onclick: async () => {
    const text = await busy(calendar, trouble, () => ask('calendar', { event: slug, as: token }));
    if (text) saveFile(new Blob([text], { type: 'text/calendar' }), 'lam-lam-tongue.ics');
  } }, 'Add to calendar');
  act.replaceChildren(el('div', { class: 'wrap invite' },
    el('div', {}, isNew && live && await mark(), heading, el('p', { class: 'lead' }, words),
      live && facts(event, { where: seat.address ?? event.area, party: seat.party, seat: `${seats(seat.party)} for ${seat.name}` }),
      calendar && el('div', { class: 'row' }, calendar), trouble,
      seat.status === 'requested' || seat.status === 'waitlist' ? el('p', { class: 'note' }, 'To change anything, come back to this page on this device.') : null), card));
  if (isNew) { act.scrollIntoView(); heading.focus({ preventScroll: true }); }
}

// Before the event has a date: who's interested, and which days they could make.
function dayPicker(event, chosen = []) {
  const boxes = event.dates.map((d) => el('input', { type: 'checkbox', value: d, ...(chosen.includes(d) && { checked: true }) }));
  const set = el('fieldset', { class: 'field days', 'aria-describedby': 'days-hint' }, el('legend', {}, 'Which days could you make?'), el('div', { class: 'hint', id: 'days-hint' }, 'Pick as many as you like.'),
    el('div', { class: 'grid' }, boxes.map((box) => el('label', {}, box, el('b', {}, weekday(box.value)), el('span', {}, dayMonth(box.value)), event.notes?.[box.value] && el('small', {}, event.notes[box.value])))));
  return { set, days: () => boxes.filter((b) => b.checked).map((b) => b.value), missing: () => {
    if (boxes.some((b) => b.checked)) return null;
    set.append(el('p', { class: 'bad', role: 'alert' }, 'Pick at least one day.'));
    return boxes[0];
  } };
}
const undecided = (event) => el('dl', { class: 'facts' }, fact('Where', event.area), fact('Cost', 'To be confirmed', 'Only what it takes to cover the evening.'));

function interest(event, note) {
  const name = el('input', { required: true, maxlength: 80, autocomplete: 'name' });
  const email = el('input', { required: true, type: 'email', maxlength: 200, autocomplete: 'email' });
  const mobile = mobileInput();
  const party = partySelect();
  const picker = dayPicker(event);
  const message = el('p', { class: 'msg', role: 'alert' });
  const button = el('button', { class: 'btn' }, 'Send my days');
  const token = newToken();
  const form = el('form', { class: 'card', novalidate: true }, el('h3', {}, 'I’m interested'),
    picker.set, field('name', 'Your name', name), field('email', 'Email', email, 'Lam will write here once the date is set.'), mobileField(mobile), field('party', 'How many of you?', party),
    message, el('div', { class: 'row' }, button), el('p', { class: 'note' }, 'This doesn’t save you a seat yet. Only Lam sees this, and it’s deleted 90 days after the party.'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const other = missing(form, name, email, mobile);
    const wrong = picker.missing() ?? other;
    if (wrong) return wrong.focus();
    const answer = await busy(button, message, () => ask('interest', { event: slug, seat: token, name: name.value, email: email.value.trim(), mobile: mobile.value, party: Number(party.value), dates: picker.days() }));
    if (!answer) return;
    memory.set(`interest-${slug}`, token);
    showInterest(event, answer, token, true);
  });
  act.replaceChildren(el('div', { class: 'wrap invite' }, el('div', {}, el('h2', {}, 'Help pick the date'),
    el('p', { class: 'lead' }, 'We’re celebrating Lunar New Year, but the date and the menu aren’t set yet. Tell me which days you could make.'),
    note && el('p', { class: 'msg', role: 'status' }, note), undecided(event)), form));
  jumpTo('#act', 'Pick your days');
}

async function showInterest(event, answer, token, isNew = false) {
  const heading = el('h2', { tabindex: '-1' }, 'Got your days');
  const mobile = mobileInput(answer.mobile);
  const party = partySelect(answer.party);
  const picker = dayPicker(event, answer.dates);
  const message = el('p', { class: 'msg', role: 'status' });
  const save = el('button', { class: 'btn' }, 'Save changes');
  const leave = el('button', { class: 'link', type: 'button' }, 'Take me off the list');
  const send = (body) => ask('interest', { event: slug, seat: token, ...body });
  let sure = false;
  leave.addEventListener('click', async () => {
    if (!sure) { sure = true; leave.textContent = 'Yes, take me off'; message.textContent = 'This deletes your answer. Press again to confirm.'; return; }
    if (await busy(leave, message, () => send({ cancel: true }))) { memory.set(`interest-${slug}`, null); interest(event, 'You’re off the list, and your answer is deleted.'); act.scrollIntoView(); }
  });
  const form = el('form', { class: 'card' }, el('h3', {}, 'Change your days'), picker.set, mobileField(mobile), field('party', 'How many of you?', party), message, el('div', { class: 'row' }, save, leave));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    form.querySelectorAll('.bad').forEach((b) => b.remove());
    const wrong = picker.missing();
    if (wrong) return wrong.focus();
    if (await busy(save, message, () => send({ mobile: mobile.value, party: Number(party.value), dates: picker.days() }))) message.textContent = 'Saved.';
  });
  act.replaceChildren(el('div', { class: 'wrap invite' }, el('div', {}, isNew && await mark(), heading,
    el('p', { class: 'lead' }, `Thanks, ${answer.name}. Lam will be in touch once the date is set, and you can ask for a seat then.`),
    undecided(event), el('p', { class: 'note' }, 'To change your days, come back to this page on this device.')), form));
  jumpTo('#act', 'Your days');
  if (isNew) { act.scrollIntoView(); heading.focus({ preventScroll: true }); }
}

async function yourInterest(event, token) {
  const lead = el('p', { class: 'lead' }, 'Finding your answer.');
  act.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, 'Help pick the date'), lead));
  try { await showInterest(event, await ask('seat', { event: slug, as: token }), token); } catch (e) {
    if (e.status === 404) { memory.set(`interest-${slug}`, null); return interest(event); }
    lead.textContent = e.message;
    lead.after(el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => yourInterest(event, token) }, 'Try again')));
  }
}

const jumpTo = (href, words) => { jump.replaceChildren(el('a', { href }, words)); jump.hidden = false; };

async function start() {
  const opened = readLink();
  const event = events.find((e) => e.slug === slug);
  const token = memory.get(`seat-${slug}`);
  act.hidden = false;
  if (event.interest) {
    const answered = memory.get(`interest-${slug}`);
    if (event.phase === 'after') act.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, 'Not this time'), el('p', { class: 'lead' }, 'This one didn’t get a date.')));
    else if (answered) await yourInterest(event, answered); else interest(event);
  } else if (event.phase === 'before' && !event.registration) {
    menu.before(act);
    act.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, 'Come hungry'),
      el('p', { class: 'lead' }, 'Bring your phone too. The photo wall opens here on the day.'),
      el('dl', { class: 'facts' }, when(event), fact('Where', event.area))));
  } else if (event.phase === 'before') {
    menu.before(act);
    if (token) await yourSeat(event, token); else invitation(event);
  } else {
    // On the night the menu comes first; afterwards the photos do.
    if (event.phase === 'night') afterMenu.append(act); else menu.before(act);
    jumpTo('#act', event.phase === 'night' ? 'Add your photos' : 'See the photos');
    // Google takes a few seconds to answer. Until then this fills the screen, so a link to #act doesn't land on the footer.
    const here = opened || location.hash === '#act';
    act.classList.add('opening');
    act.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, wallTitle(event)), !here && waiting('Opening the photos')));
    if (here) act.scrollIntoView();
    const cover = here && overlay('Opening the photos'); // Only for guests who came for the photos: anyone else can read the menu meanwhile.
    const at = scrollY;
    try { await photoWall(act, event, [memory.get('host'), memory.get(`guest-${slug}`), token].filter(Boolean)); } finally {
      act.classList.remove('opening');
      if (cover) await cover.done();
    }
    if (here && Math.abs(scrollY - at) < 40) act.scrollIntoView(); // Unless they've already moved on.
    return;
  }
  if (opened || location.hash === '#act') act.scrollIntoView();
}
addEventListener('hashchange', () => { if (/seat=|guest=/.test(location.hash)) start(); });
start();
