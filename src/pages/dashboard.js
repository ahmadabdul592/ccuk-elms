import { appLayout, icon, avatar, badge, progressBar, stat, emptyState, miniBarChart, percentageRing } from '../ui.js';
import { esc, fmtDate, fmtDateTime, relative, dueLabel, gradeLetter, gradeTone, percent, truncate, preferredName } from '../lib.js';

export const ACCENTS = {
  'Computer Science': '#1c7a52',
  'Software Engineering': '#b07d1f',
  'Cyber Security': '#14606a',
  'Information Technology': '#8a4326'
};

export function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }).format(new Date())
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function todayLong() {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos'
  }).format(new Date());
}

export function courseCard(course, { showEnrol = false, hrefBase = '/courses' } = {}) {
  const accent = ACCENTS[course.department] || 'var(--green-600)';
  const progress = course.progress ?? null;
  return `<article class="course-card" style="--accent:${accent}" data-filter-text="${esc(`${course.code} ${course.title} ${course.instructor_name || ''} ${course.department}`.toLowerCase())}">
    <div class="course-top">
      <div>
        <span class="course-code">${esc(course.code)}</span>
        <h3><a href="${hrefBase}/${course.id}">${esc(course.title)}</a></h3>
      </div>
      ${course.archived ? badge('Archived', 'warn') : badge(`${course.units} units`, 'muted')}
    </div>
    <div class="course-meta">
      <span>${icon('user', 13)} ${esc(course.instructor_name || 'Unassigned')}</span>
      <span>${icon('users', 13)} ${course.student_count} enrolled</span>
    </div>
    ${
      progress !== null
        ? `<div class="progress-wrap">
             <div class="progress-caption"><span>Course progress</span><span>${progress}%</span></div>
             ${progressBar(progress)}
           </div>`
        : `<p class="course-desc">${esc(course.description || '')}</p>`
    }
    <div class="course-foot">
      <span class="tiny muted">${icon('book', 13)} ${course.material_count} materials · ${course.assignment_count} assignments</span>
      ${
        showEnrol && !course.enrolled
          ? `<form method="post" action="/courses/${course.id}/enrol">
               <button class="btn btn-primary btn-sm" type="submit">Enrol</button>
             </form>`
          : `<a class="link-arrow" href="${hrefBase}/${course.id}">Open ${icon('arrow', 14)}</a>`
      }
    </div>
  </article>`;
}

export function deadlineItem(a, { now = Date.now(), showCourse = true } = {}) {
  const due = dueLabel(a.due_at, now);
  const date = new Date(a.due_at);
  const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', timeZone: 'Africa/Lagos' }).format(date);
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'Africa/Lagos' }).format(date);
  return `<a class="deadline" href="/assignments/${a.id}">
    <span class="date-badge ${due.tone === 'danger' ? 'danger' : due.tone === 'warn' ? 'warn' : ''}">
      <b>${day}</b><span>${month}</span>
    </span>
    <span class="list-body">
      <strong>${esc(a.title)}</strong>
      <span>${showCourse ? `${esc(a.course_code)} · ` : ''}${due.text}</span>
    </span>
    <span class="list-side">${icon('arrow', 16)}</span>
  </a>`;
}

export function announcementItem(a, { showCourse = true } = {}) {
  return `<div class="list-item">
    <span class="list-icon">${icon('bell', 18)}</span>
    <span class="list-body">
      <strong>${esc(a.title)}</strong>
      <span>${showCourse && a.course_code ? `${esc(a.course_code)} · ` : 'Faculty · '}${esc(a.author_name)} · ${relative(a.created_at)}</span>
    </span>
    <span class="list-side">${a.course_id ? badge('Course', 'sage') : badge('Faculty', 'gold')}</span>
  </div>`;
}

/* ------------------------------------------------------------------ */
/*  Student dashboard                                                  */
/* ------------------------------------------------------------------ */

