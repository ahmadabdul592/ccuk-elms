import { appLayout, icon, avatar, badge, progressBar, emptyState, tabs, csrfInput, flash } from '../ui.js';
import {
  esc, fmtDate, fmtDateShort, fmtDateTime, relative, dueLabel, gradeLetter, gradeTone,
  percent, truncate, DEPARTMENTS
} from '../lib.js';
import { ACCENTS, courseCard, deadlineItem, announcementItem, greeting, todayLong } from './dashboard.js';

/* ------------------------------------------------------------------ */
/*  Course catalogue                                                   */
/* ------------------------------------------------------------------ */

export function coursesPage({ user, courses, instructors = [], csrf, flashMsg, flashTone, q = '' }) {
  const enrolled = courses.filter((c) => c.enrolled);
  const catalogue = user.role === 'student' ? courses.filter((c) => !c.enrolled) : courses;
  const canCreate = user.role !== 'student';

  const renderGrid = (list, emptyCopy) =>
    list.length
      ? `<div class="course-grid" data-filter-grid>${list.map((c) => courseCard(c, { showEnrol: user.role === 'student' })).join('')}</div>`
      : emptyState({ iconName: 'book', title: 'Nothing here yet', copy: emptyCopy });

  const body = `
    <div class="page-intro">
      <div>
        <p class="eyebrow">${user.role === 'student' ? 'Course registration' : 'Course management'}</p>
        <h2>${user.role === 'student' ? 'Find and join your courses' : 'The faculty course catalogue'}</h2>
        <p class="muted">${user.role === 'student'
          ? 'Enrol in the courses offered for your level and department. Materials and assignments open immediately after enrolment.'
          : 'Open a course to publish materials, set assignments, review quiz attempts and follow student progress.'}</p>
      </div>
      <div class="intro-actions">
        <label class="search-box" for="course-search">
          ${icon('search', 18)}
          <input class="input" id="course-search" type="search" placeholder="Search by code, title or lecturer" data-filter-input="courses" autocomplete="off">
        </label>
      </div>
    </div>

    ${canCreate ? `<details class="form-card create-panel" ${courses.length === 0 ? 'open' : ''}>
      <summary>${icon('plus', 18)} Create a new course <span class="summary-hint">Administrators and instructors</span></summary>
      <form method="post" action="/courses" class="form-grid mt-2">
        ${csrfInput(csrf)}
        <div class="form-row">
          <div class="field"><label for="code">Course code</label><input class="input" id="code" name="code" placeholder="CSC 305" required maxlength="20"></div>
          <div class="field"><label for="units">Credit units</label>
            <select class="select" id="units" name="units">${[1, 2, 3, 4, 6].map((u) => `<option ${u === 3 ? 'selected' : ''}>${u}</option>`).join('')}</select>
          </div>
        </div>
        <div class="field"><label for="title">Course title</label><input class="input" id="title" name="title" placeholder="Operating Systems" required maxlength="120"></div>
        <div class="form-row">
          <div class="field"><label for="department">Department</label>
            <select class="select" id="department" name="department" required>${DEPARTMENTS.map((d) => `<option>${esc(d)}</option>`).join('')}</select>
          </div>
          <div class="field"><label for="level">Level</label>
            <select class="select" id="level" name="level" required>${['100', '200', '300', '400', '500'].map((l) => `<option ${l === '300' ? 'selected' : ''}>${l}</option>`).join('')}</select>
          </div>
        </div>
        <div class="field"><label for="description">Short description</label><textarea class="textarea" id="description" name="description" rows="3" placeholder="What the course covers, and how it is taught."></textarea></div>
        ${user.role === 'administrator' && instructors.length ? `<div class="field"><label for="instructor_id">Course instructor</label>
          <select class="select" id="instructor_id" name="instructor_id">${instructors.map((i) => `<option value="${i.id}">${esc(i.name)}${i.title ? ` — ${esc(i.title)}` : ''}</option>`).join('')}</select>
        </div>` : ''}
        <div class="form-actions"><button class="btn btn-primary" type="submit">Create course ${icon('arrow', 16)}</button><span class="tiny muted">The course becomes visible to all students immediately.</span></div>
      </form>
    </details>` : ''}

    ${
      user.role === 'student' && enrolled.length
        ? `<section class="mb-3">
            <div class="section-title"><div><h2>My courses</h2><p>You are registered in ${enrolled.length} course${enrolled.length === 1 ? '' : 's'}</p></div></div>
            <div class="course-grid" data-filter-grid>${enrolled.map((c) => courseCard(c)).join('')}</div>
          </section>`
        : ''
    }

    <section>
      <div class="section-title">
        <div><h2>${user.role === 'student' ? (enrolled.length ? 'Open catalogue' : 'All courses') : 'All courses'}</h2>
        <p>${catalogue.length} course${catalogue.length === 1 ? '' : 's'} offered this semester</p></div>
      </div>
      <div data-filter-list="courses">
        ${renderGrid(catalogue, user.role === 'student' ? 'You have enrolled in every course on offer. Well done.' : 'No courses have been created yet.')}
        <p class="empty-filter" data-filter-empty hidden>No course matches that search. Try a code, a title or a lecturer’s name.</p>
      </div>
    </section>
  `;

  return appLayout({
    user,
    title: 'Courses',
    subtitle: user.role === 'student' ? 'Registration and course catalogue' : 'Catalogue and course workspace',
    body,
    active: 'courses',
    csrf,
    flashMsg,
    flashTone
  });
}

/* ------------------------------------------------------------------ */
/*  Course detail                                                      */
/* ------------------------------------------------------------------ */

export function coursePage({ user, course, access, tab, data, csrf, flashMsg, flashTone }) {
  const accent = ACCENTS[course.department] || 'var(--green-600)';
  const counts = {
    assignments: course.assignment_count,
    quizzes: course.quiz_count,
    people: data.students ? data.students.length : course.student_count
  };
  const tabItems = [
    { key: 'stream', label: 'Stream' },
    { key: 'assignments', label: 'Assignments', count: counts.assignments },
    { key: 'quizzes', label: 'Quizzes', count: counts.quizzes },
    { key: 'people', label: 'People', count: counts.people },
    { key: 'grades', label: access.manage ? 'Grades' : 'My progress' }
  ];

  let panel = '';
  if (tab === 'assignments') panel = assignmentsTab({ user, course, access, data, csrf });
  else if (tab === 'quizzes') panel = quizzesTab({ user, course, access, data, csrf });
  else if (tab === 'people') panel = peopleTab({ user, course, access, data });
  else if (tab === 'grades') panel = gradesTab({ user, course, access, data });
  else panel = streamTab({ user, course, access, data, csrf });

  const body = `
    <section class="course-banner" style="--accent:${accent}">
      <div class="row" style="gap:.5rem">
        <span class="badge badge-gold">${esc(course.department)}</span>
        <span class="badge">${esc(course.level)} Level</span>
        <span class="badge">${course.units} units</span>
        ${course.archived ? badge('Archived', 'warn') : ''}
      </div>
      <h2>${esc(course.code)} — ${esc(course.title)}</h2>
      <p>${esc(course.description)}</p>
      <div class="course-banner-meta">
        <span class="badge">${icon('user', 13)} ${esc(course.instructor_name || 'Unassigned')}</span>
        <span class="badge">${icon('users', 13)} ${course.student_count} enrolled</span>
        <span class="badge">${icon('calendar', 13)} ${esc(course.semester)}</span>
      </div>
      ${
        user.role === 'student' && !access.enrolled
          ? `<form method="post" action="/courses/${course.id}/enrol" class="mt-2">
               ${csrfInput(csrf)}
               <button class="btn btn-gold" type="submit">Enrol in this course ${icon('arrow', 16)}</button>
             </form>`
          : access.manage
          ? `<div class="row mt-2">
               <a class="btn btn-light btn-sm" href="/courses/${course.id}?tab=assignments">${icon('plus', 15)} Set assignment</a>
               <a class="btn btn-light btn-sm" href="/reports/${course.id}">Course report ${icon('arrow', 15)}</a>
               ${!course.archived ? `          <form method="post" action="/courses/${course.id}/archive" data-confirm="Archive this course? Students keep their records but it leaves the active catalogue.">${csrfInput(csrf)}<button class="btn btn-light btn-sm" type="submit">Archive</button></form>` : ''}
             </div>`
          : ''
      }
    </section>

    ${!access.enrolled && user.role === 'student' ? `<div class="callout mb-3">${icon('lock', 18)}<div><strong>Enrolment required</strong>Enrol in this course to open its materials, assignments and quizzes. You can leave at any time.</div></div>` : ''}

    ${tabs({ items: tabItems, active: tab, baseHref: `/courses/${course.id}` })}
    <div class="mt-2">${panel}</div>
  `;

  return appLayout({
    user,
    title: course.code,
    subtitle: course.title,
    body,
    active: 'courses',
    csrf,
    flashMsg,
    flashTone
  });
}

