import { day, el } from './api.js?v=2';
import { ask, jpegUrl } from './drive.js?v=1';
import { events } from './events.js?v=1';

const next = document.querySelector('#next');
const past = document.querySelector('#past');
const list = past.querySelector('.past');
for (const e of events) {
  const poster = document.querySelector(`[data-slug="${e.slug}"]`);
  if (!poster) continue;
  if (e.phase === 'after') {
    const strip = el('div', { class: 'strip', hidden: true });
    ask('public', { event: e.slug }).then((photos) => {
      strip.append(...photos.slice(0, 3).map((p, i) => el('img', { src: jpegUrl(p), alt: `${e.title}, photo ${i + 1}` })));
      strip.hidden = !photos.length;
    }).catch(() => { /* The list works without photos. */ });
    list.append(el('li', {},
      el('div', {}, el('h3', {}, poster.querySelector('h3').textContent), el('p', { class: 'when' }, day(e.starts)), el('p', {}, poster.querySelector('.line').textContent),
        el('a', { class: 'link', href: poster.getAttribute('href') }, 'Menu and photos')),
      strip));
    poster.remove();
    continue;
  }
  poster.querySelector('.when').textContent = `${day(e.starts)}, ${e.area}`;
  poster.querySelector('.btn').textContent = e.phase === 'night' || !e.registration ? 'See the menu' : e.seatsLeft ? 'Save me a seat' : 'Join the waiting list';
  if (e.phase === 'before' && e.registration) poster.href += '#act';
}
document.querySelector('#quiet').hidden = Boolean(next.querySelector('.poster'));
past.hidden = !list.children.length;
