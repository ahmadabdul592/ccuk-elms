import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './lib.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT, 'data');
export const STORAGE_DIR = path.join(ROOT, 'storage');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(path.join(STORAGE_DIR, 'materials'), { recursive: true });
fs.mkdirSync(path.join(STORAGE_DIR, 'submissions'), { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'elms.db'));
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','instructor','administrator')),
  department TEXT,
  level TEXT,
  title TEXT,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  created_at TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  department TEXT NOT NULL,
  level TEXT NOT NULL,
  units INTEGER NOT NULL DEFAULT 3,
  instructor_id INTEGER REFERENCES users(id),
  semester TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS enrolments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'note' CHECK (kind IN ('note','file','link')),
  url TEXT,
  file_name TEXT,
  file_path TEXT,
  uploaded_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS class_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('live','recording')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  scheduled_at TEXT,
  published_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  instructions TEXT NOT NULL DEFAULT '',
  due_at TEXT NOT NULL,
  max_score INTEGER NOT NULL DEFAULT 20,
  allow_late INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text_answer TEXT NOT NULL DEFAULT '',
  file_name TEXT,
  file_path TEXT,
  submitted_at TEXT NOT NULL,
  score REAL,
  feedback TEXT,
  graded_at TEXT,
  graded_by INTEGER REFERENCES users(id),
  UNIQUE (assignment_id, student_id)
);

CREATE TABLE IF NOT EXISTS quizzes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  duration_min INTEGER NOT NULL DEFAULT 10,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  correct_option TEXT NOT NULL,
  marks INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answers TEXT NOT NULL DEFAULT '{}',
  score REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS forum_threads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS forum_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  thread_id INTEGER NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_enrol_course ON enrolments(course_id);
