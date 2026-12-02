import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { db, ROOT, STORAGE_DIR } from './db.js';
import {
  esc, fmtDate, fmtDateTime, relative, preferredName, hashPassword, verifyPassword, safeEqual,
  parseCookies, readBody, parseMultipart, HttpError, newToken, safeFilename, extname,
  ALLOWED_UPLOADS, readString, toInt, DEPARTMENTS
} from './lib.js';
import {
  createSession, destroySession, getSession, checkCsrf, sessionCookie, clearCookie,
  throttleKey, isLocked, recordFailure, clearFailures, SESSION_COOKIE
} from './auth.js';
import { getCourse, listCourses, listMyCourses, listTeachingCourses, canManage, isEnrolled, courseProgressForStudent, listClassSessions } from './data.js';
import {
  getUser, listMaterials, getMaterial, listAnnouncementsFor, listCourseAnnouncements,
  listThreads, getThread, listReplies, listAssignments, getAssignment, getSubmission,
  listSubmissions, listQuizzes, getQuiz, listQuestions, getAttempt, listAttempts,
  gradingQueue, instructorOverview, adminOverview, courseReport, facultyReport,
  listUsers, listAllCoursesAdmin
} from './data.js';
import { errorPage, landingPage, loginPage, registerPage } from './pages/public.js';
import { dashboardPage } from './pages/dashboard.js';
import {
  coursesPage, coursePage, assignmentPage, quizIntroPage, quizTakePage, quizResultPage,
  gradesPage, gradingPage, forumPage, threadPage
} from './pages/learn.js';
import { reportsPage, courseReportPage, adminUsersPage, profilePage } from './pages/admin.js';

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

const GUEST_COOKIE = 'elms_csrf';
const dashboardClients = new Set();

function broadcastDashboardUpdate() {
  const message = `event: dashboard-update\ndata: ${Date.now()}\n\n`;
  for (const client of dashboardClients) {
    if (client.destroyed || client.writableEnded) {
      dashboardClients.delete(client);
      continue;
    }
    client.write(message);
  }
}

/* ------------------------------------------------------------------ */
/*  Response helpers                                                   */
/* ------------------------------------------------------------------ */

function securityHeaders() {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; form-action 'self'; base-uri 'self'; frame-ancestors 'self'"
  };
}

function send(res, status, body, headers = {}) {
  if (res.writableEnded) return;
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    ...securityHeaders(),
    ...headers
  });
  res.end(body);
}

function redirect(res, location, message, tone = 'ok', extraHeaders = {}) {
  const url = new URL(location, 'http://local');
  if (message) url.searchParams.set(tone === 'error' ? 'err' : 'ok', message);
  res.writeHead(302, {
    Location: url.pathname + url.search,
    ...securityHeaders(),
    ...extraHeaders
  });
  res.end();
}

function flashFrom(url) {
  const ok = url.searchParams.get('ok');
  const err = url.searchParams.get('err');
  return {
    flashMsg: ok ? ok.slice(0, 200) : err ? err.slice(0, 200) : '',
    flashTone: err ? 'error' : 'success'
  };
}

function isMultipart(req) {
  return (req.headers['content-type'] || '').includes('multipart/form-data');
}

function parseWhen(value) {
  const s = String(value || '').trim();
  if (!s) return null;
  const d = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}:00+01:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function validExternalUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function saveUpload(file, dir) {
  if (!file || !file.filename) return null;
  if (file.buffer.length > 10 * 1024 * 1024) throw new HttpError(413, 'Files must be 10 MB or smaller.');
  const ext = extname(file.filename);
  if (!ALLOWED_UPLOADS.has(ext)) throw new HttpError(400, 'That file type is not allowed. Use PDF, Word, PowerPoint, text, ZIP or an image.');
  const stored = `${newToken(8)}${ext}`;
  fs.writeFileSync(path.join(STORAGE_DIR, dir, stored), file.buffer);
  return { stored: `${dir}/${stored}`, original: safeFilename(file.filename) };
}

function requireUser(ctx) {
  if (!ctx.user) throw new HttpError(401, 'Please sign in to continue.');
  return ctx.user;
}

function requireRole(ctx, roles) {
  const user = requireUser(ctx);
  if (!roles.includes(user.role)) throw new HttpError(403, 'Your account does not have permission to open that page.');
  return user;
}

/* ------------------------------------------------------------------ */
/*  Request context                                                    */
/* ------------------------------------------------------------------ */

function guestCsrf(req, res) {
  const cookies = parseCookies(req.headers.cookie || '');
  let token = cookies[GUEST_COOKIE];
  if (!token || token.length < 20) {
    token = newToken(24);
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    res.setHeader('Set-Cookie', `${GUEST_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=7200${secure}`);
  }
  return token;
}

async function buildContext(req, res, url) {
  const session = getSession(req);
  const ctx = {
    req,
    res,
    url,
    method: req.method,
    user: session ? { ...session } : null,
    session,
    csrf: session ? session.session_csrf : null,
    body: {},
    files: {}
  };
  if (req.method === 'POST') {
    const raw = await readBody(req);
    if (isMultipart(req)) {
      const { fields, files } = parseMultipart(raw, req.headers['content-type']);
      ctx.body = fields;
      ctx.files = files;
    } else {
      ctx.body = Object.fromEntries(new URLSearchParams(raw.toString('utf8')));
    }
  }
  return ctx;
}

