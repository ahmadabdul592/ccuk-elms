import { esc, initials, percent, preferredName } from './lib.js';

/* ------------------------------------------------------------------ */
/*  Icons                                                              */
/* ------------------------------------------------------------------ */

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  clipboard: '<path d="M9 4h6v3H9z"/><path d="M8 6H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-2"/><path d="M9 12h6M9 16h4"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.2 1-1.2 2"/><path d="M12 17h.01"/>',
  forum: '<path d="M21 12a8 8 0 0 1-8 8H6l-3 2v-6a8 8 0 0 1 8-8h2a8 8 0 0 1 8 4z"/><path d="M8 11h8M8 15h5"/>',
  award: '<circle cx="12" cy="9" r="5"/><path d="m8.5 13.5-2 7 5.5-3 5.5 3-2-7"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M10.5 20a2 2 0 0 0 3 0"/>',
  logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 19v2h16v-2"/>',
  upload: '<path d="M12 17V5"/><path d="m7 10 5-5 5 5"/><path d="M4 19v2h16v-2"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-5l-.4 2.5a7 7 0 0 0-1.7 1l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 2.5h5l.4-2.5a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1z"/>',
  star: '<path d="m12 3 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.2l5.9-.9z"/>',
  cap: '<path d="M2 8.5 12 4l10 4.5-10 4.5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/><path d="M22 8.5V14"/>',
  alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 9v5M12 17h.01"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>'
};

export function icon(name, size = 20, cls = '') {
  const path = ICONS[name] || ICONS.grid;
  return `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

export function crest(size = 40, cls = '') {
  return `<svg class="crest ${cls}" width="${size}" height="${size}" viewBox="0 0 48 52" role="img" aria-label="Capital City University crest">
    <path d="M24 2 44 8v17c0 11-8 19-20 24C12 44 4 36 4 25V8z" fill="#0b3d2a"/>
    <path d="M24 6 40 11v14c0 9-6.5 15.5-16 20-9.5-4.5-16-11-16-20V11z" fill="none" stroke="#d9a93c" stroke-width="1.6"/>
    <path d="M13 20.5c4-2.2 7-2.2 11 0 4-2.2 7-2.2 11 0" fill="none" stroke="#f7f3e6" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M13 20.5V31c4-2 7-2 11 0 4-2.7 7-2.7 11 0V20.5" fill="none" stroke="#f7f3e6" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M24 20.5V31" stroke="#d9a93c" stroke-width="1.4"/>
    <path d="m24 35 1.4 3 3.3.4-2.4 2.3.6 3.3-2.9-1.6-2.9 1.6.6-3.3-2.4-2.3 3.3-.4z" fill="#d9a93c"/>
  </svg>`;
}

/* ------------------------------------------------------------------ */
/*  Small components                                                   */
/* ------------------------------------------------------------------ */

export function avatar(name, size = 'md') {
  const tones = ['sage', 'gold', 'teal', 'clay'];
  const idx = [...String(name)].reduce((a, c) => a + c.charCodeAt(0), 0) % tones.length;
  return `<span class="avatar avatar-${size} avatar-${tones[idx]}" aria-hidden="true">${esc(initials(name))}</span>`;
}

export function badge(text, tone = 'muted') {
  return `<span class="badge badge-${tone}">${esc(text)}</span>`;
}

export function progressBar(value, tone = '') {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return `<div class="progress ${tone ? `progress-${tone}` : ''}" role="progressbar" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100"><span style="width:${v}%"></span></div>`;
}

export function emptyState({ iconName = 'clipboard', title, copy, action = '' }) {
  return `<div class="empty">
    <span class="empty-icon">${icon(iconName, 24)}</span>
    <h3>${esc(title)}</h3>
    <p>${esc(copy)}</p>
    ${action}
  </div>`;
}

