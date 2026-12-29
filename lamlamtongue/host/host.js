import { day, el, memory, pounds, seats, time } from '../api.js?v=3';
import { ask } from '../drive.js?v=4';
import { dayMonth, events as details, weekday } from '../events.js?v=4';

const root = document.querySelector('#host');
const key = new URLSearchParams(location.hash.slice(1)).get('key');
if (key) { memory.set('host', key); history.replaceState(null, '', location.pathname); }
const groups = [['requested', 'Waiting for your answer'], ['approved', 'Coming'], ['waitlist', 'Waiting list'], ['declined', 'Declined'], ['cancelled', 'Cancelled'], ['interested', 'Sent dates, but hasn’t asked for a seat']];

function signIn(problem) {
  const input = el('input', { type: 'password', id: 'key', required: true, autocomplete: 'current-password' });
  root.replaceChildren(el('h1', {}, 'Host page'), el('form', { class: 'card', style: 'max-width:480px;margin-top:24px', onsubmit: (e) => { e.preventDefault(); memory.set('host', input.value.trim()); load(); } },
    el('div', { class: 'field' }, el('label', { for: 'key' }, 'Host key'), input), problem && el('p', { class: 'msg', role: 'alert' }, problem), el('div', { class: 'row' }, el('button', { class: 'btn' }, 'Open the guest list'))));
}

function guest(event, s, message) {
  const send = async (body, done) => {
    try {
      const saved = await ask('answer', { as: memory.get('host'), event: event.slug, id: s.id, ...body });
      await load(saved.status === 'approved' && !saved.emailed ? `${s.name} is approved, but the email didn’t send. Press “Send email again”.` : done);
    } catch (e) { message.textContent = e.message; message.scrollIntoView({ block: 'center' }); await null; }
  };
  const button = (words, body, done, quiet) => el('button', { class: `btn small${quiet ? ' quiet' : ''}`, onclick: (e) => { e.target.disabled = true; send(body, done).finally(() => { e.target.disabled = false; }); } }, words);
  const actions = ['cancelled', 'interested'].includes(s.status) ? [] : [
    s.status !== 'approved' && button('Approve', { status: 'approved' }, `${s.name} is in, and the address is on its way.`),
    s.status === 'requested' && button('Waiting list', { status: 'waitlist' }, `${s.name} is on the waiting list.`, true),
    s.status !== 'approved' && s.status !== 'declined' && button('Decline', { status: 'declined' }, `${s.name} is declined. They aren’t emailed.`, true),
    s.status === 'approved' && event.costPence !== 0 && el('label', { class: 'check' }, el('input', { type: 'checkbox', ...(s.paid && { checked: true }), onchange: (e) => send({ paid: e.target.checked }, `${s.name} is marked as ${e.target.checked ? 'paid' : 'not paid'}.`) }), `Paid${event.costPence ? ` ${pounds(event.costPence * s.party)}` : ''}`),
    s.status === 'approved' && button('Send email again', { resend: true }, `Email sent to ${s.name}.`, true),
  ];
  return el('article', { class: 'guest' }, el('div', {}, el('h4', {}, s.name), el('p', {}, `${seats(s.party)}. ${s.email}`),
    el('p', { class: s.dietary ? 'diet' : 'note' }, s.dietary ? `Can’t eat: ${s.dietary}` : 'No dietary needs listed'),
    s.status === 'approved' && !s.emailed && el('p', { class: 'msg' }, 'Email not sent')), el('div', { class: 'do' }, actions));
}

// The reminder, before the event, and the thank you, after it. Each goes once to everyone coming, on a second press.
function emails(event, coming, message) {
  const button = (kind, words, mark, wait) => {
    const due = coming.filter((s) => !s[mark]);
    const guests = due.length === 1 ? '1 guest' : `${due.length} guests`;
    let sure = false;
    const b = el('button', { class: 'btn small', disabled: Boolean(wait) || !due.length, onclick: async () => {
      if (!sure) { sure = true; b.textContent = `Yes, email ${guests}`; message.textContent = `This emails ${due.map((s) => s.name).join(', ')}. Press again to send.`; return; }
      b.disabled = true; b.textContent = 'Sending…';
      try {
        const r = await ask('tell', { as: memory.get('host'), event: event.slug, kind });
        await load([r.sent && `Sent to ${r.sent === 1 ? '1 guest' : `${r.sent} guests`}.`, r.failed && `${r.failed} didn’t send. Press the button again to retry.`, r.over && `Google’s daily limit is reached, so ${r.over} will have to wait until tomorrow.`].filter(Boolean).join(' ') || 'Everyone has already been emailed.');
      } catch (e) { await load(`${e.message} Check under the button who has been emailed before you try again.`); }
    } }, words);
    const sent = coming.length - due.length;
    return el('div', {}, b, el('p', { class: 'note' }, wait || (!coming.length ? 'No one is coming yet.' : !sent ? `Goes to ${guests}.` : due.length ? `Sent to ${sent}. Goes to the other ${due.length}.` : 'Sent to everyone.')));
  };
  const now = Date.now();
  return [el('h3', {}, 'Emails'), el('div', { class: 'row tell' },
    button('reminder', 'Send reminder', 'reminded', now >= Date.parse(event.starts) && 'The event has started.'),
    button('thanks', 'Send thank you', 'thanked', now < Date.parse(event.ends) && 'Ready once the event has finished.'))];
}

