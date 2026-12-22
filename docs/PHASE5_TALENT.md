# Phase 5 — Talent management

Date: 22 Dec 2026  
Status: complete for the Phase 5 scope defined in `docs/PHASE0_AUDIT.md` and `docs/IMPLEMENTATION_CHECKLIST.md`.  
Later phases are not started.

This phase adds performance cycles and reviews, 360 feedback, goals and OKRs, learning, skills, career development, and succession. It reuses existing employees, departments, designations, manager links, and team visibility. It does not create a second employee table. Performance ratings are never calculated from attendance or tracked hours.

## 1. Features implemented and reused

Reused without replacing:

- Employee records, departments, designations, and manager hierarchy
- Team visibility through `visibleEmployeeIds`
- Existing RBAC roles, server-side permission checks, and audit logging
- Organization date formatting, grouped tables, and existing form patterns
- Notifications, global search, and the employee profile tabs

Implemented in this phase:

- Review templates with rating, text, and competency questions
- Annual, half-yearly, quarterly, monthly, and custom performance cycles
- Opening a cycle creates reviews for eligible active and on-leave employees
- Review workflow: self-review → manager review → additional peer, upward, or project review → HR review → finalization
- Goals and OKRs at company, department, team, and individual level, with cascade, key results, check-ins, comments, approval, and visibility
- Courses, categories, learning paths, enrollments, training sessions, and certificates on completion
- Skills catalog, 1–5 assessments, career paths, development plans, critical roles, and succession candidates
- Talent reports for review completion, rating distribution, goals, learning, skills, and succession coverage
- Employee self-service for reviews, goals, learning, skills, and career
- Employee profile Talent tab
- Global search for cycles, courses, and goals within authorized records
- Notifications for review opened, goal submitted, and course assigned

Deferred by design:

- SCORM package playback
- Automatic reminders for certificate renewal
- Planning forecasts stored separately from employee records
- Treating OKR completion as the only performance measure

## 2. Routes

New:

- `/talent/templates`
- `/talent/cycles` and `/talent/cycles/[id]`
- `/talent/my-reviews`
- `/talent/reviews` and `/talent/reviews/[id]`
- `/talent/my-goals`
- `/talent/goals` and `/talent/goals/[id]`
- `/talent/courses` and `/talent/courses/[id]`
- `/talent/my-learning`
- `/talent/my-skills`
- `/talent/skills`
- `/talent/career`
- `/talent/succession`
- `/talent/reports`

Existing employee, attendance, leave, hiring, payroll, project, issue, report, settings, and notification routes remain.

## 3. Database

Migration: `drizzle/0015_phase5_talent.sql`

New tables:

- `review_templates`
- `review_template_questions`
- `performance_cycles`
- `performance_reviews`
- `performance_reviewers`
- `performance_responses`
- `objectives`
- `key_results`
- `goal_checkins`
- `goal_comments`
- `course_categories`
- `courses`
- `learning_paths`
- `learning_path_courses`
- `course_enrollments`
- `training_sessions`
- `certificates`
- `skills`
- `employee_skills`
- `career_paths`
- `development_plans`
- `development_plan_items`
- `critical_roles`
- `succession_candidates`

The migration also inserts the new permission keys, maps them to roles, and seeds Communication, Problem solving, Collaboration, Technical delivery, plus Compliance, Technical, and Leadership course categories.

Schema now contains 110 tables. Existing employee, leave, attendance, hiring, payroll, project, and issue tables were not replaced.

Review responses are unique per review, reviewer, and question. Certificates are issued when enrollment progress reaches 100%. Goal progress uses key-result current/target values and does not read attendance or timesheets.

## 4. Services, actions, and storage

- `src/lib/talent-constants.ts` — statuses, progress helpers, and review-stage advancement
- `src/lib/talent-access.ts` — goal visibility by owner, team, organization, and department
- `src/lib/validators/talent.ts` — Zod schemas for talent writes
- `src/db/queries/talent.ts` — list, detail, report, and search queries
- `src/actions/talent/performance.ts`, `goals.ts`, `learning.ts`, and `development.ts`

Opening a cycle creates one review per eligible employee and notifies linked users. Self-review can be submitted only by the employee. Manager review can be submitted by the assigned manager or HR. Additional reviewers submit peer, upward, or project input. HR finalizes with an overall rating.

Employees create individual goals as pending approval. HR-created goals start active. Managers approve team goals through `performance.review`. Goal detail, check-in, comment, and search respect owner, team, organization, and department visibility.

