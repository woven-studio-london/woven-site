import { day, el } from './api.js?v=3';
import { ask, jpegUrl } from './drive.js?v=4';
import { events } from './events.js?v=3';

// Candlelight, as on Instagram: bright photos get the full warm shadow, photos already taken in the dark get none.
async function candlelight(img, frame) {
  await img.decode();
  const pen = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }).getContext('2d');
  pen.drawImage(img, 0, 0, 16, 16);
  const dots = pen.getImageData(0, 0, 16, 16).data;
  let light = 0;
  for (let i = 0; i < dots.length; i += 4) light += (0.2126 * dots[i] + 0.7152 * dots[i + 1] + 0.0722 * dots[i + 2]) / 256;
  frame.style.setProperty('--dusk', Math.min(1, Math.max(0, (light - 60) / 40)).toFixed(2));
}

async function inOrder(photos, order = []) {
  const marks = await Promise.all(photos.map(async (p) => {
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(p)));
    return [...sum.subarray(0, 4)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }));
  const place = (mark) => { const i = order.findIndex((o) => o.mark === mark); return i < 0 ? order.length : i; };
  return photos.map((photo, i) => ({ photo, place: place(marks[i]) })).sort((a, b) => a.place - b.place).map(({ photo, place: i }) => ({ photo, ...order[i] }));
}

const next = document.querySelector('#next');
const past = document.querySelector('#past');
const list = past.querySelector('.past');
for (const e of events) {
  const poster = document.querySelector(`[data-slug="${e.slug}"]`);
  if (!poster) continue;
  if (e.phase === 'after') {
    const strip = el('div', { class: 'strip', hidden: true });
    ask('public', { event: e.slug }).then((photos) => inOrder(photos, e.photos).catch(() => photos.map((photo) => ({ photo })))).then((photos) => {
      // One large and four small, or one large and two small. In between, the extras wait.
      strip.append(...photos.slice(0, photos.length >= 5 ? 5 : 3).map(({ photo, x, y, w, turn = 0 }, i) => {
        const img = el('img', { src: jpegUrl(photo), alt: `${e.title}, photo ${i + 1}` });
        if (w) {
          img.className = 'framed';
          Object.assign(img.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, rotate: `${turn}deg` });
        }
        const frame = el('span', {}, img);
        candlelight(img, frame).catch(() => { /* It shows with the full shadow. */ });
        return frame;
      }));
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
  poster.querySelector('.btn').textContent = e.phase === 'night' || !e.registration ? 'See the menu' : 'Save me a seat';
  if (e.phase === 'before' && e.registration) poster.href += '#act';
}
if (events.some((e) => e.phase === 'before' && e.registration)) ask('seats').then((list) => {
  for (const e of list) if (e.seatsLeft === 0) { const button = document.querySelector(`#next [data-slug="${e.slug}"][href$="#act"] .btn`); if (button) button.textContent = 'Join the waiting list'; }
}).catch(() => { /* The page works without a count. */ });
document.querySelector('#quiet').hidden = Boolean(next.querySelector('.poster'));
past.hidden = !list.children.length;
