import crypto from 'node:crypto';

/* ------------------------------------------------------------------ */
/*  Escaping & formatting                                              */
/* ------------------------------------------------------------------ */

export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function attr(value) {
  return esc(value);
}

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos'
});
const dateFmtShort = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos'
});
const timeFmt = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos'
});

export function fmtDate(iso) {
  if (!iso) return '—';
  return dateFmt.format(new Date(iso));
}

export function fmtDateShort(iso) {
  if (!iso) return '—';
  return dateFmtShort.format(new Date(iso));
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${dateFmtShort.format(d)} · ${timeFmt.format(d)}`;
}

export function fmtTime(iso) {
  if (!iso) return '—';
  return timeFmt.format(new Date(iso));
}

const DAY = 86_400_000;

export function relative(iso, now = Date.now()) {
  if (!iso) return '—';
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const future = diff >= 0;
  if (abs < 60_000) return 'now';
  if (abs < 3_600_000) {
    const m = Math.round(abs / 60_000);
    return future ? `in ${m} min` : `${m} min ago`;
  }
  if (abs < DAY) {
    const h = Math.round(abs / 3_600_000);
    return future ? `in ${h} hr${h === 1 ? '' : 's'}` : `${h} hr${h === 1 ? '' : 's'} ago`;
  }
  const d = Math.round(abs / DAY);
  if (d < 30) return future ? `in ${d} day${d === 1 ? '' : 's'}` : `${d} day${d === 1 ? '' : 's'} ago`;
  return fmtDateShort(iso);
}

export function dueLabel(iso, now = Date.now()) {
  const diff = new Date(iso).getTime() - now;
  if (diff < 0) return { text: `Due ${relative(iso, now)}`, tone: 'danger' };
  if (diff < 2 * DAY) return { text: dueIn(diff), tone: 'warn' };
  return { text: dueIn(diff), tone: 'muted' };
}

function dueIn(diff) {
  if (diff < 3_600_000) {
    const m = Math.max(1, Math.round(diff / 60_000));
    return `Due in ${m} min`;
  }
  if (diff < DAY) return `Due in ${Math.round(diff / 3_600_000)} hrs`;
  return `Due in ${Math.round(diff / DAY)} days`;
}

export function preferredName(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'there';
  const titled = /^(dr|prof|engr|mal|mrs|mr|miss|alhaji|hajiya)\.?$/i.test(parts[0]);
  return titled && parts[1] ? parts[1] : parts[0];
}

export function initials(name = '') {
  const words = String(name).split(/\s+/).filter(Boolean);
  const meaningful = words.filter(
    (w) => !/^(dr|prof|engr|mal|mrs|mr|miss|alhaji|hajiya)\.?$/i.test(w)
  );
  const source = meaningful.length ? meaningful : words;
  return source
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function percent(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export function gradeLetter(score) {
  if (score === null || score === undefined || Number.isNaN(score)) return '—';
  if (score >= 70) return 'A';
  if (score >= 60) return 'B';
  if (score >= 50) return 'C';
  if (score >= 45) return 'D';
  if (score >= 40) return 'E';
  return 'F';
}

export function gradeTone(score) {
  if (score === null || score === undefined) return 'muted';
  if (score >= 70) return 'success';
  if (score >= 50) return 'accent';
  if (score >= 40) return 'warn';
  return 'danger';
}

export function money(n) {
  return new Intl.NumberFormat('en-NG').format(n);
}

export function truncate(text, n = 120) {
  const s = String(text ?? '');
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

/* ------------------------------------------------------------------ */
/*  Crypto / sessions                                                  */
/* ------------------------------------------------------------------ */

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [scheme, salt, expected] = String(stored).split('$');
    if (scheme !== 'scrypt' || !salt || !expected) return false;
    const actual = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expected, 'hex');
    return actual.length === expectedBuf.length && crypto.timingSafeEqual(actual, expectedBuf);
  } catch {
    return false;
  }
}

export function newToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function safeEqual(a, b) {
  const ab = Buffer.from(String(a ?? ''));
  const bb = Buffer.from(String(b ?? ''));
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/* ------------------------------------------------------------------ */
/*  HTTP helpers                                                       */
/* ------------------------------------------------------------------ */

export function parseCookies(header = '') {
  const out = {};
  for (const chunk of header.split(';')) {
    const idx = chunk.indexOf('=');
    if (idx === -1) continue;
    const key = chunk.slice(0, idx).trim();
    const val = chunk.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export async function readBody(req, limit = 12 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'Upload is larger than the 10 MB limit.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/* Minimal multipart/form-data parser for one small file per request. */
export function parseMultipart(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!match) return { fields: {}, files: {} };
  const boundary = `--${(match[1] || match[2]).trim()}`;
  const raw = buffer.toString('latin1');
  const parts = raw.split(boundary).slice(1, -1);
  const fields = {};
  const files = {};

  for (let part of parts) {
    if (part.startsWith('\r\n')) part = part.slice(2);
    if (part.endsWith('\r\n')) part = part.slice(0, -2);
    const sep = part.indexOf('\r\n\r\n');
    if (sep === -1) continue;
    const headerBlock = part.slice(0, sep);
    const body = part.slice(sep + 4);
    const nameMatch = /name="([^"]*)"/i.exec(headerBlock);
    if (!nameMatch) continue;
    const name = nameMatch[1];
    const fileMatch = /filename="([^"]*)"/i.exec(headerBlock);
    if (fileMatch && fileMatch[1]) {
      files[name] = {
        filename: fileMatch[1],
        contentType: (/content-type:\s*([^\r\n]+)/i.exec(headerBlock) || [])[1] || 'application/octet-stream',
        buffer: Buffer.from(body, 'latin1')
      };
    } else {
      fields[name] = Buffer.from(body, 'latin1').toString('utf8');
    }
  }
  return { fields, files };
}

/* ------------------------------------------------------------------ */
/*  Misc                                                               */
/* ------------------------------------------------------------------ */

export const DEPARTMENTS = [
  'Computer Science',
  'Software Engineering',
  'Cyber Security',
  'Information Technology'
];

export const ALLOWED_UPLOADS = new Set([
  '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt', '.md', '.zip',
  '.png', '.jpg', '.jpeg', '.csv', '.xlsx'
]);

export function safeFilename(name) {
  return String(name)
    .replace(/[^\w.\- ]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(-80);
}

export function extname(name) {
  const m = /\.[a-z0-9]+$/i.exec(name || '');
  return m ? m[0].toLowerCase() : '';
}

export function pluralize(n, singular, plural = `${singular}s`) {
  return `${n} ${n === 1 ? singular : plural}`;
}

export function readString(body, key, max = 5000) {
  return String(body[key] ?? '').trim().slice(0, max);
}

export function toInt(value, fallback = 0) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}