CREATE INDEX IF NOT EXISTS idx_materials_course ON materials(course_id);
CREATE INDEX IF NOT EXISTS idx_class_sessions_course ON class_sessions(course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_course ON assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_attempts_student ON quiz_attempts(student_id);
CREATE INDEX IF NOT EXISTS idx_posts_thread ON forum_posts(thread_id);
`);

/* ------------------------------------------------------------------ */
/*  Seed                                                               */
/* ------------------------------------------------------------------ */

const now = Date.now();
const iso = (days = 0, hours = 0) => new Date(now + days * 86_400_000 + hours * 3_600_000).toISOString();
const PASSWORD = 'demo1234';
const hash = hashPassword(PASSWORD);

function seed() {
  const insertUser = db.prepare(
    `INSERT INTO users (name, email, password_hash, role, department, level, title, phone, created_at, last_login_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const users = {
    admin: Number(insertUser.run('Sani Usman', 'admin@ccuk.edu.ng', hash, 'administrator', 'ICT Directorate', null, 'Director, ICT', '+234 803 111 2233', iso(-400), iso(-1)).lastInsertRowid),
    aisha: Number(insertUser.run('Dr. Aisha Bello', 'aisha.bello@ccuk.edu.ng', hash, 'instructor', 'Computer Science', null, 'Senior Lecturer', '+234 806 234 1180', iso(-380), iso(0, -3)).lastInsertRowid),
    musa: Number(insertUser.run('Engr. Musa Danjuma', 'musa.danjuma@ccuk.edu.ng', hash, 'instructor', 'Software Engineering', null, 'Lecturer I', '+234 807 552 0912', iso(-350), iso(-1)).lastInsertRowid),
    hauwa: Number(insertUser.run('Dr. Hauwa Sani', 'hauwa.sani@ccuk.edu.ng', hash, 'instructor', 'Cyber Security', null, 'Lecturer I', '+234 809 441 7766', iso(-320), iso(-2)).lastInsertRowid),
    ibrahim: Number(insertUser.run('Mal. Ibrahim Yusuf', 'ibrahim.yusuf@ccuk.edu.ng', hash, 'instructor', 'Information Technology', null, 'Assistant Lecturer', '+234 815 330 4471', iso(-300), iso(-1, -5)).lastInsertRowid),
    fatima: Number(insertUser.run('Fatima Abdullahi', 'fatima.abdullahi@ccuk.edu.ng', hash, 'student', 'Computer Science', '300', null, '+234 812 990 3341', iso(-200), iso(0, -1)).lastInsertRowid),
    yusuf: Number(insertUser.run('Yusuf Garba', 'yusuf.garba@ccuk.edu.ng', hash, 'student', 'Software Engineering', '300', null, null, iso(-190), iso(-1, -2)).lastInsertRowid),
    zainab: Number(insertUser.run('Zainab Lawal', 'zainab.lawal@ccuk.edu.ng', hash, 'student', 'Computer Science', '300', null, null, iso(-185), iso(-1)).lastInsertRowid),
    ibrahimS: Number(insertUser.run('Ibrahim Sule', 'ibrahim.sule@ccuk.edu.ng', hash, 'student', 'Cyber Security', '300', null, null, iso(-170), iso(-2)).lastInsertRowid),
    maryam: Number(insertUser.run('Maryam Idris', 'maryam.idris@ccuk.edu.ng', hash, 'student', 'Information Technology', '300', null, null, iso(-160), iso(0, -6)).lastInsertRowid),
    abdul: Number(insertUser.run('Abdulrahman Kabir', 'abdulrahman.kabir@ccuk.edu.ng', hash, 'student', 'Software Engineering', '200', null, null, iso(-150), iso(-3)).lastInsertRowid)
  };

  const insertCourse = db.prepare(
    `INSERT INTO courses (code, title, description, department, level, units, instructor_id, semester, archived, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  );
  const semester = '2026/2027 · First Semester';
  const courses = {
    csc301: Number(insertCourse.run('CSC 301', 'Data Structures & Algorithms',
      'Arrays, linked lists, stacks, queues, trees and graphs, with complexity analysis and weekly Python labs.',
      'Computer Science', '300', 3, users.aisha, semester, iso(-70)).lastInsertRowid),
    csc315: Number(insertCourse.run('CSC 315', 'Database Management Systems',
      'Relational modelling, normalisation to 3NF, SQL, transactions and indexing, taught with MySQL practicals.',
      'Computer Science', '300', 3, users.aisha, semester, iso(-70)).lastInsertRowid),
    swe305: Number(insertCourse.run('SWE 305', 'Software Engineering II',
      'Requirements engineering, UML modelling, architecture, testing and agile delivery for a team project.',
      'Software Engineering', '300', 3, users.musa, semester, iso(-68)).lastInsertRowid),
    cyb307: Number(insertCourse.run('CYB 307', 'Network Security Fundamentals',
      'Threat modelling, firewalls, TLS, access control and secure network design for campus systems.',
      'Cyber Security', '300', 2, users.hauwa, semester, iso(-66)).lastInsertRowid),
    ite303: Number(insertCourse.run('ITE 303', 'Web Application Development',
      'HTML5, CSS3, JavaScript and server-side scripting, with a focus on responsive and accessible interfaces.',
      'Information Technology', '300', 3, users.ibrahim, semester, iso(-64)).lastInsertRowid),
    csc401: Number(insertCourse.run('CSC 401', 'Artificial Intelligence',
      'Search strategies, knowledge representation, introductory machine learning and responsible AI practice.',
      'Computer Science', '400', 3, users.musa, semester, iso(-60)).lastInsertRowid)
  };

  const enrol = db.prepare('INSERT INTO enrolments (user_id, course_id, created_at) VALUES (?, ?, ?)');
  const enrolmentMap = {
    [users.fatima]: ['csc301', 'csc315', 'swe305', 'ite303'],
    [users.yusuf]: ['swe305', 'ite303', 'csc401'],
    [users.zainab]: ['csc301', 'csc315', 'csc401'],
    [users.ibrahimS]: ['cyb307', 'swe305', 'ite303'],
    [users.maryam]: ['ite303', 'csc315', 'cyb307'],
    [users.abdul]: ['swe305', 'csc301']
  };
  for (const [uid, list] of Object.entries(enrolmentMap)) {
    list.forEach((key, i) => enrol.run(Number(uid), courses[key], iso(-55 + i)));
  }

  /* Materials: write real, downloadable files */
  const insertMaterial = db.prepare(
    `INSERT INTO materials (course_id, title, description, kind, url, file_name, file_path, uploaded_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const material = (courseId, instructorId, title, description, filename, content, daysAgo) => {
    const safe = filename.replace(/[^\w.-]+/g, '-');
    const filePath = path.join(STORAGE_DIR, 'materials', safe);
    fs.writeFileSync(filePath, content, 'utf8');
    insertMaterial.run(courseId, title, description, 'file', null, filename, `materials/${safe}`, instructorId, iso(-daysAgo));
  };

  material(courses.csc301, users.aisha, 'Week 1 – Complexity Analysis',
    'Big-O notation, growth rates and worked examples from the lecture.',
    'CSC301-Week1-Complexity.txt',
    `CAPITAL CITY UNIVERSITY, KANO\nFaculty of Computing and Physical Science\nCSC 301 - Data Structures & Algorithms\n\nWEEK 1: COMPLEXITY ANALYSIS\n\n1. Why complexity matters\nAn algorithm that is correct but slow becomes unusable as input grows. We describe\nrunning time as a function of input size n, ignoring machine-specific constants.\n\n2. Common growth rates (best to worst)\nO(1) < O(log n) < O(n) < O(n log n) < O(n^2) < O(2^n)\n\n3. Worked example - linear search\nScan the array until the target is found.\nBest case: O(1)   Average: O(n)   Worst: O(n)\n\n4. Worked example - binary search\nRequires a sorted array. Halve the search space each step.\nWorst case: O(log n)\n\n5. Practice\n- Compare array and linked-list insertion at the head.\n- Derive the complexity of nested loops over the same array.\n\nLecturer: Dr. Aisha Bello\nDepartment of Computer Science\n`,
    -34);

  material(courses.csc301, users.aisha, 'Week 2 – Linked Lists (slides handout)',
    'Singly and doubly linked lists, traversal, insertion and deletion.',
    'CSC301-Week2-Linked-Lists.txt',
    `CSC 301 - WEEK 2: LINKED LISTS\n\nA linked list stores each element in a node with a pointer to the next node.\n\nSingly linked node: [data | next]\nDoubly linked node: [prev | data | next]\n\nOperations\n- Insert at head: O(1)\n- Search: O(n)\n- Delete given node (doubly): O(1)\n- Traverse: O(n)\n\nWhen to use a linked list\n- Frequent insertion/deletion at known positions.\n- Unknown final size, no need for random access.\n\nWhen to use an array\n- Random access by index is needed.\n- Cache locality matters.\n\nLab: implement push, pop and reverse for a singly linked list in Python.\n`,
    -20);

  material(courses.csc301, users.aisha, 'Python lab starter pack',
    'Starter snippets for the weekly practical session.',
    'CSC301-lab-starter.txt',
    `CSC 301 LAB STARTER\n\nclass Node:\n    def __init__(self, value):\n        self.value = value\n        self.next = None\n\nclass SinglyLinkedList:\n    def __init__(self):\n        self.head = None\n\n    def push(self, value):\n        node = Node(value)\n        node.next = self.head\n        self.head = node\n\n    def to_list(self):\n        out, cur = [], self.head\n        while cur:\n            out.append(cur.value)\n            cur = cur.next\n        return out\n\nTask: implement pop(), reverse() and __len__().\nSubmit through the assignment dropbox before the deadline.\n`,
    -18);

  material(courses.csc315, users.aisha, 'Normalisation Cheat Sheet',
    '1NF, 2NF and 3NF with a worked relation.',
    'CSC315-Normalisation-Cheat-Sheet.txt',
    `CSC 315 - NORMALISATION CHEAT SHEET\n\n1NF  Atomic values only. No repeating groups.\n2NF  1NF + every non-key attribute depends on the whole primary key.\n3NF  2NF + no transitive dependencies between non-key attributes.\n\nWorked example\nSTUDENT(Matric, Name, Dept, DeptHead)\n- DeptHead depends on Dept, not on Matric: transitive dependency.\n\nDecompose:\nSTUDENT(Matric, Name, Dept)\nDEPARTMENT(Dept, DeptHead)\n\nCheck: can you insert a new department before any student enrols? If not, normalise further.\n`,
    -25);

  material(courses.csc315, users.aisha, 'SQL Practice Dataset',
    'Sample tables and queries used in the lab test.',
    'CSC315-SQL-Practice.txt',
    `CSC 315 - SQL PRACTICE\n\nCREATE TABLE department (\n  dept_id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL\n);\n\nCREATE TABLE student (\n  matric TEXT PRIMARY KEY,\n  name TEXT NOT NULL,\n  dept_id INTEGER REFERENCES department(dept_id),\n  level INTEGER\n);\n\nCREATE TABLE result (\n  matric TEXT REFERENCES student(matric),\n  course_code TEXT,\n  score REAL CHECK (score BETWEEN 0 AND 100),\n  PRIMARY KEY (matric, course_code)\n);\n\nExercises\n1. List all 300 level students with their department name.\n2. Find the average score per course, highest first.\n3. Show students with no recorded result.\n4. Add an index that would speed up filtering by level.\n`,
    -16);

  material(courses.swe305, users.musa, 'SRS Template (IEEE style)',
    'Use this structure for the team software requirements specification.',
    'SWE305-SRS-Template.txt',
    `SOFTWARE REQUIREMENTS SPECIFICATION - TEMPLATE\n\n1. Introduction\n   1.1 Purpose  1.2 Scope  1.3 Definitions\n2. Overall description\n   2.1 Product perspective  2.2 User classes  2.3 Operating environment\n   2.4 Constraints  2.5 Assumptions\n3. Functional requirements (FR-01 ... with priority)\n4. Non-functional requirements (ISO/IEC 25010 categories)\n5. External interface requirements\n6. Acceptance criteria and traceability matrix\n\nMarking guide\n- Clear, testable statements (avoid "fast" without a measure).\n- Every functional requirement traced to a test case.\n- Consistent terminology throughout.\n`,
    -22);

  material(courses.cyb307, users.hauwa, 'OWASP Top 10 Summary',
    'The most common web application risks and quick mitigations.',
    'CYB307-OWASP-Top10-Summary.txt',
    `CYB 307 - OWASP TOP 10 (2021) SUMMARY\n\nA01 Broken access control    -> deny by default, server-side checks on every request.\nA02 Cryptographic failures  -> TLS everywhere, salted password hashing.\nA03 Injection               -> prepared statements, input validation.\nA04 Insecure design         -> threat modelling before coding.\nA05 Security misconfiguration -> least privilege, remove defaults.\nA06 Vulnerable components   -> track versions, patch promptly.\nA07 Auth failures           -> MFA, rate limiting, secure sessions.\nA08 Data integrity failures -> signed updates, verified pipelines.\nA09 Logging failures        -> log security events, protect logs.\nA10 SSRF                    -> allowlist outbound destinations.\n\nUse this list in your threat model worksheet.\n`,
    -15);

  material(courses.ite303, users.ibrahim, 'Responsive Layout Patterns',
    'Mobile-first patterns used for the portfolio assignment.',
    'ITE303-Responsive-Patterns.txt',
    `ITE 303 - RESPONSIVE LAYOUT PATTERNS\n\nMobile first\nWrite the small-screen layout first, then add min-width breakpoints.\n\nBreakpoints used in class\n  640px  - two-column cards\n  900px  - sidebar navigation\n  1200px - full dashboard grid\n\nFluid units\nUse %, rem and fr where possible. Avoid fixed pixel widths for containers.\n\nTouch targets\nMinimum 44 x 44 px, with at least 8px spacing between controls.\n\nImages\nmax-width: 100%; height: auto; and descriptive alt text.\n`,
    -12);

  material(courses.ite303, users.ibrahim, 'Accessibility Checklist',
    'WCAG 2.1 checks every student page must pass.',
    'ITE303-Accessibility-Checklist.txt',
    `ITE 303 - ACCESSIBILITY CHECKLIST (WCAG 2.1 AA)\n\n[ ] Every image has meaningful alt text, or alt="" if decorative.\n[ ] Text contrast ratio at least 4.5:1.\n[ ] All interactive elements reachable by keyboard.\n[ ] Visible focus indicator on links, buttons and inputs.\n[ ] Form fields have labels, not just placeholders.\n[ ] Page has one h1 and a logical heading order.\n[ ] Language is declared on <html>.\n[ ] No colour alone carries meaning.\n[ ] Motion respects prefers-reduced-motion.\n`,
    -10);

  material(courses.csc401, users.musa, 'Search Strategies Summary',
    'Uninformed and informed search, with complexity notes.',
    'CSC401-Search-Strategies.txt',
    `CSC 401 - SEARCH STRATEGIES\n\nUninformed search\n- Breadth first: complete, optimal for unit cost, O(b^d) memory.\n- Depth first: memory efficient, not optimal.\n- Uniform cost: expands lowest path cost.\n\nInformed search\n- Greedy best first: h(n), fast but not optimal.\n- A*: f(n) = g(n) + h(n), optimal with an admissible heuristic.\n\nDiscussion\nWhy is memory often the limiting factor for BFS?\nGive an admissible heuristic for the 8-puzzle.\n`,
    -8);

  const insertAssignment = db.prepare(
    `INSERT INTO assignments (course_id, title, instructions, due_at, max_score, allow_late, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const assignments = {
    lab1: Number(insertAssignment.run(courses.csc301, 'Lab 1 – Array vs Linked List',
      'Implement a singly linked list in Python with push, pop, reverse and length. In your submission, compare the time complexity of five operations against a Python list. Submit a single PDF or text file.',
      iso(-8), 20, 1, iso(-21)).lastInsertRowid),
    bst: Number(insertAssignment.run(courses.csc301, 'Assignment 2 – Binary Search Trees',
      'Build a binary search tree with insert and in-order traversal. Explain why in-order traversal returns sorted output, and state the worst-case complexity of search when the tree becomes unbalanced.',
      iso(3, 6), 20, 1, iso(-12)).lastInsertRowid),
    sql: Number(insertAssignment.run(courses.csc315, 'SQL Query Set',
      'Using the practice dataset, write and test eight queries covering joins, grouping, subqueries and a transaction. Submit your SQL script and a screenshot of each result.',
      iso(-4), 25, 1, iso(-18)).lastInsertRowid),
    er: Number(insertAssignment.run(courses.csc315, 'ER Modelling Case Study',
      'Model the CCU Kano course-registration process as an ER diagram, then map it to relations in 3NF. Identify two integrity constraints and explain how each is enforced.',
      iso(6, 12), 25, 1, iso(-9)).lastInsertRowid),
    srs: Number(insertAssignment.run(courses.swe305, 'SRS Document – Campus Companion App',
      'In your project team, produce an IEEE-style SRS for a campus companion app. Include at least ten functional requirements with priorities, four non-functional requirements and a traceability matrix.',
      iso(9, 8), 30, 0, iso(-14)).lastInsertRowid),
    threat: Number(insertAssignment.run(courses.cyb307, 'Threat Model Worksheet',
      'Threat-model the student portal using STRIDE. List five threats, their likelihood and impact, and one mitigation each.',
      iso(5, 4), 20, 1, iso(-10)).lastInsertRowid),
    portfolio: Number(insertAssignment.run(courses.ite303, 'Responsive Portfolio Page',
      'Build a responsive personal portfolio page using semantic HTML and CSS. It must pass the accessibility checklist discussed in class and work from 320px to 1440px.',
      iso(1, 9), 20, 1, iso(-15)).lastInsertRowid),
    ai: Number(insertAssignment.run(courses.csc401, 'Search Algorithm Report',
      'Compare BFS, DFS and A* on a grid path-finding problem. Report nodes expanded, path cost and peak memory for three map sizes.',
      iso(12), 25, 1, iso(-7)).lastInsertRowid)
  };

  const insertSubmission = db.prepare(
    `INSERT INTO submissions (assignment_id, student_id, text_answer, submitted_at, score, feedback, graded_at, graded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertSubmission.run(assignments.lab1, users.fatima,
    'Implemented the linked list with push, pop, reverse and __len__. Array vs linked list comparison table attached. Reversal is O(n) time and O(1) extra space.',
    iso(-10, 4), 18, 'Clean implementation and a correct complexity table. Watch the edge case when reversing an empty list.', iso(-7), users.aisha);
  insertSubmission.run(assignments.lab1, users.zainab,
    'Linked list implementation attached. Comparison covers access, search, insert and delete.',
    iso(-9, 2), 16, 'Good work. pop() should raise a clear error on an empty list.', iso(-6), users.aisha);
  insertSubmission.run(assignments.lab1, users.abdul,
    'Implementation and notes submitted.',
    iso(-8, 1), 15, 'Meets the core requirements; add the complexity comparison next time.', iso(-5), users.aisha);
  insertSubmission.run(assignments.bst, users.fatima,
    'BST with insert and in-order traversal. In-order visits left, root, right, so keys come out sorted. Search is O(h) and degrades to O(n) when unbalanced.',
    iso(-1, 3), null, null, null, null);
  insertSubmission.run(assignments.bst, users.zainab,
    'Submitted the BST code and a short write-up on unbalanced trees.',
    iso(-1, 8), null, null, null, null);
  insertSubmission.run(assignments.sql, users.fatima,
    'Eight queries with screenshots. The transaction example rolls back a failed enrolment.',
    iso(-6, 5), 22, 'Excellent joins and subqueries. Add an index explanation for query 7.', iso(-3), users.aisha);
  insertSubmission.run(assignments.sql, users.maryam,
    'All eight queries submitted; transaction included.',
    iso(-5, 2), 20, 'Correct results. Format the SQL consistently and alias every derived table.', iso(-2), users.aisha);
  insertSubmission.run(assignments.srs, users.yusuf,
    'Team 4 SRS document covering the campus companion app, with 12 functional requirements.',
    iso(-2, 6), null, null, null, null);
  insertSubmission.run(assignments.srs, users.ibrahimS,
    'Team 4 SRS with traceability matrix and wireframes.',
    iso(-1, 1), null, null, null, null);
  insertSubmission.run(assignments.portfolio, users.maryam,
    'Portfolio page with a responsive project grid and keyboard-friendly navigation.',
    iso(0, -4), null, null, null, null);

  const insertQuiz = db.prepare(
    'INSERT INTO quizzes (course_id, title, description, duration_min, published, created_at) VALUES (?, ?, ?, ?, 1, ?)'
  );
  const quizzes = {
    ds: Number(insertQuiz.run(courses.csc301, 'Data Structures Checkpoint 1',
      'Timed multiple-choice check on arrays, linked lists, stacks and queues. One attempt only.', 10, iso(-13)).lastInsertRowid),
    dbq: Number(insertQuiz.run(courses.csc315, 'Normalisation Checkpoint',
      'Covers functional dependencies, 1NF, 2NF and 3NF with key identification.', 10, iso(-11)).lastInsertRowid),
    sec: Number(insertQuiz.run(courses.cyb307, 'Security Basics Check',
      'Quick check on authentication, encryption in transit and common attacks.', 8, iso(-9)).lastInsertRowid),
    web: Number(insertQuiz.run(courses.ite303, 'Web Fundamentals Check',
      'Semantic HTML, CSS units, accessibility and responsive design basics.', 10, iso(-7)).lastInsertRowid)
  };

  const insertQuestion = db.prepare(
    'INSERT INTO questions (quiz_id, question, option_a, option_b, option_c, option_d, correct_option, marks) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const questions = [
    [quizzes.ds, 'What is the worst-case time complexity of binary search on a sorted array?', 'O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'B', 1],
    [quizzes.ds, 'Which data structure follows the Last-In-First-Out (LIFO) principle?', 'Queue', 'Array', 'Stack', 'Linked list', 'C', 1],
    [quizzes.ds, 'What is the worst-case search time in a singly linked list of n nodes?', 'O(1)', 'O(log n)', 'O(n)', 'O(n²)', 'C', 1],
    [quizzes.ds, 'Which traversal of a binary search tree visits nodes in ascending order?', 'Pre-order', 'In-order', 'Post-order', 'Level-order', 'B', 1],
    [quizzes.ds, 'Which data structure does breadth-first search typically use?', 'Stack', 'Queue', 'Heap', 'Hash table', 'B', 1],
    [quizzes.dbq, 'First normal form (1NF) requires that every attribute holds:', 'A foreign key', 'Only atomic values', 'A numeric value', 'A unique value', 'B', 1],
    [quizzes.dbq, 'A relation is in second normal form (2NF) when it is in 1NF and:', 'Has no transitive dependencies', 'Every non-key attribute depends on the whole primary key', 'Has a surrogate key', 'Has no foreign keys', 'B', 1],
    [quizzes.dbq, 'A primary key must:', 'Allow duplicate rows', 'Uniquely identify each row', 'Always be numeric', 'Be a foreign key', 'B', 1],
    [quizzes.dbq, 'Which normal form removes transitive dependencies between non-key attributes?', '1NF', '2NF', '3NF', 'BCNF only', 'C', 1],
    [quizzes.sec, 'Phishing attacks mainly exploit:', 'Weak encryption algorithms', 'Human trust and urgency', 'Open network ports', 'Outdated CSS libraries', 'B', 1],
    [quizzes.sec, 'TLS primarily protects data by providing:', 'Compression and caching', 'Encryption in transit', 'Password storage', 'Database indexing', 'B', 1],
    [quizzes.sec, 'Which practice best protects a student account?', 'Reusing one strong password everywhere', 'A unique passphrase with multi-factor authentication', 'Sharing the password with a classmate', 'Writing the password on the desk', 'B', 1],
    [quizzes.web, 'Which element is the most semantic choice for a page’s main navigation?', '<div>', '<nav>', '<section>', '<span>', 'B', 1],
    [quizzes.web, 'Which CSS unit is relative to the root font size?', 'px', 'em', 'rem', 'vh', 'C', 1],
    [quizzes.web, 'What is the purpose of the alt attribute on an image?', 'To style the image', 'To describe the image for assistive technology', 'To load the image faster', 'To set the image size', 'B', 1],
    [quizzes.web, 'What minimum contrast ratio does WCAG 2.1 AA require for normal text?', '2:1', '3:1', '4.5:1', '7:1', 'C', 1]
  ];
  for (const q of questions) insertQuestion.run(...q);

  const insertAttempt = db.prepare(
    `INSERT INTO quiz_attempts (quiz_id, student_id, answers, score, total, started_at, finished_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  insertAttempt.run(quizzes.ds, users.fatima,
    JSON.stringify({ d1: 'B', d2: 'C', d3: 'C', d4: 'A', d5: 'B' }), 4, 5, iso(-2, -1), iso(-2));
  insertAttempt.run(quizzes.ds, users.zainab,
    JSON.stringify({ d1: 'B', d2: 'C', d3: 'C', d4: 'B', d5: 'A' }), 3, 5, iso(-1, -4), iso(-1));
  insertAttempt.run(quizzes.web, users.fatima,
    JSON.stringify({ w1: 'B', w2: 'C', w3: 'B', w4: 'C' }), 4, 4, iso(-1, -2), iso(-1));

  const insertAnnouncement = db.prepare(
    'INSERT INTO announcements (course_id, author_id, title, body, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  insertAnnouncement.run(null, users.admin, 'First semester lecture timetable published',
    'The 2026/2027 first semester timetable is now available on the faculty noticeboard and in each course page. Lectures begin on Monday, 5 October. Students should confirm their course registrations on the portal before the end of the second week.',
    iso(-6, -3));
  insertAnnouncement.run(courses.csc301, users.aisha, 'Lab session moves to CS Lab 2',
    'This week’s practical moves from CS Lab 1 to CS Lab 2 because of maintenance work. Bring your laptops if you have them; the lab machines will also be available.',
    iso(-2, -5));
  insertAnnouncement.run(courses.csc315, users.aisha, 'Bring laptops for the SQL practical',
    'We will connect to the departmental MySQL server during the next practical. Install MySQL Workbench or use the command-line client before the class.',
    iso(-1, -2));
  insertAnnouncement.run(courses.swe305, users.musa, 'Team formation closes on Friday',
    'Project teams of four must be registered on the course page by Friday. Teams without a registered topic should see me during office hours.',
    iso(-4));
  insertAnnouncement.run(courses.ite303, users.ibrahim, 'Portfolio showcase slots open',
    'The best portfolio pages from this course will be shown at the faculty ICT showcase in December. Make sure your submission is original and accessible.',
    iso(-3));

  const insertThread = db.prepare(
    'INSERT INTO forum_threads (course_id, author_id, title, body, pinned, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertPost = db.prepare(
    'INSERT INTO forum_posts (thread_id, author_id, body, created_at) VALUES (?, ?, ?, ?)'
  );
  const t1 = Number(insertThread.run(courses.csc301, users.fatima,
    'How do you choose between an array and a linked list?',
    'For the lab, I can see the implementation difference, but how do we decide which one to use in a real system? Is it only about insertion speed?', 1, iso(-3, -4)).lastInsertRowid);
  insertPost.run(t1, users.aisha,
    'A good rule of thumb: choose by access pattern. If you need index-based reads, an array (or Python list) is usually better. If you insert and delete at known positions frequently and do not need random access, a linked list wins. Also consider memory overhead per node.',
    iso(-3, -2));
  insertPost.run(t1, users.yusuf,
    'The cache-locality point helped me. Arrays are contiguous, so iteration is much faster in practice even when the Big-O is the same.',
    iso(-2, -6));

  const t2 = Number(insertThread.run(courses.csc315, users.maryam,
    'Normalisation study group – Wednesday 4pm',
    'A few of us are meeting in the faculty library to work through the ER case study. Bring your draft diagrams and we can compare notes.', 0, iso(-2, -7)).lastInsertRowid);
  insertPost.run(t2, users.zainab,
    'I will be there. I am still unsure about mapping a many-to-many relationship, so let us start with that.',
    iso(-2, -1));

  const t3 = Number(insertThread.run(courses.ite303, users.yusuf,
    'CSS Grid or Flexbox for the portfolio grid?',
    'For a responsive project grid, is Grid always better? I used Flexbox with wrap and it behaves well, but the checklist suggests Grid.',
    0, iso(-1, -3)).lastInsertRowid);
  insertPost.run(t3, users.ibrahim,
    'Either can work. Use Grid when you want explicit rows and columns; Flexbox is fine for a one-dimensional row that wraps. The checklist is about the outcome, not a specific technique. Make sure both pass at 320px.',
    iso(-1, -1));

  /* A gentle housekeeping note for the demo administrator */
  db.prepare('INSERT INTO sessions (id, user_id, csrf, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run('seed', users.admin, 'seed', iso(0), iso(0));
  db.prepare('DELETE FROM sessions WHERE id = ?').run('seed');

  console.info('[ELMS] Seeded Capital City University Kano demo data.');
}

const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
if (!userCount) seed();

export function closeDb() {
  try { db.close(); } catch { /* ignore */ }
}
