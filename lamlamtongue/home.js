import { address, api, day, el } from './api.js?v=1';

const next = document.querySelector('#next');
const past = document.querySelector('#past');
const list = past.querySelector('.past');
try {
  const [events, photos] = await Promise.all([api('GET', '/events'), api('GET', '/public').catch(() => [])]);
  for (const e of events) {
    const poster = document.querySelector(`[data-slug="${e.slug}"]`);
    if (!poster) continue;
    if (e.phase === 'after') {
      const shown = photos.filter((p) => p.event === e.slug).slice(0, 3);
      list.prepend(el('li', {},
        el('div', {}, el('h3', {}, poster.querySelector('h3').textContent), el('p', { class: 'when' }, day(e.starts)), el('p', {}, poster.querySelector('.line').textContent),
          el('a', { class: 'link', href: poster.getAttribute('href') }, 'Menu and photos')),
        shown.length > 0 && el('div', { class: 'strip' }, shown.map((p, i) => el('img', { src: address(`/public/${p.id}`), width: p.width, height: p.height, loading: 'lazy', alt: `${e.title}, photo ${i + 1}` })))));
      poster.remove();
      continue;
    }
    poster.querySelector('.when').textContent = `${day(e.starts)}, ${e.area}`;
    poster.querySelector('.btn').textContent = e.phase === 'night' || !e.registration ? 'See the menu' : e.seatsLeft ? 'Save me a seat' : 'Join the waiting list';
    if (e.phase === 'before' && e.registration) poster.href += '#act';
  }
} catch { /* The poster still links to its event. */ }
document.querySelector('#quiet').hidden = Boolean(next.querySelector('.poster'));
past.hidden = !list.children.length;