function studentDashboard({ user, overview, announcements, csrf }) {
  const { courses, caAverage, deadlines, quizzesToTake, recentGrades } = overview;
  const dueSoon = deadlines.filter((d) => new Date(d.due_at).getTime() > Date.now()).length;
  const nextDeadline = deadlines[0];

  const nextClass = courses[0] || null;

  return `
  <section class="welcome-card" data-live-dashboard>
    <div class="welcome-main">
      ${avatar(user.name, 'lg')}
      <div>
        <p class="welcome-eyebrow">${esc(todayLong())}</p>
        <h2>${greeting()}, ${esc(preferredName(user.name))}.</h2>
        <p>${nextDeadline ? `Your next deadline is <strong>${esc(nextDeadline.title)}</strong> (${esc(nextDeadline.course_code)}), ${esc(relative(nextDeadline.due_at))}.` : 'You have no outstanding deadlines. Enjoy the breathing room.'}</p>
      </div>
    </div>
    <div class="welcome-actions">
      <a class="btn btn-primary" href="/courses">Go to my courses ${icon('arrow', 16)}</a>
      <span class="badge badge-gold">${esc(user.department)} · ${esc(user.level || '—')} Level</span>
    </div>
  </section>

  <div class="stat-grid">
    ${stat({ label: 'Enrolled courses', value: courses.length, note: 'This semester', iconName: 'book', tone: 'sage', href: '/courses' })}
    ${stat({ label: 'CA average', value: caAverage === null ? '—' : `${caAverage}%`, note: caAverage === null ? 'No graded work yet' : `Grade ${gradeLetter(caAverage)}`, iconName: 'award', tone: 'gold', href: '/grades' })}
    ${stat({ label: 'Deadlines ahead', value: dueSoon, note: deadlines.length ? `${deadlines.length} outstanding task${deadlines.length === 1 ? '' : 's'}` : 'All caught up', iconName: 'calendar', tone: 'clay' })}
    ${stat({ label: 'Quizzes to take', value: quizzesToTake.length, note: quizzesToTake.length ? 'Attempts remaining' : 'None pending', iconName: 'quiz', tone: 'teal' })}
  </div>

  <div class="dashboard-grid">
    <div class="stack">
      <section>
        <div class="section-title">
          <div><h2>Continue learning</h2><p>Your registered courses this semester</p></div>
          <a class="link-arrow" href="/courses">All courses ${icon('arrow', 14)}</a>
        </div>
        ${
          courses.length
            ? `<div class="course-grid">${courses.slice(0, 4).map((c) => courseCard(c)).join('')}</div>`
            : emptyState({
                iconName: 'book',
                title: 'You have not enrolled in any course yet',
                copy: 'Browse the faculty catalogue and enrol in the courses for your level.',
                action: '<a class="btn btn-primary btn-sm" href="/courses">Browse courses</a>'
              })
        }
      </section>

      <section class="card">
        <div class="card-head">
          <div><h2>Upcoming deadlines</h2><p>Assignments you have not submitted</p></div>
          ${badge(`${deadlines.length} open`, deadlines.length ? 'warn' : 'sage')}
        </div>
        ${deadlines.length ? deadlines.slice(0, 5).map((d) => deadlineItem(d)).join('') : emptyState({
          iconName: 'check',
          title: 'Nothing due right now',
          copy: 'Every assignment you have been set has been submitted. Check back after the next lecture.'
        })}
      </section>
    </div>

    <aside class="stack">
      <section class="card">
        <div class="card-head"><div><h2>Recent results</h2><p>Latest graded work</p></div></div>
        ${
          recentGrades.length
            ? `<div class="list">${recentGrades
                .map((g) => {
                  const pct = percent(g.score, g.max_score);
                  return `<div class="list-item">
                    <span class="list-icon ${pct >= 70 ? '' : 'gold'}">${icon('award', 18)}</span>
                    <span class="list-body">
                      <strong>${esc(g.title)}</strong>
                      <span>${esc(g.course_code)} · ${relative(g.graded_at)}</span>
                    </span>
                    <span class="list-side">
                      <strong class="score score-${gradeLetter(pct)}">${Math.round(g.score)}/${Math.round(g.max_score)}</strong>
                      ${badge(`${Math.round(pct)}%`, pct >= 50 ? 'success' : 'warn')}
                    </span>
                  </div>`;
                })
                .join('')}</div>`
            : emptyState({ iconName: 'award', title: 'No results yet', copy: 'Graded assignments and quiz scores will appear here.' })
        }
        <div class="card-foot"><a class="link-arrow" href="/grades">Open full gradebook ${icon('arrow', 14)}</a></div>
      </section>

      ${
        quizzesToTake.length
          ? `<section class="card">
              <div class="card-head"><div><h2>Quizzes waiting</h2><p>Timed, auto-marked</p></div></div>
              <div class="list">${quizzesToTake
                .map(
                  (q) => `<div class="list-item">
                    <span class="list-icon gold">${icon('quiz', 18)}</span>
                    <span class="list-body"><strong>${esc(q.title)}</strong><span>${esc(q.course_code)} · ${q.duration_min} minutes</span></span>
                    <span class="list-side"><a class="btn btn-ghost btn-sm" href="/quizzes/${q.id}">Start</a></span>
                  </div>`
                )
                .join('')}</div>
             </section>`
          : ''
      }

      <section class="card">
        <div class="card-head"><div><h2>Faculty announcements</h2><p>From your courses and the faculty</p></div></div>
        <div class="list">${
          announcements.length
            ? announcements.slice(0, 4).map((a) => announcementItem(a)).join('')
            : emptyState({ iconName: 'bell', title: 'No announcements', copy: 'Notices from your courses will appear here.' })
        }</div>
        <div class="card-foot"><a class="link-arrow" href="/forum">Visit discussions ${icon('arrow', 14)}</a></div>
      </section>
    </aside>
  </div>`;
}

