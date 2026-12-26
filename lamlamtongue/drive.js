// Talks to the script (woven-lamlamtongue/drive), which keeps the photos and guest lists in private Drive folders.
import { uploader } from './api.js?v=3';
const script = document.querySelector('meta[name=llt-photos]').content;
const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });

export async function ask(what, data = {}) {
  for (let turn = 0; ; turn++) {
    let answer;
    try {
      // Plain text, so the browser sends it straight away: the script can't answer a preflight.
      const res = await fetch(script, { method: 'POST', body: JSON.stringify({ do: what, uploader, ...data, ...(turn && { again: true }) }) });
      answer = await res.json();
    } catch { answer = { status: 0, error: 'We can’t reach the kitchen. Check your connection and try again.' }; }
    if (answer.ok) return answer.data;
    if (turn < 2 && (answer.status === 0 || answer.status === 500)) { await pause(800 * (turn + 1) + Math.random() * 600); continue; }
    throw Object.assign(new Error(answer.error), { status: answer.status });
  }
}
export const jpegUrl = (text) => `data:image/jpeg;base64,${text}`;
export const toBlob = (text) => new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
export function saveFile(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

const text = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
async function open(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* Older Safari. */ }
  const img = new Image();
  const url = URL.createObjectURL(file);
  try { img.src = url; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}
// Safari adds its own details block to every JPEG it draws, and the script refuses any photo that has one. Drop those blocks (Exif, XMP, IPTC).
async function bare(blob) {
  const b = new Uint8Array(await blob.arrayBuffer());
  const keep = [b.subarray(0, 2)];
  let i = 2;
  while (i < b.length - 4 && b[i] === 0xff && b[i + 1] !== 0xda) {
    const next = i + 2 + b[i + 2] * 256 + b[i + 3];
    if (b[i + 1] !== 0xe1 && b[i + 1] !== 0xed) keep.push(b.subarray(i, next));
    i = next;
  }
  return new Blob([...keep, b.subarray(i)], { type: 'image/jpeg' });
}
async function draw(image, longest, quality) {
  const w = image.naturalWidth ?? image.width;
  const h = image.naturalHeight ?? image.height;
  const scale = Math.min(1, longest / Math.max(w, h));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(w * scale), height: Math.round(h * scale) });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => { canvas.toBlob(r, 'image/jpeg', quality); });
  const size = { width: canvas.width, height: canvas.height };
  canvas.width = 0; // Safari holds on to canvas memory otherwise.
  if (!blob) throw new Error('empty');
  return { blob: await bare(blob), ...size };
}
// Redrawing a photo here drops its details, such as where it was taken, before it leaves the phone.
export async function prepare(file) {
  let image;
  try {
    image = await open(file);
    const full = await draw(image, 3200, 0.86);
    let small;
    for (const [side, quality] of [[720, 0.72], [600, 0.6], [440, 0.5], [320, 0.4]]) { small = await draw(image, side, quality); if (small.blob.size < 72000) break; }
    return { full: full.blob, small: await text(small.blob), width: full.width, height: full.height };
  } catch { throw new Error('We couldn’t open that photo. JPEG, PNG and WebP work.'); } finally { image?.close?.(); }
}

// The script opens a slot in Drive, the photo goes straight there, and the script then checks it.
export async function add({ full, ...details }) {
  for (let turn = 0; ; turn++) {
    const { slot } = await ask('start', { ...details, bytes: full.size, ...(turn && { again: true }) });
    if (slot) try { await fetch(slot, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: full }); } catch { /* finish knows whether it arrived. */ }
    try { return await ask('finish', details); } catch (e) { if (e.status !== 409 || turn === 2) throw e; }
  }
}

// A plain zip: JPEGs don't shrink, so the photos go in as they are.
const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (bytes) => { let c = -1; for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
export async function zip(files) {
  const parts = [], index = [];
  let at = 0;
  for (const { name, blob } of files) {
    const title = new TextEncoder().encode(name);
    const sum = crc(new Uint8Array(await blob.arrayBuffer()));
    const head = (central) => {
      const v = new DataView(new ArrayBuffer(central ? 46 : 30));
      const o = central ? 2 : 0;
      v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
      if (central) v.setUint16(4, 20, true);
      v.setUint16(4 + o, 20, true); v.setUint16(6 + o, 0x800, true); v.setUint16(12 + o, 0x21, true);
      v.setUint32(14 + o, sum, true); v.setUint32(18 + o, blob.size, true); v.setUint32(22 + o, blob.size, true); v.setUint16(26 + o, title.length, true);
      if (central) v.setUint32(42, at, true);
      return v;
    };
    index.push(head(true), title);
    parts.push(head(false), title, blob);
    at += 30 + title.length + blob.size;
  }
  const size = index.reduce((n, x) => n + x.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...index, end], { type: 'application/zip' });
}