/* ---------------------------- stream ------------------------------ */

function streamTab({ user, course, access, data, csrf }) {
  const { announcements = [], materials = [], classSessions = [], assignments = [], threads = [] } = data;
  const canPost = access.manage;
  const locked = user.role === 'student' && !access.enrolled;

  if (locked) {
    return emptyState({
      iconName: 'lock',
      title: 'Enrol to open the course stream',
      copy: 'Announcements, materials and discussions are available to enrolled students only.'
    });
  }

  return `<div class="detail-grid">
    <div class="stack">
      ${
        canPost
          ? `<details class="form-card">
              <summary>${icon('plus', 18)} Post an announcement</summary>
              <form method="post" action="/courses/${course.id}/announce" class="form-grid mt-2">
                ${csrfInput(csrf)}
                <div class="field"><label for="a-title">Title</label><input class="input" id="a-title" name="title" required maxlength="140" placeholder="e.g. Lab session moves to CS Lab 2"></div>
                <div class="field"><label for="a-body">Message</label><textarea class="textarea" id="a-body" name="body" required rows="3" placeholder="What do students need to know?"></textarea></div>
                <div class="form-actions"><button class="btn btn-primary btn-sm" type="submit">Publish to course</button></div>
              </form>
            </details>`
          : ''
      }

      ${
        announcements.length
          ? announcements
              .map(
                (a) => `<article class="post">
                  <div class="post-head">
                    ${avatar(a.author_name, 'sm')}
                    <span class="list-body"><strong>${esc(a.author_name)}</strong><span>${esc(fmtDateTime(a.created_at))} · Announcement</span></span>
                    ${badge('Announcement', 'gold')}
                  </div>
                  <h3>${esc(a.title)}</h3>
                  <p class="post-body">${esc(a.body)}</p>
                </article>`
              )
              .join('')
          : emptyState({ iconName: 'bell', title: 'No announcements yet', copy: canPost ? 'Post the first notice for this course.' : 'Your lecturer has not posted anything yet.' })
      }

      ${
        assignments.length
          ? `<section class="card">
              <div class="card-head"><div><h2>Assignments</h2><p>Set for this course</p></div><a class="link-arrow" href="/courses/${course.id}?tab=assignments">See all ${icon('arrow', 14)}</a></div>
              ${assignments.slice(0, 3).map((a) => deadlineItem({ ...a, course_code: course.code }, { showCourse: false })).join('')}
            </section>`
          : ''
      }
    </div>

    <aside class="stack">
      <section class="card">
        <div class="card-head"><div><h2>Live lectures &amp; recordings</h2><p>${classSessions.length} shared link${classSessions.length === 1 ? '' : 's'}</p></div></div>
        ${
          classSessions.length
            ? `<div class="list">${classSessions.map((session) => `<div class="list-item">
                <span class="list-icon ${session.kind === 'live' ? 'gold' : 'sage'}">${icon(session.kind === 'live' ? 'calendar' : 'link', 18)}</span>
                <span class="list-body">
                  <strong>${esc(session.title)}</strong>
                  <span>${session.kind === 'live' ? `Live lecture${session.scheduled_at ? ` · ${esc(fmtDateTime(session.scheduled_at))}` : ''}` : 'Class recording'}${session.description ? ` · ${esc(session.description)}` : ''}</span>
                  <span>Shared by ${esc(session.publisher_name)}</span>
                </span>
                <span class="list-side"><a class="btn btn-ghost btn-sm" href="${esc(session.url)}" target="_blank" rel="noopener noreferrer">${session.kind === 'live' ? 'Join' : 'Watch'} ${icon('arrow', 14)}</a>
                  ${canPost ? `<form method="post" action="/courses/${course.id}/class-sessions/${session.id}/delete" data-confirm="Remove this shared class link?">${csrfInput(csrf)}<button class="btn btn-ghost btn-sm" type="submit">Remove</button></form>` : ''}
                </span>
              </div>`).join('')}</div>`
            : emptyState({ iconName: 'link', title: 'No class links yet', copy: canPost ? 'Share a live lecture link or recording for your students.' : 'Your lecturer has not shared a live lecture or recording yet.' })
        }
        ${
          canPost
            ? `<div class="card-foot stack">
                <details>
                  <summary class="link-arrow">${icon('plus', 15)} Share a live lecture</summary>
                  <form method="post" action="/courses/${course.id}/class-sessions" class="form-grid mt-2">
                    ${csrfInput(csrf)}<input type="hidden" name="kind" value="live">
                    <div class="field"><label for="live-title">Lecture title</label><input class="input" id="live-title" name="title" required maxlength="140" placeholder="Week 4 — Graph traversal"></div>
                    <div class="field"><label for="live-url">Meeting link</label><input class="input" id="live-url" name="url" type="url" required maxlength="2000" placeholder="https://..."></div>
                    <div class="field"><label for="live-time">Date &amp; time</label><input class="input" id="live-time" name="scheduled_at" type="datetime-local" required></div>
                    <div class="field"><label for="live-description">Note (optional)</label><input class="input" id="live-description" name="description" maxlength="300" placeholder="Joining instructions"></div>
                    <button class="btn btn-primary btn-sm" type="submit">Share meeting link</button>
                  </form>
                </details>
                <details>
                  <summary class="link-arrow">${icon('link', 15)} Share a class recording</summary>
                  <form method="post" action="/courses/${course.id}/class-sessions" class="form-grid mt-2">
                    ${csrfInput(csrf)}<input type="hidden" name="kind" value="recording">
                    <div class="field"><label for="recording-title">Recording title</label><input class="input" id="recording-title" name="title" required maxlength="140" placeholder="Week 4 — Graph traversal recording"></div>
                    <div class="field"><label for="recording-url">Recording link</label><input class="input" id="recording-url" name="url" type="url" required maxlength="2000" placeholder="https://..."></div>
                    <div class="field"><label for="recording-description">Note (optional)</label><input class="input" id="recording-description" name="description" maxlength="300" placeholder="Topics covered"></div>
                    <button class="btn btn-primary btn-sm" type="submit">Share recording</button>
                  </form>
                </details>
              </div>`
            : ''
        }
      </section>

      <section class="card">
        <div class="card-head"><div><h2>Course materials</h2><p>${materials.length} resource${materials.length === 1 ? '' : 's'}</p></div></div>
        ${
          materials.length
            ? `<div class="list">${materials
                .slice(0, 5)
                .map(
                  (m) => `<a class="material-row" href="/materials/${m.id}/download">
                    <span class="list-icon">${icon(m.kind === 'link' ? 'link' : 'file', 18)}</span>
                    <span class="list-body"><strong>${esc(m.title)}</strong><span>${esc(truncate(m.description, 58))}</span></span>
                    <span class="list-side">${icon('download', 16)}</span>
                  </a>`
                )
                .join('')}</div>`
            : emptyState({ iconName: 'file', title: 'No materials yet', copy: canPost ? 'Add the first lecture note or handout.' : 'Materials will appear here once published.' })
        }
        ${
          canPost
            ? `<div class="card-foot">
                <details>
                  <summary class="link-arrow">${icon('upload', 15)} Upload a material</summary>
                  <form method="post" action="/courses/${course.id}/materials" enctype="multipart/form-data" class="form-grid mt-2">
                    ${csrfInput(csrf)}
                    <div class="field"><label for="m-title">Title</label><input class="input" id="m-title" name="title" required maxlength="140"></div>
                    <div class="field"><label for="m-desc">Description</label><input class="input" id="m-desc" name="description" maxlength="200"></div>
                    <div class="file-drop">
                      ${icon('upload', 22)}
                      <strong>Choose a file</strong>
                      <span>PDF, DOC, PPT, TXT, ZIP · up to 10 MB</span>
                      <input type="file" name="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.zip,.png,.jpg,.jpeg,.csv,.xlsx">
                    </div>
                    <button class="btn btn-primary btn-sm" type="submit">Publish material</button>
                  </form>
                </details>
              </div>`
            : ''
        }
      </section>

      <section class="card">
        <div class="card-head"><div><h2>Discussions</h2><p>${threads.length} thread${threads.length === 1 ? '' : 's'}</p></div></div>
        ${
          threads.length
            ? `<div class="list">${threads
                .slice(0, 4)
                .map(
                  (t) => `<a class="list-item" href="/forum/${t.id}">
                    <span class="list-icon gold">${icon('forum', 18)}</span>
                    <span class="list-body"><strong>${esc(t.title)}</strong><span>${esc(t.author_name)} · ${t.reply_count} repl${t.reply_count === 1 ? 'y' : 'ies'}</span></span>
                  </a>`
                )
                .join('')}</div>`
            : emptyState({ iconName: 'forum', title: 'No discussions', copy: 'Ask the first question for this course.' })
        }
        <div class="card-foot"><a class="link-arrow" href="/forum?course=${course.id}">Open course forum ${icon('arrow', 14)}</a></div>
      </section>
    </aside>
  </div>`;
}