/* ------------------------------------------------------------------ */
/*  Instructor dashboard                                               */
/* ------------------------------------------------------------------ */

function instructorDashboard({ user, overview, queue, announcements, csrf }) {
  const { courses, students, submissions, pending, avg, recent } = overview;
  return `
  <section class="welcome-card" data-live-dashboard>
    <div class="welcome-main">
      ${avatar(user.name, 'lg')}
      <div>
        <p class="welcome-eyebrow">${esc(todayLong())}</p>
        <h2>${greeting()}, ${esc(preferredName(user.name))}.</h2>
        <p>${pending ? `<strong>${pending} submission${pending === 1 ? '' : 's'}</strong> are waiting for a score. Students see feedback faster when it is graded the same week.` : 'Your grading queue is empty — every submission has a score.'}</p>
      </div>
    </div>
    <div class="welcome-actions">
      <a class="btn btn-primary" href="/grading">Open grading queue ${icon('arrow', 16)}</a>
      <span class="badge badge-gold">${esc(user.title || 'Instructor')} · ${esc(user.department)}</span>
    </div>
  </section>

  <div class="stat-grid">
    ${stat({ label: 'Courses taught', value: courses.length, note: 'Active this semester', iconName: 'book', tone: 'sage', href: '/courses' })}
    ${stat({ label: 'Students', value: students, note: 'Across your courses', iconName: 'users', tone: 'teal' })}
    ${stat({ label: 'To grade', value: pending, note: pending ? 'Needs your attention' : 'Queue is clear', iconName: 'clipboard', tone: 'clay', href: '/grading' })}
    ${stat({ label: 'Class average', value: avg === null ? '—' : `${avg}%`, note: 'Graded submissions', iconName: 'chart', tone: 'gold', href: '/reports' })}
  </div>

  <div class="dashboard-grid">
    <div class="stack">
      <section>
        <div class="section-title">
          <div><h2>Your courses</h2><p>Publish materials, set work and follow progress</p></div>
          <a class="link-arrow" href="/courses">Course catalogue ${icon('arrow', 14)}</a>
        </div>
        ${courses.length ? `<div class="course-grid">${courses.map((c) => courseCard(c)).join('')}</div>` : emptyState({ iconName: 'book', title: 'No courses assigned', copy: 'An administrator can assign you to a course.', action: '<a class="btn btn-primary btn-sm" href="/courses">Browse catalogue</a>' })}
      </section>

      <section class="card">
        <div class="card-head">
          <div><h2>Recent submissions</h2><p>Newest work from your students</p></div>
          <a class="link-arrow" href="/grading">Grade all ${icon('arrow', 14)}</a>
        </div>
        ${
          recent.length
            ? `<div class="list">${recent
                .map(
                  (s) => `<div class="list-item">
                    ${avatar(s.student_name, 'sm')}
                    <span class="list-body">
                      <strong>${esc(s.student_name)}</strong>
                      <span>${esc(s.course_code)} · ${esc(s.assignment_title)} · ${relative(s.submitted_at)}</span>
                    </span>
                    <span class="list-side">
                      ${s.score === null ? badge('Ungraded', 'warn') : badge(`${Math.round((s.score / s.max_score) * 100)}%`, 'success')}
                      <a class="tiny" href="/assignments/${s.assignment_id}">Open</a>
                    </span>
                  </div>`
                )
                .join('')}</div>`
            : emptyState({ iconName: 'clipboard', title: 'No submissions yet', copy: 'When students submit, their work appears here.' })
        }
      </section>
    </div>

    <aside class="stack">
      <section class="card">
        <div class="card-head"><div><h2>Needs grading</h2><p>Oldest first</p></div>${badge(`${pending} pending`, pending ? 'warn' : 'success')}</div>
        ${
          queue.length
            ? `<div class="list">${queue
                .slice(0, 4)
                .map(
                  (s) => `<div class="list-item">
                    ${avatar(s.student_name, 'sm')}
                    <span class="list-body"><strong>${esc(s.assignment_title)}</strong><span>${esc(s.student_name)} · ${esc(s.course_code)} · ${relative(s.submitted_at)}</span></span>
                    <span class="list-side"><a class="btn btn-ghost btn-sm" href="/assignments/${s.assignment_id}">Grade</a></span>
                  </div>`
                )
                .join('')}</div>`
            : emptyState({ iconName: 'check', title: 'Queue is clear', copy: 'Every submitted script has been graded.' })
        }
      </section>

      <section class="card">
        <div class="card-head"><div><h2>Faculty announcements</h2><p>Faculty and course notices</p></div></div>
        <div class="list">${announcements.length ? announcements.slice(0, 4).map((a) => announcementItem(a)).join('') : emptyState({ iconName: 'bell', title: 'No announcements', copy: 'Post one from any of your courses.' })}</div>
      </section>
    </aside>
  </div>`;
}

