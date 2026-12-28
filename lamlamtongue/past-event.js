// A past event: its name, date and a line about it, then its photos in the candlelit look. Style: past-event.css, after menu.css.
//
//   import { pastEvent } from './past-event.js?v=1';
//   list.append(el('li', {}, pastEvent({ title, when, line, href, photos, frames })));
//
// title, when, line: text. href: the event's page; leave it out for no link.
// photos: JPEGs as base64 text, or a promise of them. One large and four small show, or one large and two small; none at all is fine.
// frames: optional, the running order and framing. Each is { mark, x, y, w, turn }: mark is the start of the photo's SHA-256 (see markOf),
//   x and y put its centre in the 3:2 tile, w is its width (all % of the tile), turn is degrees clockwise. Without x, y and w it's cropped to its middle.
import { el } from './api.js?v=3';
import { jpegUrl } from './drive.js?v=4';

export async function markOf(photo) {
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(photo)));
  return [...sum.subarray(0, 4)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Photos named in frames come first, in that order. The rest follow as they came.
async function arrange(photos, frames) {
  const marks = await Promise.all(photos.map(markOf));
  const place = (mark) => { const i = frames.findIndex((f) => f.mark === mark); return i < 0 ? frames.length : i; };
  return photos.map((photo, i) => ({ photo, place: place(marks[i]) })).sort((a, b) => a.place - b.place).map(({ photo, place: i }) => ({ photo, ...frames[i] }));
}

// Candlelight, as on Instagram: bright photos get the full warm shadow, photos already taken in the dark get none.
async function candlelight(img, tile) {
  await img.decode();
  const pen = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }).getContext('2d');
  pen.drawImage(img, 0, 0, 16, 16);
  const dots = pen.getImageData(0, 0, 16, 16).data;
  let light = 0;
  for (let i = 0; i < dots.length; i += 4) light += (0.2126 * dots[i] + 0.7152 * dots[i + 1] + 0.0722 * dots[i + 2]) / 256;
  tile.style.setProperty('--dusk', Math.min(1, Math.max(0, (light - 60) / 40)).toFixed(2));
}

function tile({ photo, x, y, w, turn = 0 }, alt) {
  const img = el('img', { src: jpegUrl(photo), alt });
  if (w) {
    img.className = 'framed';
    Object.assign(img.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, rotate: `${turn}deg` });
  }
  const node = el('span', {}, img);
  candlelight(img, node).catch(() => { /* It shows with the full shadow. */ });
  return node;
}

export function pastEvent({ title, when, line, href, photos = [], frames = [] }) {
  const strip = el('div', { class: 'strip', hidden: true });
  Promise.resolve(photos).then(async (all) => {
    const ready = await arrange(all, frames).catch(() => all.map((photo) => ({ photo })));
    strip.append(...ready.slice(0, ready.length >= 5 ? 5 : 3).map((p, i) => tile(p, `${title}, photo ${i + 1}`)));
    strip.hidden = !ready.length;
  }).catch(() => { /* The words stand without photos. */ });
  return el('article', { class: 'past-event' },
    el('div', {}, el('h3', {}, title), el('p', { class: 'when' }, when), line && el('p', {}, line), href && el('a', { class: 'link', href }, 'Menu and photos')),
    strip);
}
