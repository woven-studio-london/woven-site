import { day, el } from './api.js?v=3';
import { ask } from './drive.js?v=4';
import { events } from './events.js?v=4';
import { pastEvent } from './past-event.js?v=1';

const next = document.querySelector('#next');
const past = document.querySelector('#past');
const list = past.querySelector('.past');
for (const e of events) {
  const poster = document.querySelector(`[data-slug="${e.slug}"]`);
  if (!poster) continue;
  if (e.interest) { // Its poster already says there's no date.
    if (e.phase === 'after') poster.remove();
    continue;
  }
  if (e.phase === 'after') {
    list.append(el('li', {}, pastEvent({
      title: poster.querySelector('h3').textContent, when: day(e.starts), line: poster.querySelector('.line').textContent, href: poster.getAttribute('href'),
      photos: ask('public', { event: e.slug }), frames: e.photos,
    })));
    poster.remove();
    continue;
  }
  poster.querySelector('.when').textContent = `${day(e.starts)}, ${e.area}`;
  poster.querySelector('.btn').textContent = e.phase === 'night' || !e.registration ? 'See the menu' : 'Save me a seat';
  if (e.phase === 'before' && e.registration) poster.href += '#act';
}
if (events.some((e) => e.phase === 'before' && e.registration)) ask('seats').then((list) => {
  for (const e of list) if (e.seatsLeft === 0) { const button = document.querySelector(`#next [data-slug="${e.slug}"][href$="#act"] .btn`); if (button) button.textContent = 'Join the waiting list'; }
}).catch(() => { /* The page works without a count. */ });
document.querySelector('#quiet').hidden = Boolean(next.querySelector('.poster'));
past.hidden = !list.children.length;

// The sheep waits until its poster is on screen, so it never plays unseen or alongside the logo's tongue.
const sheep = next.querySelector('.sheep');
if (sheep) {
  sheep.classList.add('later');
  new IntersectionObserver((seen, watch) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    sheep.classList.remove('later');
    watch.disconnect();
  }, { threshold: .4 }).observe(sheep);
}
