import { api, address, day, el, memory, pounds, seats, time } from './api.js?v=1';
import { photoWall } from './photos.js?v=1';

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

const fact = (name, value, small) => el('div', {}, el('dt', {}, name), el('dd', {}, value, small && el('small', {}, small)));
const cost = (event, party) => {
  if (event.costPence == null) return ['To be confirmed', 'Only what it takes to cover the evening. Pay Lam directly, not here.'];
  if (event.costPence === 0) return ['Nothing to pay'];
  return party > 1
    ? [`${pounds(event.costPence * party)} for ${party}`, `${pounds(event.costPence)} a person. Lam will be in touch about paying.`]
    : [`${pounds(event.costPence)} a person`, 'Pay Lam directly, not here.'];
};
const left = (event) => (event.seatsLeft ? `${event.seatsLeft} of ${event.capacity} left` : 'Full, but there’s a waiting list');
const when = (event) => fact('When', day(event.starts), `${time(event.starts)}${event.till ? ` till ${event.till}` : ''}`);
const facts = (event, { where = event.area, whereNote, party = 1, seat } = {}) => el('dl', { class: 'facts' },
  when(event), fact('Where', where, whereNote),
  fact('Cost', ...cost(event, party)), fact('Seats', seat ?? left(event)));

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
const dietary = (value = '') => { const t = el('textarea', { rows: 3, maxlength: 600 }); t.value = value; return t; };
const dietHint = 'Allergies, diets and anything you avoid, for everyone in your group.';

async function busy(button, message, work) {
  button.disabled = true;
  message.textContent = '';
  try { return await work(); } catch (e) { message.textContent = e.message; } finally { button.disabled = false; }
}

