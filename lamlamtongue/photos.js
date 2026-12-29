import { el, memory } from './api.js?v=3';
import { add as send, ask, jpegUrl, prepare, saveFile, toBlob, zip } from './drive.js?v=4';

const PART = 40;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
async function each(items, together, work) {
  const waiting = items.entries();
  await Promise.all(Array.from({ length: together }, async () => { for (const [i, item] of waiting) await work(item, i); }));
}
// Opening a full-size photo takes a lot of memory, and an iPhone closes a page that opens several together, so they take turns.
let turn = Promise.resolve();
const inTurn = (job) => { const mine = turn.then(job); turn = mine.catch(() => {}); return mine; };
// The mark moving above one line that says what's happening. It slides out once, then its sway loops until the
// work is done (event.css), as the brand guideline asks of loading screens.
const moving = fetch(new URL('brand/mark-animated.svg', import.meta.url)).then((r) => r.text()).then((t) => new DOMParser().parseFromString(t, 'image/svg+xml').documentElement).catch(() => null);
const mark = (words) => {
  const box = el('div', { class: 'wait-mark', 'aria-hidden': 'true' });
  moving.then((svg) => { if (svg?.localName === 'svg') box.append(document.importNode(svg, true)); });
  return [box, el('p', { role: 'status' }, words)];
};
// In the page, for a section still on its way.
export const waiting = (words) => el('div', { class: 'waiting' }, mark(words));
// Over the whole screen, as Woven's LoadingOverlay: it appears after 400 ms, stays at least 1400 ms, and nothing under it can be pressed.
export function overlay(words) {
  const box = el('dialog', { class: 'overlay', 'aria-label': 'Please wait', oncancel: (e) => e.preventDefault() }, mark(words));
  let shown = 0;
  const timer = setTimeout(() => { document.body.append(box); box.showModal(); shown = Date.now(); }, 400);
  return {
    say(next) { box.querySelector('p').textContent = next; },
    async done() {
      clearTimeout(timer);
      if (!shown) return;
      await new Promise((r) => { setTimeout(r, Math.max(0, 1400 - (Date.now() - shown))); });
      box.close();
      box.remove();
    },
  };
}
const photos = (n) => (n === 1 ? '1 photo' : `${n} photos`);

// Guests type the code from Lam's message. Capitals, spaces and the dash don't matter.
function codeForm(root, event) {
  const input = el('input', { id: 'code', required: true, maxlength: 20, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-describedby': 'code-msg' });
  const message = el('p', { class: 'msg', id: 'code-msg', role: 'alert' });
  const button = el('button', { class: 'btn' }, 'Open the photos');
  return el('form', { class: 'code', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const code = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) { message.textContent = 'Type your code first.'; return input.focus(); }
    button.disabled = true;
    message.textContent = 'Checking.';
    try {
      await ask('list', { event: event.slug, as: code });
      memory.set(`guest-${event.slug}`, code);
      await photoWall(root, event, [code]);
      root.querySelector('.btn')?.focus({ preventScroll: true });
    } catch (err) {
      message.textContent = err.status === 401 ? 'That code isn’t right. Check it and try again.' : err.message;
      button.disabled = false;
      input.focus();
    }
  } }, el('div', { class: 'field' }, el('label', { for: 'code' }, 'Your code'), input), message, el('div', { class: 'row' }, button));
}

export const wallTitle = (event) => (event.phase === 'night' ? 'Get this down you, then get it on camera' : 'The leftovers');

