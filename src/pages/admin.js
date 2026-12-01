import { appLayout, icon, avatar, badge, stat, emptyState, miniBarChart, progressBar, csrfInput, percentageRing } from '../ui.js';
import { esc, fmtDate, fmtDateShort, relative, gradeLetter, percent, DEPARTMENTS } from '../lib.js';

/* ------------------------------------------------------------------ */
/*  Reports                                                            */
/* ------------------------------------------------------------------ */

export function reportsPage({ user, overview, reports = [], faculty, csrf, flashMsg, flashTone }) {
  const isAdmin = user.role === 'administrator';
  const body = isAdmin ? adminReport({ overview, faculty }) : instructorReport({ reports });

  return appLayout({
    user,
    title: 'Reports',
    subtitle: isAdmin ? 'Faculty-wide activity and outcomes' : 'Course performance at a glance',
    body,
    active: 'reports',
    csrf,
    flashMsg,
    flashTone
  });
}

function instructorReport({ reports }) {
  const totals = reports.reduce(
    (acc, r) => {
      acc.students += r.students.length;
      acc.submitted += r.submittedTotal;
      acc.slots += r.assignmentSlots;
      if (r.classAverage !== null) { acc.avgSum += r.classAverage; acc.avgCount += 1; }
      return acc;
    },
    { students: 0, submitted: 0, slots: 0, avgSum: 0, avgCount: 0 }
  );
  const avg = totals.avgCount ? Math.round(totals.avgSum / totals.avgCount) : null;
  const rate = totals.slots ? Math.round((totals.submitted / totals.slots) * 100) : 0;

  if (!reports.length) {
    return emptyState({ iconName: 'chart', title: 'No report data', copy: 'Reports are generated from the courses you teach once students submit work.' });
  }

  return `<div class="page-intro">
    <div>
      <p class="eyebrow">Teaching report</p>
      <h2>How your courses are performing</h2>
      <p class="muted">Submission rates and class averages are calculated from graded work. Use them to spot students who need support early.</p>
    </div>
    <div class="intro-actions"><a class="btn btn-ghost btn-sm" href="/grading">Open grading queue ${icon('arrow', 15)}</a></div>
  </div>

  <div class="stat-grid" style="grid-template-columns:repeat(3,1fr)">
    ${stat({ label: 'Students reached', value: totals.students, note: 'Across your courses', iconName: 'users', tone: 'sage' })}
    ${stat({ label: 'Submission rate', value: `${rate}%`, note: `${totals.submitted} of ${totals.slots} expected`, iconName: 'clipboard', tone: 'teal' })}
    ${stat({ label: 'Average CA', value: avg === null ? '—' : `${avg}%`, note: 'Graded submissions', iconName: 'chart', tone: 'gold' })}
  </div>

  <div class="stack">
    ${reports
      .map(
        (r) => `<section class="card">
          <div class="card-head">
            <div>
              <div class="row" style="gap:.4rem">${badge(r.course.code, 'sage')}${badge(`${r.students.length} students`, 'muted')}</div>
              <h2 class="mt-1">${esc(r.course.title)}</h2>
              <p>${esc(r.course.department)} · ${esc(r.course.level)} Level · ${r.course.units} units</p>
            </div>
            <a class="btn btn-ghost btn-sm" href="/reports/${r.course.id}">Detailed report ${icon('arrow', 14)}</a>
          </div>
          <div class="card-body grid-3">
            <div><span class="stat-label">Class average</span><div style="font-size:1.5rem;font-weight:800;color:var(--green-800)">${r.classAverage === null ? '—' : `${r.classAverage}%`}</div><span class="tiny muted">Grade ${r.classAverage === null ? '—' : gradeLetter(r.classAverage)}</span></div>
            <div><span class="stat-label">Submission rate</span><div style="font-size:1.5rem;font-weight:800;color:var(--green-800)">${r.submissionRate}%</div><span class="tiny muted">${r.submittedTotal} of ${r.assignmentSlots} expected</span></div>
            <div><span class="stat-label">Graded submissions</span><div style="font-size:1.5rem;font-weight:800;color:var(--green-800)">${r.graded}</div><span class="tiny muted">${r.quizzes.length} quiz${r.quizzes.length === 1 ? '' : 'zes'} published</span></div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Student</th><th class="num">Assignments</th><th class="num">Quiz avg</th><th class="num">CA</th><th>Grade</th></tr></thead>
              <tbody>${r.students
                .map(
                  (s) => `<tr>
                    <td class="strong">${esc(s.name)}<span class="sub">${esc(s.level)} Level</span></td>
                    <td class="num">${s.submitted}/${s.assignmentCount}</td>
                    <td class="num">${s.quizAvg === null ? '—' : `${Math.round(s.quizAvg)}%`}</td>
                    <td class="num"><strong>${s.ca === null ? '—' : `${s.ca}%`}</strong></td>
                    <td>${s.ca === null ? badge('Pending', 'muted') : badge(gradeLetter(s.ca), s.ca >= 50 ? 'success' : 'warn')}</td>
                  </tr>`
                )
                .join('')}</tbody>
            </table>
          </div>
        </section>`
      )
      .join('')}
  </div>`;
}

