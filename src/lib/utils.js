// ---------- small helpers used everywhere ----------
export const clsx = (...a) => a.filter(Boolean).join(' ');

export const uid = (p = 'id') =>
  `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;

export const genToken = () => 'TKN-' + Math.random().toString(36).slice(2, 8).toUpperCase();

export const slugify = (s = '') =>
  String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export const pad = (n, l = 4) => String(n).padStart(l, '0');
export const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const round2 = (n) => Math.round((num(n) + Number.EPSILON) * 100) / 100;
export const discountPct = (orig, offer) => (num(orig) > 0 ? Math.max(0, Math.round((1 - num(offer) / num(orig)) * 100)) : 0);

// ---------- dates (all local time, ISO-like strings) ----------
export const toISODate = (d) => {
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const todayStr = () => toISODate(new Date());
export const nowLocal = () => {
  const x = new Date();
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const addDays = (iso, n) => {
  const d = new Date((iso || todayStr()) + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return toISODate(d);
};
export const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(String(v).length === 10 ? v + 'T00:00:00' : v);
  if (isNaN(d)) return String(v);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};
export const fmtDateTime = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d)) return String(v);
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};
export const timeAgo = (v) => {
  const s = Math.floor((Date.now() - new Date(v).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};
export const monthKey = (v) => String(v || '').slice(0, 7);
export const monthLabel = (key) =>
  new Date(key + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short' });
export const dayNumber = (label) => {
  const m = String(label || '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 1;
};

// ---------- files ----------
export const downloadBlob = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

export const readAsDataURL = (file) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });

// Shrinks big photos so they fit inside the browser storage used by this demo.
export const compressImage = (file, max = 1100, quality = 0.74) =>
  new Promise(async (res, rej) => {
    try {
      const src = await readAsDataURL(file);
      if (file.type === 'image/svg+xml' || file.type === 'image/gif') return res(src);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = rej;
      img.src = src;
    } catch (e) {
      rej(e);
    }
  });

export const fileSize = (bytes) =>
  bytes > 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';

export const waLink = (phone, text = '') =>
  `https://wa.me/${String(phone || '').replace(/[^\d]/g, '')}${text ? '?text=' + encodeURIComponent(text) : ''}`;

// small SVG placeholder used by seed images (keeps demo data light)
export const placeholderImage = (label, hue = 210) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='400'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='hsl(${hue},70%,45%)'/><stop offset='1' stop-color='hsl(${(hue + 50) % 360},65%,55%)'/></linearGradient></defs><rect width='640' height='400' fill='url(#g)'/><circle cx='520' cy='90' r='46' fill='rgba(255,255,255,.25)'/><path d='M0 330 Q160 250 320 320 T640 290 V400 H0Z' fill='rgba(255,255,255,.22)'/><text x='32' y='362' font-family='Arial' font-size='40' font-weight='700' fill='white'>${label}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
};
