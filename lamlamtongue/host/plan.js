// Plan an event: the host fills in what they know, and Claude makes the event from it. Plans are private: they're kept by the script, never on this website.
import { day, el, memory } from '../api.js?v=3';
import { ask } from '../drive.js?v=4';

const COURSES = ['Nibbles', 'Starters', 'Mains', 'Sides', 'Desserts', 'Drinks'];
const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London' }).format(Date.now());
const list = (words) => new Intl.ListFormat('en-GB').format(words);
const typed = (p) => `plan-${p.id ?? p.slug ?? 'new'}`; // What's been typed but not saved, kept on this device.

// What Claude still needs before the page can be made. The artwork can start with only a name.
export function needed(p) {
  return [!p.date && 'the date', !(p.starts && p.ends) && 'the start and end times', !p.area && 'the area', !p.address && 'the address', !p.seats && 'the number of seats',
    !p.dishes.length ? 'the menu' : p.dishes.some((d) => !d.name || !d.contains) && 'a name and ingredients for every dish'].filter(Boolean);
}
function progress(p) {
  if (!p.sent) return 'Saved, but not sent to Claude yet.';
  if (p.taken === p.sent) return p.changed > p.sent ? `Claude has the version from ${day(p.sent)}. You’ve changed it since, so send it again.` : `Claude started on this on ${day(p.takenAt)}.`;
  return p.changed > p.sent ? 'You’ve changed this since you sent it. Send it again so Claude has the latest.' : `Sent on ${day(p.sent)}. Claude hasn’t started on it yet.`;
}

export function planList(plans, open) {
  const next = plans.filter((p) => !p.date || p.date >= today()).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
  return el('section', { id: 'plans' }, el('h2', {}, 'Plan an event'),
    el('p', { class: 'lead' }, 'Fill in what you know and send it to Claude. You can come back and add the rest.'),
    next.map((p) => el('article', { class: 'guest' }, el('div', {}, el('h4', {}, p.title), el('p', {}, p.date ? day(p.date) : 'No date yet'), el('p', { class: 'note' }, progress(p)),
      needed(p).length > 0 && el('p', { class: 'note' }, `Still needed: ${list(needed(p))}.`)),
    el('div', { class: 'do' }, el('button', { class: 'btn small quiet', 'aria-label': `Open the plan for ${p.title}`, onclick: () => open(p) }, 'Open plan')))),
    el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => open({}) }, 'Plan a new event')));
}