function adminReport({ overview, faculty }) {
  const { totals, roleCounts, byDept, byLevel } = overview;
  const departments = faculty?.departments || [];
  return `<div class="page-intro">
    <div>
      <p class="eyebrow">Faculty report</p>
      <h2>Capital City University, Kano — Computing &amp; Physical Science</h2>
      <p class="muted">A consolidated view for faculty meetings, accreditation visits and planning. Figures are live from the portal database.</p>
    </div>
    <div class="intro-actions">
      <button class="btn btn-ghost btn-sm" type="button" data-print>${icon('download', 15)} Print report</button>
    </div>
  </div>

  <div class="stat-grid">
    ${stat({ label: 'Students', value: roleCounts.student, note: 'Active accounts', iconName: 'users', tone: 'sage' })}
    ${stat({ label: 'Instructors', value: roleCounts.instructor, note: 'Teaching staff', iconName: 'cap', tone: 'teal' })}
    ${stat({ label: 'Live courses', value: totals.courses, note: `${totals.enrolments} enrolments`, iconName: 'book', tone: 'gold' })}
    ${stat({ label: 'Submissions', value: totals.submissions, note: `${totals.pending} awaiting grading`, iconName: 'clipboard', tone: 'clay' })}
  </div>

  <div class="dashboard-grid">
    <div class="stack">
      <section class="card">
        <div class="card-head"><div><h2>Departmental summary</h2><p>Students, courses and enrolments by department</p></div></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Department</th><th class="num">Students</th><th class="num">Courses</th><th class="num">Enrolments</th></tr></thead>
            <tbody>${departments
              .map((d) => {
                const enrol = byDept.find((x) => x.label === d.label)?.value || 0;
                return `<tr><td class="strong">${esc(d.label)}</td><td class="num">${d.students}</td><td class="num">${d.courses}</td><td class="num">${enrol}</td></tr>`;
              })
              .join('')}</tbody>
          </table>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><div><h2>Most subscribed courses</h2><p>Enrolment and average performance</p></div></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Course</th><th class="num">Students</th><th class="num">Average</th><th>Standing</th></tr></thead>
            <tbody>${(faculty?.topCourses || [])
              .map(
                (c) => `<tr>
                  <td class="strong">${esc(c.code)}<span class="sub">${esc(c.title)}</span></td>
                  <td class="num">${c.students}</td>
                  <td class="num">${c.avg === null ? '—' : `${Math.round(c.avg)}%`}</td>
                  <td>${c.avg === null ? badge('No grades', 'muted') : badge(gradeLetter(c.avg), c.avg >= 50 ? 'success' : 'warn')}</td>
                </tr>`
              )
              .join('')}</tbody>
          </table>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><div><h2>Student distribution by level</h2><p>All registered students</p></div></div>
        <div class="card-body">
          ${miniBarChart(byLevel.map((l) => ({ label: `${l.label} Level`, value: l.value })), { label: 'Students by level' })}
        </div>
      </section>
    </div>

    <aside class="stack">
      <section class="card card-pad">
        <h3 style="font-size:.95rem;margin-bottom:.8rem">Accounts by role</h3>
        <div class="bar-chart">
          ${[
            ['Students', roleCounts.student, 'var(--green-600)'],
            ['Instructors', roleCounts.instructor, 'var(--gold-500)'],
            ['Administrators', roleCounts.administrator, 'var(--green-800)']
          ]
            .map(
              ([label, value, color]) => `<div class="bar-row">
                <span class="bar-label">${label}</span>
                <span class="bar-track"><span class="bar-fill" style="width:${Math.round((value / Math.max(1, totals.users)) * 100)}%;background:${color}"></span></span>
                <span class="bar-value">${value}</span>
              </div>`
            )
            .join('')}
        </div>
      </section>

      <section class="card card-pad" style="text-align:center">
        <div class="ring" style="--pct:${Math.round((roleCounts.student / Math.max(1, totals.users)) * 100)};margin:0 auto .8rem">
          <span class="ring-inner">${Math.round((roleCounts.student / Math.max(1, totals.users)) * 100)}%</span>
        </div>
        <h3 style="font-size:.95rem">Student accounts</h3>
        <p class="tiny muted">Share of all accounts on the portal</p>
      </section>

      <section class="card card-pad">
        <h3 style="font-size:.95rem;margin-bottom:.6rem">System notes</h3>
        <ul class="check-list small">
          <li>${icon('shield', 15)}<span>Role-based access enforced on every route</span></li>
          <li>${icon('lock', 15)}<span>Passwords stored as salted scrypt hashes</span></li>
          <li>${icon('refresh', 15)}<span>${totals.materials} learning materials published</span></li>
        </ul>
      </section>
    </aside>
  </div>`;
}