export function stat({ label, value, note = '', iconName = 'chart', tone = 'sage', href = '' }) {
  const inner = `
    <span class="stat-icon tone-${tone}">${icon(iconName, 20)}</span>
    <span class="stat-body">
      <span class="stat-label">${esc(label)}</span>
      <span class="stat-value">${esc(value)}</span>
      ${note ? `<span class="stat-note">${esc(note)}</span>` : ''}
    </span>`;
  return href
    ? `<a class="stat card-link" href="${href}">${inner}</a>`
    : `<div class="stat">${inner}</div>`;
}

export function tabs({ items, active, baseHref }) {
  return `<div class="tabs" role="tablist">
    ${items
      .map(
        (t) =>
          `<a role="tab" aria-selected="${t.key === active}" class="tab ${t.key === active ? 'is-active' : ''}"
              href="${baseHref}${t.key === 'stream' ? '' : `?tab=${t.key}`}">${esc(t.label)}${
            t.count !== undefined ? `<span class="tab-count">${t.count}</span>` : ''
          }</a>`
      )
      .join('')}
  </div>`;
}

export function flash(message, tone = 'success') {
  if (!message) return '';
  return `<div class="flash flash-${tone}" role="status" data-flash>
    <span class="flash-icon">${icon(tone === 'error' ? 'alert' : 'check', 18)}</span>
    <span>${esc(message)}</span>
    <button type="button" class="flash-close" aria-label="Dismiss message" data-dismiss>${icon('close', 16)}</button>
  </div>`;
}

export function csrfInput(csrf) {
  return `<input type="hidden" name="csrf" value="${esc(csrf)}">`;
}

/* ------------------------------------------------------------------ */
/*  Public layout                                                      */
/* ------------------------------------------------------------------ */

const PUBLIC_NAV = [
  { href: '/#features', label: 'Features' },
  { href: '/#roles', label: 'Who it serves' },
  { href: '/#how', label: 'How it works' },
  { href: '/#about', label: 'Faculty' }
];

export function publicLayout({ title, body, user = null, active = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)} · CCU Kano ELMS</title>
  <meta name="description" content="The E-Learning Management System for Capital City University, Kano. Course materials, assignments, quizzes, results and faculty communication in one lightweight portal.">
  <meta name="theme-color" content="#0b3d2a">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/styles.css?v=4">
</head>
<body class="public-body">
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header" data-header>
    <div class="container header-inner">
      <a class="brand" href="/" aria-label="Capital City University Kano ELMS home">
        ${crest(42)}
        <span class="brand-text">
          <strong><span class="brand-long">Capital City University</span><span class="brand-short">CCU Kano</span></strong>
          <span class="brand-sub">Kano · Faculty of Computing</span>
        </span>
      </a>
      <nav class="site-nav" id="site-nav" aria-label="Main navigation">
        ${PUBLIC_NAV.map(
          (n) => `<a href="${n.href}" class="${active === n.label ? 'is-active' : ''}">${esc(n.label)}</a>`
        ).join('')}
      </nav>
      <div class="header-actions">
        ${
          user
            ? `<a class="btn btn-primary btn-sm" href="/dashboard">Open portal ${icon('arrow', 16)}</a>`
            : `<a class="btn btn-ghost btn-sm hide-sm" href="/login">Sign in</a>
               <a class="btn btn-primary btn-sm" href="/login">Student portal ${icon('arrow', 16)}</a>`
        }
        <button class="icon-btn menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Open menu" data-menu-toggle>
          ${icon('menu', 22)}<span class="sr-only">Menu</span>
        </button>
      </div>
    </div>
  </header>
  <main id="main">
    ${body}
  </main>
  <footer class="site-footer" id="about">
    <div class="container footer-grid">
      <div class="footer-brand">
        ${crest(48)}
        <div>
          <strong>Capital City University, Kano</strong>
          <p>Faculty of Computing and Physical Science<br>Along Zaria Road, Kano State, Nigeria</p>
          <p class="footer-meta">ELMS · 2026/2027 First Semester</p>
        </div>
      </div>
      <div class="footer-col">
        <h4>Portal</h4>
        <a href="/login">Sign in</a>
        <a href="/register">Create student account</a>
        <a href="/login#demo">Demo accounts</a>
      </div>
      <div class="footer-col">
        <h4>Faculty</h4>
        <a href="/#features">System features</a>
        <a href="/#roles">Roles supported</a>
        <a href="/#how">Getting started</a>
      </div>
      <div class="footer-col">
        <h4>Support</h4>
        <a href="mailto:ict@ccuk.edu.ng">ict@ccuk.edu.ng</a>
        <a href="tel:+2348031112233">+234 803 111 2233</a>
        <p class="footer-meta">Mon–Fri · 8am–4pm</p>
      </div>
    </div>
    <div class="container footer-bottom">
      <p>© ${new Date().getFullYear()} Capital City University, Kano. Built for low-bandwidth campus networks.</p>
      <p>Design Science Project · Computer Science Department</p>
    </div>
  </footer>
  <script src="/assets/app.js?v=4" defer></script>
