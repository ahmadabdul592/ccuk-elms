import { db } from './db.js';

/* ------------------------------------------------------------------ */
/*  Users & access                                                     */
/* ------------------------------------------------------------------ */

export function getUser(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

export function canManage(user, course) {
  if (!user || !course) return false;
  return user.role === 'administrator' || (user.role === 'instructor' && course.instructor_id === user.id);
}

export function isEnrolled(userId, courseId) {
  return Boolean(
    db.prepare('SELECT 1 AS yes FROM enrolments WHERE user_id = ? AND course_id = ?').get(userId, courseId)
  );
}

export function canViewCourse(user, course) {
  if (!user || !course) return false;
  if (user.role === 'administrator') return true;
  if (canManage(user, course)) return true;
  if (user.role === 'student') return isEnrolled(user.id, course.id);
  return true; // instructors may browse the catalogue
}

export function courseAccess(user, course) {
  return {
    manage: canManage(user, course),
    enrolled: user.role === 'student' ? isEnrolled(user.id, course.id) : false,
    member: user.role === 'student' ? isEnrolled(user.id, course.id) : canManage(user, course)
  };
}

/* ------------------------------------------------------------------ */
/*  Courses                                                            */
/* ------------------------------------------------------------------ */

const COURSE_SELECT = `
  SELECT c.*, u.name AS instructor_name, u.title AS instructor_title, u.email AS instructor_email,
    (SELECT COUNT(*) FROM enrolments e WHERE e.course_id = c.id) AS student_count,
    (SELECT COUNT(*) FROM materials m WHERE m.course_id = c.id) AS material_count,
    (SELECT COUNT(*) FROM assignments a WHERE a.course_id = c.id) AS assignment_count,
    (SELECT COUNT(*) FROM quizzes q WHERE q.course_id = c.id AND q.published = 1) AS quiz_count
  FROM courses c LEFT JOIN users u ON u.id = c.instructor_id
`;

export function getCourse(id) {
  return db.prepare(`${COURSE_SELECT} WHERE c.id = ?`).get(id);
}

export function listCourses(user, { includeArchived = false } = {}) {
  const archived = includeArchived ? '' : 'AND c.archived = 0';
  const rows = db.prepare(`${COURSE_SELECT} WHERE 1=1 ${archived} ORDER BY c.code`).all();
  return rows.map((c) => ({
    ...c,
    enrolled: user.role === 'student' ? isEnrolled(user.id, c.id) : false,
    manage: canManage(user, c)
  }));
}

export function listMyCourses(userId) {
  return db
    .prepare(
      `${COURSE_SELECT} JOIN enrolments e ON e.course_id = c.id AND e.user_id = ? WHERE c.archived = 0 ORDER BY c.code`
    )
    .all(userId);
}

export function listTeachingCourses(instructorId) {
  return db.prepare(`${COURSE_SELECT} WHERE c.instructor_id = ? AND c.archived = 0 ORDER BY c.code`).all(instructorId);
}

export function listAllCoursesAdmin() {
  return db.prepare(`${COURSE_SELECT} ORDER BY c.code`).all();
}

/* ------------------------------------------------------------------ */
/*  Materials, announcements, forum                                    */
/* ------------------------------------------------------------------ */

export function listMaterials(courseId) {
  return db
    .prepare(
      `SELECT m.*, u.name AS uploader_name FROM materials m
       LEFT JOIN users u ON u.id = m.uploaded_by
       WHERE m.course_id = ? ORDER BY m.created_at DESC`
    )
    .all(courseId);
}

export function getMaterial(id) {
  return db.prepare('SELECT * FROM materials WHERE id = ?').get(id);
}

export function listClassSessions(courseId) {
  return db
    .prepare(
      `SELECT s.*, u.name AS publisher_name FROM class_sessions s
       JOIN users u ON u.id = s.published_by
       WHERE s.course_id = ? ORDER BY COALESCE(s.scheduled_at, s.created_at) DESC, s.id DESC`
    )
    .all(courseId);
}

export function listAnnouncementsFor(user, limit = 10) {
  if (!user) return [];
  if (user.role === 'administrator') {
    return db
      .prepare(
        `SELECT a.*, u.name AS author_name, c.code AS course_code, c.title AS course_title
         FROM announcements a JOIN users u ON u.id = a.author_id
         LEFT JOIN courses c ON c.id = a.course_id
         ORDER BY a.created_at DESC LIMIT ?`
      )
      .all(limit);
  }
  if (user.role === 'instructor') {
    return db
      .prepare(
        `SELECT a.*, u.name AS author_name, c.code AS course_code, c.title AS course_title
         FROM announcements a JOIN users u ON u.id = a.author_id
         LEFT JOIN courses c ON c.id = a.course_id
         WHERE a.course_id IS NULL OR c.instructor_id = ?
         ORDER BY a.created_at DESC LIMIT ?`
      )
      .all(user.id, limit);
  }
  return db
    .prepare(
      `SELECT a.*, u.name AS author_name, c.code AS course_code, c.title AS course_title
       FROM announcements a JOIN users u ON u.id = a.author_id
       LEFT JOIN courses c ON c.id = a.course_id
       WHERE a.course_id IS NULL
          OR a.course_id IN (SELECT course_id FROM enrolments WHERE user_id = ?)
       ORDER BY a.created_at DESC LIMIT ?`
    )
    .all(user.id, limit);
}

export function listCourseAnnouncements(courseId) {
  return db
    .prepare(
      `SELECT a.*, u.name AS author_name FROM announcements a JOIN users u ON u.id = a.author_id
       WHERE a.course_id = ? ORDER BY a.created_at DESC`
    )
    .all(courseId);
}

export function listThreads(user, courseId = null) {
  const params = [];
  let scope = '';
  if (user.role === 'student') {
    scope = 'AND t.course_id IN (SELECT course_id FROM enrolments WHERE user_id = ?)';
    params.push(user.id);
  } else if (user.role === 'instructor') {
    scope = 'AND (t.course_id IN (SELECT id FROM courses WHERE instructor_id = ?) OR t.author_id = ?)';
    params.push(user.id, user.id);
  }
  if (courseId) {
    scope += ' AND t.course_id = ?';
    params.push(courseId);
  }
  return db
    .prepare(
      `SELECT t.*, u.name AS author_name, u.role AS author_role, c.code AS course_code, c.title AS course_title,
        (SELECT COUNT(*) FROM forum_posts p WHERE p.thread_id = t.id) AS reply_count
       FROM forum_threads t JOIN users u ON u.id = t.author_id JOIN courses c ON c.id = t.course_id
       WHERE 1=1 ${scope}
       ORDER BY t.pinned DESC, t.created_at DESC`
    )
    .all(...params);
}

export function getThread(id) {
  return db
    .prepare(
      `SELECT t.*, u.name AS author_name, u.role AS author_role, c.code AS course_code, c.title AS course_title,
              c.id AS course_id
       FROM forum_threads t JOIN users u ON u.id = t.author_id JOIN courses c ON c.id = t.course_id
       WHERE t.id = ?`
    )
    .get(id);
}

export function listReplies(threadId) {
  return db
    .prepare(
      `SELECT p.*, u.name AS author_name, u.role AS author_role
       FROM forum_posts p JOIN users u ON u.id = p.author_id
       WHERE p.thread_id = ? ORDER BY p.created_at`
    )
    .all(threadId);
}

/* ------------------------------------------------------------------ */
/*  Assessments                                                        */
/* ------------------------------------------------------------------ */

export function listAssignments(courseId) {
  return db
    .prepare(
      `SELECT a.*,
        (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id) AS submission_count,
        (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id AND s.score IS NOT NULL) AS graded_count
       FROM assignments a WHERE a.course_id = ? ORDER BY a.due_at`
    )
    .all(courseId);
}

export function getAssignment(id) {
  return db
    .prepare(
      `SELECT a.*, c.code AS course_code, c.title AS course_title, c.instructor_id
       FROM assignments a JOIN courses c ON c.id = a.course_id WHERE a.id = ?`
    )
    .get(id);
}

export function getSubmission(assignmentId, studentId) {
  return db
    .prepare('SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?')
    .get(assignmentId, studentId);
}

export function listSubmissions(assignmentId) {
  return db
    .prepare(
      `SELECT s.*, u.name AS student_name, u.email AS student_email, u.level
       FROM submissions s JOIN users u ON u.id = s.student_id
       WHERE s.assignment_id = ? ORDER BY s.submitted_at`
    )
    .all(assignmentId);
}

export function listStudentSubmissions(studentId) {
  return db
    .prepare(
      `SELECT s.*, a.title, a.due_at, a.max_score, a.course_id, c.code AS course_code, c.title AS course_title
       FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       JOIN courses c ON c.id = a.course_id
       WHERE s.student_id = ? ORDER BY s.submitted_at DESC`
    )
    .all(studentId);
}

export function listQuizzes(courseId) {
  return db
    .prepare(
      `SELECT q.*, (SELECT COUNT(*) FROM questions qq WHERE qq.quiz_id = q.id) AS question_count,
              (SELECT COALESCE(SUM(marks),0) FROM questions qq WHERE qq.quiz_id = q.id) AS total_marks
       FROM quizzes q WHERE q.course_id = ? ORDER BY q.created_at`
    )
    .all(courseId);
}

export function getQuiz(id) {
  return db
    .prepare(
      `SELECT q.*, c.code AS course_code, c.title AS course_title, c.instructor_id
       FROM quizzes q JOIN courses c ON c.id = q.course_id WHERE q.id = ?`
    )
    .get(id);
}

export function listQuestions(quizId) {
  return db.prepare('SELECT * FROM questions WHERE quiz_id = ? ORDER BY id').all(quizId);
}

export function getAttempt(quizId, studentId) {
  return db
    .prepare('SELECT * FROM quiz_attempts WHERE quiz_id = ? AND student_id = ? ORDER BY id DESC LIMIT 1')
    .get(quizId, studentId);
}

export function listAttempts(quizId) {
  return db
    .prepare(
      `SELECT qa.*, u.name AS student_name FROM quiz_attempts qa JOIN users u ON u.id = qa.student_id
       WHERE qa.quiz_id = ? ORDER BY qa.finished_at DESC`
    )
    .all(quizId);
}

/* ------------------------------------------------------------------ */
/*  Student progress & grades                                          */
/* ------------------------------------------------------------------ */

export function courseProgressForStudent(studentId, courseId) {
  const assignments = db
    .prepare(
      `SELECT a.*, s.id AS submission_id, s.score, s.submitted_at, s.feedback, s.file_name
       FROM assignments a LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ?
       WHERE a.course_id = ? ORDER BY a.due_at`
    )
    .all(studentId, courseId);

  const quizzes = db
    .prepare(
      `SELECT q.*,
        (SELECT COUNT(*) FROM questions qq WHERE qq.quiz_id = q.id) AS question_count,
        (SELECT id FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.student_id = ? ORDER BY qa.id DESC LIMIT 1) AS attempt_id,
        (SELECT score FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.student_id = ? ORDER BY qa.id DESC LIMIT 1) AS attempt_score,
        (SELECT total FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.student_id = ? ORDER BY qa.id DESC LIMIT 1) AS attempt_total,
        (SELECT finished_at FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.student_id = ? ORDER BY qa.id DESC LIMIT 1) AS attempt_at
       FROM quizzes q WHERE q.course_id = ? AND q.published = 1 ORDER BY q.created_at`
    )
    .all(studentId, studentId, studentId, studentId, courseId);

  const graded = assignments.filter((a) => a.score !== null);
  const earned = graded.reduce((s, a) => s + a.score, 0);
  const possible = graded.reduce((s, a) => s + a.max_score, 0);
  const assignmentPct = possible ? (earned / possible) * 100 : null;

  const attempted = quizzes.filter((q) => q.attempt_total !== null && q.attempt_total !== undefined);
  const quizPct = attempted.length
    ? (attempted.reduce((s, q) => s + (q.attempt_score / q.attempt_total) * 100, 0) / attempted.length)
    : null;

  let ca = null;
  if (assignmentPct !== null && quizPct !== null) ca = assignmentPct * 0.7 + quizPct * 0.3;
  else if (assignmentPct !== null) ca = assignmentPct;
  else if (quizPct !== null) ca = quizPct;

  const done = assignments.filter((a) => a.submission_id).length + attempted.length;
  const total = assignments.length + quizzes.length;

  return {
    assignments,
    quizzes,
    assignmentPct,
    quizPct,
    ca: ca === null ? null : Math.round(ca * 10) / 10,
    completed: done,
    total,
    progress: total ? Math.round((done / total) * 100) : 0
  };
}

export function studentOverview(studentId) {
  const courses = listMyCourses(studentId).map((c) => {
    const p = courseProgressForStudent(studentId, c.id);
    return { ...c, ...p };
  });
  const grades = courses.map((c) => c.ca).filter((g) => g !== null);
  const caAverage = grades.length ? Math.round(grades.reduce((a, b) => a + b, 0) / grades.length) : null;

  const deadlines = db
    .prepare(
      `SELECT a.*, c.code AS course_code, c.title AS course_title
       FROM assignments a JOIN courses c ON c.id = a.course_id
       WHERE a.course_id IN (SELECT course_id FROM enrolments WHERE user_id = ?)
         AND a.id NOT IN (SELECT assignment_id FROM submissions WHERE student_id = ?)
       ORDER BY a.due_at LIMIT 6`
    )
    .all(studentId, studentId);

  const quizzesToTake = db
    .prepare(
      `SELECT q.*, c.code AS course_code, c.title AS course_title
       FROM quizzes q JOIN courses c ON c.id = q.course_id
       WHERE q.course_id IN (SELECT course_id FROM enrolments WHERE user_id = ?)
         AND q.published = 1
         AND q.id NOT IN (SELECT quiz_id FROM quiz_attempts WHERE student_id = ?)
       ORDER BY q.id LIMIT 5`
    )
    .all(studentId, studentId);

  const recentGrades = db
    .prepare(
      `SELECT s.score, a.max_score, a.title, c.code AS course_code, s.graded_at
       FROM submissions s JOIN assignments a ON a.id = s.assignment_id JOIN courses c ON c.id = a.course_id
       WHERE s.student_id = ? AND s.score IS NOT NULL
       UNION ALL
       SELECT qa.score, qa.total, q.title, c.code, qa.finished_at
       FROM quiz_attempts qa JOIN quizzes q ON q.id = qa.quiz_id JOIN courses c ON c.id = q.course_id
       WHERE qa.student_id = ?
       ORDER BY 5 DESC LIMIT 5`
    )
    .all(studentId, studentId);

  return { courses, caAverage, deadlines, quizzesToTake, recentGrades };
}

/* ------------------------------------------------------------------ */
/*  Instructor / admin                                                 */
/* ------------------------------------------------------------------ */

export function gradingQueue(user) {
  const params = [];
  let scope = '';
  if (user.role === 'instructor') {
    scope = 'AND c.instructor_id = ?';
    params.push(user.id);
  }
  return db
    .prepare(
      `SELECT s.*, a.title AS assignment_title, a.max_score, a.due_at,
              c.code AS course_code, c.title AS course_title, c.id AS course_id,
              u.name AS student_name
       FROM submissions s
       JOIN assignments a ON a.id = s.assignment_id
       JOIN courses c ON c.id = a.course_id
       JOIN users u ON u.id = s.student_id
       WHERE s.score IS NULL ${scope}
       ORDER BY s.submitted_at`
    )
    .all(...params);
}

export function instructorOverview(instructorId) {
  const courses = listTeachingCourses(instructorId);
  const courseIds = courses.map((c) => c.id);
  const placeholders = courseIds.map(() => '?').join(',') || 'NULL';

  const students = db
    .prepare(
      `SELECT COUNT(DISTINCT user_id) AS n FROM enrolments WHERE course_id IN (${placeholders})`
    )
    .get(...courseIds).n;

  const submissions = db
    .prepare(
      `SELECT COUNT(*) AS n FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       WHERE a.course_id IN (${placeholders})`
    )
    .get(...courseIds).n;

  const pending = db
    .prepare(
      `SELECT COUNT(*) AS n FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       WHERE a.course_id IN (${placeholders}) AND s.score IS NULL`
    )
    .get(...courseIds).n;

  const avg = db
    .prepare(
      `SELECT AVG(s.score * 100.0 / a.max_score) AS avg FROM submissions s
       JOIN assignments a ON a.id = s.assignment_id
       WHERE a.course_id IN (${placeholders}) AND s.score IS NOT NULL`
    )
    .get(...courseIds).avg;

  const recent = db
    .prepare(
      `SELECT s.*, a.title AS assignment_title, a.max_score, u.name AS student_name, c.code AS course_code
       FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       JOIN users u ON u.id = s.student_id JOIN courses c ON c.id = a.course_id
       WHERE a.course_id IN (${placeholders})
       ORDER BY s.submitted_at DESC LIMIT 6`
    )
    .all(...courseIds);

  return {
    courses,
    students,
    submissions,
    pending,
    avg: avg === null ? null : Math.round(avg),
    recent
  };
}

export function adminOverview() {
  const users = db
    .prepare(
      `SELECT role, COUNT(*) AS n FROM users GROUP BY role`
    )
    .all();
  const roleCounts = { student: 0, instructor: 0, administrator: 0 };
  for (const r of users) roleCounts[r.role] = r.n;

  const totals = {
    users: db.prepare('SELECT COUNT(*) AS n FROM users').get().n,
    courses: db.prepare('SELECT COUNT(*) AS n FROM courses WHERE archived = 0').get().n,
    enrolments: db.prepare('SELECT COUNT(*) AS n FROM enrolments').get().n,
    submissions: db.prepare('SELECT COUNT(*) AS n FROM submissions').get().n,
    materials: db.prepare('SELECT COUNT(*) AS n FROM materials').get().n,
    pending: db.prepare('SELECT COUNT(*) AS n FROM submissions WHERE score IS NULL').get().n
  };

  const byDept = db
    .prepare(
      `SELECT c.department AS label, COUNT(e.id) AS value FROM courses c
       LEFT JOIN enrolments e ON e.course_id = c.id GROUP BY c.department ORDER BY value DESC`
    )
    .all();

  const byLevel = db
    .prepare(
      `SELECT level AS label, COUNT(*) AS value FROM users WHERE role = 'student' GROUP BY level ORDER BY level`
    )
    .all();

  const recentUsers = db
    .prepare('SELECT * FROM users ORDER BY created_at DESC LIMIT 5')
    .all();

  const courseRows = db
    .prepare(
      `SELECT c.code, c.title, c.level, u.name AS instructor_name,
        (SELECT COUNT(*) FROM enrolments e WHERE e.course_id = c.id) AS students,
        (SELECT COUNT(*) FROM assignments a WHERE a.course_id = c.id) AS assignments,
        (SELECT COUNT(*) FROM submissions s JOIN assignments a2 ON a2.id = s.assignment_id WHERE a2.course_id = c.id) AS submissions,
        (SELECT AVG(s.score * 100.0 / a2.max_score) FROM submissions s JOIN assignments a2 ON a2.id = s.assignment_id
          WHERE a2.course_id = c.id AND s.score IS NOT NULL) AS avg
       FROM courses c LEFT JOIN users u ON u.id = c.instructor_id
       ORDER BY c.code`
    )
    .all();

  const engagement = db
    .prepare(
      `SELECT COUNT(*) AS n FROM submissions WHERE submitted_at >= ?`
    )
    .get(new Date(Date.now() - 30 * 86_400_000).toISOString()).n;

  return { roleCounts, totals, byDept, byLevel, recentUsers, courseRows, engagement };
}

export function courseReport(courseId) {
  const course = getCourse(courseId);
  if (!course) return null;
  const students = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.level FROM users u
       JOIN enrolments e ON e.user_id = u.id WHERE e.course_id = ? ORDER BY u.name`
    )
    .all(courseId);
  const assignments = listAssignments(courseId);
  const quizzes = listQuizzes(courseId);

  const rows = students.map((s) => {
    const progress = courseProgressForStudent(s.id, courseId);
    const submitted = progress.assignments.filter((a) => a.submission_id).length;
    const quizAvg = progress.quizPct;
    return {
      ...s,
      submitted,
      assignmentCount: assignments.length,
      ca: progress.ca,
      quizAvg,
      progress: progress.progress
    };
  });

  const submittedTotal = rows.reduce((n, r) => n + r.submitted, 0);
  const assignmentSlots = assignments.length * Math.max(students.length, 1);
  const average = rows.filter((r) => r.ca !== null);
  const classAverage = average.length
    ? Math.round(average.reduce((n, r) => n + r.ca, 0) / average.length)
    : null;

  return {
    course,
    students: rows,
    assignments,
    quizzes,
    submittedTotal,
    assignmentSlots,
    submissionRate: assignmentSlots ? Math.round((submittedTotal / assignmentSlots) * 100) : 0,
    classAverage,
    graded: db.prepare(
      `SELECT COUNT(*) AS n FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       WHERE a.course_id = ? AND s.score IS NOT NULL`
    ).get(courseId).n
  };
}

export function facultyReport() {
  const departments = db
    .prepare(
      `SELECT department AS label,
        (SELECT COUNT(*) FROM users u WHERE u.department = c.department AND u.role = 'student') AS students,
        (SELECT COUNT(*) FROM courses c2 WHERE c2.department = c.department) AS courses
       FROM courses c GROUP BY department ORDER BY department`
    )
    .all();

  const topCourses = db
    .prepare(
      `SELECT c.code, c.title,
        (SELECT COUNT(*) FROM enrolments e WHERE e.course_id = c.id) AS students,
        (SELECT AVG(s.score * 100.0 / a.max_score) FROM submissions s JOIN assignments a ON a.id = s.assignment_id
          WHERE a.course_id = c.id AND s.score IS NOT NULL) AS avg
       FROM courses c ORDER BY students DESC LIMIT 6`
    )
    .all();

  const activity = db
    .prepare(
      `SELECT DATE(submitted_at) AS day, COUNT(*) AS n FROM submissions
       WHERE submitted_at >= ? GROUP BY DATE(submitted_at) ORDER BY day DESC LIMIT 14`
    )
    .all(new Date(Date.now() - 14 * 86_400_000).toISOString());

  return { departments, topCourses, activity };
}

export function listUsers({ q = '' } = {}) {
  const like = `%${q}%`;
  return db
    .prepare(
      `SELECT * FROM users
       WHERE (? = '' OR name LIKE ? OR email LIKE ? OR department LIKE ?)
       ORDER BY role, name`
    )
    .all(q, like, like, like);
}

export function countUnread(user) {
  return 0; // placeholder for future notification model
}