// start is a saved plan, an event that has no plan yet ({ slug, title }), or nothing. back(message) returns to the host page.
export function planForm(root, start, { plans, hint, back }) {
  const last = plans.filter((p) => p.address).sort((a, b) => b.changed.localeCompare(a.changed))[0];
  let p = { area: last?.area ?? 'West London', address: last?.address ?? '', registration: true, costPence: null, dishes: [], ...start };
  const store = typed(start);
  let kept = null;
  try { kept = JSON.parse(memory.get(store)); } catch { /* Nothing worth keeping. */ }
  const same = kept && kept.changed === start.changed;
  if (same) p = { ...p, ...kept.plan };
  const id = start.id ?? hex();

  let n = 0;
  const field = (label, control, help) => {
    const name = control.id || `p-${++n}`;
    control.id = name;
    if (help) control.setAttribute('aria-describedby', `${name}-hint`);
    return el('div', { class: 'field' }, el('label', { for: name }, label), help && el('div', { class: 'hint', id: `${name}-hint` }, help), control);
  };
  const input = (props) => el('input', { type: 'text', autocomplete: 'off', ...props });
  const area = (value, props) => el('textarea', { rows: 3, ...props }, value ?? '');
  const choose = (options, chosen, props) => el('select', props, options.map(([value, words]) => el('option', { value, selected: value === chosen }, words)));

  const title = input({ id: 'p-title', value: p.title, maxlength: 60, required: true, readonly: Boolean(start.slug) });
  const date = input({ type: 'date', id: 'p-date', value: p.date });
  const starts = input({ type: 'time', id: 'p-starts', value: p.starts }), ends = input({ type: 'time', id: 'p-ends', value: p.ends });
  const place = input({ id: 'p-area', value: p.area, maxlength: 60 });
  const address = area(p.address, { id: 'p-address', maxlength: 300, autocomplete: 'street-address' });
  const seats = input({ type: 'number', id: 'p-seats', value: p.seats, min: 1, max: 200, inputmode: 'numeric' });
  const price = choose([['later', 'To be confirmed'], ['free', 'Free'], ['set', 'A set price']], p.price ?? (p.costPence == null ? 'later' : p.costPence === 0 ? 'free' : 'set'), { id: 'p-price' });
  const pounds = input({ type: 'number', id: 'p-pounds', value: p.pounds ?? (p.costPence ? p.costPence / 100 : null), min: 0.5, max: 1000, step: 0.01, inputmode: 'decimal' });
  const poundsField = field('Price for each person (£)', pounds);
  const showPrice = () => { poundsField.hidden = price.value !== 'set'; pounds.required = price.value === 'set'; };
  const registration = choose([['yes', 'Yes, they ask and I approve them'], ['no', 'No, I’ll invite people myself']], p.registration ? 'yes' : 'no', { id: 'p-registration' });
  const art = area(p.art, { id: 'p-art', maxlength: 600 }), notes = area(p.notes, { id: 'p-notes', maxlength: 2000 });

  const menu = el('div', {});
  const count = () => [...menu.children].forEach((row, i) => { row.querySelector('legend').textContent = `Dish ${i + 1}`; row.querySelector('button').setAttribute('aria-label', `Remove dish ${i + 1}`); });
  const dish = (d) => {
    const row = el('fieldset', { class: 'dish' }, el('legend', {}, 'Dish'),
      field('Course', choose(COURSES.map((c) => [c, c]), d.course, { name: 'course' })), field('Dish', input({ name: 'dish', value: d.name, maxlength: 80 })),
      field('What’s in it', area(d.contains, { name: 'contains', rows: 2, maxlength: 400 })),
      el('button', { type: 'button', class: 'link', onclick: () => { const next = row.nextElementSibling ?? row.previousElementSibling; row.remove(); count(); (next?.querySelector('[name=dish]') ?? more).focus(); keep(); } }, 'Remove'));
    menu.append(row);
    count();
    return row;
  };
  const more = el('button', { type: 'button', class: 'btn quiet small', onclick: () => { dish({ course: menu.lastElementChild?.querySelector('[name=course]').value ?? 'Nibbles' }).querySelector('[name=dish]').focus(); } }, 'Add a dish');
  p.dishes.forEach(dish);

  const read = () => ({
    title: title.value.trim(), date: date.value, starts: starts.value, ends: ends.value, area: place.value.trim(), address: address.value.trim(), seats: seats.value ? Number(seats.value) : null,
    costPence: price.value === 'later' ? null : price.value === 'free' ? 0 : Math.round(Number(pounds.value) * 100), registration: registration.value === 'yes',
    dishes: [...menu.children].map((r) => ({ course: r.querySelector('[name=course]').value, name: r.querySelector('[name=dish]').value.trim(), contains: r.querySelector('[name=contains]').value.trim() })).filter((d) => d.name || d.contains),
    art: art.value.trim(), notes: notes.value.trim(),
  });
  const keep = () => memory.set(store, JSON.stringify({ changed: start.changed, plan: { ...read(), price: price.value, pounds: pounds.value } }));

  const message = el('p', { class: 'msg', role: 'status' }, same && 'This is what you typed last time. It isn’t saved yet.');
  const buttons = [];
  let save = hex(), pressed = '';
  const submit = async (send) => {
    if (!form.reportValidity()) return;
    const plan = read(), press = JSON.stringify([send, plan]);
    if (press !== pressed) { save = hex(); pressed = press; } // The same press tried again keeps its name, so it can't be saved twice.
    buttons.forEach((b) => { b.disabled = true; });
    message.textContent = 'Saving…';
    try {
      await ask('plan', { as: memory.get('host'), id, slug: start.slug, changed: start.changed, save, send, plan });
      memory.set(store, null);
      const left = needed(plan);
      await back(!send ? `${plan.title} is saved. Claude won’t see it until you send it.` : `${plan.title} is sent to Claude.${left.length ? ` Still needed: ${list(left)}.` : ''}`);
    } catch (e) { message.textContent = e.message; buttons.forEach((b) => { b.disabled = false; }); }
  };
  const drop = start.id && el('button', { type: 'button', class: 'link', onclick: async () => {
    if (!drop.dataset.sure) { drop.dataset.sure = 'yes'; drop.textContent = 'Yes, delete this plan'; message.textContent = 'This deletes the plan for good. An event that’s already on the website stays there.'; return; }
    drop.disabled = true;
    try { await ask('dropPlan', { as: memory.get('host'), id }); memory.set(store, null); await back(`The plan for ${start.title} is deleted.`); } catch (e) { message.textContent = e.message; drop.disabled = false; }
  } }, 'Delete this plan');
  buttons.push(el('button', { class: 'btn' }, 'Send to Claude'), el('button', { type: 'button', class: 'btn quiet', onclick: () => submit(false) }, 'Save for later'));

  const part = (heading, ...inside) => el('section', {}, el('h2', {}, heading), ...inside);
  const form = el('form', { class: 'plan', oninput: keep, onsubmit: (e) => { e.preventDefault(); submit(true); } },
    part('The event', field('Name', title, start.slug ? 'This event is already on the website, so its name stays.' : 'Like “Lunar New Year”. It goes on the page, menu and poster.'),
      field('Date', date, hint ?? 'Leave it empty if you haven’t decided.'), el('div', { class: 'pair' }, field('Starts', starts), field('Ends', ends)), el('p', { class: 'note' }, 'It can end after midnight.')),
    part('Where', field('Area', place, 'Everyone can see this.'), field('Full address', address, 'Private. Guests get it by email once you approve them.')),
    part('Guests', field('Seats', seats), field('Price', price), poundsField, field('Can people ask for a seat on the page?', registration)),
    part('Menu', el('p', { class: 'note' }, 'List what goes into each dish. Claude writes the menu and works out the allergens, and you check them before anything is made. If there are two or more mains, the menu says guests choose one. Dishes everyone shares go under Sides.'), menu, el('div', { class: 'row' }, more)),
    part('Artwork', field('Anything you’d like to see, or not see (optional)', art, start.slug ? 'If this event already has its artwork, leave this empty unless you want it changed.' : 'Claude suggests 3 or 4 ideas, and draws the one you pick.')),
    part('Anything else', field('Notes for Claude (optional)', notes, 'Like when you want the page live, or a surprise to keep quiet about.')),
    message, el('div', { class: 'row' }, buttons), drop && el('div', { class: 'row' }, drop));
  price.addEventListener('change', showPrice);
  showPrice();
  root.replaceChildren(el('button', { type: 'button', class: 'link', onclick: () => back() }, 'Back to the host page'), el('h1', { tabindex: -1 }, start.title ? `Plan: ${start.title}` : 'Plan a new event'), form);
  scrollTo(0, 0);
  root.querySelector('h1').focus({ preventScroll: true });
}

// Signing out takes anything half typed with it: it can have the address in it.
export function forgetTyped() { try { Object.keys(localStorage).filter((k) => k.startsWith('llt-plan-')).forEach((k) => localStorage.removeItem(k)); } catch { /* private browsing */ } }
