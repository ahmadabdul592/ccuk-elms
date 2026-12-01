import { publicLayout, icon, crest, csrfInput, badge } from '../ui.js';
import { esc } from '../lib.js';

const FEATURES = [
  {
    icon: 'book',
    title: 'A permanent materials library',
    copy: 'Lecture notes, handouts and lab packs are organised by course and week — never lost in a group chat again.'
  },
  {
    icon: 'clipboard',
    title: 'Assignment dropbox with timestamps',
    copy: 'Students submit once, lecturers see exactly when it arrived, and every script stays attached to the right record.'
  },
  {
    icon: 'quiz',
    title: 'Timed, auto-marked quizzes',
    copy: 'Objective tests mark themselves on submission, so scores are ready before the class leaves the room.'
  },
  {
    icon: 'forum',
    title: 'Announcements & course forums',
    copy: 'One place for faculty notices and threaded discussions, searchable and visible to everyone enrolled.'
  },
  {
    icon: 'award',
    title: 'A gradebook that adds up',
    copy: 'Continuous assessment, quiz scores and feedback combine into a clear running grade for every student.'
  },
  {
    icon: 'chart',
    title: 'Reports for informed decisions',
    copy: 'Enrolment, submission rates and class averages at a glance, so at-risk students are spotted early.'
  }
];

const ROLES = {
  student: {
    label: 'Students',
    icon: 'cap',
    heading: 'Everything you need for the semester, in one tab.',
    copy: 'Stop hunting through WhatsApp for a handout. Your courses, deadlines and results stay together and stay available — even on a slow connection.',
    points: [
      'Download lecture notes and lab packs at any hour',
      'Submit assignments with a confirmed timestamp',
      'Take timed quizzes and see your score immediately',
      'Track your continuous assessment and grade',
      'Ask questions in the course forum'
    ],
    quote: '“I submitted my Data Structures lab from my phone at 11pm and could see it was received. No more printing and hoping.”',
    cite: '300 Level student, Computer Science',
    stats: [['4', 'courses enrolled'], ['86%', 'CA average'], ['0', 'lost submissions']]
  },
  instructor: {
    label: 'Instructors',
    icon: 'users',
    heading: 'Less sorting paper. More time teaching.',
    copy: 'Publish materials once, collect every submission in one list, and let objective quizzes mark themselves. Feedback gets back to students while it still matters.',
    points: [
      'Publish and organise course materials in seconds',
      'See all submissions with timestamps and late flags',
      'Grade with written feedback in one screen',
      'Create timed quizzes with automatic marking',
      'Monitor class progress and submission rates'
    ],
    quote: '“I used to spend a whole evening sorting scripts. Now I open the grading queue and everything is already in order.”',
    cite: 'Senior Lecturer, Computer Science',
    stats: [['3', 'courses taught'], ['24', 'submissions to grade'], ['7 min', 'average marking time']]
  },
  administrator: {
    label: 'Administrators',
    icon: 'shield',
    heading: 'A single, auditable record for the faculty.',
    copy: 'Accounts, roles, enrolments and results live in one database with role-based access — not in a dozen personal spreadsheets.',
    points: [
      'Create accounts and assign student, lecturer or admin roles',
      'Oversee the course catalogue and faculty announcements',
      'Monitor enrolment and engagement across departments',
      'Generate reports for faculty meetings and accreditation',
      'Suspend compromised accounts immediately'
    ],
    quote: '“For the first time we can answer ‘how many students are actually active in CSC 301?’ without calling three offices.”',
    cite: 'Director, ICT Directorate',
    stats: [['11', 'active accounts'], ['6', 'live courses'], ['3', 'departments reporting']]
  }
};

