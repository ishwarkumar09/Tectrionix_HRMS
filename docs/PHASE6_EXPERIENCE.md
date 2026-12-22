# Phase 6 — Employee experience

Date: 22 Dec 2026  
Status: complete for the Phase 6 scope defined in `docs/PHASE0_AUDIT.md` and `docs/IMPLEMENTATION_CHECKLIST.md`.  
Phase 7 is complete in `docs/PHASE7_AUTOMATION.md`.

This phase adds engagement, HR helpdesk, knowledge base, and company document management. It reuses existing employees, personal profiles, joining dates, `employee_documents`, private file storage, notifications, and global search. It does not create a second employee-document table. Project issues are not reused as HR tickets.

## 1. Features implemented and reused

Reused without replacing:

- Employee records, joining dates, and dates of birth from personal profiles
- Existing employee document store and `/api/documents/[id]`
- Existing RBAC roles, server-side permission checks, and audit logging
- Organization date formatting, grouped tables, and existing form patterns
- Notifications, global search, and private filesystem storage

Implemented in this phase:

- Pulse, satisfaction, engagement, eNPS, and feedback surveys with draft, open, and closed states
- Anonymous survey completions stored separately from responses so identities are not joined to answers
- Anonymous reports hide breakdowns and eNPS until at least 3 responses are collected
- Suggestions, including anonymous submissions that hide the author
- Recognition badges and peer recognition with notifications
- Announcements with draft, published, and archived states
- Polls with one vote per employee
- Celebrations from stored birthdays and work anniversaries; dates of birth stay limited to month and day
- HR helpdesk tickets with categories, SLA due dates, assignment, comments, internal notes, attachments, confidential grievances, resolution, and satisfaction rating
- Knowledge base articles and FAQs
- Company documents with categories, visibility, version history, expiry, and authenticated download
- Document templates with `{{placeholders}}`, PDF generation, approval, and local acknowledgement signature
- Experience reports from stored survey, recognition, ticket, and article counts
- Employee self-service for announcements, surveys, recognition, suggestions, polls, celebrations, tickets, knowledge, company documents, and personal/generated documents

Deferred by design:

- External e-signature provider
- Public document URLs
- Reusing project issues as HR tickets
- Bulk document generation UI
- Employee document checklist beyond the existing personal document store

## 2. Routes

New:

- `/experience/announcements`
- `/experience/surveys` and `/experience/surveys/[id]`
- `/experience/my-surveys`
- `/experience/recognition`
- `/experience/suggestions`
- `/experience/polls`
- `/experience/celebrations`
- `/experience/reports`
- `/helpdesk/my-tickets`
- `/helpdesk/tickets` and `/helpdesk/tickets/[id]`
- `/helpdesk/knowledge` and `/helpdesk/knowledge/[id]`
- `/documents/company` and `/documents/company/[id]`
- `/documents/templates`
- `/documents/generated` and `/documents/generated/[id]`
- `/documents/my-documents`
- `/api/company-documents/[id]`
- `/api/helpdesk-files/[id]`
- `/api/generated-documents/[id]`

Existing employee, attendance, leave, hiring, payroll, talent, project, issue, report, settings, and notification routes remain.

## 3. Database

Migration: `drizzle/0016_phase6_experience.sql`

New tables:

- `surveys`
- `survey_questions`
- `survey_completions`
- `survey_responses`
- `survey_answers`
- `suggestions`
- `recognition_badges`
- `recognitions`
- `announcements`
- `polls`
- `poll_options`
- `poll_votes`
- `helpdesk_categories`
- `helpdesk_sla_policies`
- `helpdesk_tickets`
- `helpdesk_comments`
- `helpdesk_attachments`
- `knowledge_articles`
- `company_document_categories`
- `company_documents`
- `company_document_versions`
- `document_templates`
- `generated_documents`
- `document_download_events`

The migration also inserts the new permission keys and maps them to roles. Seed data upserts default badges, helpdesk categories, SLA policies, and company document categories.

Schema now contains 134 tables. Existing employee, leave, attendance, hiring, payroll, talent, project, and issue tables were not replaced.

Anonymous survey responses store a null employee id. Completions store the employee so a person can submit only once. Anonymous suggestions store a null employee id. Ticket numbers use the `HD-0001` sequence. Generated PDFs are stored under private generated-document storage.

## 4. Services, actions, and storage

- `src/lib/experience-constants.ts` — kinds, statuses, eNPS, anonymous minimum, ticket numbers, template rendering, celebrations
- `src/lib/experience-access.ts` — ticket, company document, and generated document access
- `src/lib/validators/experience.ts` — Zod schemas for experience writes
- `src/lib/simple-pdf.ts` — PDF 1.4 generator
- `src/lib/esignature.ts` — local acknowledgement adapter; no external provider is configured
- `src/lib/document-storage.ts` — private roots for company documents, helpdesk files, and generated documents
- `src/db/queries/experience.ts` — list, detail, report, download, and search queries
- `src/actions/experience/engagement.ts`, `helpdesk.ts`, and `documents.ts`

Ticket owners can always open their own tickets, including confidential grievances. Other users need `helpdesk.confidential` for confidential tickets, or `helpdesk.manage` for ordinary tickets. Company documents with HR visibility stay hidden from employees. Employees see generated letters only after approval. Downloads go through authenticated private routes and write download events.

