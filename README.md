# CCU Kano — E-Learning Management System (ELMS)

An E-Learning Management System for **Capital City University, Kano** — Faculty of Computing and Physical Science. (requirements FR1–FR13, RBAC, three-tier architecture).

## Stack

| Layer | Implementation |
| --- | --- |
| Presentation | Server-rendered HTML + CSS design system, progressive-enhancement vanilla JS |
| Application | Node.js 22+ (ES modules), zero third-party dependencies |
| Data | SQLite via the built-in `node:sqlite` module, prepared statements throughout |

No external packages are required: `npm start` is enough.

## Run

```bash
npm start          # http://localhost:3000
npm run dev        # same, with file watch
npm run reset-db   # delete data/elms.db; it is re-seeded on next start
```

Requirements: Node.js >= 22.5 (for `node:sqlite`). The database and demo content are created automatically on first start.

## Demo accounts

All demo passwords are `demo1234`.

| Role | Email |
| --- | --- |
| Student | `fatima.abdullahi@ccuk.edu.ng` |
| Student | `musa.garba@ccuk.edu.ng` |
| Instructor | `aisha.bello@ccuk.edu.ng` |
| Instructor | `ibrahim.sani@ccuk.edu.ng` |
| Administrator | `admin@ccuk.edu.ng` |

New students can also self-register; instructor and admin accounts are created by an administrator.

## Features (mapped to the proposal)

- **FR1–FR2 Accounts** — registration with matric number, login, logout, session expiry, login throttling, password change, salted `scrypt` hashes, CSRF tokens on every mutating request.
- **FR3–FR4 Roles** — student / instructor / administrator enforced on every route and action.
- **FR5–FR6 Courses** — catalogue with search and level filters, self-enrolment, instructor course creation, archiving.
- **FR7 Materials** — upload, list by week/topic, authenticated download.
- **Live classes** — instructors share scheduled meeting links and recording URLs with enrolled students from the course stream.
- **Live dashboards** — dashboard pages receive server-sent update notifications after account, course, enrolment and assessment changes, then refresh their statistics and activity displays. With SQLite, run a single app instance; notifications are local to that instance.
- **FR8–FR9 Assignments** — create with due dates and attachments, student file submission, late-submission rules, grading with feedback.
- **FR10 Quizzes** — multiple-choice quizzes, countdown timer, auto-submit, automatic marking, answer review with explanations.
- **FR11 Gradebook** — continuous assessment (70%) and examination (30%) weighting, letter grades, per-course and per-faculty reports, print view.
- **FR12 Communication** — course announcements and threaded discussion forums.
- **FR13 Administration** — user creation, role changes, suspension, faculty reports, enrolment oversight.
- **Personalisation** — CCU crest and wordmark, faculty/department structure, `@ccuk.edu.ng` addresses, real course codes (CSC 301, CSC 315, SWE 305, CYB 307, ITE 303, CSC 401).
- **UX** — responsive from 360 px to desktop, mobile drawer navigation, keyboard-accessible forms, visible focus states, empty states, flash messages.

## Data model

The database is a normalised relational schema of **14 tables**, defined in [`sql/schema.sql`](sql/schema.sql) (`src/db.js` executes the same DDL on first start). The dump is structure only — no seed rows and no password hashes — so it can be compared directly with the ER diagram and data dictionary in the project report.

| Table | Purpose | Key columns and constraints |
| --- | --- | --- |
| `users` | Every account: students, instructors, administrators | `email` UNIQUE, `role` CHECK in (student, instructor, administrator), `status` CHECK in (active, suspended), scrypt `password_hash` |
| `courses` | Course catalogue per semester | `code` UNIQUE, `instructor_id` → `users`, `archived` flag for soft retirement |
| `enrolments` | Student ↔ course membership (junction) | UNIQUE (`user_id`, `course_id`); both FKs cascade on delete |
| `materials` | Lecture notes, files and links | `course_id` → `courses`, `kind` CHECK in (note, file, link), `uploaded_by` → `users` |
| `class_sessions` | Live lecture meetings and class recording links | `course_id` → `courses`, `kind` CHECK in (live, recording), `published_by` → `users` |
| `assignments` | Coursework with due dates | `course_id` → `courses`, `max_score`, `allow_late` |
| `submissions` | One student's answer to one assignment | UNIQUE (`assignment_id`, `student_id`), `score`, `feedback`, `graded_by` → `users` |
| `quizzes` | Auto-marked assessments | `course_id` → `courses`, `duration_min`, `published` |
| `questions` | Multiple-choice items belonging to a quiz | `quiz_id` → `quizzes`, `correct_option`, `marks` |
| `quiz_attempts` | A student's sitting of a quiz | `quiz_id` and `student_id` FKs, JSON `answers`, `score`/`total`, `started_at`/`finished_at` |
| `announcements` | Course or institution-wide notices | `course_id` nullable for global notices, `author_id` → `users` |
| `forum_threads` | Discussion topics per course | `course_id` → `courses`, `author_id` → `users`, `pinned` |
| `forum_posts` | Replies within a thread | `thread_id` → `forum_threads` (cascade), `author_id` → `users` |
| `sessions` | Server-side login sessions | `id` TEXT primary key (random token), `csrf`, `expires_at` |

**Relationships**

- One `user` (student) enrols in many `courses`; one `course` has many students — resolved by `enrolments`.
- One `instructor` teaches many `courses`; a course has one instructor, referenced by `courses.instructor_id`.
- A `course` owns many `materials`, `class_sessions`, `assignments`, `quizzes`, `announcements` and `forum_threads`.
- An `assignment` receives many `submissions`, at most one per student (enforced by the composite UNIQUE key).
- A `quiz` contains many `questions` and records many `quiz_attempts`; each question has exactly one correct option.
- A `forum_thread` contains many `forum_posts`; a `user` writes many threads and posts.
- A `user` may hold many `sessions`; deleting the account cascades its sessions away.

**Design notes for review**

- **Referential integrity** is declared in the schema and enabled per connection with `PRAGMA foreign_keys = ON`, so deletes cascade from a course to its materials, assignments, quizzes, threads and enrolments.
- **Composite unique keys** prevent duplicate enrolments and duplicate submissions, rather than relying on application checks alone.
- **Enum-like columns** (`role`, `status`, `kind`) carry `CHECK` constraints, keeping the domain rules in the database as well as the server.
- **Soft deletion** is used for courses (`archived`) because historical grades and submissions must survive retirement; users are suspended rather than deleted for the same reason.
- **Timestamps** are stored as ISO-8601 TEXT for portability; `sessions.expires_at` is compared on every request.
- **Indexes** cover the foreign-key columns used by list queries: enrolments, materials, assignments, submissions, quiz attempts and forum posts.
- **Dialect**: the live system uses SQLite (`node:sqlite`); the header of `sql/schema.sql` 