export function landingPage({ user = null, stats = {} } = {}) {
  const studentCount = stats.students ?? 6;
  const courseCount = stats.courses ?? 6;
  const submissionCount = stats.submissions ?? 10;

  const roles = Object.entries(ROLES);
  const body = `
  <section class="hero container">
    <div class="hero-copy">
      <p class="eyebrow">Faculty of Computing &amp; Physical Science</p>
      <h1>Every course, every deadline. <em>One campus portal.</em></h1>
      <p class="hero-lede">
        The official E-Learning Management System for Capital City University, Kano.
        Lecture materials, assignment submissions, timed quizzes, results and faculty
        communication — built to stay fast on a campus connection.
      </p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="/login">Sign in to the portal ${icon('arrow', 18)}</a>
        <a class="btn btn-ghost btn-lg" href="#how">See how it works</a>
      </div>
      <p class="hero-note"><span class="dot"></span> Demo accounts for students, lecturers and administrators · No installation</p>
    </div>

    <div class="hero-visual">
      <span class="hero-glow" aria-hidden="true"></span>
      <div class="float-card one">
        <span class="float-icon green">${icon('check', 18)}</span>
        <div><small>Assignment graded</small><b>CSC 301 · 18/20</b></div>
      </div>
      <div class="float-card two">
        <span class="float-icon gold">${icon('clock', 18)}</span>
        <div><small>Next deadline</small><b>Portfolio · tomorrow</b></div>
      </div>
      <div class="mock-window" aria-hidden="true">
        <div class="mock-bar"><i></i><i></i><i></i><span>elms.ccuk.edu.ng/dashboard</span></div>
        <div class="mock-body">
          <div class="mock-head">
            ${crest(30)}
            <div><strong>Good morning, Fatima</strong><small>Computer Science · 300 Level</small></div>
          </div>
          <div class="mock-grid">
            <div class="mock-stat"><small>Courses</small><b>4</b></div>
            <div class="mock-stat"><small>CA avg</small><b>86%</b></div>
            <div class="mock-stat"><small>Due soon</small><b>2</b></div>
          </div>
          <div class="mock-panel">
            <div class="mock-row">
              <span class="mock-dot green">${icon('clipboard', 14)}</span>
              <span class="mock-row-text"><b>Assignment 2 — Binary Search Trees</b><small>CSC 301 · Dr. Aisha Bello</small></span>
              <span class="mock-chip warn">3 days</span>
            </div>
            <div class="mock-row">
              <span class="mock-dot gold">${icon('quiz', 14)}</span>
              <span class="mock-row-text"><b>Data Structures Checkpoint</b><small>Quiz · 10 minutes</small></span>
              <span class="mock-chip">Scored 4/5</span>
            </div>
          </div>
          <div class="mock-panel">
            <div class="mock-row">
              <span class="mock-dot green">${icon('book', 14)}</span>
              <span class="mock-row-text"><b>Week 2 — Linked Lists</b><small>New material · CSC 301</small></span>
              <span class="mock-chip">PDF</span>
            </div>
            <div class="mock-row">
              <span class="mock-dot gold">${icon('forum', 14)}</span>
              <span class="mock-row-text"><b>Study group — Wednesday 4pm</b><small>CSC 315 discussion</small></span>
              <span class="mock-chip">3 replies</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="trust-strip">
    <div class="container trust-grid">
      <div class="trust-item">${icon('refresh', 24)}<div><strong>Low-bandwidth first</strong><span>Text-first pages, no video required</span></div></div>
      <div class="trust-item">${icon('shield', 24)}<div><strong>Role-based access</strong><span>Students, lecturers, administrators</span></div></div>
      <div class="trust-item">${icon('quiz', 24)}<div><strong>Auto-marked quizzes</strong><span>Scores the moment you submit</span></div></div>
      <div class="trust-item">${icon('cap', 24)}<div><strong>Mobile ready</strong><span>Works from 320px upwards</span></div></div>
    </div>
  </section>

  <section class="section" id="features">
    <div class="container">
      <div class="section-head">
        <p class="eyebrow">What the portal does</p>
        <h2>One system for teaching, assessment and records.</h2>
        <p>Designed around the 13 core requirements of the faculty’s e-learning workflow — no enterprise licence, no vendor lock-in.</p>
      </div>
      <div class="feature-grid">
        ${FEATURES.map(
          (f) => `<article class="feature">
            <span class="feature-icon">${icon(f.icon, 22)}</span>
            <h3>${esc(f.title)}</h3>
            <p>${esc(f.copy)}</p>
          </article>`
        ).join('')}
      </div>
    </div>
  </section>

  <section class="section section-warm" id="roles">
    <div class="container">
      <div class="section-head">
        <p class="eyebrow">Who it serves</p>
        <h2>Built for three roles, not one generic account.</h2>
        <p>Each role gets its own dashboard, navigation and permissions. Nothing irrelevant, nothing hidden that should not be hidden.</p>
      </div>
      <div class="role-tabs" role="tablist" aria-label="Roles supported">
        ${roles
          .map(
            ([key, role], i) => `<button class="role-tab" role="tab" id="tab-${key}"
              aria-selected="${i === 0}" aria-controls="panel-${key}" tabindex="${i === 0 ? 0 : -1}" data-role-tab="${key}">
              ${icon(role.icon, 17)} ${esc(role.label)}
            </button>`
          )
          .join('')}
      </div>
      ${roles
        .map(
          ([key, role], i) => `<div class="role-panel" role="tabpanel" id="panel-${key}" aria-labelledby="tab-${key}" ${i === 0 ? '' : 'hidden'}>
            <div>
              <h3>${esc(role.heading)}</h3>
              <p>${esc(role.copy)}</p>
              <ul class="check-list">
                ${role.points.map((p) => `<li>${icon('check', 17)}<span>${esc(p)}</span></li>`).join('')}
              </ul>
              <div class="mt-2"><a class="link-arrow" href="/login">Open the ${key === 'administrator' ? 'admin' : key} portal ${icon('arrow', 15)}</a></div>
            </div>
            <div class="role-quote">
              <blockquote>${role.quote}</blockquote>
              <cite>${esc(role.cite)}</cite>
              <div class="mini-stats">
                ${role.stats.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}
              </div>
            </div>
          </div>`
        )
        .join('')}
    </div>
  </section>

  <section class="section section-green" id="how">
    <div class="container">
      <div class="section-head">
        <p class="eyebrow">How it works</p>
        <h2>From sign-in to submitted work in three steps.</h2>
        <p>No training session required. The first screen tells you exactly what to do next.</p>
      </div>
      <div class="steps">
        <div class="step">
          <span class="step-num">1</span>
          <h3>Sign in with your faculty account</h3>
          <p>Use the email issued by the ICT Directorate. You land on the dashboard for your role — student, instructor or administrator.</p>
        </div>
        <div class="step">
          <span class="step-num">2</span>
          <h3>Open a course and pick up where you left off</h3>
          <p>Materials, announcements, assignments and quizzes sit together on one page, with the next deadline always visible.</p>
        </div>
        <div class="step">
          <span class="step-num">3</span>
          <h3>Submit, mark and check your results</h3>
          <p>Students submit online; instructors grade and give feedback; quiz scores and continuous assessment update automatically.</p>
        </div>
      </div>
      <div class="row mt-3" style="justify-content:center">
        <a class="btn btn-gold btn-lg" href="/login">Try the live demo ${icon('arrow', 18)}</a>
      </div>
    </div>
  </section>

  <section class="section" id="demo">
    <div class="container">
      <div class="section-head center">
        <p class="eyebrow">Especially for the defence panel</p>
        <h2>Try all three roles in under a minute.</h2>
        <p>Every demo account uses the same password, <strong>demo1234</strong>. Nothing is installed and no data leaves this machine.</p>
      </div>
      <div class="demo-grid">
        ${demoCard('Student', 'Fatima Abdullahi', 'fatima.abdullahi@ccuk.edu.ng', 'Course materials, deadline tracking, quiz attempts and CA results.', 'student')}
        ${demoCard('Instructor', 'Dr. Aisha Bello', 'aisha.bello@ccuk.edu.ng', 'Publish materials, set assignments, grade submissions and review class reports.', 'instructor')}
        ${demoCard('Administrator', 'Sani Usman', 'admin@ccuk.edu.ng', 'Account and role management, course oversight and faculty-wide reporting.', 'administrator')}
      </div>
      <p class="tiny muted mt-2" style="text-align:center">Live figures from this installation: ${studentCount} students · ${courseCount} courses · ${submissionCount} submissions recorded.</p>
    </div>
  </section>

  <section class="container" style="padding-bottom:5rem">
    <div class="cta-band">
      <div>
        <h2>Ready for the semester?</h2>
        <p>Sign in with your faculty email, or create a student account if you have just been admitted.</p>
      </div>
      <div class="cta-actions">
        <a class="btn btn-gold" href="/login">Sign in</a>
        <a class="btn btn-outline-light" href="/register">Create student account</a>
      </div>
    </div>
  </section>
  `;

  return publicLayout({ title: 'E-Learning Management System', body, user });
}