/* ------------------------------------------------------------------ */
/*  Admin dashboard                                                    */
/* ------------------------------------------------------------------ */

function adminDashboard({ user, overview, announcements, csrf }) {
  const { roleCounts, totals, byDept, recentUsers, courseRows, engagement } = overview;
  return `
  <section class="welcome-card welcome-admin" data-live-dashboard>
    <div class="welcome-main">
      ${avatar(user.name, 'lg')}
      <div>
        <p class="welcome-eyebrow">${esc(todayLong())}</p>
        <h2>${greeting()}, ${esc(preferredName(user.name))}.</h2>
        <p>Faculty-wide view of accounts, enrolments and assessment activity. ${engagement} submissions were recorded in the last 30 days.</p>
      </div>
    </div>
    <div class="welcome-actions">
      <a class="btn btn-primary" href="/admin/users">Manage users ${icon('arrow', 16)}</a>
      <a class="btn btn-ghost" href="/reports">Faculty report</a>
    </div>
  </section>

  <div class="stat-grid">
    ${stat({ label: 'Total accounts', value: totals.users, note: `${roleCounts.student} students · ${roleCounts.instructor} instructors`, iconName: 'users', tone: 'sage', href: '/admin/users' })}
    ${stat({ label: 'Active courses', value: totals.courses, note: `${totals.enrolments} enrolments`, iconName: 'book', tone: 'teal', href: '/courses' })}
    ${stat({ label: 'Submissions', value: totals.submissions, note: `${totals.pending} awaiting grading`, iconName: 'clipboard', tone: 'clay', href: '/grading' })}
    ${stat({ label: 'Materials published', value: totals.materials, note: 'Across all courses', iconName: 'file', tone: 'gold' })}
  </div>

  <div class="dashboard-grid">
    <div class="stack">
      <section class="card">
        <div class="card-head">
          <div><h2>Enrolment by department</h2><p>Where students are registered this semester</p></div>
          ${badge('Live', 'success')}
        </div>
        <div class="card-body">
          ${miniBarChart(byDept.map((d) => ({ label: d.label.replace('Information Technology', 'Info. Technology'), value: d.value })), { label: 'Enrolments by department' })}
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <div><h2>Course activity</h2><p>Enrolment, submissions and class averages</p></div>
          <a class="link-arrow" href="/reports">Full report ${icon('arrow', 14)}</a>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Course</th><th>Instructor</th><th class="num">Students</th><th class="num">Submissions</th><th class="num">Average</th></tr></thead>
            <tbody>
              ${courseRows
                .map(
                  (c) => `<tr>
                    <td class="strong">${esc(c.code)}<span class="sub">${esc(truncate(c.title, 34))}</span></td>
                    <td>${esc(c.instructor_name || '—')}</td>
                    <td class="num">${c.students}</td>
                    <td class="num">${c.submissions}</td>
                    <td class="num">${c.avg === null ? '—' : `<span class="score score-${gradeLetter(c.avg)}">${Math.round(c.avg)}%</span>`}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <aside class="stack">
      <section class="card">
        <div class="card-head"><div><h2>Newest accounts</h2><p>Recently created</p></div></div>
        <div class="list">${recentUsers
          .map(
            (u) => `<div class="list-item">
              ${avatar(u.name, 'sm')}
              <span class="list-body"><strong>${esc(u.name)}</strong><span>${esc(u.email)}</span></span>
              <span class="list-side">${badge(u.role === 'student' ? 'Student' : u.role === 'instructor' ? 'Instructor' : 'Admin', u.role === 'administrator' ? 'gold' : u.role === 'instructor' ? 'sage' : 'muted')}</span>
            </div>`
          )
          .join('')}</div>
        <div class="card-foot"><a class="link-arrow" href="/admin/users">Manage users ${icon('arrow', 14)}</a></div>
      </section>

      <section class="card">
        <div class="card-head"><div><h2>Faculty announcements</h2><p>Visible to everyone</p></div></div>
        <div class="list">${announcements.length ? announcements.slice(0, 4).map((a) => announcementItem(a)).join('') : emptyState({ iconName: 'bell', title: 'No announcements', copy: 'Publish a notice for the whole faculty.' })}</div>
      </section>
    </aside>
  </div>`;
}

/* ------------------------------------------------------------------ */
/*  Entry                                                              */
/* ------------------------------------------------------------------ */

export function dashboardPage({ user, overview, announcements = [], queue = [], csrf, flashMsg, flashTone }) {
  let body;
  let subtitle;
  if (user.role === 'student') {
    body = studentDashboard({ user, overview, announcements, csrf });
    subtitle = 'Your semester at a glance';
  } else if (user.role === 'instructor') {
    body = instructorDashboard({ user, overview, queue, announcements, csrf });
    subtitle = 'Teaching, grading and course activity';
  } else {
    body = adminDashboard({ user, overview, announcements, csrf });
    subtitle = 'Faculty administration and oversight';
  }
  return appLayout({
    user,
    title: 'Dashboard',
    subtitle,
    body,
    active: 'dashboard',
    csrf,
    flashMsg,
    flashTone
  });
}