export function courseReportPage({ user, report, csrf, flashMsg, flashTone }) {
  const { course, students, assignments, quizzes, submittedTotal, assignmentSlots, submissionRate, classAverage, graded } = report;
  const body = `
    <a class="link-arrow mb-2" href="/reports"><span style="transform:rotate(180deg);display:inline-flex">${icon('arrow', 14)}</span> All reports</a>
    <div class="page-intro">
      <div>
        <p class="eyebrow">${esc(course.code)} · Course report</p>
        <h2>${esc(course.title)}</h2>
        <p class="muted">${esc(course.department)} · ${esc(course.level)} Level · ${esc(course.semester)} · ${esc(course.instructor_name || 'Unassigned')}</p>
      </div>
      <div class="intro-actions">
        <button class="btn btn-ghost btn-sm" type="button" data-print>${icon('download', 15)} Print</button>
        <a class="btn btn-primary btn-sm" href="/courses/${course.id}?tab=grades">Open gradebook</a>
      </div>
    </div>

    <div class="stat-grid">
      ${stat({ label: 'Students', value: students.length, note: 'Enrolled', iconName: 'users', tone: 'sage' })}
      ${stat({ label: 'Class average', value: classAverage === null ? '—' : `${classAverage}%`, note: classAverage === null ? 'No grades yet' : `Grade ${gradeLetter(classAverage)}`, iconName: 'chart', tone: 'gold' })}
      ${stat({ label: 'Submission rate', value: `${submissionRate}%`, note: `${submittedTotal} of ${assignmentSlots} expected`, iconName: 'clipboard', tone: 'teal' })}
      ${stat({ label: 'Graded', value: graded, note: `${assignments.length} assignments · ${quizzes.length} quizzes`, iconName: 'award', tone: 'clay' })}
    </div>

    <div class="detail-grid">
      <section class="card">
        <div class="card-head"><div><h2>Student results</h2><p>Continuous assessment, assignments 70% · quizzes 30%</p></div></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Student</th><th class="num">Submitted</th><th class="num">Quiz avg</th><th class="num">CA</th><th>Grade</th></tr></thead>
            <tbody>${students
              .map(
                (s) => `<tr>
                  <td class="strong">${esc(s.name)}<span class="sub">${esc(s.email)}</span></td>
                  <td class="num">${s.submitted}/${s.assignmentCount}</td>
                  <td class="num">${s.quizAvg === null ? '—' : `${Math.round(s.quizAvg)}%`}</td>
                  <td class="num"><strong>${s.ca === null ? '—' : `${s.ca}%`}</strong></td>
                  <td>${s.ca === null ? badge('Pending', 'muted') : badge(gradeLetter(s.ca), s.ca >= 50 ? 'success' : 'warn')}</td>
                </tr>`
              )
              .join('')}</tbody>
          </table>
        </div>
      </section>

      <aside class="stack">
        <section class="card">
          <div class="card-head"><div><h2>Assignment turnout</h2></div></div>
          <div class="list">${assignments
            .map((a) => {
              const pct = students.length ? Math.round((a.submission_count / students.length) * 100) : 0;
              return `<div class="list-item" style="display:block">
                <div class="row-between"><strong class="small">${esc(a.title)}</strong><span class="tiny muted">${a.submission_count}/${students.length}</span></div>
                <div class="progress" style="margin-top:.4rem"><span style="width:${pct}%"></span></div>
              </div>`;
            })
            .join('') || '<div class="card-body muted small">No assignments set.</div>'}</div>
        </section>
        <section class="card card-pad">
          <h3 style="font-size:.95rem;margin-bottom:.5rem">Quiz performance</h3>
          <ul class="check-list small">${quizzes
            .map((q) => `<li>${icon('quiz', 15)}<span>${esc(q.title)} — ${q.question_count} questions, ${q.duration_min} min</span></li>`)
            .join('') || '<li class="muted small">No quizzes published.</li>'}</ul>
        </section>
      </aside>
    </div>
  `;
  return appLayout({
    user,
    title: `${course.code} report`,
    subtitle: 'Course performance detail',
    body,
    active: 'reports',
    csrf,
    flashMsg,
    flashTone
  });
}