function demoCard(role, name, email, copy, key) {
  return `<article class="demo-card">
    <span class="role-pill">${esc(role)}</span>
    <div>
      <h3 style="font-size:1rem">${esc(name)}</h3>
      <p class="small muted" style="margin:.3rem 0 0">${esc(copy)}</p>
    </div>
    <dl>
      <dt>Email</dt><dd>${esc(email)}</dd>
      <dt>Password</dt><dd>demo1234</dd>
    </dl>
    <a class="btn btn-ghost btn-sm btn-block" href="/login?as=${key}">Use this account ${icon('arrow', 15)}</a>
  </article>`;
}

/* ------------------------------------------------------------------ */
/*  Login                                                              */
/* ------------------------------------------------------------------ */

const DEMO_ACCOUNTS = {
  student: { email: 'fatima.abdullahi@ccuk.edu.ng', label: 'Fatima Abdullahi · Student' },
  instructor: { email: 'aisha.bello@ccuk.edu.ng', label: 'Dr. Aisha Bello · Instructor' },
  administrator: { email: 'admin@ccuk.edu.ng', label: 'Sani Usman · Administrator' }
};

export function loginPage({ error = '', csrf = '', as = '', notice = '' }) {
  const chosen = DEMO_ACCOUNTS[as];
  const body = `<div class="auth-shell">
    <aside class="auth-aside">
      <a class="brand" href="/" aria-label="Back to CCU Kano ELMS home">
        ${crest(44)}
        <span class="brand-text"><strong>Capital City University</strong><span>Kano · ELMS Portal</span></span>
      </a>
      <div class="auth-aside-body">
        <p class="eyebrow" style="color:var(--gold-200)">Secure faculty access</p>
        <h2>Welcome back to <em>your campus.</em></h2>
        <p>One sign-in for course materials, assignment dropboxes, timed quizzes and verified results.</p>
        <ul class="auth-points">
          <li>${icon('shield', 17)}<span>Role-based access keeps student records private</span></li>
          <li>${icon('clock', 17)}<span>Deadlines and feedback in one place</span></li>
          <li>${icon('refresh', 17)}<span>Lightweight pages that load on a weak connection</span></li>
        </ul>
        <div class="auth-quote">
          <blockquote>“The portal tells me what is due this week before I even look for it.”</blockquote>
          <cite>300 Level student, Faculty of Computing</cite>
        </div>
      </div>
      <p class="tiny" style="color:rgba(255,255,255,.45);margin:0">© ${new Date().getFullYear()} Capital City University, Kano</p>
    </aside>

    <main class="auth-main">
      <div class="auth-card">
        <a class="auth-back" href="/"><span style="transform:rotate(180deg);display:inline-flex">${icon('arrow', 14)}</span>Back to home</a>
        <h1>Sign in</h1>
        <p>Use the email and password issued by the ICT Directorate.</p>
        ${error ? `<div class="form-error" role="alert">${icon('alert', 17)}<span>${esc(error)}</span></div>` : ''}
        ${notice ? `<div class="flash" role="status" style="margin-bottom:1rem">${icon('check', 17)}<span>${esc(notice)}</span></div>` : ''}
        <form method="post" action="/login" class="form-grid" data-login-form>
          ${csrfInput(csrf)}
          <div class="field">
            <label for="email">Faculty email address</label>
            <input class="input" type="email" id="email" name="email" value="${esc(chosen?.email || '')}"
              autocomplete="username" placeholder="matric-or-name@ccuk.edu.ng" required autofocus>
          </div>
          <div class="field">
            <label for="password">Password</label>
            <div class="input-group">
              <input class="input" type="password" id="password" name="password" autocomplete="current-password" placeholder="Enter your password" required>
              <button class="icon-btn" type="button" aria-label="Show password" data-toggle-password>${icon('lock', 18)}</button>
            </div>
          </div>
          <button class="btn btn-primary btn-block btn-lg" type="submit">Sign in ${icon('arrow', 18)}</button>
        </form>

        <div class="demo-login" id="demo">
          <p>Evaluating the system? Fill in a demo account:</p>
          <div class="demo-choices">
            ${Object.entries(DEMO_ACCOUNTS)
              .map(
                ([key, acc]) => `<button type="button" class="demo-choice" data-demo-email="${esc(acc.email)}">
                  ${key === 'administrator' ? 'Admin' : key[0].toUpperCase() + key.slice(1)}
                  <span>one-click fill</span>
                </button>`
              )
              .join('')}
          </div>
          <p class="tiny mt-2">All demo accounts use the password <strong>demo1234</strong>.</p>
        </div>

        <p class="small mt-3">New student? <a href="/register">Create your account</a> · Need help? <a href="mailto:ict@ccuk.edu.ng">ict@ccuk.edu.ng</a></p>
      </div>
    </main>
  </div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sign in · CCU Kano ELMS</title>
  <meta name="theme-color" content="#0b3d2a">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/styles.css?v=4">
</head>
<body class="auth-body">
  <a class="skip-link" href="#main">Skip to content</a>
  ${body}
  <script src="/assets/app.js?v=4" defer></script>
</body>
</html>`;
}