function verifyCsrf(ctx) {
  if (ctx.user) {
    if (!checkCsrf(ctx.session, ctx.body.csrf)) {
      throw new HttpError(403, 'Your session expired while the form was open. Refresh the page and try again.');
    }
  } else {
    const cookies = parseCookies(ctx.req.headers.cookie || '');
    if (!safeEqual(cookies[GUEST_COOKIE] || '', ctx.body.csrf || '')) {
      throw new HttpError(403, 'Your form session expired. Refresh the page and try again.');
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Static assets                                                      */
/* ------------------------------------------------------------------ */

function serveAsset(req, res, pathname) {
  const rel = pathname.replace(/^\/assets\//, '');
  if (!/^[\w.-]+$/.test(rel)) {
    res.writeHead(404).end();
    return true;
  }
  const file = path.join(ROOT, 'public', 'assets', rel);
  if (!file.startsWith(path.join(ROOT, 'public', 'assets')) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    return true;
  }
  const ext = extname(file);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff'
  });
  fs.createReadStream(file).pipe(res);
  return true;
}

/* ------------------------------------------------------------------ */
/*  Pages                                                              */
/* ------------------------------------------------------------------ */

function landing(req, res, ctx) {
  if (ctx.user) return redirect(res, '/dashboard');
  return send(res, 200, landingPage({ user: null }));
}

function showLogin(ctx, { error = '', notice = '', as = '' } = {}) {
  const token = guestCsrf(ctx.req, ctx.res);
  return send(ctx.res, error ? 401 : 200, loginPage({ error, csrf: token, as, notice }));
}

function showRegister(ctx, { error = '', values = {} } = {}) {
  const token = guestCsrf(ctx.req, ctx.res);
  return send(ctx.res, error ? 400 : 200, registerPage({ error, csrf: token, values, departments: DEPARTMENTS }));
}

/* ------------------------------------------------------------------ */
/*  Route handlers                                                     */
/* ------------------------------------------------------------------ */

async function handle(ctx) {
  const { req, res, url, method, user } = ctx;
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const parts = pathname.split('/').filter(Boolean);

  if (pathname.startsWith('/assets/')) {
    if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'Method not allowed.');
    return serveAsset(req, res, pathname);
  }
  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'ok', institution: 'Capital City University, Kano', time: new Date().toISOString() }));
  }

  /* ---------------- public ---------------- */
  if (pathname === '/' && method === 'GET') return landing(req, res, ctx);
  if (pathname === '/login' && method === 'GET') {
    if (user) return redirect(res, '/dashboard');
    return showLogin(ctx, { as: url.searchParams.get('as') || '', notice: url.searchParams.get('notice') || '' });
  }
  if (pathname === '/register' && method === 'GET') {
    if (user) return redirect(res, '/dashboard');
    return showRegister(ctx);
  }

  if (pathname === '/login' && method === 'POST') {
    verifyCsrf(ctx);
    const email = readString(ctx.body, 'email', 160).toLowerCase();
    const password = String(ctx.body.password || '');
    const key = throttleKey(req, email);
    if (isLocked(key)) {
      return showLogin(ctx, { error: 'Too many failed attempts. Wait ten minutes before trying again.' });
    }
    const account = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!account || !verifyPassword(password, account.password_hash)) {
      recordFailure(key);
      return showLogin(ctx, { error: 'That email and password combination is not recognised.' });
    }
    if (account.status !== 'active') {
      return showLogin(ctx, { error: 'This account has been suspended. Contact the ICT Directorate.' });
    }
    clearFailures(key);
    destroySession(parseCookies(req.headers.cookie || '')[SESSION_COOKIE]);
    const session = createSession(account.id);
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(new Date().toISOString(), account.id);
    return redirect(res, '/dashboard', `Welcome back, ${preferredName(account.name)}.`, 'ok', {
      'Set-Cookie': sessionCookie(session.id)
    });
  }

  if (pathname === '/register' && method === 'POST') {
    verifyCsrf(ctx);
    const values = {
      name: readString(ctx.body, 'name', 80),
      email: readString(ctx.body, 'email', 160).toLowerCase(),
      department: readString(ctx.body, 'department', 80),
      level: readString(ctx.body, 'level', 10)
    };
    const password = String(ctx.body.password || '');
    const confirm = String(ctx.body.confirm || '');
    if (!values.name || !values.email || !values.department || !values.level) {
      return showRegister(ctx, { error: 'Complete every field to create your account.', values });
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) {
      return showRegister(ctx, { error: 'Enter a valid email address.', values });
    }
    if (password.length < 8) return showRegister(ctx, { error: 'Choose a password of at least 8 characters.', values });
    if (password !== confirm) return showRegister(ctx, { error: 'The two passwords do not match.', values });
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(values.email)) {
      return showRegister(ctx, { error: 'An account already exists with that email. Try signing in instead.', values });
    }
    const result = db.prepare(
      `INSERT INTO users (name, email, password_hash, role, department, level, status, created_at)
       VALUES (?, ?, ?, 'student', ?, ?, 'active', ?)`
    ).run(values.name, values.email, hashPassword(password), values.department, values.level, new Date().toISOString());
    const session = createSession(Number(result.lastInsertRowid));
    return redirect(res, '/dashboard', 'Your student account is ready. Browse the catalogue to enrol in your courses.', 'ok', {
      'Set-Cookie': sessionCookie(session.id)
    });
  }

  if (pathname === '/logout' && method === 'POST') {
    if (user) verifyCsrf(ctx);
    destroySession(parseCookies(req.headers.cookie || '')[SESSION_COOKIE]);
    return redirect(res, '/', '', 'ok', { 'Set-Cookie': clearCookie() });
  }

  /* ---------------- authenticated ---------------- */
  if (!user) {
    if (method === 'GET') return redirect(res, '/login', 'Please sign in to continue.', 'error');
    throw new HttpError(401, 'Please sign in to continue.');
  }

  if (pathname === '/events/dashboard' && method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      ...securityHeaders()
    });
    res.flushHeaders();
    res.write(': connected\n\n');
    dashboardClients.add(res);
    const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 20_000);
    res.on('close', () => {
      clearInterval(heartbeat);
      dashboardClients.delete(res);
    });
    return;
  }

  const flash = flashFrom(url);

  if (pathname === '/dashboard' && method === 'GET') {
    if (user.role === 'student') {
      const overview = (await import('./data.js')).studentOverview(user.id);
      return send(res, 200, dashboardPage({
        user, overview,
        announcements: listAnnouncementsFor(user, 6),
        csrf: ctx.csrf,
        ...flash
      }));
    }
    if (user.role === 'instructor') {
      return send(res, 200, dashboardPage({
        user,
        overview: instructorOverview(user.id),
        queue: gradingQueue(user),
        announcements: listAnnouncementsFor(user, 6),
        csrf: ctx.csrf,
        ...flash
      }));
    }
    return send(res, 200, dashboardPage({
      user,
      overview: adminOverview(),
      announcements: listAnnouncementsFor(user, 6),
      csrf: ctx.csrf,
      ...flash
    }));
  }

  /* ---------------- courses ---------------- */
  if (pathname === '/courses' && method === 'GET') {
    return send(res, 200, coursesPage({
      user,
      courses: user.role === 'administrator' ? listAllCoursesAdmin() : listCourses(user),
      instructors: user.role === 'administrator'
        ? db.prepare("SELECT id, name, title FROM users WHERE role = 'instructor' AND status = 'active' ORDER BY name").all()
        : [],
      csrf: ctx.csrf,
      q: url.searchParams.get('q') || '',
      ...flash
    }));
  }

  if (pathname === '/courses' && method === 'POST') {
    requireRole(ctx, ['instructor', 'administrator']);
    verifyCsrf(ctx);
    const code = readString(ctx.body, 'code', 20).toUpperCase();
    const title = readString(ctx.body, 'title', 120);
    const department = readString(ctx.body, 'department', 80);
    const level = readString(ctx.body, 'level', 10);
    const units = toInt(ctx.body.units, 3);
    const description = readString(ctx.body, 'description', 1200);
    if (!code || !title || !DEPARTMENTS.includes(department) || !level) {
      return redirect(res, '/courses', 'Enter a course code, title, department and level.', 'error');
    }
    if (db.prepare('SELECT 1 FROM courses WHERE code = ?').get(code)) {
      return redirect(res, '/courses', `A course with the code ${code} already exists.`, 'error');
    }
    const instructorId = user.role === 'administrator' ? Number(ctx.body.instructor_id) || null : user.id;
    const result = db.prepare(
      `INSERT INTO courses (code, title, description, department, level, units, instructor_id, semester, archived, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(code, title, description, department, level, units, instructorId, '2026/2027 · First Semester', new Date().toISOString());
    return redirect(res, `/courses/${result.lastInsertRowid}`, `${code} has been created.`, 'ok');
  }

  if (parts[0] === 'courses' && parts[1] && /^\d+$/.test(parts[1])) {
    const id = Number(parts[1]);
    const course = getCourse(id);
    if (!course) throw new HttpError(404, 'That course could not be found.');
    const manage = canManage(user, course);
    const enrolled = user.role === 'student' ? isEnrolled(user.id, id) : false;

    if (parts.length === 3 && parts[2] === 'enrol' && method === 'POST') {
      requireRole(ctx, ['student']);
      verifyCsrf(ctx);
      if (course.archived) return redirect(res, `/courses/${id}`, 'This course has been archived.', 'error');
      db.prepare('INSERT OR IGNORE INTO enrolments (user_id, course_id, created_at) VALUES (?, ?, ?)')
        .run(user.id, id, new Date().toISOString());
      return redirect(res, `/courses/${id}`, `You are enrolled in ${course.code}.`, 'ok');
    }

    if (parts.length === 3 && parts[2] === 'archive' && method === 'POST') {
      if (!manage) throw new HttpError(403, 'Only the course instructor or an administrator can archive this course.');
      verifyCsrf(ctx);
      db.prepare('UPDATE courses SET archived = 1 WHERE id = ?').run(id);
      return redirect(res, '/courses', `${course.code} has been archived.`, 'ok');
    }

    if (parts.length === 3 && parts[2] === 'announce' && method === 'POST') {
      if (!manage) throw new HttpError(403, 'Only the course instructor can post an announcement here.');
      verifyCsrf(ctx);
      const title = readString(ctx.body, 'title', 140);
      const body = readString(ctx.body, 'body', 4000);
      if (!title || !body) return redirect(res, `/courses/${id}`, 'Write a title and a message before publishing.', 'error');
      db.prepare('INSERT INTO announcements (course_id, author_id, title, body, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(id, user.id, title, body, new Date().toISOString());
      return redirect(res, `/courses/${id}`, 'Announcement published to the course.', 'ok');
    }

    if (parts.length === 3 && parts[2] === 'materials' && method === 'POST') {
      if (!manage) throw new HttpError(403, 'Only the course instructor can publish materials.');
      verifyCsrf(ctx);
      const title = readString(ctx.body, 'title', 140);
      const description = readString(ctx.body, 'description', 300);
      const file = ctx.files.file;
      if (!title) return redirect(res, `/courses/${id}`, 'Give the material a title.', 'error');
      if (!file) return redirect(res, `/courses/${id}`, 'Choose a file to upload.', 'error');
      const stored = saveUpload(file, 'materials');
      db.prepare(
        `INSERT INTO materials (course_id, title, description, kind, file_name, file_path, uploaded_by, created_at)
         VALUES (?, ?, ?, 'file', ?, ?, ?, ?)`
      ).run(id, title, description, stored.original, stored.stored, user.id, new Date().toISOString());
      return redirect(res, `/courses/${id}`, 'Material published.', 'ok');
    }

    if (parts.length === 3 && parts[2] === 'class-sessions' && method === 'POST') {
      if (!manage) throw new HttpError(403, 'Only the course instructor can share class links.');
      verifyCsrf(ctx);
      const kind = readString(ctx.body, 'kind', 20);
      const title = readString(ctx.body, 'title', 140);
      const description = readString(ctx.body, 'description', 300);
      const sessionUrl = validExternalUrl(readString(ctx.body, 'url', 2000));
      const scheduledAt = kind === 'live' ? parseWhen(ctx.body.scheduled_at) : null;
      if (!['live', 'recording'].includes(kind) || !title || !sessionUrl || (kind === 'live' && !scheduledAt)) {
        return redirect(res, `/courses/${id}`, 'Enter a title and a valid https:// or http:// link. Live lectures also need a valid date and time.', 'error');
      }
      db.prepare(
        `INSERT INTO class_sessions (course_id, kind, title, description, url, scheduled_at, published_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, kind, title, description, sessionUrl, scheduledAt, user.id, new Date().toISOString());
      return redirect(res, `/courses/${id}`, kind === 'live' ? 'Live lecture link shared with enrolled students.' : 'Class recording shared with enrolled students.', 'ok');
    }

    if (parts.length === 5 && parts[2] === 'class-sessions' && /^\d+$/.test(parts[3]) && parts[4] === 'delete' && method === 'POST') {
      if (!manage) throw new HttpError(403, 'Only the course instructor can remove class links.');
      verifyCsrf(ctx);
      const result = db.prepare('DELETE FROM class_sessions WHERE id = ? AND course_id = ?').run(Number(parts[3]), id);
      if (!result.changes) throw new HttpError(404, 'That class link could not be found.');
      return redirect(res, `/courses/${id}`, 'Class link removed.', 'ok');
    }

    if (parts.length === 3 && parts[2] === 'assignments' && method === 'POST') {
      if (!manage) throw new HttpError(403, 'Only the course instructor can set assignments.');
      verifyCsrf(ctx);
      const title = readString(ctx.body, 'title', 140);
      const instructions = readString(ctx.body, 'instructions', 5000);
      const dueAt = parseWhen(ctx.body.due_at);
      const maxScore = Math.min(100, Math.max(1, toInt(ctx.body.max_score, 20)));
      const allowLate = ctx.body.allow_late ? 1 : 0;
      if (!title || !instructions || !dueAt) return redirect(res, `/courses/${id}?tab=assignments`, 'Enter a title, instructions and a valid due date.', 'error');
      db.prepare(
        `INSERT INTO assignments (course_id, title, instructions, due_at, max_score, allow_late, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, title, instructions, dueAt, maxScore, allowLate, new Date().toISOString());
      return redirect(res, `/courses/${id}?tab=assignments`, 'Assignment published to the course.', 'ok');
    }

    if (parts.length === 3 && parts[2] === 'quizzes' && method === 'POST') {
      if (!manage) throw new HttpError(403, 'Only the course instructor can create quizzes.');
      verifyCsrf(ctx);
      const title = readString(ctx.body, 'title', 140);
      const description = readString(ctx.body, 'description', 1000);
      const duration = Math.min(120, Math.max(1, toInt(ctx.body.duration_min, 10)));
      const published = ctx.body.published === '0' ? 0 : 1;
      if (!title) return redirect(res, `/courses/${id}?tab=quizzes`, 'Give the quiz a title.', 'error');
      const result = db.prepare(
        'INSERT INTO quizzes (course_id, title, description, duration_min, published, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(id, title, description, duration, published, new Date().toISOString());
      return redirect(res, `/quizzes/${result.lastInsertRowid}`, 'Quiz created. Add at least one question before students attempt it.', 'ok');
    }

    if (method === 'GET') {
      const tab = url.searchParams.get('tab') || 'stream';
      if (!['stream', 'assignments', 'quizzes', 'people', 'grades'].includes(tab)) {
        return redirect(res, `/courses/${id}`, 'That section does not exist.', 'error');
      }
      if (user.role === 'instructor' && !manage && (tab === 'people' || tab === 'grades')) {
        return redirect(res, `/courses/${id}`, 'Only the assigned instructor or an administrator can open that section.', 'error');
      }
      const data = { announcements: listCourseAnnouncements(id) };
      if (tab === 'stream') {
        data.materials = listMaterials(id);
        data.classSessions = listClassSessions(id);
        data.assignments = listAssignments(id);
        data.threads = listThreads(user).filter((t) => t.course_id === id);
      }
      if (tab === 'assignments') {
        data.assignments = listAssignments(id);
        if (user.role === 'student') {
          const map = {};
          for (const a of data.assignments) map[a.id] = getSubmission(a.id, user.id);
          data.submissions = map;
        }
      }
      if (tab === 'quizzes') {
        data.quizzes = listQuizzes(id);
        if (user.role === 'student') {
          const map = {};
          for (const q of data.quizzes) map[q.id] = getAttempt(q.id, user.id);
          data.attempts = map;
        }
      }
      if (tab === 'people') {
        data.students = db.prepare(
          `SELECT u.id, u.name, u.email, u.level FROM users u JOIN enrolments e ON e.user_id = u.id
           WHERE e.course_id = ? ORDER BY u.name`
        ).all(id);
        data.instructor = db.prepare('SELECT name, title, email, department FROM users WHERE id = ?').get(course.instructor_id);
      }
      if (tab === 'grades') {
        if (manage) data.report = courseReport(id);
        else data.progress = courseProgressForStudent(user.id, id);
      }
      return send(res, 200, coursePage({
        user,
        course,
        access: { manage, enrolled, member: manage || enrolled },
        tab,
        data,
        csrf: ctx.csrf,
        ...flash
      }));
    }
  }

  /* ---------------- material download ---------------- */
  if (parts[0] === 'materials' && parts[1] && parts[2] === 'download' && method === 'GET') {
    const material = getMaterial(Number(parts[1]));
    if (!material) throw new HttpError(404, 'That material is no longer available.');
    const course = getCourse(material.course_id);
    const allowed = canManage(user, course) || (user.role === 'student' && isEnrolled(user.id, course.id)) || user.role === 'administrator';
    if (!allowed) throw new HttpError(403, 'Enrol in the course to download its materials.');
    if (!material.file_path) throw new HttpError(404, 'This resource has no file attached.');
    const file = path.join(STORAGE_DIR, material.file_path);
    if (!fs.existsSync(file)) throw new HttpError(404, 'The stored file could not be found.');
    const ext = extname(file);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${material.file_name || 'material'}"; filename*=UTF-8''${encodeURIComponent(material.file_name || 'material')}`,
      'Content-Length': fs.statSync(file).size,
      'X-Content-Type-Options': 'nosniff'
    });
    return fs.createReadStream(file).pipe(res);
  }

  /* ---------------- assignments ---------------- */
  if (parts[0] === 'assignments' && parts[1] && /^\d+$/.test(parts[1]) && method === 'GET' && parts.length === 2) {
    const assignment = getAssignment(Number(parts[1]));
    if (!assignment) throw new HttpError(404, 'That assignment could not be found.');
    const course = getCourse(assignment.course_id);
    const manage = canManage(user, course);
    const enrolled = user.role === 'student' ? isEnrolled(user.id, course.id) : false;
    if (!manage && !enrolled && user.role !== 'administrator') {
      throw new HttpError(403, 'Enrol in the course to open this assignment.');
    }
    return send(res, 200, assignmentPage({
      user,
      assignment,
      course,
      access: { manage, enrolled, member: manage || enrolled },
      submission: enrolled ? getSubmission(assignment.id, user.id) : null,
      submissions: manage || user.role === 'administrator' ? listSubmissions(assignment.id) : [],
      csrf: ctx.csrf,
      ...flash
    }));
  }

  if (parts[0] === 'assignments' && parts[1] && parts[2] === 'submit' && method === 'POST') {
    requireRole(ctx, ['student']);
    verifyCsrf(ctx);
    const assignment = getAssignment(Number(parts[1]));
    if (!assignment) throw new HttpError(404, 'That assignment could not be found.');
    const course = getCourse(assignment.course_id);
    if (!isEnrolled(user.id, course.id)) throw new HttpError(403, 'Enrol in the course before submitting.');
    if (getSubmission(assignment.id, user.id)) {
      return redirect(res, `/assignments/${assignment.id}`, 'You have already submitted this assignment.', 'error');
    }
    const pastDue = new Date(assignment.due_at).getTime() < Date.now();
    if (pastDue && !assignment.allow_late) {
      return redirect(res, `/assignments/${assignment.id}`, 'The deadline has passed and late work is not accepted.', 'error');
    }
    const textAnswer = readString(ctx.body, 'text_answer', 20000);
    const file = ctx.files.file;
    if (!textAnswer && !file) {
      return redirect(res, `/assignments/${assignment.id}`, 'Write an answer or attach a file before submitting.', 'error');
    }
    const stored = file && file.filename ? saveUpload(file, 'submissions') : null;
    db.prepare(
      `INSERT INTO submissions (assignment_id, student_id, text_answer, file_name, file_path, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(assignment.id, user.id, textAnswer, stored?.original || null, stored?.stored || null, new Date().toISOString());
    return redirect(res, `/assignments/${assignment.id}`, pastDue ? 'Late submission received and timestamped.' : 'Assignment submitted and timestamped.', 'ok');
  }

  if (parts[0] === 'submissions' && parts[1] && parts[2] === 'file' && method === 'GET') {
    const submission = db.prepare('SELECT * FROM submissions WHERE id = ?').get(Number(parts[1]));
    if (!submission) throw new HttpError(404, 'That submission could not be found.');
    const assignment = getAssignment(submission.assignment_id);
    const course = getCourse(assignment.course_id);
    const allowed = canManage(user, course) || submission.student_id === user.id || user.role === 'administrator';
    if (!allowed) throw new HttpError(403, 'You do not have access to that file.');
    if (!submission.file_path) throw new HttpError(404, 'No file was attached to this submission.');
    const file = path.join(STORAGE_DIR, submission.file_path);
    if (!fs.existsSync(file)) throw new HttpError(404, 'The stored file could not be found.');
    res.writeHead(200, {
      'Content-Type': MIME[extname(file)] || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${submission.file_name || 'submission'}"; filename*=UTF-8''${encodeURIComponent(submission.file_name || 'submission')}`,
      'X-Content-Type-Options': 'nosniff'
    });
    return fs.createReadStream(file).pipe(res);
  }

  if (parts[0] === 'submissions' && parts[1] && parts[2] === 'grade' && method === 'POST') {
    verifyCsrf(ctx);
    const submission = db.prepare('SELECT * FROM submissions WHERE id = ?').get(Number(parts[1]));
    if (!submission) throw new HttpError(404, 'That submission could not be found.');
    const assignment = getAssignment(submission.assignment_id);
    const course = getCourse(assignment.course_id);
    if (!canManage(user, course)) throw new HttpError(403, 'Only the course instructor can grade this submission.');
    const score = Number(ctx.body.score);
    const feedback = readString(ctx.body, 'feedback', 400);
    if (!Number.isFinite(score) || score < 0 || score > assignment.max_score) {
      return redirect(res, `/assignments/${assignment.id}`, `Enter a score between 0 and ${assignment.max_score}.`, 'error');
    }
    db.prepare('UPDATE submissions SET score = ?, feedback = ?, graded_at = ?, graded_by = ? WHERE id = ?')
      .run(score, feedback, new Date().toISOString(), user.id, submission.id);
    return redirect(res, `/assignments/${assignment.id}`, 'Grade and feedback saved. The student can see it now.', 'ok');
  }

  /* ---------------- quizzes ---------------- */
  if (parts[0] === 'quizzes' && parts[1] && /^\d+$/.test(parts[1])) {
    const quiz = getQuiz(Number(parts[1]));
    if (!quiz) throw new HttpError(404, 'That quiz could not be found.');
    const course = getCourse(quiz.course_id);
    const manage = canManage(user, course);
    const enrolled = user.role === 'student' ? isEnrolled(user.id, course.id) : false;
    if (!manage && !enrolled && user.role !== 'administrator') {
      throw new HttpError(403, 'Enrol in the course to open this quiz.');
    }
    const questions = listQuestions(quiz.id);
    const attempt = user.role === 'student' ? getAttempt(quiz.id, user.id) : null;

    if (parts[2] === 'questions' && method === 'POST') {
      if (!manage) throw new HttpError(403, 'Only the course instructor can edit this quiz.');
      verifyCsrf(ctx);
      const question = readString(ctx.body, 'question', 500);
      const a = readString(ctx.body, 'option_a', 200);
      const b = readString(ctx.body, 'option_b', 200);
      const c = readString(ctx.body, 'option_c', 200);
      const d = readString(ctx.body, 'option_d', 200);
      const correct = (readString(ctx.body, 'correct_option', 1) || 'A').toUpperCase();
      if (!question || !a || !b || !c || !d || !['A', 'B', 'C', 'D'].includes(correct)) {
        return redirect(res, `/quizzes/${quiz.id}`, 'Complete the question and all four options.', 'error');
      }
      db.prepare('INSERT INTO questions (quiz_id, question, option_a, option_b, option_c, option_d, correct_option, marks) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
        .run(quiz.id, question, a, b, c, d, correct);
      return redirect(res, `/quizzes/${quiz.id}`, 'Question added to the quiz.', 'ok');
    }

    if (parts[2] === 'take' && method === 'GET') {
      requireRole(ctx, ['student']);
      if (!enrolled) throw new HttpError(403, 'Enrol in the course before taking the quiz.');
      if (!quiz.published) return redirect(res, `/quizzes/${quiz.id}`, 'This quiz is not published yet.', 'error');
      if (attempt) return redirect(res, `/quizzes/${quiz.id}/result`, 'You have already attempted this quiz.', 'error');
      if (!questions.length) return redirect(res, `/quizzes/${quiz.id}`, 'This quiz has no questions yet. Please check back later.', 'error');
      return send(res, 200, quizTakePage({ user, quiz, questions, csrf: ctx.csrf, remainingSec: quiz.duration_min * 60 }));
    }

    if (parts[2] === 'submit' && method === 'POST') {
      requireRole(ctx, ['student']);
      verifyCsrf(ctx);
      if (!enrolled) throw new HttpError(403, 'Enrol in the course before taking the quiz.');
      if (getAttempt(quiz.id, user.id)) return redirect(res, `/quizzes/${quiz.id}/result`, 'You have already attempted this quiz.', 'error');
      const answers = {};
      let score = 0;
      let total = 0;
      for (const q of questions) {
        total += q.marks;
        const picked = String(ctx.body[String(q.id)] || '').toUpperCase();
        if (picked) answers[q.id] = picked;
        if (picked && picked === q.correct_option) score += q.marks;
      }
      db.prepare(
        `INSERT INTO quiz_attempts (quiz_id, student_id, answers, score, total, started_at, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(quiz.id, user.id, JSON.stringify(answers), score, total, new Date(Date.now() - quiz.duration_min * 60000).toISOString(), new Date().toISOString());
      return redirect(res, `/quizzes/${quiz.id}/result`, 'Quiz submitted and marked automatically.', 'ok');
    }

    if (parts[2] === 'result' && method === 'GET') {
      const own = getAttempt(quiz.id, user.id);
      if (!own) return redirect(res, `/quizzes/${quiz.id}`, 'Take the quiz to see a result.', 'error');
      return send(res, 200, quizResultPage({
        user, quiz, questions, attempt: own, csrf: ctx.csrf, ...flash
      }));
    }

    if (method === 'GET' && parts.length === 2) {
      return send(res, 200, quizIntroPage({
        user,
        quiz,
        questions,
        attempt,
        attempts: manage || user.role === 'administrator' ? listAttempts(quiz.id) : [],
        csrf: ctx.csrf,
        ...flash
      }));
    }
  }

  /* ---------------- grades & grading ---------------- */
  if (pathname === '/grades' && method === 'GET') {
    requireRole(ctx, ['student']);
    const courses = listMyCourses(user.id).map((c) => ({
      ...c,
      ...courseProgressForStudent(user.id, c.id)
    }));
    return send(res, 200, gradesPage({ user, courses, csrf: ctx.csrf, ...flash }));
  }

  if (pathname === '/grading' && method === 'GET') {
    requireRole(ctx, ['instructor', 'administrator']);
    return send(res, 200, gradingPage({ user, queue: gradingQueue(user), csrf: ctx.csrf, ...flash }));
  }

  /* ---------------- reports ---------------- */
  if (pathname === '/reports' && method === 'GET') {
    requireRole(ctx, ['instructor', 'administrator']);
    if (user.role === 'administrator') {
      return send(res, 200, reportsPage({
        user,
        overview: adminOverview(),
        faculty: facultyReport(),
        csrf: ctx.csrf,
        ...flash
      }));
    }
    const reports = listTeachingCourses(user.id).map((c) => courseReport(c.id));
    return send(res, 200, reportsPage({ user, reports, csrf: ctx.csrf, ...flash }));
  }

  if (parts[0] === 'reports' && parts[1] && method === 'GET') {
    requireRole(ctx, ['instructor', 'administrator']);
    const course = getCourse(Number(parts[1]));
    if (!course) throw new HttpError(404, 'That course could not be found.');
    if (!canManage(user, course) && user.role !== 'administrator') {
      throw new HttpError(403, 'Only the assigned instructor or an administrator can view this report.');
    }
    return send(res, 200, courseReportPage({ user, report: courseReport(course.id), csrf: ctx.csrf, ...flash }));
  }

  /* ---------------- forum ---------------- */
  if (pathname === '/forum' && method === 'GET') {
    const courseFilter = url.searchParams.get('course');
    const courses = user.role === 'student'
      ? listMyCourses(user.id)
      : user.role === 'instructor'
      ? db.prepare(`SELECT c.* FROM courses c WHERE c.instructor_id = ? AND c.archived = 0 ORDER BY c.code`).all(user.id)
      : db.prepare(`SELECT c.* FROM courses c WHERE c.archived = 0 ORDER BY c.code`).all();
    return send(res, 200, forumPage({
      user,
      threads: listThreads(user, courseFilter ? Number(courseFilter) : null),
      courses,
      selectedCourse: courseFilter || '',
      csrf: ctx.csrf,
      ...flash
    }));
  }

  if (pathname === '/forum' && method === 'POST') {
    verifyCsrf(ctx);
    const courseId = Number(ctx.body.course_id);
    const course = getCourse(courseId);
    if (!course) throw new HttpError(404, 'That course could not be found.');
    const allowed = user.role === 'administrator' || canManage(user, course) || (user.role === 'student' && isEnrolled(user.id, courseId));
    if (!allowed) throw new HttpError(403, 'You can only post in a course you belong to.');
    const title = readString(ctx.body, 'title', 140);
    const body = readString(ctx.body, 'body', 6000);
    if (!title || !body) return redirect(res, '/forum', 'Give the thread a title and a message.', 'error');
    const result = db.prepare('INSERT INTO forum_threads (course_id, author_id, title, body, pinned, created_at) VALUES (?, ?, ?, ?, 0, ?)')
      .run(courseId, user.id, title, body, new Date().toISOString());
    return redirect(res, `/forum/${result.lastInsertRowid}`, 'Your discussion has been posted.', 'ok');
  }

  if (parts[0] === 'forum' && parts[1] && /^\d+$/.test(parts[1])) {
    const thread = getThread(Number(parts[1]));
    if (!thread) throw new HttpError(404, 'That discussion could not be found.');
    const course = getCourse(thread.course_id);
    const member = user.role === 'administrator' || canManage(user, course) || (user.role === 'student' && isEnrolled(user.id, course.id));
    if (!member) throw new HttpError(403, 'Enrol in the course to read this discussion.');

    if (parts[2] === 'reply' && method === 'POST') {
      verifyCsrf(ctx);
      const body = readString(ctx.body, 'body', 6000);
      if (!body) return redirect(res, `/forum/${thread.id}`, 'Write a reply before posting.', 'error');
      db.prepare('INSERT INTO forum_posts (thread_id, author_id, body, created_at) VALUES (?, ?, ?, ?)')
        .run(thread.id, user.id, body, new Date().toISOString());
      return redirect(res, `/forum/${thread.id}`, 'Reply posted.', 'ok');
    }

    if (method === 'GET' && parts.length === 2) {
      return send(res, 200, threadPage({
        user, thread, replies: listReplies(thread.id), csrf: ctx.csrf, ...flash
      }));
    }
  }

  /* ---------------- admin ---------------- */
  if (pathname === '/admin/users' && method === 'GET') {
    requireRole(ctx, ['administrator']);
    return send(res, 200, adminUsersPage({ user, users: listUsers(), csrf: ctx.csrf, ...flash }));
  }

  if (pathname === '/admin/users' && method === 'POST') {
    requireRole(ctx, ['administrator']);
    verifyCsrf(ctx);
    const name = readString(ctx.body, 'name', 80);
    const email = readString(ctx.body, 'email', 160).toLowerCase();
    const role = readString(ctx.body, 'role', 20);
    const department = readString(ctx.body, 'department', 80);
    const level = readString(ctx.body, 'level', 10) || null;
    const password = String(ctx.body.password || '');
    if (!name || !email || !['student', 'instructor', 'administrator'].includes(role)) {
      return redirect(res, '/admin/users', 'Enter a name, a valid email and a role.', 'error');
    }
    if (password.length < 8) return redirect(res, '/admin/users', 'The temporary password must be at least 8 characters.', 'error');
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      return redirect(res, '/admin/users', 'An account with that email already exists.', 'error');
    }
    db.prepare(
      `INSERT INTO users (name, email, password_hash, role, department, level, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`
    ).run(name, email, hashPassword(password), role, department, role === 'student' ? level : null, new Date().toISOString());
    return redirect(res, '/admin/users', `${name} now has a ${role} account.`, 'ok');
  }

  if (parts[0] === 'admin' && parts[1] === 'users' && parts[2] && parts[3] === 'role' && method === 'POST') {
    requireRole(ctx, ['administrator']);
    verifyCsrf(ctx);
    const id = Number(parts[2]);
    const role = readString(ctx.body, 'role', 20);
    if (!['student', 'instructor', 'administrator'].includes(role)) {
      return redirect(res, '/admin/users', 'Choose a valid role.', 'error');
    }
    if (id === user.id) return redirect(res, '/admin/users', 'You cannot change your own role.', 'error');
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
    return redirect(res, '/admin/users', 'Role updated. The change applies immediately.', 'ok');
  }

  if (parts[0] === 'admin' && parts[1] === 'users' && parts[2] && parts[3] === 'status' && method === 'POST') {
    requireRole(ctx, ['administrator']);
    verifyCsrf(ctx);
    const id = Number(parts[2]);
    if (id === user.id) return redirect(res, '/admin/users', 'You cannot suspend your own account.', 'error');
    const account = db.prepare('SELECT status FROM users WHERE id = ?').get(id);
    if (!account) throw new HttpError(404, 'That account could not be found.');
    const next = account.status === 'active' ? 'suspended' : 'active';
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(next, id);
    if (next === 'suspended') db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    return redirect(res, '/admin/users', next === 'active' ? 'Account reactivated.' : 'Account suspended and signed out.', 'ok');
  }

  /* ---------------- profile ---------------- */
  if (pathname === '/profile' && method === 'GET') {
    let stats = [];
    if (user.role === 'student') {
      const courses = listMyCourses(user.id);
      const submissions = db.prepare('SELECT COUNT(*) AS n FROM submissions WHERE student_id = ?').get(user.id).n;
      stats = [
        { label: 'Courses', value: courses.length },
        { label: 'Submissions', value: submissions },
        { label: 'Member since', value: fmtDate(user.created_at) }
      ];
    } else if (user.role === 'instructor') {
      const courses = db.prepare('SELECT COUNT(*) AS n FROM courses WHERE instructor_id = ?').get(user.id).n;
      stats = [
        { label: 'Courses', value: courses },
        { label: 'Since', value: fmtDate(user.created_at) }
      ];
    } else {
      stats = [
        { label: 'Accounts managed', value: db.prepare('SELECT COUNT(*) AS n FROM users').get().n },
        { label: 'Since', value: fmtDate(user.created_at) }
      ];
    }
    return send(res, 200, profilePage({ user, stats, csrf: ctx.csrf, ...flash }));
  }

  if (pathname === '/profile' && method === 'POST') {
    verifyCsrf(ctx);
    const name = readString(ctx.body, 'name', 80);
    const phone = readString(ctx.body, 'phone', 30);
    if (!name) return redirect(res, '/profile', 'Your name cannot be empty.', 'error');
    db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, phone || null, user.id);
    return redirect(res, '/profile', 'Profile updated.', 'ok');
  }

  if (pathname === '/profile/password' && method === 'POST') {
    verifyCsrf(ctx);
    const current = String(ctx.body.current || '');
    const next = String(ctx.body.new_password || '');
    const confirm = String(ctx.body.confirm || '');
    if (!verifyPassword(current, user.password_hash)) {
      return redirect(res, '/profile', 'Your current password is not correct.', 'error');
    }
    if (next.length < 8) return redirect(res, '/profile', 'Choose a new password of at least 8 characters.', 'error');
    if (next !== confirm) return redirect(res, '/profile', 'The new passwords do not match.', 'error');
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), user.id);
    destroySession(user.sid);
    return redirect(res, '/login', 'Password changed. Sign in again with your new password.', 'ok', { 'Set-Cookie': clearCookie() });
  }

  throw new HttpError(404, 'The page you asked for does not exist.');
}

/* ------------------------------------------------------------------ */
/*  Server                                                             */
/* ------------------------------------------------------------------ */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let ctx;
  try {
    ctx = await buildContext(req, res, url);
    await handle(ctx);
    if (req.method === 'POST' && (ctx.user || url.pathname === '/register') && res.statusCode >= 200 && res.statusCode < 400) {
      broadcastDashboardUpdate();
    }
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error('[ELMS]', err);
    const user = ctx?.user || null;
    try {
      if (status === 401) {
        return redirect(res, '/login', err.message || 'Please sign in.', 'error');
      }
      return send(res, status, errorPage({ status, message: status === 500 ? 'An unexpected error occurred. The ICT Directorate has been notified.' : err.message, user }));
    } catch {
      if (!res.writableEnded) res.end();
    }
  }
});

function closeDashboardClients() {
  for (const client of dashboardClients) client.end();
  dashboardClients.clear();
}

process.on('SIGTERM', () => {
  closeDashboardClients();
  server.close(() => process.exit(0));
});
process.on('SIGINT', () => {
  closeDashboardClients();
  server.close(() => process.exit(0));
});

server.listen(PORT, HOST, () => {
  console.log(`Capital City University Kano portal listening on http://${HOST}:${PORT}`);
});