</body>
</html>`;
}

/* ------------------------------------------------------------------ */
/*  Authenticated application shell                                     */
/* ------------------------------------------------------------------ */

const STUDENT_NAV = [
  { key: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: 'home' },
  { key: 'courses', href: '/courses', label: 'My courses', icon: 'book' },
  { key: 'grades', href: '/grades', label: 'Grades', icon: 'award' },
  { key: 'forum', href: '/forum', label: 'Discussions', icon: 'forum' },
  { key: 'profile', href: '/profile', label: 'Profile', icon: 'user' }
];
const INSTRUCTOR_NAV = [
  { key: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: 'home' },
  { key: 'courses', href: '/courses', label: 'My courses', icon: 'book' },
  { key: 'grading', href: '/grading', label: 'Grading queue', icon: 'clipboard' },
  { key: 'reports', href: '/reports', label: 'Reports', icon: 'chart' },
  { key: 'forum', href: '/forum', label: 'Discussions', icon: 'forum' },
  { key: 'profile', href: '/profile', label: 'Profile', icon: 'user' }
];
const ADMIN_NAV = [
  { key: 'dashboard', href: '/dashboard', label: 'Dashboard', icon: 'home' },
  { key: 'courses', href: '/courses', label: 'Courses', icon: 'book' },
  { key: 'users', href: '/admin/users', label: 'Users & roles', icon: 'users' },
  { key: 'reports', href: '/reports', label: 'Reports', icon: 'chart' },
  { key: 'forum', href: '/forum', label: 'Discussions', icon: 'forum' },
  { key: 'profile', href: '/profile', label: 'Profile', icon: 'user' }
];

const ROLE_LABEL = { student: 'Student', instructor: 'Instructor', administrator: 'Administrator' };

export function appLayout({ user, title, subtitle = '', body, active = '', csrf, flashMsg, flashTone = 'success' }) {
  const nav = user.role === 'administrator' ? ADMIN_NAV : user.role === 'instructor' ? INSTRUCTOR_NAV : STUDENT_NAV;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)} · CCU Kano ELMS</title>
  <meta name="theme-color" content="#0b3d2a">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/styles.css?v=4">
</head>
<body class="app-body">
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="app-shell">
    <div class="sidebar-scrim" data-sidebar-close hidden></div>
    <aside class="sidebar" id="sidebar" aria-label="Portal navigation">
      <div class="sidebar-head">
        <a class="brand brand-compact" href="/dashboard">
          ${crest(38)}
          <span class="brand-text"><strong>CCU Kano</strong><span>ELMS Portal</span></span>
        </a>
        <button class="icon-btn sidebar-close" type="button" aria-label="Close menu" data-sidebar-close>${icon('close', 20)}</button>
      </div>
      <div class="sidebar-role">
        <span class="role-dot"></span>
        <span>${esc(ROLE_LABEL[user.role])} workspace</span>
      </div>
      <nav class="sidebar-nav" aria-label="Primary">
        ${nav
          .map(
            (n) => `<a href="${n.href}" class="side-link ${active === n.key ? 'is-active' : ''}" ${
              active === n.key ? 'aria-current="page"' : ''
            }>${icon(n.icon, 20)}<span>${esc(n.label)}</span></a>`
          )
          .join('')}
      </nav>
      <div class="sidebar-foot">
        <div class="sidebar-help">
          <span class="sidebar-help-icon">${icon('cap', 20)}</span>
          <div>
            <strong>Need a hand?</strong>
            <p>ICT Helpdesk · 8am–4pm</p>
            <a href="mailto:ict@ccuk.edu.ng">ict@ccuk.edu.ng</a>
          </div>
        </div>
        <div class="sidebar-user">
          ${avatar(user.name, 'sm')}
          <div class="sidebar-user-text">
            <strong>${esc(user.name)}</strong>
            <span>${esc(user.email)}</span>
          </div>
          <form method="post" action="/logout" class="logout-form">
            ${csrfInput(csrf)}
            <button class="icon-btn" type="submit" aria-label="Sign out">${icon('logout', 18)}</button>
          </form>
        </div>
      </div>
    </aside>

    <div class="main-column">
      <header class="app-header">
        <button class="icon-btn menu-btn" type="button" aria-label="Open navigation" aria-controls="sidebar" data-sidebar-open>
          ${icon('menu', 22)}
        </button>
        <div class="app-header-title">
          <p class="app-header-eyebrow">Capital City University, Kano</p>
          <h1>${esc(title)}</h1>
          ${subtitle ? `<p class="app-header-sub">${esc(subtitle)}</p>` : ''}
        </div>
        <div class="app-header-actions">
          <a class="icon-btn hide-sm" href="/forum" aria-label="Discussions" title="Discussions">${icon('forum', 20)}</a>
          <a class="header-user" href="/profile" aria-label="Your profile">
            ${avatar(user.name, 'sm')}
            <span class="hide-md">${esc(preferredName(user.name))}</span>
          </a>
        </div>
      </header>
      <main id="main" class="app-main">
        ${flash(flashMsg, flashTone)}
        ${body}
      </main>
      <footer class="app-footer">
        <p>Capital City University, Kano · Faculty of Computing and Physical Science</p>
        <p>ELMS v1.0 · 2026/2027 First Semester</p>
      </footer>
    </div>
  </div>
  <script src="/assets/app.js?v=4" defer></script>
</body>
</html>`;
}