/* ------------------------------------------------------------------ */
/*  Register                                                           */
/* ------------------------------------------------------------------ */

export function registerPage({ error = '', csrf = '', values = {}, departments = [] }) {
  const body = `<div class="auth-shell">
    <aside class="auth-aside">
      <a class="brand" href="/" aria-label="Back to CCU Kano ELMS home">
        ${crest(44)}
        <span class="brand-text"><strong>Capital City University</strong><span>Kano · ELMS Portal</span></span>
      </a>
      <div class="auth-aside-body">
        <p class="eyebrow" style="color:var(--gold-200)">New student registration</p>
        <h2>Start the semester <em>connected.</em></h2>
        <p>Create your student account once. Your courses, materials and results follow you for the rest of your programme.</p>
        <ul class="auth-points">
          <li>${icon('check', 17)}<span>Access every course you are enrolled in</span></li>
          <li>${icon('check', 17)}<span>Submit assignments and take quizzes online</span></li>
          <li>${icon('check', 17)}<span>See continuous assessment as it is recorded</span></li>
        </ul>
        <div class="auth-quote">
          <blockquote>“Your matriculation number and faculty email are all you need to begin.”</blockquote>
          <cite>ICT Directorate, CCU Kano</cite>
        </div>
      </div>
      <p class="tiny" style="color:rgba(255,255,255,.45);margin:0">© ${new Date().getFullYear()} Capital City University, Kano</p>
    </aside>

    <main class="auth-main">
      <div class="auth-card">
        <a class="auth-back" href="/login"><span style="transform:rotate(180deg);display:inline-flex">${icon('arrow', 14)}</span>Back to sign in</a>
        <h1>Create account</h1>
        <p>For students of the Faculty of Computing and Physical Science.</p>
        ${error ? `<div class="form-error" role="alert">${icon('alert', 17)}<span>${esc(error)}</span></div>` : ''}
        <form method="post" action="/register" class="form-grid">
          ${csrfInput(csrf)}
          <div class="field">
            <label for="name">Full name</label>
            <input class="input" id="name" name="name" value="${esc(values.name || '')}" placeholder="e.g. Aisha Mohammed" autocomplete="name" required>
          </div>
          <div class="field">
            <label for="email">Faculty email</label>
            <input class="input" type="email" id="email" name="email" value="${esc(values.email || '')}" placeholder="name@ccuk.edu.ng" autocomplete="email" required>
            <span class="field-hint">Use the email issued by the ICT Directorate.</span>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="department">Department</label>
              <select class="select" id="department" name="department" required>
                <option value="">Select…</option>
                ${departments.map((d) => `<option ${values.department === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="level">Level</label>
              <select class="select" id="level" name="level" required>
                ${['100', '200', '300', '400', '500'].map((l) => `<option value="${l}" ${values.level === l ? 'selected' : ''}>${l} Level</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input class="input" type="password" id="password" name="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required>
            <span class="field-hint">Use a passphrase you do not use on other sites.</span>
          </div>
          <div class="field">
            <label for="confirm">Confirm password</label>
            <input class="input" type="password" id="confirm" name="confirm" autocomplete="new-password" minlength="8" required>
          </div>
          <button class="btn btn-primary btn-block btn-lg" type="submit">Create my account ${icon('arrow', 18)}</button>
        </form>
        <p class="small mt-3">Already registered? <a href="/login">Sign in instead</a></p>
      </div>
    </main>
  </div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Create account · CCU Kano ELMS</title>
  <meta name="theme-color" content="#0b3d2a">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/styles.css?v=4">
</head>
<body class="auth-body">
  <a class="skip-link" href="#main">Skip to content</a>
  ${body}
  <script src="/assets/app.js?v=4" defer></script>
</body>
</html>`;
}

/* ------------------------------------------------------------------ */
/*  Error                                                              */
/* ------------------------------------------------------------------ */

export function errorPage({ status = 404, message = '', user = null }) {
  const headings = {
    404: 'That page is not on the timetable.',
    403: 'You do not have access to this area.',
    500: 'Something went wrong on our side.'
  };
  const body = `<section class="container" style="padding:6rem 0;text-align:center;max-width:640px">
    <p class="eyebrow" style="justify-content:center">Error ${status}</p>
    <h1 style="font-family:var(--font-display);font-size:clamp(2rem,4vw,3rem);color:var(--green-950);margin-bottom:1rem">${esc(headings[status] || 'An error occurred.')}</h1>
    <p class="muted" style="margin-bottom:2rem">${esc(message || 'Check the address or return to your dashboard and try again.')}</p>
    <div class="row" style="justify-content:center">
      <a class="btn btn-primary" href="${user ? '/dashboard' : '/'}">${user ? 'Back to dashboard' : 'Back to home'}</a>
      <a class="btn btn-ghost" href="mailto:ict@ccuk.edu.ng">Contact ICT</a>
    </div>
  </section>`;
  return publicLayout({ title: `Error ${status}`, body, user });
}