/* -------------------------- assignments --------------------------- */

function assignmentStatus(a, submission) {
  if (!submission) {
    const due = new Date(a.due_at).getTime();
    return due < Date.now()
      ? badge('Overdue', 'danger')
      : badge('Not submitted', 'warn');
  }
  if (submission.score !== null && submission.score !== undefined)
    return badge(`Graded · ${Math.round(submission.score)}/${a.max_score}`, 'success');
  return badge('Submitted', 'sage');
}

function assignmentsTab({ user, course, access, data, csrf }) {
  const { assignments = [], submissions = {} } = data;
  const canPost = access.manage;
  const locked = user.role === 'student' && !access.enrolled;
  if (locked) return emptyState({ iconName: 'lock', title: 'Enrol to see assignments', copy: 'Assignment briefs and the dropbox open after enrolment.' });

  return `<div class="stack">
    ${
      canPost
        ? `<details class="form-card">
            <summary>${icon('plus', 18)} Set a new assignment</summary>
            <form method="post" action="/courses/${course.id}/assignments" class="form-grid mt-2">
              ${csrfInput(csrf)}
              <div class="field"><label for="as-title">Title</label><input class="input" id="as-title" name="title" required maxlength="140" placeholder="Assignment 3 — Graph traversal"></div>
              <div class="field"><label for="as-instructions">Instructions</label><textarea class="textarea" id="as-instructions" name="instructions" required rows="4" placeholder="What should students do, and what should they submit?"></textarea></div>
              <div class="form-row">
                <div class="field"><label for="as-due">Due date &amp; time</label><input class="input" id="as-due" name="due_at" type="datetime-local" required></div>
                <div class="field"><label for="as-max">Maximum score</label><input class="input" id="as-max" name="max_score" type="number" min="1" max="100" value="20" required></div>
              </div>
              <label class="check-line"><input type="checkbox" name="allow_late" value="1" checked> Accept late submissions (marked as late)</label>
              <div class="form-actions"><button class="btn btn-primary btn-sm" type="submit">Publish assignment</button></div>
            </form>
          </details>`
        : ''
    }

    ${
      assignments.length
        ? assignments
            .map((a) => {
              const sub = submissions[a.id];
              const due = dueLabel(a.due_at);
              return `<article class="assignment-card">
                <div class="row-between">
                  <div>
                    <div class="row" style="gap:.4rem">${assignmentStatus(a, sub)}<span class="tiny muted">${esc(course.code)}</span></div>
                    <h3 class="mt-1"><a href="/assignments/${a.id}">${esc(a.title)}</a></h3>
                  </div>
                  <span class="badge badge-muted">${a.max_score} marks</span>
                </div>
                <p>${esc(truncate(a.instructions, 190))}</p>
                <div class="assignment-meta">
                  <span>${icon('calendar', 14)} Due ${esc(fmtDateTime(a.due_at))}</span>
                  <span class="${due.tone === 'danger' ? 'text-danger' : ''}">${icon('clock', 14)} ${esc(due.text)}</span>
                  ${canPost ? `<span>${icon('users', 14)} ${a.submission_count} submission${a.submission_count === 1 ? '' : 's'}</span>` : ''}
                </div>
                <div class="row">
                  <a class="btn btn-ghost btn-sm" href="/assignments/${a.id}">${canPost ? 'Review submissions' : sub ? 'View my submission' : 'Open assignment'} ${icon('arrow', 15)}</a>
                  ${canPost ? `<span class="tiny muted">${a.graded_count}/${a.submission_count} graded</span>` : ''}
                </div>
              </article>`;
            })
            .join('')
        : emptyState({
            iconName: 'clipboard',
            title: 'No assignments yet',
            copy: canPost ? 'Publish the first assignment for this course.' : 'Your lecturer has not set any assignment yet.'
          })
    }
  </div>`;
}

/* ---------------------------- quizzes ----------------------------- */

function quizzesTab({ user, course, access, data, csrf }) {
  const { quizzes = [], attempts = {} } = data;
  const canPost = access.manage;
  const locked = user.role === 'student' && !access.enrolled;
  if (locked) return emptyState({ iconName: 'lock', title: 'Enrol to take quizzes', copy: 'Quizzes for this course open after enrolment.' });

  return `<div class="stack">
    ${
      canPost
        ? `<details class="form-card">
            <summary>${icon('plus', 18)} Create a quiz</summary>
            <form method="post" action="/courses/${course.id}/quizzes" class="form-grid mt-2">
              ${csrfInput(csrf)}
              <div class="field"><label for="q-title">Quiz title</label><input class="input" id="q-title" name="title" required maxlength="140" placeholder="Checkpoint 2 — Trees and graphs"></div>
              <div class="field"><label for="q-desc">Instructions</label><textarea class="textarea" id="q-desc" name="description" rows="2" placeholder="One attempt only. No notes."></textarea></div>
              <div class="form-row">
                <div class="field"><label for="q-duration">Duration (minutes)</label><input class="input" id="q-duration" name="duration_min" type="number" min="1" max="120" value="10" required></div>
                <div class="field"><label for="q-publish">Visibility</label><select class="select" id="q-publish" name="published"><option value="1">Published to students</option><option value="0">Draft</option></select></div>
              </div>
              <div class="form-actions"><button class="btn btn-primary btn-sm" type="submit">Create quiz &amp; add questions ${icon('arrow', 15)}</button></div>
            </form>
          </details>`
        : ''
    }

    ${
      quizzes.length
        ? `<div class="grid-2">${quizzes
            .map((qz) => {
              const attempt = attempts[qz.id];
              return `<article class="quiz-card">
                <div class="row-between">
                  <span class="badge ${qz.published ? 'sage' : 'warn'}">${qz.published ? 'Published' : 'Draft'}</span>
                  <span class="badge badge-muted">${qz.duration_min} min</span>
                </div>
                <h3>${esc(qz.title)}</h3>
                <div class="quiz-meta">
                  <span>${icon('quiz', 14)} ${qz.question_count} question${qz.question_count === 1 ? '' : 's'}</span>
                  <span>${icon('award', 14)} ${qz.total_marks} mark${qz.total_marks === 1 ? '' : 's'}</span>
                </div>
                ${
                  attempt
                    ? `<div class="callout callout-green" style="padding:.7rem .8rem">
                        ${icon('check', 16)}
                        <div><strong>Best score: ${Math.round(attempt.score)}/${Math.round(attempt.total)}</strong>Submitted ${esc(relative(attempt.finished_at))}</div>
                      </div>`
                    : user.role === 'student'
                    ? `<p class="tiny muted">You have not attempted this quiz.</p>`
                    : `<p class="tiny muted">Students can attempt once.</p>`
                }
                <div class="row">
                  ${
                    user.role === 'student'
                      ? attempt
                        ? `<a class="btn btn-ghost btn-sm" href="/quizzes/${qz.id}/result">Review result</a>`
                        : `<a class="btn btn-primary btn-sm" href="/quizzes/${qz.id}">Start quiz ${icon('arrow', 14)}</a>`
                      : `<a class="btn btn-ghost btn-sm" href="/quizzes/${qz.id}">Questions &amp; attempts ${icon('arrow', 14)}</a>`
                  }
                </div>
              </article>`;
            })
            .join('')}</div>`
        : emptyState({
            iconName: 'quiz',
            title: 'No quizzes yet',
            copy: canPost ? 'Create a timed quiz and add multiple-choice questions.' : 'Your lecturer has not published a quiz yet.'
          })
    }
  </div>`;
}

