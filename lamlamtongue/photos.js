import { address, api, el, memory } from './api.js?v=1';

const photos = (n) => (n === 1 ? '1 photo' : `${n} photos`);

export async function photoWall(root, event, codes) {
  const path = `/events/${event.slug}/photos`;
  let as, list, failure;
  for (const code of codes) {
    try { list = await api('GET', path, { as: code }); as = code; break; } catch (e) { failure = e; if (e.status !== 401) break; }
  }
  const title = event.phase === 'night' ? 'Get this down you, then get it on camera' : 'The leftovers';
  if (!list) {
    const open = (await api('GET', '/public').catch(() => [])).filter((p) => p.event === event.slug);
    root.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, title),
      open.length > 0 && el('div', { class: 'wall' }, open.map((p, i) => el('img', { class: 'shot', src: address(`/public/${p.id}`), width: p.width, height: p.height, loading: 'lazy', alt: `${event.title}, photo ${i + 1}` }))),
      el('p', { class: 'lead' }, !failure || failure.status === 401 ? 'The rest are for the people who were there. Open the link Lam sent you to see them, download them and add your own.' : failure.message)));
    return;
  }
  const isHost = as === memory.get('host');
  const chosen = new Set();
  let choosing = false;
  const wall = el('div', { class: 'wall' });
  const empty = el('div', { class: 'empty' }, el('h3', {}, 'Nothing here yet'), el('p', {}, 'Go first. Blurry is fine.'));
  const count = el('p', { class: 'count' });
  const message = el('p', { class: 'msg', role: 'status' });
  const choose = el('button', { class: 'btn quiet small', onclick: () => { choosing = !choosing; chosen.clear(); draw(); } });
  const download = el('button', { class: 'btn small', onclick: async () => {
    download.disabled = true;
    message.textContent = '';
    try {
      const { path: file } = await api('POST', `/events/${event.slug}/downloads`, { as, body: choosing ? { ids: [...chosen] } : {} });
      location.href = address(file);
    } catch (e) { message.textContent = e.message; }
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
    for (const [i, f] of files.entries()) {
      message.textContent = `Adding photo ${i + 1} of ${files.length}. Keep this page open.`;
      try {
        list.push(await api('POST', path, { as, body: f, headers: { 'content-type': 'application/octet-stream', 'x-credit': encodeURIComponent(credit.value.trim()) } }));
        draw();
      } catch (e) { failed.push(`${f.name}: ${e.message}`); }
    }
    add.disabled = false;
    const done = files.length - failed.length;
    message.textContent = [done && `${photos(done)} added.`, failed.length && `${photos(failed.length)} didn’t make it. ${failed.slice(0, 3).join(' ')}`].filter(Boolean).join(' ');
  });

  const big = el('img', { alt: '' });
  const by = el('p');
  const save = el('a', {}, 'Download');
  const remove = el('button', { class: 'link' });
  const pick = el('button', { class: 'link' });
  const viewer = el('dialog', { 'aria-label': 'Photo' },
    el('div', { class: 'bar' }, by, el('button', { class: 'link', onclick: () => viewer.close() }, 'Close')),
    el('div', { class: 'stage' }, big),
    el('div', { class: 'bar' }, el('button', { class: 'link', onclick: () => step(-1) }, 'Previous'), save, pick, remove, el('button', { class: 'link', onclick: () => step(1) }, 'Next')));
  let at = 0;
  const step = (n) => show((at + n + list.length) % list.length);
  viewer.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
  function show(i) {
    at = i;
    const p = list[i];
    big.src = address(`/photos/${p.id}/full`);
    big.alt = p.credit ? `Photo by ${p.credit}` : 'Party photo';
    by.textContent = `${i + 1} of ${list.length}${p.credit ? `, by ${p.credit}` : ''}`;
    save.href = address(`/photos/${p.id}/full?download`);
    let sure = false;
    remove.hidden = !p.mine;
    remove.textContent = 'Remove';
    remove.onclick = async () => {
      if (!sure) { sure = true; remove.textContent = 'Remove for everyone?'; return; }
      try {
        await api('DELETE', `/photos/${p.id}`, { as });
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
      try { Object.assign(p, await api('PATCH', `/host/photos/${p.id}`, { as, body: { public: !p.public, noFaces: checked } })); show(i); draw(); } catch (e) { by.textContent = e.message; }
    };
    if (!viewer.open) viewer.showModal();
  }

  function draw() {
    empty.hidden = list.length > 0;
    tools.hidden = !list.length;
    wall.classList.toggle('choosing', choosing);
    wall.replaceChildren(...list.map((p, i) => el('button', {
      class: 'shot', 'aria-pressed': choosing ? String(chosen.has(p.id)) : null,
      onclick: () => { if (!choosing) return show(i); chosen.has(p.id) ? chosen.delete(p.id) : chosen.add(p.id); draw(); wall.children[i].focus(); },
    }, el('img', { src: address(`/photos/${p.id}/small`), width: p.width, height: p.height, loading: 'lazy', alt: p.credit ? `Photo ${i + 1} by ${p.credit}` : `Photo ${i + 1}` }), isHost && p.public && el('span', { class: 'flag' }, 'Public'), el('span', { class: 'tick', 'aria-hidden': 'true' }))));
    count.textContent = choosing ? `${chosen.size} chosen` : photos(list.length);
    choose.textContent = choosing ? 'Done' : 'Choose photos';
    download.textContent = choosing ? 'Download chosen' : 'Download all';
    download.disabled = choosing && !chosen.size;
  }
  const tools = el('div', { class: 'tools' }, count, choose, download);
  root.replaceChildren(el('div', { class: 'wrap' }, el('h2', {}, title),
    el('p', { class: 'lead' }, 'Hands, mess and mid-laugh moments, please.'),
    el('div', { class: 'field', style: 'max-width:340px' }, el('label', { for: 'credit' }, 'Your name (optional)'), credit),
    el('div', { class: 'row' }, add, picker), message,
    el('p', { class: 'note' }, 'Only guests can see these. Lam may make a few public, but only ones without faces. We remove location details, and you can take down your own photos from this device.'),
    tools, empty, wall), viewer);
  draw();
}