export async function photoWall(root, event, codes) {
  let as, list, failure;
  for (const code of codes) {
    try { list = await ask('list', { event: event.slug, as: code }); as = code; break; } catch (e) { failure = e; if (e.status !== 401) break; }
  }
  const title = wallTitle(event);
  if (!list) {
    const open = await ask('public', { event: event.slug }).catch(() => []);
    root.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, title),
      open.length > 0 && el('div', { class: 'wall' }, open.map((p, i) => el('img', { class: 'shot', src: jpegUrl(p), alt: `${event.title}, photo ${i + 1}` }))),
      el('p', { class: 'lead' }, !failure || failure.status === 401 ? 'Photos are for the people at the table. Type the code Lam sent you to see them, download them and add your own.' : failure.message),
      (!failure || failure.status === 401) && codeForm(root, event)));
    return;
  }
  const isHost = as === memory.get('host');
  const chosen = new Set();
  let choosing = false;
  let saving = false;
  let part = 0;
  const full = async (p) => toBlob(await ask('photo', { event: event.slug, as, id: p.id }));
  // Previews arrive in batches, for the photos near the screen.
  const previews = new Map();
  const wanted = new Set();
  let flush;
  const near = new IntersectionObserver((seen) => {
    for (const s of seen) if (s.isIntersecting) { near.unobserve(s.target); if (!previews.has(s.target.dataset.id)) wanted.add(s.target.dataset.id); }
    clearTimeout(flush);
    flush = setTimeout(() => {
      const ids = [...wanted];
      wanted.clear();
      for (let i = 0; i < ids.length; i += 12) loadPreviews(ids.slice(i, i + 12));
    }, 120);
  }, { rootMargin: '600px' });
  async function loadPreviews(ids) {
    let got = {};
    try { got = await ask('previews', { event: event.slug, as, ids }); } catch { /* The photo still opens. */ }
    for (const id of ids) {
      if (got[id]) previews.set(id, jpegUrl(got[id]));
      const img = wall.querySelector(`[data-id="${id}"]`);
      if (img && got[id]) img.src = previews.get(id);
    }
  }
  const wall = el('div', { class: 'wall' });
  const empty = el('div', { class: 'empty' }, el('h3', {}, 'Nothing here yet'), el('p', {}, 'Go first. Blurry is fine.'));
  const count = el('p', { class: 'count' });
  const message = el('p', { class: 'msg', role: 'status' });
  const choose = el('button', { class: 'btn quiet small', onclick: () => { choosing = !choosing; part = 0; chosen.clear(); draw(); } });
  const download = el('button', { class: 'btn small', onclick: async () => {
    const wanted = choosing ? list.filter((p) => chosen.has(p.id)) : list;
    // Phones run out of memory on a huge zip, so a long list comes in parts.
    const parts = Math.ceil(wanted.length / PART);
    if (part >= parts) part = 0;
    const from = part * PART;
    const batch = wanted.slice(from, from + PART);
    saving = true;
    draw();
    try {
      const files = new Array(batch.length);
      let done = 0;
      message.textContent = `Getting photo 1 of ${batch.length}. Keep this page open.`;
      await each(batch, 6, async (p, i) => {
        files[i] = { name: `lam-lam-tongue-${String(from + i + 1).padStart(3, '0')}.jpg`, blob: await full(p) };
        done += 1;
        message.textContent = `Got ${done} of ${batch.length}. Keep this page open.`;
      });
      saveFile(await zip(files), `lam-lam-tongue-${event.slug}${parts > 1 ? `-${part + 1}` : ''}.zip`);
      part += 1;
      message.textContent = part < parts ? `Part ${part} of ${parts} is saved. Press again for the next one.` : `${photos(wanted.length)} saved.`;
      if (part >= parts) part = 0;
    } catch (e) { message.textContent = e.message; }
    saving = false;
    draw();
  } });

  const credit = el('input', { maxlength: 60, autocomplete: 'name', id: 'credit' });
  credit.value = memory.get('credit') ?? '';
  // Asking for these types makes an iPhone hand over JPEGs rather than HEIC.
  const picker = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, hidden: true });
  const add = el('button', { class: 'btn', onclick: () => picker.click() }, 'Add photos');
  picker.addEventListener('change', async () => {
    const files = [...picker.files];
    picker.value = '';
    if (!files.length) return;
    memory.set('credit', credit.value.trim());
    add.disabled = true;
    const failed = [];
    let settled = 0;
    message.textContent = '';
    const line = () => `Adding photo ${Math.min(settled + failed.length + 1, files.length)} of ${files.length}. Keep this page open.`;
    const cover = overlay(line());
    const tell = () => cover.say(line());
    await each(files, 6, async (f) => {
      try {
        const ready = await inTurn(() => prepare(f));
        const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
        const saved = await send({ event: event.slug, as, id, credit: credit.value.trim(), ...ready });
        previews.set(id, jpegUrl(ready.small));
        list.push(saved);
        settled += 1;
        draw();
      } catch (e) { failed.push(`${f.name}: ${e.message}`); }
      tell();
    });
    await cover.done();
    add.disabled = false;
    const done = files.length - failed.length;
    message.textContent = [done && `${photos(done)} added.`, failed.length && `${photos(failed.length)} didn’t make it. ${failed.slice(0, 3).join(' ')}`].filter(Boolean).join(' ');
  });

  const big = el('img', { alt: '' });
  const by = el('p');
  const save = el('button', { class: 'link' }, 'Download');
  const remove = el('button', { class: 'link' });
  const pick = el('button', { class: 'link' });
  const viewer = el('dialog', { 'aria-label': 'Photo' },
    el('div', { class: 'bar' }, by, el('button', { class: 'link', onclick: () => viewer.close() }, 'Close')),
    el('div', { class: 'stage' }, big),
    el('div', { class: 'bar' }, el('button', { class: 'link', onclick: () => step(-1) }, 'Previous'), save, pick, remove, el('button', { class: 'link', onclick: () => step(1) }, 'Next')));
  let at = 0;
  let shown = '';
  const step = (n) => show((at + n + list.length) % list.length);
  viewer.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
  function show(i) {
    at = i;
    const p = list[i];
    // The preview shows at once and the full photo replaces it when it arrives.
    big.src = previews.get(p.id) ?? '';
    const ready = full(p);
    ready.then((blob) => {
      if (list[at] !== p) return;
      URL.revokeObjectURL(shown);
      shown = URL.createObjectURL(blob);
      big.src = shown;
    }).catch((e) => { if (list[at] === p) by.textContent = e.message; });
    big.alt = p.credit ? `Photo by ${p.credit}` : 'Party photo';
    by.textContent = `${i + 1} of ${list.length}${p.credit ? `, by ${p.credit}` : ''}`;
    save.disabled = false;
    save.onclick = async () => {
      save.disabled = true;
      try { saveFile(await ready, `lam-lam-tongue-${p.id.slice(0, 6)}.jpg`); } catch (e) { by.textContent = e.message; }
      save.disabled = false;
    };
    let sure = false;
    remove.hidden = !p.mine;
    remove.textContent = 'Remove';
    remove.onclick = async () => {
      if (!sure) { sure = true; remove.textContent = 'Remove for everyone?'; return; }
      try {
        await ask('remove', { event: event.slug, as, id: p.id });
        list = list.filter((x) => x !== p);
        chosen.delete(p.id);
        viewer.close();
        draw();
        message.textContent = 'Photo removed.';
      } catch (e) { by.textContent = e.message; }
    };
    pick.hidden = !isHost;
    let checked = false;
    pick.textContent = p.public ? 'Make private' : 'Make public';
    pick.onclick = async () => {
      if (!p.public && !checked) { checked = true; pick.textContent = 'No faces? Make public'; return; }
      try { Object.assign(p, await ask('share', { event: event.slug, as, id: p.id, public: !p.public, noFaces: checked })); show(i); draw(); } catch (e) { by.textContent = e.message; }
    };
    if (!viewer.open) viewer.showModal();
  }

  function draw() {
    empty.hidden = list.length > 0;
    tools.hidden = !list.length;
    wall.classList.toggle('choosing', choosing);
    wall.replaceChildren(...list.map((p, i) => el('button', {
      class: 'shot', 'aria-pressed': choosing ? String(chosen.has(p.id)) : null,
      onclick: () => { if (!choosing) return show(i); part = 0; chosen.has(p.id) ? chosen.delete(p.id) : chosen.add(p.id); draw(); wall.children[i].focus(); },
    }, el('img', { 'data-id': p.id, src: previews.get(p.id) ?? BLANK, width: p.width, height: p.height, alt: p.credit ? `Photo ${i + 1} by ${p.credit}` : `Photo ${i + 1}` }), isHost && p.public && el('span', { class: 'flag' }, 'Public'), el('span', { class: 'tick', 'aria-hidden': 'true' }))));
    count.textContent = choosing ? `${chosen.size} chosen` : photos(list.length);
    choose.textContent = choosing ? 'Done' : 'Choose photos';
    download.textContent = saving ? 'Getting photos' : part ? `Download part ${part + 1}` : choosing ? 'Download chosen' : 'Download all';
    download.disabled = saving || (choosing && !chosen.size);
    choose.disabled = saving;
    near.disconnect();
    for (const img of wall.querySelectorAll('[data-id]')) if (!previews.has(img.dataset.id)) near.observe(img);
  }
  const tools = el('div', { class: 'tools' }, count, choose, download);
  root.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, title),
    el('p', { class: 'lead' }, 'Hands, mess and mid-laugh moments. Share your photos with us.'),
    el('div', { class: 'field', style: 'max-width:340px' }, el('label', { for: 'credit' }, 'Your name (optional)'), credit),
    el('div', { class: 'row' }, add, picker), message,
    tools, empty, wall), viewer);
  draw();
}