/* ---------------------------- people ------------------------------ */

function peopleTab({ user, course, access, data }) {
  const { students = [], instructor } = data;
  if (user.role === 'student' && !access.enrolled) {
    return emptyState({ iconName: 'lock', title: 'Enrol to see the class list', copy: 'The course roster is visible to enrolled students only.' });
  }
  return `<div class="detail-grid">
    <section class="card">
      <div class="card-head"><div><h2>Class list</h2><p>${students.length} student${students.length === 1 ? '' : 's'} enrolled</p></div>${badge(course.code, 'sage')}</div>
      ${
        students.length
          ? `<div class="card-body"><ul>${students
              .map(
                (s) => `<li class="person">
                  ${avatar(s.name, 'sm')}
                  <span class="person-text"><strong>${esc(s.name)}</strong><span>${esc(s.email)}</span></span>
                  <span class="person-meta">${badge(`${s.level} Level`, 'muted')}</span>
                </li>`
              )
              .join('')}</ul></div>`
          : emptyState({ iconName: 'users', title: 'No students enrolled', copy: 'Students can enrol from the course catalogue.' })
      }
    </section>
    <aside class="stack">
      <section class="card card-pad">
        <span class="role-pill">Course instructor</span>
        <div class="row mt-2">
          ${avatar(instructor?.name || 'Unassigned', 'lg')}
          <div>
            <h3 style="font-size:1rem">${esc(instructor?.name || 'Not assigned')}</h3>
            <p class="small muted" style="margin:.15rem 0 0">${esc(instructor?.title || '')}${instructor?.department ? ` · ${esc(instructor.department)}` : ''}</p>
            ${instructor?.email ? `<a class="small" href="mailto:${esc(instructor.email)}">${esc(instructor.email)}</a>` : ''}
          </div>
        </div>
      </section>
      <section class="card card-pad">
        <h3 style="font-size:.95rem;margin-bottom:.5rem">Course details</h3>
        <dl class="kv">
          <dt>Department</dt><dd>${esc(course.department)}</dd>
          <dt>Level</dt><dd>${esc(course.level)}</dd>
          <dt>Credit units</dt><dd>${course.units}</dd>
          <dt>Semester</dt><dd>${esc(course.semester)}</dd>
          <dt>Materials</dt><dd>${course.material_count} published</dd>
        </dl>
      </section>
    </aside>
  </div>`;
}

/* ---------------------------- grades ------------------------------ */

