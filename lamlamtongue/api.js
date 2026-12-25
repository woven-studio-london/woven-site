// Talks to the guest list. Personal links carry their code after the #, which browsers never send to a server.
const base = document.querySelector('meta[name=llt-api]')?.content;

export const memory = {
  get(key) { try { return localStorage.getItem(`llt-${key}`); } catch { return null; } },
  set(key, value) { try { value == null ? localStorage.removeItem(`llt-${key}`) : localStorage.setItem(`llt-${key}`, value); } catch { /* private browsing */ } },
};
export let uploader = memory.get('uploader');
if (!uploader) {
  uploader = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
  memory.set('uploader', uploader);
}

export async function api(method, path, { as, body, headers } = {}) {
  let res;
  try {
    res = await fetch(base + path, {
      method,
      headers: { ...(as && { authorization: `Bearer ${as}`, 'x-uploader': uploader }), ...headers },
      body: body instanceof Blob ? body : body && JSON.stringify(body),
    });
  } catch { throw Object.assign(new Error('We can’t reach the kitchen. Check your connection and try again.'), { status: 0 }); }
  const type = res.headers.get('content-type') ?? '';
  const data = type.includes('json') ? await res.json() : await res.blob();
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'Something went wrong. Please try again.'), { status: res.status });
  return data;
}
export const address = (path) => base + path;

// el('p', { class: 'note' }, 'text', child): text is always set as text, never as HTML.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return node;
}

export const pounds = (pence) => `£${pence % 100 ? (pence / 100).toFixed(2) : pence / 100}`;
const format = (options) => (iso) => new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'Europe/London' }).format(new Date(iso));
export const day = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const clock = format({ hour: 'numeric', minute: '2-digit', hour12: true });
export const time = (iso) => clock(iso).replace(':00', '').replace(/\s/g, '').toLowerCase();
export const seats = (n) => (n === 1 ? '1 seat' : `${n} seats`);