// An event without a date: how many could come on each day, then everyone who answered. Only the latest answer from each email counts.
function interest(event, message) {
  const people = [...new Map(event.seats.filter((s) => s.status === 'interested').map((s) => [s.email.toLowerCase(), s])).values()];
  const heads = (list) => list.reduce((n, s) => n + s.party, 0);
  const named = (s) => (s.party > 1 ? `${s.name} (${s.party})` : s.name);
  const count = (n) => (n === 1 ? '1 person' : `${n} people`);
  const days = event.dates.map((d) => ({ d, who: people.filter((s) => s.dates.includes(d)) }));
  const most = Math.max(...days.map(({ who }) => heads(who)));
  return el('section', {}, el('h2', {}, event.title), el('p', {}, 'No date yet'),
    el('div', { class: 'sum' }, el('span', {}, el('b', {}, count(heads(people))), ' interested')),
    el('div', { class: 'row' }, people.length > 0 && el('button', { class: 'btn quiet small', onclick: async () => {
      const list = people.map((s) => s.email).join(', ');
      try { await navigator.clipboard.writeText(list); message.textContent = 'Emails copied. Paste them into Bcc, so guests don’t see each other’s.'; } catch { message.textContent = list; }
    } }, 'Copy everyone’s email'), el('a', { href: `/lamlamtongue-${event.slug}/` }, 'Open the event page')),
    !people.length ? el('p', { class: 'lead' }, 'No one has sent their days yet.') : [
      el('h3', {}, 'Days'), el('table', { class: 'tally' }, el('tbody', {}, days.map(({ d, who }) => el('tr', { class: most && heads(who) === most && 'most' },
        el('th', { scope: 'row' }, `${weekday(d)} ${dayMonth(d)}`, event.notes?.[d] && el('small', {}, event.notes[d])), el('td', {}, el('b', {}, count(heads(who))), who.length > 0 && el('small', {}, who.map(named).join(', '))))))),
      el('h3', {}, 'Who’s interested'), people.map((s) => el('article', { class: 'guest' }, el('div', {}, el('h4', {}, s.name), el('p', {}, `${count(s.party)}. ${s.email}`), el('p', { class: 'note' }, s.dates.map((d) => `${weekday(d)} ${dayMonth(d)}`).join(', ')))))]);
}

async function load(done = '') {
  if (!memory.get('host')) return signIn();
  let events;
  try {
    const as = memory.get('host');
    const [codes, lists] = await Promise.all([ask('host', { as }), details.some((e) => e.registration || e.interest) ? ask('guests', { as }) : []]);
    events = details.map((e) => ({ ...e, seats: [], seatsLeft: e.capacity, ...lists.find((l) => l.slug === e.slug), code: (codes.find((c) => c.slug === e.slug)?.guestCode ?? '').replace(/^(\w{4})(\w{4})$/, '$1-$2') }));
  } catch (e) {
    if (e.status === 401) memory.set('host', null);
    return signIn(e.message);
  }
  const message = el('p', { class: 'msg', role: 'status' }, done);
  root.replaceChildren(el('h1', {}, 'Host page'), message, ...events.map((e) => {
    if (e.interest) return interest(e, message);
    const coming = e.seats.filter((s) => s.status === 'approved');
    const paid = coming.filter((s) => s.paid).reduce((n, s) => n + s.party, 0);
    const heads = e.capacity - e.seatsLeft;
    return el('section', {}, el('h2', {}, e.title), el('p', {}, `${day(e.starts)} at ${time(e.starts)}`),
      e.registration && el('div', { class: 'sum' }, el('span', {}, el('b', {}, `${heads} of ${e.capacity}`), ' seats taken'), e.costPence !== 0 && el('span', {}, el('b', {}, `${paid} of ${heads}`), ' paid')),
      el('p', {}, 'Photo code for guests: ', el('b', {}, e.code)),
      el('div', { class: 'row' }, el('button', { class: 'btn quiet small', onclick: async () => {
        const words = `Add your photos from the ${e.title}, and save everyone else’s: ${location.origin}/lamlamtongue-${e.slug}/\nYour code: ${e.code}`;
        try { await navigator.clipboard.writeText(words); message.textContent = 'Message copied. Anyone with the code can see and add photos.'; } catch { message.textContent = words; }
      } }, 'Copy message for guests'), el('a', { href: `/lamlamtongue-${e.slug}/` }, 'Open the event page')),
      e.registration && emails(e, coming, message),
      e.registration && !e.seats.length && el('p', { class: 'lead' }, 'No one has asked for a seat yet.'),
      groups.map(([status, title]) => { const list = e.seats.filter((s) => s.status === status); return list.length ? [el('h3', {}, title), ...list.map((s) => guest(e, s, message))] : []; }));
  }), el('div', { class: 'row' }, el('button', { class: 'link', onclick: () => { memory.set('host', null); signIn(); } }, 'Sign out on this device')));
}
load();