/* ------------------------------------------------------------------ */
/*  Misc                                                               */
/* ------------------------------------------------------------------ */

export function pageHero({ eyebrow, title, copy, actions = '', aside = '' }) {
  return `<section class="container hero">
    <div class="hero-copy">
      <p class="eyebrow">${esc(eyebrow)}</p>
      <h1>${title}</h1>
      <p class="hero-lede">${copy}</p>
      <div class="hero-actions">${actions}</div>
    </div>
    ${aside}
  </section>`;
}

export function miniBarChart(rows, { label = 'Enrolments', max } = {}) {
  const top = max || Math.max(1, ...rows.map((r) => r.value));
  return `<div class="bar-chart" role="img" aria-label="${esc(label)} by category">
    ${rows
      .map(
        (r) => `<div class="bar-row">
          <span class="bar-label">${esc(r.label)}</span>
          <span class="bar-track"><span class="bar-fill" style="width:${Math.round((r.value / top) * 100)}%"></span></span>
          <span class="bar-value">${esc(r.value)}</span>
        </div>`
      )
      .join('')}
  </div>`;
}

export function percentageRing(value, label, tone = 'sage') {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return `<div class="ring ring-${tone}" style="--pct:${v}" role="img" aria-label="${esc(label)}: ${v}%">
    <span class="ring-inner">${v}%</span>
    <span class="ring-label">${esc(label)}</span>
  </div>`;
}

export function userRow(u, { actions = '' } = {}) {
  return `<li class="person">
    ${avatar(u.name, 'sm')}
    <span class="person-text"><strong>${esc(u.name)}</strong><span>${esc(u.email)}</span></span>
    <span class="person-meta">${u.role ? badge(ROLE_LABEL[u.role] || u.role, u.role === 'administrator' ? 'gold' : u.role === 'instructor' ? 'sage' : 'muted') : ''}</span>
    ${actions}
  </li>`;
}

export { percent };