function gradesTab({ user, course, access, data }) {
  if (user.role === 'student' && !access.enrolled) {
    return emptyState({ iconName: 'lock', title: 'Enrol to see your progress', copy: 'Your assessment record for this course opens after enrolment.' });
  }
  if (access.manage) {
    const report = data.report;
    if (!report) return emptyState({ iconName: 'chart', title: 'No grade data', copy: 'Grades appear once students submit work.' });
    return `<div class="stack">
      <div class="stat-grid" style="grid-template-columns:repeat(3,1fr)">
        <div class="stat"><span class="stat-icon tone-sage">${icon('users', 20)}</span><span class="stat-body"><span class="stat-label">Students</span><span class="stat-value">${report.students.length}</span></span></div>
        <div class="stat"><span class="stat-icon tone-gold">${icon('chart', 20)}</span><span class="stat-body"><span class="stat-label">Class average</span><span class="stat-value">${report.classAverage === null ? '—' : `${report.classAverage}%`}</span></span></div>
        <div class="stat"><span class="stat-icon tone-teal">${icon('clipboard', 20)}</span><span class="stat-body"><span class="stat-label">Submission rate</span><span class="stat-value">${report.submissionRate}%</span></span></div>
      </div>
      <section class="card">
        <div class="card-head"><div><h2>Continuous assessment</h2><p>Assignments 70% · quizzes 30%</p></div><a class="link-arrow" href="/reports/${course.id}">Full report ${icon('arrow', 14)}</a></div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Student</th><th class="num">Assignments</th><th class="num">Quiz avg</th><th class="num">CA</th><th>Grade</th></tr></thead>
            <tbody>
              ${report.students
                .map(
                  (s) => `<tr>
                    <td class="strong">${esc(s.name)}<span class="sub">${esc(s.level)} Level</span></td>
                    <td class="num">${s.submitted}/${s.assignmentCount}</td>
                    <td class="num">${s.quizAvg === null ? '—' : `${Math.round(s.quizAvg)}%`}</td>
                    <td class="num"><strong>${s.ca === null ? '—' : `${s.ca}%`}</strong></td>
                    <td><span class="badge badge-${s.ca === null ? 'muted' : s.ca >= 70 ? 'success' : s.ca >= 50 ? 'sage' : 'warn'}">${s.ca === null ? 'Pending' : gradeLetter(s.ca)}</span></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    </div>`;
  }

  const progress = data.progress;
  if (!progress) return emptyState({ iconName: 'award', title: 'No grade data yet', copy: 'Submit an assignment or take a quiz to start your record.' });
  return `<div class="detail-grid">
    <section class="card">
      <div class="card-head"><div><h2>My continuous assessment</h2><p>Assignments 70% · quizzes 30%</p></div>${badge(progress.ca === null ? 'No grade yet' : `CA ${progress.ca}%`, progress.ca === null ? 'muted' : progress.ca >= 50 ? 'success' : 'warn')}</div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Assessment</th><th>Due / taken</th><th class="num">Score</th></tr></thead>
          <tbody>
            ${progress.assignments
              .map(
                (a) => `<tr>
                  <td class="strong">${esc(a.title)}<span class="sub">Assignment</span></td>
                  <td>${fmtDateShort(a.due_at)}</td>
                  <td class="num">${a.score === null || a.score === undefined ? '<span class="muted">—</span>' : `<strong>${Math.round(a.score)}</strong>/${a.max_score}`}</td>
                </tr>`
              )
              .join('')}
            ${progress.quizzes
              .map(
                (qz) => `<tr>
                  <td class="strong">${esc(qz.title)}<span class="sub">Quiz</span></td>
                  <td>${qz.attempt_at ? fmtDateShort(qz.attempt_at) : 'Not attempted'}</td>
                  <td class="num">${qz.attempt_total === null || qz.attempt_total === undefined ? '<span class="muted">—</span>' : `<strong>${Math.round(qz.attempt_score)}</strong>/${Math.round(qz.attempt_total)}`}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
    <aside class="stack">
      <section class="card card-pad" style="text-align:center">
        <div class="ring" style="--pct:${progress.ca === null ? 0 : Math.round(progress.ca)}; margin:0 auto 1rem">
          <span class="ring-inner">${progress.ca === null ? '—' : `${Math.round(progress.ca)}%`}</span>
        </div>
        <h3 style="font-size:1rem">Current standing</h3>
        <p class="small muted">${progress.ca === null ? 'No graded work yet.' : `Grade ${gradeLetter(progress.ca)} at ${Math.round(progress.ca)}%`}</p>
      </section>
      <section class="card card-pad">
        <h3 style="font-size:.95rem;margin-bottom:.6rem">Course completion</h3>
        <div class="progress-caption"><span>${progress.completed} of ${progress.total} tasks</span><span>${progress.progress}%</span></div>
        ${progressBar(progress.progress)}
        <p class="tiny muted mt-2">Includes submitted assignments and completed quizzes.</p>
      </section>
    </aside>
  </div>`;
}

/* ------------------------------------------------------------------ */
/*  Assignment detail                                                  */
/* ------------------------------------------------------------------ */

export function assignmentPage({ user, assignment, course, access, submission, submissions, csrf, flashMsg, flashTone }) {
  const canManage = access.manage;
  const isStudent = user.role === 'student';
  const due = dueLabel(assignment.due_at);
  const late = new Date(assignment.due_at).getTime() < Date.now();

  let interaction = '';
  if (isStudent && access.enrolled) {
    if (submission) {
      interaction = `<section class="card">
        <div class="card-head">
          <div><h2>Your submission</h2><p>Received ${esc(fmtDateTime(submission.submitted_at))}${new Date(submission.submitted_at) > new Date(assignment.due_at) ? ' · late' : ''}</p></div>
          ${submission.score !== null ? badge(`Graded ${Math.round(submission.score)}/${assignment.max_score}`, 'success') : badge('Awaiting grading', 'warn')}
        </div>
        <div class="card-body">
          ${submission.text_answer ? `<p class="post-body">${esc(submission.text_answer)}</p>` : ''}
          ${submission.file_name ? `<p class="small">${icon('file', 15)} <a href="/submissions/${submission.id}/file">${esc(submission.file_name)}</a></p>` : ''}
          ${submission.score !== null ? `<div class="callout callout-green mt-2">${icon('award', 18)}<div><strong>Feedback from ${esc(course.instructor_name)}</strong>${esc(submission.feedback || 'No written comment.')}</div></div>` : ''}
        </div>
      </section>`;
    } else if (late && !assignment.allow_late) {
      interaction = `<div class="callout">${icon('alert', 18)}<div><strong>The deadline has passed</strong>Late submissions are not accepted for this assignment. Contact your lecturer if you have a documented reason.</div></div>`;
    } else {
      interaction = `<section class="card">
        <div class="card-head"><div><h2>Submit your work</h2><p>${late ? 'The deadline has passed — this will be recorded as late.' : 'Your submission is timestamped on receipt.'}</p></div></div>
        <form method="post" action="/assignments/${assignment.id}/submit" enctype="multipart/form-data" class="card-body form-grid">
          ${csrfInput(csrf)}
          <div class="field"><label for="answer">Written answer / notes</label><textarea class="textarea" id="answer" name="text_answer" rows="5" placeholder="Type your answer, or summarise the attached file."></textarea></div>
          <div class="file-drop">
            ${icon('upload', 22)}
            <strong>Attach a file (optional)</strong>
            <span>PDF, DOC, PPT, TXT, ZIP · up to 10 MB</span>
            <input type="file" name="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.zip,.png,.jpg,.jpeg,.csv">
          </div>
          <div class="form-actions"><button class="btn btn-primary" type="submit">Submit assignment ${icon('arrow', 16)}</button><span class="tiny muted">One submission per assignment.</span></div>
        </form>
      </section>`;
    }
  }

  if (canManage) {
    interaction = `<section class="card">
      <div class="card-head">
        <div><h2>Submissions</h2><p>${submissions.length} received · ${submissions.filter((s) => s.score === null).length} awaiting a score</p></div>
        <a class="link-arrow" href="/grading">Grading queue ${icon('arrow', 14)}</a>
      </div>
      ${
        submissions.length
          ? `<div class="table-wrap"><table class="table">
              <thead><tr><th>Student</th><th>Submitted</th><th class="num">Score</th><th>Feedback</th><th></th></tr></thead>
              <tbody>${submissions
                .map(
                  (s) => `<tr>
                    <td class="strong">${esc(s.student_name)}<span class="sub">${esc(s.student_email)}</span></td>
                    <td>${esc(fmtDateTime(s.submitted_at))}${new Date(s.submitted_at) > new Date(assignment.due_at) ? '<span class="sub">Late</span>' : ''}</td>
                    <td class="num">${s.score === null ? '<span class="muted">—</span>' : `<strong>${Math.round(s.score)}</strong>/${assignment.max_score}`}</td>
                    <td class="small muted">${s.feedback ? esc(truncate(s.feedback, 60)) : '—'}</td>
                    <td><details class="inline-grade"><summary class="btn btn-ghost btn-sm">${s.score === null ? 'Grade' : 'Update'}</summary>
                      <form method="post" action="/submissions/${s.id}/grade" class="grade-form">
                        ${csrfInput(csrf)}
                        <div class="form-row">
                          <div class="field"><label>Score (max ${assignment.max_score})</label><input class="input" type="number" name="score" min="0" max="${assignment.max_score}" step="0.5" value="${s.score ?? ''}" required></div>
                          <div class="field"><label>Feedback</label><input class="input" name="feedback" value="${esc(s.feedback || '')}" maxlength="400"></div>
                        </div>
                        <button class="btn btn-primary btn-sm" type="submit">Save grade</button>
                      </form>
                    </details></td>
                  </tr>`
                )
                .join('')}</tbody>
            </table></div>`
          : emptyState({ iconName: 'clipboard', title: 'No submissions yet', copy: 'Students have until the deadline to submit. Check back shortly.' })
      }
    </section>`;
  }

  const body = `
    <a class="link-arrow mb-2" href="/courses/${course.id}?tab=assignments"><span style="transform:rotate(180deg);display:inline-flex">${icon('arrow', 14)}</span> Back to ${esc(course.code)}</a>
    <div class="detail-grid">
      <div class="stack">
        <section class="card card-pad">
          <div class="row" style="gap:.5rem">
            ${badge(course.code, 'sage')}
            ${badge(`${assignment.max_score} marks`, 'muted')}
            ${badge(late ? 'Deadline passed' : due.text, late ? 'danger' : due.tone === 'warn' ? 'warn' : 'muted')}
          </div>
          <h2 class="mt-2" style="font-family:var(--font-display);font-size:1.7rem">${esc(assignment.title)}</h2>
          <p class="small muted">${esc(course.title)} · ${esc(course.instructor_name)}</p>
          <hr class="divider">
          <h3 style="font-size:.95rem;margin-bottom:.5rem">Instructions</h3>
          <p class="post-body">${esc(assignment.instructions)}</p>
        </section>
        ${interaction}
      </div>
      <aside class="stack">
        <section class="card card-pad">
          <h3 style="font-size:.95rem;margin-bottom:.7rem">Deadline</h3>
          <p class="strong" style="font-weight:700">${esc(fmtDate(assignment.due_at))}</p>
          <p class="small muted">${esc(fmtDateTime(assignment.due_at))} (WAT)</p>
          <div class="callout ${late ? '' : 'callout-green'} mt-2" style="padding:.7rem .8rem">
            ${icon(late ? 'clock' : 'check', 16)}
            <span>${late ? 'The deadline has passed.' : esc(due.text) + ' — submit early to be safe.'}</span>
          </div>
        </section>
        <section class="card card-pad">
          <h3 style="font-size:.95rem;margin-bottom:.6rem">Submission rules</h3>
          <ul class="check-list small">
            <li>${icon('check', 15)}<span>One submission per student</span></li>
            <li>${icon('check', 15)}<span>Timestamp recorded on receipt</span></li>
            <li>${icon('check', 15)}<span>Late work ${assignment.allow_late ? 'is accepted and flagged' : 'is not accepted'}</span></li>
            <li>${icon('check', 15)}<span>Files up to 10 MB</span></li>
          </ul>
        </section>
      </aside>
    </div>
  `;

  return appLayout({
    user,
    title: assignment.title,
    subtitle: `${course.code} · ${course.title}`,
    body,
    active: 'courses',
    csrf,
    flashMsg,
    flashTone
  });
}

/* ------------------------------------------------------------------ */
/*  Quiz                                                               */
/* ------------------------------------------------------------------ */

export function quizIntroPage({ user, quiz, questions, attempt, attempts, csrf, flashMsg, flashTone }) {
  const isStudent = user.role === 'student';
  const canManage = user.role === 'administrator' || quiz.instructor_id === user.id;

  const body = `
    <a class="link-arrow mb-2" href="/courses/${quiz.course_id}?tab=quizzes"><span style="transform:rotate(180deg);display:inline-flex">${icon('arrow', 14)}</span> Back to ${esc(quiz.course_code)}</a>
    <div class="detail-grid">
      <div class="stack">
        <section class="card card-pad">
          <div class="row">${badge(quiz.course_code, 'sage')}${badge(`${quiz.duration_min} minutes`, 'gold')}</div>
          <h2 class="mt-2" style="font-family:var(--font-display);font-size:1.8rem">${esc(quiz.title)}</h2>
          <p class="muted">${esc(quiz.description || 'Answer all questions. Your score is shown immediately after submission.')}</p>
          ${
            attempt
              ? `<div class="callout callout-green mt-2">${icon('award', 18)}<div><strong>You scored ${Math.round(attempt.score)} out of ${Math.round(attempt.total)}</strong>Submitted ${esc(fmtDateTime(attempt.finished_at))}</div></div>
                 <div class="row mt-2"><a class="btn btn-primary" href="/quizzes/${quiz.id}/result">Review answers ${icon('arrow', 16)}</a></div>`
              : isStudent
              ? `<div class="row mt-3">
                   <a class="btn btn-primary btn-lg" href="/quizzes/${quiz.id}/take">Begin timed attempt ${icon('arrow', 18)}</a>
                 </div>
                 <p class="tiny muted mt-2">The ${quiz.duration_min}-minute timer starts when you open the attempt. One attempt only.</p>`
              : ''
          }
        </section>

        ${
          canManage
            ? `<section class="card">
                <div class="card-head"><div><h2>Questions</h2><p>${questions.length} on this quiz</p></div>${badge('Instructor view', 'sage')}</div>
                ${
                  questions.length
                    ? `<div class="card-body stack">${questions
                        .map(
                          (q, i) => `<div class="question" style="padding:1rem">
                            <h3 style="font-size:.9rem"><span class="q-num">${i + 1}</span>${esc(q.question)}</h3>
                            <div class="options">${['A', 'B', 'C', 'D']
                              .map(
                                (letter) => `<div class="option" style="${letter === q.correct_option ? 'border-color:var(--green-600);background:var(--green-50)' : ''};cursor:default">
                                  <span class="letter">${letter}</span><span>${esc(q[`option_${letter.toLowerCase()}`])}</span>
                                  ${letter === q.correct_option ? badge('Correct', 'success') : ''}
                                </div>`
                              )
                              .join('')}</div>
                          </div>`
                        )
                        .join('')}</div>`
                    : `<div class="card-body">${emptyState({ iconName: 'quiz', title: 'No questions yet', copy: 'Add at least one multiple-choice question before students attempt this quiz.' })}</div>`
                }
                <div class="card-foot">
                  <details>
                    <summary class="link-arrow">${icon('plus', 15)} Add a question</summary>
                    <form method="post" action="/quizzes/${quiz.id}/questions" class="form-grid mt-2">
                      ${csrfInput(csrf)}
                      <div class="field"><label for="q-question">Question</label><textarea class="textarea" id="q-question" name="question" rows="2" required></textarea></div>
                      ${['A', 'B', 'C', 'D'].map((l) => `<div class="field"><label for="opt-${l}">Option ${l}</label><input class="input" id="opt-${l}" name="option_${l.toLowerCase()}" required maxlength="200"></div>`).join('')}
                      <div class="field"><label for="correct">Correct option</label><select class="select" id="correct" name="correct_option">${['A', 'B', 'C', 'D'].map((l) => `<option>${l}</option>`).join('')}</select></div>
                      <button class="btn btn-primary btn-sm" type="submit">Add question</button>
                    </form>
                  </details>
                </div>
              </section>`
            : ''
        }
      </div>

      <aside class="stack">
        <section class="card card-pad">
          <h3 style="font-size:.95rem;margin-bottom:.7rem">Quiz rules</h3>
          <ul class="check-list small">
            <li>${icon('clock', 15)}<span>${quiz.duration_min} minutes, one attempt</span></li>
            <li>${icon('quiz', 15)}<span>${questions.length} multiple-choice questions</span></li>
            <li>${icon('award', 15)}<span>Auto-marked on submission</span></li>
            <li>${icon('check', 15)}<span>Feedback and correct answers after you submit</span></li>
          </ul>
        </section>
        ${
          canManage
            ? `<section class="card">
                <div class="card-head"><div><h2>Attempts</h2><p>${attempts.length} recorded</p></div></div>
                ${
                  attempts.length
                    ? `<div class="list">${attempts
                        .map(
                          (a) => `<div class="list-item">
                            ${avatar(a.student_name, 'sm')}
                            <span class="list-body"><strong>${esc(a.student_name)}</strong><span>${relative(a.finished_at)}</span></span>
                            <span class="list-side"><strong class="score">${Math.round(a.score)}/${Math.round(a.total)}</strong></span>
                          </div>`
                        )
                        .join('')}</div>`
                    : emptyState({ iconName: 'users', title: 'No attempts yet', copy: 'Student attempts appear here with their scores.' })
                }
              </section>`
            : ''
        }
      </aside>
    </div>
  `;

  return appLayout({
    user,
    title: quiz.title,
    subtitle: `${quiz.course_code} · Timed quiz`,
    body,
    active: 'courses',
    csrf,
    flashMsg,
    flashTone
  });
}

export function quizTakePage({ user, quiz, questions, csrf, remainingSec }) {
  const body = `
    <div class="quiz-shell" data-quiz data-duration="${remainingSec}">
      <div class="quiz-topbar">
        <div>
          <p class="tiny muted" style="margin:0">${esc(quiz.course_code)} · ${questions.length} question${questions.length === 1 ? '' : 's'}</p>
          <h2 style="font-size:1rem">${esc(quiz.title)}</h2>
        </div>
        <div class="row">
          <span class="quiz-timer" data-timer aria-live="off">${icon('clock', 17)} <span data-timer-value>--:--</span></span>
          <button class="btn btn-primary btn-sm" type="submit" form="quiz-form">Submit</button>
        </div>
      </div>
      <div class="progress"><span data-quiz-progress style="width:0%"></span></div>
      <form id="quiz-form" method="post" action="/quizzes/${quiz.id}/submit" class="stack" data-quiz-form>
        ${csrfInput(csrf)}
        <p class="small muted">Answer all ${questions.length} questions. The timer submits automatically when it reaches zero.</p>
        ${questions
          .map(
            (q, i) => `<fieldset class="question" style="border:0;margin:0">
              <legend class="sr-only">Question ${i + 1}</legend>
              <h3><span class="q-num">${i + 1}</span>${esc(q.question)}</h3>
              <div class="options">
                ${['A', 'B', 'C', 'D']
                  .map(
                    (letter) => `<label class="option">
                      <input type="radio" name="${q.id}" value="${letter}" data-quiz-answer>
                      <span class="letter">${letter}</span>
                      <span>${esc(q[`option_${letter.toLowerCase()}`])}</span>
                    </label>`
                  )
                  .join('')}
              </div>
            </fieldset>`
          )
          .join('')}
        <div class="row-between card card-pad" style="position:sticky;bottom:1rem">
          <span class="small muted" data-quiz-count>0 of ${questions.length} answered</span>
          <button class="btn btn-primary" type="submit">Submit quiz ${icon('arrow', 16)}</button>
        </div>
      </form>
    </div>
  `;
  return appLayout({
    user,
    title: quiz.title,
    subtitle: 'Timed quiz in progress',
    body,
    active: 'courses',
    csrf
  });
}

export function quizResultPage({ user, quiz, questions, attempt, csrf, flashMsg, flashTone }) {
  const answers = (() => {
    try { return JSON.parse(attempt.answers || '{}'); } catch { return {}; }
  })();
  const pct = percent(attempt.score, attempt.total);
  const body = `
    <div class="quiz-shell">
      <section class="card result-hero">
        ${badge(`${quiz.course_code} · ${quiz.title}`, 'sage')}
        <div class="result-score mt-2">${Math.round(pct)}<span>%</span></div>
        <p class="muted">${Math.round(attempt.score)} out of ${Math.round(attempt.total)} marks · ${pct >= 50 ? 'Pass' : 'Below pass mark'}</p>
        <p class="tiny muted">Submitted ${esc(fmtDateTime(attempt.finished_at))}</p>
        <div class="row mt-2" style="justify-content:center">
          <a class="btn btn-ghost" href="/courses/${quiz.course_id}?tab=quizzes">Back to quizzes</a>
          <a class="btn btn-primary" href="/courses/${quiz.course_id}">Open course ${icon('arrow', 15)}</a>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><div><h2>Answer review</h2><p>Correct answers are marked in green</p></div>${badge('Auto-marked', 'sage')}</div>
        <div class="card-body stack">
          ${questions
            .map((q, i) => {
              const picked = answers[q.id];
              const right = picked === q.correct_option;
              return `<div class="question" style="padding:1rem">
                <div class="row-between">
                  <h3 style="font-size:.9rem;margin:0"><span class="q-num">${i + 1}</span>${esc(q.question)}</h3>
                  ${right ? badge('Correct', 'success') : badge('Incorrect', 'danger')}
                </div>
                <div class="mt-2">
                  ${['A', 'B', 'C', 'D']
                    .map((letter) => {
                      const isRight = letter === q.correct_option;
                      const isPicked = letter === picked;
                      return `<div class="review-option ${isRight ? 'correct' : isPicked ? 'wrong' : 'muted'}">
                        ${icon(isRight ? 'check' : isPicked ? 'close' : 'arrow', 14)}
                        <span><strong>${letter}.</strong> ${esc(q[`option_${letter.toLowerCase()}`])} ${isPicked ? '<span class="tiny">(your answer)</span>' : ''}</span>
                      </div>`;
                    })
                    .join('')}
                </div>
              </div>`;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;
  return appLayout({
    user,
    title: 'Quiz result',
    subtitle: quiz.title,
    body,
    active: 'courses',
    csrf,
    flashMsg,
    flashTone
  });
}

/* ------------------------------------------------------------------ */
/*  Student grades                                                     */
/* ------------------------------------------------------------------ */

export function gradesPage({ user, courses, csrf, flashMsg, flashTone }) {
  const graded = courses.filter((c) => c.ca !== null);
  const overall = graded.length ? Math.round(graded.reduce((n, c) => n + c.ca, 0) / graded.length) : null;

  const body = `
    <div class="page-intro">
      <div>
        <p class="eyebrow">Gradebook</p>
        <h2>Your continuous assessment</h2>
        <p class="muted">Assignments carry 70% and quizzes 30% of the continuous assessment mark. Final examinations are added by the Examinations Office.</p>
      </div>
      <div class="intro-actions">
        <div class="card card-pad" style="min-width:170px;text-align:center">
          <span class="stat-label">Overall CA</span>
          <div style="font-size:2rem;font-weight:800;color:var(--green-800)">${overall === null ? '—' : `${overall}%`}</div>
          <span class="tiny muted">${overall === null ? 'No grades yet' : `Grade ${gradeLetter(overall)}`}</span>
        </div>
      </div>
    </div>

    ${
      courses.length
        ? `<div class="stack">${courses
            .map((c) => {
              const p = c;
              return `<section class="card">
                <div class="card-head">
                  <div>
                    <div class="row" style="gap:.4rem">${badge(c.code, 'sage')}${badge(`${c.units} units`, 'muted')}</div>
                    <h2 class="mt-1">${esc(c.title)}</h2>
                    <p>${esc(c.instructor_name || '')} · ${esc(c.department)}</p>
                  </div>
                  <div style="text-align:right">
                    <span class="stat-label">CA</span>
                    <div style="font-size:1.5rem;font-weight:800;color:var(--green-800)">${p.ca === null ? '—' : `${p.ca}%`}</div>
                    ${p.ca === null ? badge('Pending', 'muted') : badge(`Grade ${gradeLetter(p.ca)}`, p.ca >= 50 ? 'success' : 'warn')}
                  </div>
                </div>
                <div class="table-wrap">
                  <table class="table">
                    <thead><tr><th>Assessment</th><th>Due</th><th class="num">Score</th><th class="num">Percent</th></tr></thead>
                    <tbody>
                      ${p.assignments
                        .map(
                          (a) => `<tr>
                            <td class="strong">${esc(a.title)}<span class="sub">Assignment</span></td>
                            <td>${fmtDateShort(a.due_at)}</td>
                            <td class="num">${a.score === null || a.score === undefined ? '<span class="muted">—</span>' : `${Math.round(a.score)}/${a.max_score}`}</td>
                            <td class="num">${a.score === null || a.score === undefined ? '—' : `${Math.round((a.score / a.max_score) * 100)}%`}</td>
                          </tr>`
                        )
                        .join('')}
                      ${p.quizzes
                        .map(
                          (qz) => `<tr>
                            <td class="strong">${esc(qz.title)}<span class="sub">Quiz</span></td>
                            <td>${qz.attempt_at ? fmtDateShort(qz.attempt_at) : 'Not attempted'}</td>
                            <td class="num">${qz.attempt_total === null || qz.attempt_total === undefined ? '<span class="muted">—</span>' : `${Math.round(qz.attempt_score)}/${Math.round(qz.attempt_total)}`}</td>
                            <td class="num">${qz.attempt_total ? `${Math.round((qz.attempt_score / qz.attempt_total) * 100)}%` : '—'}</td>
                          </tr>`
                        )
                        .join('')}
                      ${p.assignments.length + p.quizzes.length === 0 ? '<tr><td colspan="4" class="muted">No assessments recorded for this course yet.</td></tr>' : ''}
                    </tbody>
                  </table>
                </div>
                <div class="card-foot">
                  <div class="progress-caption"><span>${p.completed} of ${p.total} tasks complete</span><span>${p.progress}%</span></div>
                  ${progressBar(p.progress)}
                </div>
              </section>`;
            })
            .join('')}</div>`
        : emptyState({ iconName: 'award', title: 'No grades to show', copy: 'Enrol in a course and submit an assessment to start your record.', action: '<a class="btn btn-primary btn-sm" href="/courses">Browse courses</a>' })
    }
  `;

  return appLayout({
    user,
    title: 'Grades',
    subtitle: 'Continuous assessment record',
    body,
    active: 'grades',
    csrf,
    flashMsg,
    flashTone
  });
}

/* ------------------------------------------------------------------ */
/*  Grading queue                                                      */
/* ------------------------------------------------------------------ */

export function gradingPage({ user, queue, csrf, flashMsg, flashTone }) {
  const groups = new Map();
  for (const item of queue) {
    if (!groups.has(item.course_code)) groups.set(item.course_code, []);
    groups.get(item.course_code).push(item);
  }

  const body = `
    <div class="page-intro">
      <div>
        <p class="eyebrow">Assessment workflow</p>
        <h2>${queue.length ? `${queue.length} submission${queue.length === 1 ? '' : 's'} awaiting a score` : 'Your grading queue is clear'}</h2>
        <p class="muted">Ungraded work is listed oldest first, so no student waits longer than necessary for feedback.</p>
      </div>
      <div class="intro-actions"><span class="badge ${queue.length ? 'warn' : 'success'}">${queue.length} pending</span></div>
    </div>

    ${
      queue.length
        ? `<div class="stack">${[...groups.entries()]
            .map(
              ([code, items]) => `<section class="card">
                <div class="card-head"><div><h2>${esc(code)}</h2><p>${items.length} submission${items.length === 1 ? '' : 's'} to grade</p></div><a class="link-arrow" href="/courses/${items[0].course_id}?tab=grades">Course grades ${icon('arrow', 14)}</a></div>
                <div class="list">
                  ${items
                    .map(
                      (s) => `<div class="list-item">
                        ${avatar(s.student_name, 'sm')}
                        <span class="list-body"><strong>${esc(s.student_name)}</strong><span>${esc(s.assignment_title)} · submitted ${relative(s.submitted_at)}</span></span>
                        <span class="list-side"><a class="btn btn-primary btn-sm" href="/assignments/${s.assignment_id}">Grade ${icon('arrow', 14)}</a></span>
                      </div>`
                    )
                    .join('')}
                </div>
              </section>`
            )
            .join('')}</div>`
        : emptyState({ iconName: 'check', title: 'Everything is graded', copy: 'New submissions will appear here automatically, oldest first.' })
    }
  `;

  return appLayout({
    user,
    title: 'Grading queue',
    subtitle: 'Every ungraded submission, oldest first',
    body,
    active: 'grading',
    csrf,
    flashMsg,
    flashTone
  });
}

/* ------------------------------------------------------------------ */
/*  Forum                                                              */
/* ------------------------------------------------------------------ */

export function forumPage({ user, threads, courses, selectedCourse = '', csrf, flashMsg, flashTone }) {
  const body = `
    <div class="page-intro">
      <div>
        <p class="eyebrow">Course communication</p>
        <h2>Discussions</h2>
        <p class="muted">Ask a question, answer a classmate, or follow a thread. Every post is tied to the course it belongs to.</p>
      </div>
      <div class="intro-actions">
        <form method="get" action="/forum" class="row">
          <label class="sr-only" for="forum-course">Filter by course</label>
          <select class="select" id="forum-course" name="course" data-auto-submit>
            <option value="">All my courses</option>
            ${courses.map((c) => `<option value="${c.id}" ${String(selectedCourse) === String(c.id) ? 'selected' : ''}>${esc(c.code)} — ${esc(c.title)}</option>`).join('')}
          </select>
        </form>
      </div>
    </div>

    <div class="detail-grid">
      <div class="stack">
        ${
          threads.length
            ? threads
                .map(
                  (t) => `<article class="post">
                    <div class="post-head">
                      ${avatar(t.author_name, 'sm')}
                      <span class="list-body"><strong>${esc(t.author_name)}</strong><span>${esc(t.course_code)} · ${relative(t.created_at)}</span></span>
                      ${t.pinned ? badge('Pinned', 'gold') : ''}
                    </div>
                    <h3><a href="/forum/${t.id}">${esc(t.title)}</a></h3>
                    <p class="post-body">${esc(truncate(t.body, 220))}</p>
                    <div class="post-actions">
                      <a href="/forum/${t.id}">${icon('forum', 15)} ${t.reply_count} repl${t.reply_count === 1 ? 'y' : 'ies'}</a>
                      <span>${icon('book', 15)} ${esc(t.course_code)}</span>
                    </div>
                  </article>`
                )
                .join('')
            : emptyState({ iconName: 'forum', title: 'No discussions yet', copy: 'Start the first thread for one of your courses.' })
        }
      </div>

      <aside class="stack">
        <section class="card">
          <div class="card-head"><div><h2>Start a discussion</h2><p>Visible to your course</p></div></div>
          <form method="post" action="/forum" class="card-body form-grid">
            ${csrfInput(csrf)}
            <div class="field"><label for="thread-course">Course</label>
              <select class="select" id="thread-course" name="course_id" required>
                ${courses.map((c) => `<option value="${c.id}" ${String(selectedCourse) === String(c.id) ? 'selected' : ''}>${esc(c.code)} — ${esc(c.title)}</option>`).join('')}
              </select>
            </div>
            <div class="field"><label for="thread-title">Question or topic</label><input class="input" id="thread-title" name="title" required maxlength="140" placeholder="e.g. How do I normalise this relation?"></div>
            <div class="field"><label for="thread-body">Details</label><textarea class="textarea" id="thread-body" name="body" required rows="4" placeholder="Give enough context for someone to help."></textarea></div>
            <button class="btn btn-primary btn-sm" type="submit">Post thread ${icon('arrow', 15)}</button>
          </form>
        </section>
        <section class="card card-pad">
          <h3 style="font-size:.95rem;margin-bottom:.5rem">Forum etiquette</h3>
          <ul class="check-list small">
            <li>${icon('check', 15)}<span>Search before posting a new question</span></li>
            <li>${icon('check', 15)}<span>Keep threads to one topic</span></li>
            <li>${icon('check', 15)}<span>Be respectful — this is a classroom</span></li>
          </ul>
        </section>
      </aside>
    </div>
  `;

  return appLayout({
    user,
    title: 'Discussions',
    subtitle: 'Course forums and questions',
    body,
    active: 'forum',
    csrf,
    flashMsg,
    flashTone
  });
}

export function threadPage({ user, thread, replies, csrf, flashMsg, flashTone }) {
  const body = `
    <a class="link-arrow mb-2" href="/forum"><span style="transform:rotate(180deg);display:inline-flex">${icon('arrow', 14)}</span> All discussions</a>
    <div class="detail-grid">
      <div class="stack">
        <article class="post">
          <div class="post-head">
            ${avatar(thread.author_name, 'sm')}
            <span class="list-body"><strong>${esc(thread.author_name)}</strong><span>${esc(fmtDateTime(thread.created_at))} · ${esc(thread.course_code)}</span></span>
            ${badge(thread.course_code, 'sage')}
          </div>
          <h2 style="font-size:1.2rem;margin-bottom:.6rem">${esc(thread.title)}</h2>
          <p class="post-body">${esc(thread.body)}</p>
        </article>

        <section class="card">
          <div class="card-head"><div><h2>${replies.length} repl${replies.length === 1 ? 'y' : 'ies'}</h2><p>Join the discussion</p></div></div>
          ${
            replies.length
              ? `<div class="card-body stack">${replies
                  .map(
                    (r) => `<div class="post" style="padding:1rem;background:var(--paper-warm)">
                      <div class="post-head" style="margin-bottom:.4rem">
                        ${avatar(r.author_name, 'sm')}
                        <span class="list-body"><strong>${esc(r.author_name)}</strong><span>${esc(r.author_role === 'instructor' ? 'Instructor' : r.author_role === 'administrator' ? 'Administrator' : 'Student')} · ${relative(r.created_at)}</span></span>
                      </div>
                      <p class="post-body" style="font-size:.85rem">${esc(r.body)}</p>
                    </div>`
                  )
                  .join('')}</div>`
              : `<div class="card-body">${emptyState({ iconName: 'forum', title: 'No replies yet', copy: 'Be the first to answer.' })}</div>`
          }
          <form method="post" action="/forum/${thread.id}/reply" class="card-body form-grid" style="border-top:1px solid var(--line)">
            ${csrfInput(csrf)}
            <div class="field"><label for="reply">Your reply</label><textarea class="textarea" id="reply" name="body" rows="3" required placeholder="Write a helpful response…"></textarea></div>
            <button class="btn btn-primary btn-sm" type="submit">Post reply ${icon('arrow', 15)}</button>
          </form>
        </section>
      </div>

      <aside class="stack">
        <section class="card card-pad">
          <h3 style="font-size:.95rem;margin-bottom:.5rem">About this thread</h3>
          <dl class="kv small">
            <dt>Course</dt><dd>${esc(thread.course_code)} — ${esc(thread.course_title)}</dd>
            <dt>Started by</dt><dd>${esc(thread.author_name)}</dd>
            <dt>Posted</dt><dd>${esc(fmtDate(thread.created_at))}</dd>
            <dt>Replies</dt><dd>${replies.length}</dd>
          </dl>
          <a class="link-arrow mt-2" href="/courses/${thread.course_id}">Open course page ${icon('arrow', 14)}</a>
        </section>
      </aside>
    </div>
  `;

  return appLayout({
    user,
    title: thread.title,
    subtitle: `${thread.course_code} discussion`,
    body,
    active: 'forum',
    csrf,
    flashMsg,
    flashTone
  });
}