/* ------------------------------------------------------------------ */
/*  Admin users                                                        */
/* ------------------------------------------------------------------ */

export function adminUsersPage({ user, users, csrf, flashMsg, flashTone }) {
  const counts = users.reduce(
    (acc, u) => ({ ...acc, [u.role]: (acc[u.role] || 0) + 1 }),
    { student: 0, instructor: 0, administrator: 0 }
  );

  const body = `
    <div class="page-intro">
      <div>
        <p class="eyebrow">Account administration</p>
        <h2>Users &amp; roles</h2>
        <p class="muted">Create accounts, correct roles and suspend access. Role changes take effect on the user’s next request.</p>
      </div>
      <div class="intro-actions">
        <label class="search-box" for="user-search">
          ${icon('search', 18)}
          <input class="input" id="user-search" type="search" placeholder="Search name, email or department" data-filter-input="users" autocomplete="off">
        </label>
      </div>
    </div>

    <div class="stat-grid" style="grid-template-columns:repeat(4,1fr)">
      ${stat({ label: 'All accounts', value: users.length, iconName: 'users', tone: 'sage' })}
      ${stat({ label: 'Students', value: counts.student, iconName: 'cap', tone: 'teal' })}
      ${stat({ label: 'Instructors', value: counts.instructor, iconName: 'user', tone: 'gold' })}
      ${stat({ label: 'Administrators', value: counts.administrator, iconName: 'shield', tone: 'clay' })}
    </div>

    <details class="form-card mb-3">
      <summary>${icon('plus', 18)} Create a new account <span class="summary-hint">Students, instructors or administrators</span></summary>
      <form method="post" action="/admin/users" class="form-grid mt-2">
        ${csrfInput(csrf)}
        <div class="form-row">
          <div class="field"><label for="u-name">Full name</label><input class="input" id="u-name" name="name" required maxlength="80"></div>
          <div class="field"><label for="u-email">Email address</label><input class="input" type="email" id="u-email" name="email" required placeholder="name@ccuk.edu.ng"></div>
        </div>
        <div class="form-row">
          <div class="field"><label for="u-role">Role</label>
            <select class="select" id="u-role" name="role" required>
              <option value="student">Student</option>
              <option value="instructor">Instructor</option>
              <option value="administrator">Administrator</option>
            </select>
          </div>
          <div class="field"><label for="u-dept">Department / unit</label>
            <select class="select" id="u-dept" name="department">
              ${DEPARTMENTS.map((d) => `<option>${esc(d)}</option>`).join('')}
              <option>ICT Directorate</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="field"><label for="u-level">Level (students only)</label>
            <select class="select" id="u-level" name="level"><option value="">Not applicable</option>${['100', '200', '300', '400', '500'].map((l) => `<option>${l}</option>`).join('')}</select>
          </div>
          <div class="field"><label for="u-password">Temporary password</label><input class="input" type="text" id="u-password" name="password" minlength="8" value="demo1234" required></div>
        </div>
        <div class="form-actions"><button class="btn btn-primary" type="submit">Create account ${icon('arrow', 16)}</button><span class="tiny muted">Share the temporary password securely; the user can change it after signing in.</span></div>
      </form>
    </details>

    <section class="card">
      <div class="card-head"><div><h2>All accounts</h2><p>${users.length} registered</p></div>${badge('Live data', 'sage')}</div>
      <div class="table-wrap" data-filter-list="users">
        <table class="table">
          <thead><tr><th>User</th><th>Role</th><th>Department</th><th>Status</th><th>Last sign-in</th><th>Actions</th></tr></thead>
          <tbody>
            ${users
              .map(
                (u) => `<tr data-filter-text="${esc(`${u.name} ${u.email} ${u.department || ''} ${u.role}`.toLowerCase())}">
                  <td>
                    <div class="row-avatar">${avatar(u.name, 'sm')}<div class="person-text"><strong>${esc(u.name)}</strong><span>${esc(u.email)}</span></div></div>
                  </td>
                  <td>
                    <form method="post" action="/admin/users/${u.id}/role" class="inline-form">
                      ${csrfInput(csrf)}
                      <select class="select select-sm" name="role" aria-label="Role for ${esc(u.name)}" ${u.id === user.id ? 'disabled' : ''}>
                        <option value="student" ${u.role === 'student' ? 'selected' : ''}>Student</option>
                        <option value="instructor" ${u.role === 'instructor' ? 'selected' : ''}>Instructor</option>
                        <option value="administrator" ${u.role === 'administrator' ? 'selected' : ''}>Administrator</option>
                      </select>
                      ${u.id === user.id ? '' : '<button class="btn btn-ghost btn-sm" type="submit">Save</button>'}
                    </form>
                  </td>
                  <td class="small">${esc(u.department || '—')}${u.level ? `<span class="sub">${esc(u.level)} Level</span>` : ''}</td>
                  <td>${u.status === 'active' ? badge('Active', 'success') : badge('Suspended', 'danger')}</td>
                  <td class="small muted">${u.last_login_at ? relative(u.last_login_at) : 'Never'}</td>
                  <td>
                    ${
                      u.id === user.id
                        ? '<span class="tiny muted">You</span>'
                        : `<form method="post" action="/admin/users/${u.id}/status">
                            ${csrfInput(csrf)}
                            <button class="btn ${u.status === 'active' ? 'btn-danger' : 'btn-ghost'} btn-sm" type="submit">
                              ${u.status === 'active' ? 'Suspend' : 'Reactivate'}
                            </button>
                          </form>`
                    }
                  </td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
        <p class="empty-filter" data-filter-empty hidden>No account matches that search.</p>
      </div>
    </section>
  `;

  return appLayout({
    user,
    title: 'Users & roles',
    subtitle: 'Account administration',
    body,
    active: 'users',
    csrf,
    flashMsg,
    flashTone
  });
}

/* ------------------------------------------------------------------ */
/*  Profile                                                            */
/* ------------------------------------------------------------------ */

export function profilePage({ user, stats, csrf, flashMsg, flashTone }) {
  const roleLabel = user.role === 'administrator' ? 'Administrator' : user.role === 'instructor' ? 'Instructor' : 'Student';
  const body = `
    <section class="card card-pad mb-3">
      <div class="profile-head">
        ${avatar(user.name, 'lg')}
        <div style="flex:1">
          <div class="row">${badge(roleLabel, 'sage')}${badge(user.department || '—', 'muted')}${user.level ? badge(`${user.level} Level`, 'muted') : ''}</div>
          <h2 class="mt-1">${esc(user.name)}</h2>
          <p>${esc(user.title || roleLabel)} · ${esc(user.email)}</p>
        </div>
        <div class="profile-stats">
          ${stats.map((s) => `<div><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`).join('')}
        </div>
      </div>
    </section>

    <div class="detail-grid">
      <section class="card">
        <div class="card-head"><div><h2>Account details</h2><p>Keep your contact information current</p></div></div>
        <form method="post" action="/profile" class="card-body form-grid">
          ${csrfInput(csrf)}
          <div class="form-row">
            <div class="field"><label for="p-name">Full name</label><input class="input" id="p-name" name="name" value="${esc(user.name)}" required maxlength="80"></div>
            <div class="field"><label for="p-phone">Phone number</label><input class="input" id="p-phone" name="phone" value="${esc(user.phone || '')}" placeholder="+234 …" maxlength="30"></div>
          </div>
          <div class="field"><label for="p-email">Email address</label><input class="input" id="p-email" value="${esc(user.email)}" disabled><span class="field-hint">Email changes are handled by the ICT Directorate.</span></div>
          <div class="form-row">
            <div class="field"><label>Department</label><input class="input" value="${esc(user.department || '—')}" disabled></div>
            <div class="field"><label>Account status</label><input class="input" value="${user.status === 'active' ? 'Active' : 'Suspended'}" disabled></div>
          </div>
          <div class="form-actions"><button class="btn btn-primary" type="submit">Save changes</button></div>
        </form>
      </section>

      <aside class="stack">
        <section class="card">
          <div class="card-head"><div><h2>Change password</h2><p>Use at least 8 characters</p></div></div>
          <form method="post" action="/profile/password" class="card-body form-grid">
            ${csrfInput(csrf)}
            <div class="field"><label for="current">Current password</label><input class="input" type="password" id="current" name="current" autocomplete="current-password" required></div>
            <div class="field"><label for="new">New password</label><input class="input" type="password" id="new" name="new_password" autocomplete="new-password" minlength="8" required></div>
            <div class="field"><label for="confirm">Confirm new password</label><input class="input" type="password" id="confirm" name="confirm" autocomplete="new-password" minlength="8" required></div>
            <button class="btn btn-primary" type="submit">Update password</button>
          </form>
        </section>

        <section class="card card-pad">
          <h3 style="font-size:.95rem;margin-bottom:.5rem">Security tips</h3>
          <ul class="check-list small">
            <li>${icon('lock', 15)}<span>Never share your portal password</span></li>
            <li>${icon('shield', 15)}<span>Sign out on shared laboratory machines</span></li>
            <li>${icon('mail', 15)}<span>Report suspicious messages to ICT</span></li>
          </ul>
        </section>
      </aside>
    </div>
  `;
  return appLayout({
    user,
    title: 'Profile',
    subtitle: 'Your account and security',
    body,
    active: 'profile',
    csrf,
    flashMsg,
    flashTone
  });
}