## 5. Permissions

New keys:

- `engagement.read_self`
- `engagement.respond`
- `engagement.manage`
- `recognition.read_self`
- `recognition.give`
- `recognition.manage`
- `announcements.read`
- `announcements.manage`
- `helpdesk.read_self`
- `helpdesk.create`
- `helpdesk.manage`
- `helpdesk.confidential`
- `knowledge.read`
- `knowledge.manage`
- `documents.company_read`
- `documents.company_manage`
- `documents.generate`

Role mapping in the catalog:

- Super Admin, Admin, HR: all new keys
- Manager, Team Lead, Employee: self, respond, give, and read keys, plus helpdesk create and company document read
- Viewer: `announcements.read`, `knowledge.read`, `documents.company_read`

Employees cannot administer surveys, open the HR ticket queue, generate documents, or read confidential tickets that they do not own. Managers cannot open the helpdesk queue. Authorization remains server-side. Navigation hiding is not treated as access control.

## 6. UI

Self-service:

- Employees read published announcements, complete open surveys, give recognition, submit suggestions, vote in polls, and view celebrations
- Employees raise HR tickets, comment on their own tickets, and read published knowledge articles
- Employees open organization company documents and their personal or approved generated letters
- Employees cannot open survey administration, the helpdesk queue, templates, or generated-document administration

HR and administrators:

- Create, open, and close surveys; review suggestions; publish announcements and polls
- Assign, comment, resolve, and escalate tickets; publish knowledge articles
- Upload company documents, create templates, generate letters, and approve them
- Open experience reports from stored records

Empty, loading, validation, and access-denied states follow the existing page patterns. Dates use the organization date format. The navigation group is Employee Experience. The UI stays black and white.

## 7. Tests and verification

Automated:

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test` — 22 files, 144 tests, passed
- `npm run build` — passed, including experience, helpdesk, and document routes

`src/tests/experience.test.ts` covers eNPS, anonymous minimum, template rendering, ticket numbers, PDF header, celebrations, role navigation, notification destinations, and local acknowledgement. Navigation tests confirm employee experience routes.

Browser workflows verified on localhost:

- HR: published announcement Year-end office hours; created anonymous eNPS survey December pulse, added the eNPS question, and opened it; created poll Preferred year-end celebration; published knowledge article How to raise an HR ticket; created template Experience letter and generated Priya experience letter with rendered employee fields; submitted and approved the letter; sent Helping hand recognition to Priya
- Employee: announcements visible without create actions; survey administration and helpdesk queue denied; submitted eNPS 9 and saw Already submitted; voted Team lunch and saw 1 vote; submitted anonymous suggestion Quiet rooms, which appeared as Anonymous; opened the knowledge article; created HD-0001 Payslip clarification and confidential HD-0002; opened My documents, downloaded the generated PDF, and recorded acknowledgement as Priya Shah; celebrations listed work anniversaries; command palette found HD-0001 and HD-0002; recognition notification opened the recognition feed
- HR: queue listed both tickets; assigned HD-0001, added an internal note and a public reply, and resolved it; opened confidential HD-0002; anonymous survey results showed 1 response, identities hidden, and no breakdown or eNPS; accepted the anonymous suggestion; experience reports showed 1 open survey, 1 recognition, 1 / 2 open tickets, 1 published article, and SLA policies; uploaded Employee handbook and downloaded it through the private route
- Manager: helpdesk queue denied; confidential HD-0002 returned Ticket not found; search for the confidential subject returned no records; organization handbook download succeeded

Anonymous survey storage was confirmed in the database: `survey_responses.employee_id` is null and `survey_completions.employee_id` is Priya.

Not claimed as browser-tested in this closeout:

- Ticket attachment upload
- Company document version replacement
- Overdue ticket escalation
- Ticket satisfaction rating after resolve
- Bulk document generation
- Mobile viewport pass
- Production deployment

## 8. Outstanding issues and limitations

- No external e-signature provider is configured; employees record a local acknowledgement
- Experience reports show stored counts; they do not yet export a file
- Company and generated documents use local private filesystem storage
- Anonymous survey eNPS and breakdowns stay hidden until 3 responses exist
- Forgot-password remains a stub
- Offer email remains disabled
- Approved overtime remains unpaid
- Cursor’s `data-cursor-ref` hydration overlay on the app shell is an inspector artifact, not an application regression
- Earlier product decisions remain open: sprint capacity parent+child counting, cookie-cache duration, overdue KPI destination, attendance percent, employees-on-leave KPI, HR project visibility, Team Lead leave reminders, seeded approved-leave side effects

## 9. Technical debt

- Surveys, announcements, polls, and knowledge articles use create and status actions rather than full edit flows
- Document templates can be created and used for generation; template edit and archive are not separate screens
- Company documents support upload and new versions; archive is stored as a flag without a dedicated archive action in the list UI
- Helpdesk SLA due dates are stored and shown; overdue escalation is an explicit HR action rather than a scheduled job

Phase 7 automation and analytics is complete in `docs/PHASE7_AUTOMATION.md`. Phase 8 enterprise readiness is complete in `docs/PHASE8_READINESS.md`.
