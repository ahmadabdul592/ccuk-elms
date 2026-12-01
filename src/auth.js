import { db } from './db.js';
import { parseCookies, newToken, safeEqual } from './lib.js';

const SESSION_COOKIE = 'elms_sid';
const SESSION_TTL = 1000 * 60 * 60 * 8; // 8 hours
const MAX_ATTEMPTS = 6;
const ATTEMPT_WINDOW = 1000 * 60 * 10;

/* Very light in-memory throttle, sufficient for a single-node deployment. */
const attempts = new Map();

export function throttleKey(req, email) {
  const ip = req.socket.remoteAddress || 'local';
  return `${ip}:${String(email || '').toLowerCase()}`;
}

export function isLocked(key) {
  const entry = attempts.get(key);
  if (!entry) return false;
  if (Date.now() - entry.first > ATTEMPT_WINDOW) {
    attempts.delete(key);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

export function recordFailure(key) {
  const entry = attempts.get(key);
  if (!entry || Date.now() - entry.first > ATTEMPT_WINDOW) {
    attempts.set(key, { first: Date.now(), count: 1 });
  } else {
    entry.count += 1;
  }
}

export function clearFailures(key) {
  attempts.delete(key);
}

export function createSession(userId) {
  const id = newToken(32);
  const csrf = newToken(24);
  const expires = new Date(Date.now() + SESSION_TTL).toISOString();
  db.prepare(
    'INSERT INTO sessions (id, user_id, csrf, created_at, expires_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, userId, csrf, new Date().toISOString(), expires);
  return { id, csrf, expires };
}

export function destroySession(id) {
  if (!id) return;
  db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
}

export function getSession(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const sid = cookies[SESSION_COOKIE];
  if (!sid) return null;
  const row = db
    .prepare(
      `SELECT s.id AS sid, s.csrf AS session_csrf, s.expires_at AS session_expires, u.*
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`
    )
    .get(sid);
  if (!row) return null;
  if (new Date(row.session_expires).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);
    return null;
  }
  if (row.status !== 'active') return null;
  return row;
}

export function checkCsrf(session, token) {
  if (!session) return false;
  return safeEqual(session.session_csrf ?? session.csrf, token);
}

export function sessionCookie(id) {
  return `${SESSION_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`;
}

export function clearCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export { SESSION_COOKIE };