Course completion writes a certificate and updates the employee learning record. Skill assessments store a 1–5 level and assessment date.

## 5. Permissions

New keys:

- `performance.read_self`
- `performance.review`
- `performance.manage`
- `goals.read_self`
- `goals.manage`
- `learning.read_self`
- `learning.manage`
- `skills.read_self`
- `skills.manage`
- `career.read_self`
- `succession.manage`

Role mapping in the catalog:

- Super Admin, Admin, HR: all new keys
- Manager and Team Lead: self keys plus `performance.review`
- Employee: self keys only
- Viewer: none of the new keys

Managers can review team performance and approve team goals. They cannot administer cycles, templates, skill catalogs, or succession. Employees cannot open cycle, template, succession, or talent-report pages. Authorization remains server-side. Navigation hiding is not treated as access control.

## 6. UI

Self-service:

- Employees complete self-reviews, create individual goals, enroll in courses, and self-assess skills
- Employees can open assigned peer, upward, or project reviews
- Employees cannot open templates, cycles, succession, or talent reports

Manager and Team Lead:

- Complete manager reviews and assign additional reviewers
- Approve or reject team goals
- See team goals plus organization-visible company cascade goals
- Cannot administer succession

HR and administrators:

- Create templates, questions, and cycles, then open or close cycles
- Finalize reviews after self, manager, and additional stages
- Create company and department goals, courses, skills, career paths, critical roles, and successors
- Open talent reports from stored records

Empty, loading, validation, and access-denied states follow the existing page patterns. Dates use the organization date format. The navigation group is Performance and Development.

## 7. Tests and verification

Automated:

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test` — 21 files, 139 tests, passed
- `npm run build` — passed, including talent routes

`src/tests/talent.test.ts` covers key-result progress, review-stage advancement, talent permissions by role, and talent notification destinations. Navigation and journey tests confirm employee, manager, and HR talent routes.

Browser workflows verified on localhost:

- HR: created template Annual review 2026 with a goal-delivery question; created and opened cycle FY 2026 Annual, which created 8 self-reviews; created mandatory Compliance course Workplace safety essentials; created company goal Improve customer delivery quality; created critical role Head of Engineering with Demo Lead as Ready 1 Year successor
- Employee: templates, cycles, and succession denied; completed self-review with rating 4; enrolled in the safety course, completed it, and received a certificate dated 22 Dec 2026; self-assessed Communication at level 4; created individual goal Reduce escaped defects on assigned work aligned to the company goal; command palette found the course; review-opened notification opened the employee review
- Team Lead: succession denied; saved manager rating 4 and narrative; assigned Kabir Khan as peer reviewer; approved Priya’s individual goal; team goals listed the company cascade goal and the approved individual goal
- Peer: assigned review appeared under My reviews; saved peer rating 4 and submitted, moving the review to HR Review
- HR: finalized Priya’s review with overall rating 4; employee Talent tab showed the finalized review, active goal, completed course, and Communication level 4; talent reports showed 1 / 8 reviews finalized, rating 4 once, 1 / 1 learning completed, 1 skill assessment, 1 critical role, and 1 successor

Not claimed as browser-tested in this closeout:

- Learning-path assignment and classroom session attendance
- Career-path create and development-plan item completion
- Goal key-result progress and check-in comments
- Certificate expiry and renewal reminders
- Mobile viewport pass
- Production deployment

## 8. Outstanding issues and limitations

- SCORM playback is not implemented
- Talent reports show stored counts and rating distribution; they do not yet export a file
- Goal completion remains one input to reviews and is not treated as the performance rating
- Performance ratings are entered by reviewers and are not derived from attendance or tracked hours
- Document storage remains local private filesystem storage
- Forgot-password remains a stub
- Offer email remains disabled
- Approved overtime remains unpaid
- Cursor’s `data-cursor-ref` hydration overlay on the app shell is an inspector artifact, not an application regression
- Earlier product decisions remain open: sprint capacity parent+child counting, cookie-cache duration, overdue KPI destination, attendance percent, employees-on-leave KPI, HR project visibility, Team Lead leave reminders, seeded approved-leave side effects

## 9. Technical debt

- Review templates and courses use create forms rather than full edit and archive flows
- Learning paths can be created and listed; course membership is stored, and path enrollment is not a separate employee workflow
- Training sessions can be scheduled; session attendance capture is stored as session records rather than a full classroom roster UI
- Succession stores readiness and risk; it does not run a separate planning-forecast model

Phase 6 employee experience is complete in `docs/PHASE6_EXPERIENCE.md`. Phase 7 should start only after that closeout is accepted.