function invitation(event) {
  const name = el('input', { required: true, maxlength: 80, autocomplete: 'name' });
  const email = el('input', { required: true, type: 'email', maxlength: 200, autocomplete: 'email' });
  const party = partySelect();
  const diet = dietary();
  const message = el('p', { class: 'msg', role: 'alert' });
  const button = el('button', { class: 'btn' }, event.seatsLeft ? 'Save me a seat' : 'Join the waiting list');
  const form = el('form', { class: 'card', novalidate: true },
    el('h3', {}, event.seatsLeft ? 'Save me a seat' : 'Join the waiting list'),
    field('name', 'Your name', name), field('email', 'Email', email, 'The address and details go here.'),
    field('party', 'How many of you?', party), field('dietary', 'Tell me what you can’t eat', diet, dietHint),
    message, el('div', { class: 'row' }, button),
    el('p', { class: 'note' }, 'Only Lam sees this, and it’s deleted 90 days after the party.'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    form.querySelectorAll('.bad').forEach((b) => b.remove());
    let first;
    for (const [input, words] of [[name, 'Add your name.'], [email, 'Add an email address, like name@example.com.']]) {
      const ok = input.value.trim() && input.checkValidity();
      input.setAttribute('aria-invalid', String(!ok));
      if (!ok) { input.after(el('p', { class: 'bad', role: 'alert' }, words)); first ??= input; }
    }
    if (first) return first.focus();
    const seat = await busy(button, message, () => api('POST', `/events/${slug}/seats`, {
      body: { name: name.value, email: email.value.trim(), party: Number(party.value), dietary: diet.value },
    }));
    if (!seat) return;
    memory.set(`seat-${slug}`, seat.token);
    showSeat(event, seat, seat.token, true);
  });
  act.replaceChildren(el('div', { class: 'wrap invite' },
    el('div', {}, el('h2', {}, 'Come hungry'),
      el('p', { class: 'lead' }, 'A long table, a lot of courses and glasses that don’t stay empty.'),
      facts(event, { whereNote: 'You’ll get the full address when Lam confirms your seat.' })), form));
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
    const message = el('p', { class: 'msg', role: 'status' });
    const save = el('button', { class: 'btn' }, 'Save changes');
    const cancel = el('button', { class: 'link', type: 'button' }, 'Cancel my seat');
    const change = (body) => api('PATCH', `/events/${slug}/seat`, { as: token, body });
    let sure = false;
    cancel.addEventListener('click', async () => {
      if (!sure) { sure = true; cancel.textContent = 'Yes, cancel my seat'; message.textContent = 'This gives your seat away. Press again to cancel.'; return; }
      const next = await busy(cancel, message, () => change({ cancel: true }));
      if (next) { memory.set(`seat-${slug}`, null); showSeat(event, next, token, true); }
    });
    const form = el('form', {}, el('h3', {}, 'Change your details'), field('party', 'How many of you?', party, seat.status === 'approved' ? 'To add more people, ask Lam first.' : null),
      field('dietary', 'Tell me what you can’t eat', diet, dietHint), message, el('div', { class: 'row' }, save, cancel));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = await busy(save, message, () => change({ party: Number(party.value), dietary: diet.value }));
      if (next) { await showSeat(event, next, token); act.querySelector('.card .msg').textContent = 'Saved.'; }
    });
    card.append(form);
  } else {
    card.append(el('h3', {}, 'Changed your mind?'), el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => { memory.set(`seat-${slug}`, null); start(); } }, 'Ask for a seat')));
  }
  const calendar = seat.status === 'approved' && el('button', { class: 'btn quiet', onclick: async () => {
    const url = URL.createObjectURL(await api('GET', `/events/${slug}/calendar`, { as: token }));
    el('a', { href: url, download: 'lam-lam-tongue.ics' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } }, 'Add to calendar');
  act.replaceChildren(el('div', { class: 'wrap invite' },
    el('div', {}, isNew && live && await mark(), heading, el('p', { class: 'lead' }, words),
      live && facts(event, { where: seat.address ?? event.area, party: seat.party, seat: `${seats(seat.party)} for ${seat.name}` }),
      calendar && el('div', { class: 'row' }, calendar),
      seat.status === 'requested' || seat.status === 'waitlist' ? el('p', { class: 'note' }, 'To change anything, come back to this page on this device.') : null), card));
  if (isNew) { act.scrollIntoView(); heading.focus({ preventScroll: true }); }
}

const jumpTo = (href, words) => { jump.replaceChildren(el('a', { href }, words)); jump.hidden = false; };

async function start() {
  const opened = readLink();
  let event;
  try { event = await api('GET', `/events/${slug}`); } catch { return; } // The menu still works on its own.
  const token = memory.get(`seat-${slug}`);
  act.hidden = false;
  if (event.phase === 'before' && !event.registration) {
    menu.before(act);
    act.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, 'Come hungry'),
      el('p', { class: 'lead' }, 'Bring your phone too. The photo wall opens here on the day.'),
      el('dl', { class: 'facts' }, when(event), fact('Where', event.area))));
  } else if (event.phase === 'before') {
    menu.before(act);
    let seat = null;
    if (token) try { seat = await api('GET', `/events/${slug}/seat`, { as: token }); } catch (e) { if (e.status === 404) memory.set(`seat-${slug}`, null); }
    if (seat) { jumpTo('#act', 'Your seat'); await showSeat(event, seat, token); } else { jumpTo('#act', event.seatsLeft ? 'Save me a seat' : 'Join the waiting list'); invitation(event); }
  } else {
    // On the night the menu comes first; afterwards the photos do.
    if (event.phase === 'night') afterMenu.append(act); else menu.before(act);
    jumpTo('#act', event.phase === 'night' ? 'Add your photos' : 'See the photos');
    await photoWall(act, event, [memory.get('host'), memory.get(`guest-${slug}`), token].filter(Boolean));
  }
  if (opened) act.scrollIntoView();
}
addEventListener('hashchange', () => { if (/seat=|guest=/.test(location.hash)) start(); });
start();
