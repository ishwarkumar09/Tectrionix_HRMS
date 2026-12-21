# Company Work Management Platform
## Product Requirements, Architecture, Database Design & Cursor Implementation Plan

> **Purpose:** Build one internal company platform combining Jira-style project and sprint management with HRMS, attendance, check-in/check-out, leave management, time tracking, notifications, and reporting.
>
> **Primary instruction for Cursor:** Treat this document as the source of truth. Inspect the existing repository before changing anything. Implement only one phase at a time, verify it, summarize the work, and wait for approval before starting the next phase. Do not skip phases or build unrelated features.

---

# 1. Product Overview

## 1.1 Product vision

Build a modern internal company work management platform that gives employees, team leads, HR, and administrators one place to manage:

1. Employees, departments, designations, and organizational structure.
2. Attendance, check-in/check-out, breaks, and working hours.
3. Leave requests, approvals, balances, and holidays.
4. Projects, issues, bugs, stories, tasks, epics, and subtasks.
5. Backlogs, sprint planning, sprint execution, and sprint reporting.
6. Task time tracking, estimates, and actual effort.
7. Notifications, approvals, audit history, and analytics.

The product should combine the useful workflows of Jira/Linear and an HRMS without becoming a cluttered enterprise application.

## 1.2 Product principles

- Simple, fast, clean, responsive UI inspired by Linear and modern HRMS products.
- One account and one login for the whole platform.
- Role-based and permission-based access; never rely only on hiding UI elements.
- Employees should see their own attendance, leave, assigned work, and profile.
- Managers should see their teams and approve permitted requests.
- HR should manage employee and attendance/leave operations.
- Admins should configure the organization, users, roles, projects, and platform settings.
- Preserve a clear audit trail for sensitive changes and approvals.
- Use transactions for operations that modify related records.
- Avoid unnecessary enterprise fields and features until a real requirement exists.
- All dates and times must be stored consistently and displayed in the organization's configured timezone.
- Build for one organization initially, but avoid schema choices that make future multi-company support unnecessarily difficult.

## 1.3 Key distinction: attendance vs task time

Attendance time and task time are separate concepts.

- **Attendance** records when an employee starts and ends their workday, including breaks.
- **Task time** records how long an employee spends working on a particular issue/task.
- Task time must never be inferred from attendance duration.
- An employee may be checked in without running a task timer.
- An employee may switch between tasks while their attendance session remains open.
- Task timers must not create overlapping active timers for the same employee.
- The system must not silently change attendance when a task timer starts or stops.

---

# 2. Users, Roles & Access Control

Implement role-based access control (RBAC) with permission checks on the server for every protected action.

## 2.1 Initial system roles

| Role | Main responsibility |
|---|---|
| `SUPER_ADMIN` | Full platform configuration and access |
| `ADMIN` | Organization-wide administration, users, settings |
| `HR` | Employee records, attendance administration, leave policies and approvals |
| `MANAGER` | Manage assigned team, approve team requests, view team reports |
| `TEAM_LEAD` | Manage assigned projects/sprints and team work |
| `EMPLOYEE` | Own profile, attendance, leave, assigned projects/issues |
| `VIEWER` | Read-only access explicitly granted to selected areas |

A user may have more than one responsibility. Prefer role assignments and scoped permissions rather than hardcoding assumptions that every employee has exactly one role.

## 2.2 Permission requirements

Create a central permission system. Example permission keys:

- `users.read`, `users.create`, `users.update`, `users.deactivate`
- `employees.read_all`, `employees.read_team`, `employees.read_self`, `employees.manage`
- `attendance.read_all`, `attendance.read_team`, `attendance.read_self`, `attendance.manage`, `attendance.correct`
- `leave.read_all`, `leave.read_team`, `leave.read_self`, `leave.apply`, `leave.approve`, `leave.manage_policy`
- `projects.create`, `projects.read`, `projects.update`, `projects.delete`
- `issues.create`, `issues.read`, `issues.update`, `issues.delete`, `issues.assign`
- `sprints.manage`, `reports.read`, `settings.manage`, `audit.read`

Requirements:
1. Check permissions inside server actions, route handlers, and server-side queries.
2. UI should hide or disable actions the user cannot perform, but this is not the security boundary.
3. Enforce team/project scope. A manager should not automatically gain access to every employee or project.
4. Log permission-sensitive administrative changes.
5. Seed initial roles and permissions.

## 2.3 Account lifecycle

- Admin/HR can create an employee profile and invite or provision a login.
- Support active, inactive, suspended, and terminated account states.
- Deactivation should prevent login while retaining historical attendance, leave, and work records.
- Do not hard-delete employees who have historical records.
- Password reset and session revocation must be supported by the chosen authentication solution.

---

# 3. Technology Stack & Engineering Standards

## 3.1 Preferred stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15+ App Router |
| Language | TypeScript strict mode |
| Database | PostgreSQL |
| ORM | Drizzle ORM + drizzle-kit |
| Database driver | `postgres` |
| Authentication | Better Auth (or retain an existing secure auth solution if already implemented) |
| UI | Tailwind CSS + shadcn/ui |
| Icons | lucide-react |
| Drag and drop | `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` |
| Forms | react-hook-form + Zod |
| Notifications/toasts | sonner |
| Charts | Recharts |
| Date utilities | date-fns (and timezone support where needed) |
| Testing | Vitest/Jest plus Playwright where appropriate |

Do not replace a working existing stack without first explaining why the replacement is necessary and receiving approval.

## 3.2 Coding conventions

1. Use Server Components by default.
2. Use `"use client"` only for interactive UI.
3. Validate every mutation input with Zod.
4. Use typed server action results, for example:
   ` { success: boolean; data?: T; error?: string } `
5. Keep database reads in reusable query modules and writes in server actions/services.
6. Put authorization checks close to the data operation.
7. Use database transactions for multi-record changes.
8. Use database constraints and indexes to enforce invariants where possible.
9. Do not trust client-supplied user IDs for self-service actions; derive the current user from the authenticated session.
10. Use pagination for potentially large lists.
11. Provide loading, empty, error, and success states.
12. Avoid N+1 query patterns.
13. Use optimistic UI only where rollback/error handling is implemented.
14. Keep secrets in environment variables; never commit credentials.
15. Add migrations for schema changes. Do not use destructive schema pushes against production.
16. Add automated tests for authorization, attendance calculations, leave balances, sprint transitions, and timer rules.

## 3.3 Suggested project structure

Adapt this structure to the existing repository rather than blindly replacing it.

```text
src/
  app/
    (auth)/
      login/
      forgot-password/
    (dashboard)/
      layout.tsx
      page.tsx
      my-work/
      people/
        employees/
        departments/
        designations/
        org-chart/
      attendance/
        my-attendance/
        team/
        reports/
        corrections/
      leave/
        my-requests/
        team-requests/
        calendar/
        policies/
        balances/
      projects/
        [projectKey]/
          board/
          backlog/
          standup/
          sprints/
          settings/
      time-tracking/
      reports/
      notifications/
      settings/
    api/
      auth/
  actions/
    auth/
    users/
    employees/
    attendance/
    leave/
    projects/
    issues/
    sprints/
    time-tracking/
    notifications/
  components/
    ui/
    layout/
    dashboard/
    employees/
    attendance/
    leave/
    projects/
    board/
    backlog/
    issues/
    time-tracking/
    reports/
  db/
    index.ts
    schema/
    seed.ts
    queries/
  lib/
    auth.ts
    permissions.ts
    validators/
    dates.ts
    attendance-calculations.ts
    rank.ts
    notifications.ts
  services/
    attendance/
    leave/
    projects/
    time-tracking/
  types/
  tests/
```

---

# 4. Application Navigation & Main Screens

## 4.1 Main navigation

Suggested sidebar:

- Overview
- My Work
- Projects
  - Project list / project switcher
  - Board
  - Backlog
  - Sprints
  - Standup
- People
  - Employees
  - Departments
  - Designations
  - Organization chart
- Attendance
  - My Attendance
  - Team Attendance
  - Attendance Reports
  - Correction Requests
- Leave
  - My Leave
  - Team Approvals
  - Leave Calendar
  - Leave Policies
- Time Tracking
- Reports
- Notifications
- Settings

Show navigation items based on permissions. Keep employee self-service navigation simple.

## 4.2 Overview dashboard

Create a role-aware dashboard.

Employee view:
- Today's attendance status and check-in/check-out action.
- Today's worked duration and break duration.
- Leave balance summary.
- Upcoming holidays and approved leave.
- Assigned issues and due dates.
- Active task timer, if any.
- Recent notifications.

Manager/team lead view:
- Team attendance summary.
- Pending team leave/correction approvals.
- Sprint progress and blocked issues.
- Team workload and overdue work.
- Quick links to team and project views.

HR/admin view:
- Headcount and employee status summary.
- Today's present/absent/late/on-leave counts.
- Pending leave and attendance correction requests.
- Attendance exceptions.
- Department summaries.
- Administrative quick actions.

Dashboard metrics must use real database data; do not hardcode demo values in production UI.

---

# 5. Database Design

Use UUID primary keys unless the existing project has a consistent alternative. Use timestamps with timezone (`timestamptz`) for actual instants. Store organization timezone in settings and apply it when calculating local work dates and displaying times.

The schema below is a logical target. Inspect existing tables and avoid duplicate concepts. Add appropriate foreign keys, unique constraints, check constraints, and indexes.

## 5.1 Identity & organization

### `users`
- `id` UUID PK
- `name` text not null
- `email` text unique not null
- `passwordHash` nullable if auth provider manages credentials
- `avatarUrl` nullable
- `status` enum: `ACTIVE`, `INACTIVE`, `SUSPENDED`
- `createdAt`, `updatedAt`

Authentication-specific tables may be managed by Better Auth. Do not duplicate its session/account tables unnecessarily.

### `employees`
- `id` UUID PK
- `userId` UUID FK users, unique
- `employeeCode` text unique not null
- `firstName`, `lastName` text
- `workEmail` text
- `phone` text nullable
- `departmentId` FK departments nullable
- `designationId` FK designations nullable
- `managerId` FK employees nullable
- `joiningDate` date
- `employmentType` enum: `FULL_TIME`, `PART_TIME`, `CONTRACT`, `INTERN`
- `employmentStatus` enum: `ACTIVE`, `ON_LEAVE`, `INACTIVE`, `TERMINATED`
- `workLocation` enum or text: `OFFICE`, `REMOTE`, `HYBRID`, `OTHER`
- `avatarUrl` nullable
- `createdAt`, `updatedAt`

Keep highly sensitive personal data out of the initial scope unless explicitly required. If later added, restrict access and define retention rules.

### `departments`
- `id` UUID PK
- `name` unique not null
- `description` nullable
- `headEmployeeId` FK employees nullable
- `createdAt`, `updatedAt`

### `designations`
- `id` UUID PK
- `name` not null
- `departmentId` FK departments nullable
- `description` nullable
- Unique constraint appropriate to organization policy.

### `employeeDocuments` (optional Phase 3)
- `id` UUID PK
- `employeeId` FK employees
- `documentType` text/enum
- `fileName`, `fileUrl`
- `uploadedBy` FK users
- `createdAt`
- Restrict file access; use private object storage and signed URLs, not public file URLs.

### `roleDefinitions`, `permissions`, `rolePermissions`, `userRoles`
Use these tables if the chosen auth/authorization system does not already provide a suitable RBAC model. Include scoped role assignment where needed (organization, department, team, or project).

## 5.2 Attendance

### `attendancePolicies`
- `id` UUID PK
- `name` text
- `timezone` text (IANA timezone, e.g. `Asia/Kolkata`)
- `workStartTime` time
- `workEndTime` time
- `gracePeriodMinutes` integer default 0
- `requiredWorkMinutes` integer
- `breakPolicy` jsonb or normalized rules
- `allowRemoteAttendance` boolean
- `isDefault` boolean
- `createdAt`, `updatedAt`

### `employeeAttendancePolicies`
- `id` UUID PK
- `employeeId` FK employees
- `policyId` FK attendancePolicies
- `effectiveFrom` date
- `effectiveTo` date nullable

### `attendanceRecords`
One record per employee per local work date, subject to policy for overnight shifts.
- `id` UUID PK
- `employeeId` FK employees
- `workDate` date
- `policyId` FK attendancePolicies
- `status` enum: `PRESENT`, `ABSENT`, `LATE`, `HALF_DAY`, `ON_LEAVE`, `HOLIDAY`, `WEEK_OFF`, `PENDING`
- `firstCheckInAt` timestamptz nullable
- `lastCheckOutAt` timestamptz nullable
- `totalWorkedMinutes` integer default 0
- `totalBreakMinutes` integer default 0
- `lateByMinutes` integer default 0
- `earlyLeaveByMinutes` integer default 0
- `source` enum: `WEB`, `ADMIN`, `IMPORT`, `MOBILE` (future)
- `notes` nullable
- `createdAt`, `updatedAt`
- Unique constraint `(employeeId, workDate)` for the initial one-shift-per-day model.

### `attendanceSessions`
A session represents a check-in to check-out period.
- `id` UUID PK
- `attendanceRecordId` FK attendanceRecords
- `employeeId` FK employees
- `checkInAt` timestamptz not null
- `checkOutAt` timestamptz nullable
- `checkInSource`, `checkOutSource` text/enum
- `checkInLocation` jsonb nullable (only if location capture is approved)
- `checkOutLocation` jsonb nullable
- `createdAt`, `updatedAt`

Enforce at most one open attendance session per employee using a partial unique index or equivalent transaction-safe logic.

### `attendanceBreaks`
- `id` UUID PK
- `attendanceSessionId` FK attendanceSessions
- `breakType` enum: `LUNCH`, `SHORT`, `OTHER`
- `startAt` timestamptz not null
- `endAt` timestamptz nullable
- `createdAt`, `updatedAt`

Enforce at most one open break per attendance session. A check-out should either close an open break safely or be rejected according to the selected policy.

### `attendanceCorrectionRequests`
- `id` UUID PK
- `employeeId` FK employees
- `attendanceRecordId` FK attendanceRecords nullable
- `requestedCheckInAt`, `requestedCheckOutAt` timestamptz nullable
- `reason` text not null
- `status` enum: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`
- `reviewerId` FK users nullable
- `reviewedAt` timestamptz nullable
- `reviewComment` text nullable
- `createdAt`, `updatedAt`

Approved corrections must update attendance through a transaction and create an audit entry. Preserve original values in audit history.

## 5.3 Leave management

### `leaveTypes`
- `id` UUID PK
- `name` text
- `code` text unique
- `description` nullable
- `isPaid` boolean
- `isActive` boolean
- `requiresApproval` boolean
- `createdAt`, `updatedAt`

### `leavePolicies`
- `id` UUID PK
- `name` text
- `leaveTypeId` FK leaveTypes
- `annualAllowance` numeric
- `carryForwardLimit` numeric default 0
- `allowNegativeBalance` boolean default false
- `accrualType` enum: `ANNUAL`, `MONTHLY`, `NONE`
- `effectiveFrom`, `effectiveTo` dates
- `createdAt`, `updatedAt`

### `employeeLeaveBalances`
- `id` UUID PK
- `employeeId` FK employees
- `leavePolicyId` FK leavePolicies
- `periodYear` integer
- `openingBalance`, `accrued`, `used`, `adjusted`, `available` numeric
- Unique constraint `(employeeId, leavePolicyId, periodYear)`

### `leaveRequests`
- `id` UUID PK
- `employeeId` FK employees
- `leaveTypeId` FK leaveTypes
- `startDate`, `endDate` date
- `duration` numeric (supports half-day if policy permits)
- `isHalfDay` boolean default false
- `halfDayPeriod` enum nullable: `FIRST_HALF`, `SECOND_HALF`
- `reason` text
- `status` enum: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`
- `reviewerId` FK users nullable
- `reviewedAt` timestamptz nullable
- `reviewComment` text nullable
- `createdAt`, `updatedAt`

### `holidays`
- `id` UUID PK
- `name` text
- `holidayDate` date
- `scope` enum/text: `ORGANIZATION`, `DEPARTMENT`, `LOCATION`
- `departmentId` FK departments nullable
- `isOptional` boolean default false
- `createdAt`, `updatedAt`

### `leaveBalanceTransactions`
- `id` UUID PK
- `employeeId` FK employees
- `leaveRequestId` FK leaveRequests nullable
- `leavePolicyId` FK leavePolicies
- `transactionType` enum: `ACCRUAL`, `USAGE`, `ADJUSTMENT`, `REVERSAL`, `CARRY_FORWARD`
- `amount` numeric
- `description` text nullable
- `createdBy` FK users
- `createdAt`

Leave balances should be derived from an auditable transaction ledger or updated transactionally with a ledger record. Do not decrement balances twice when an approval action is retried.

## 5.4 Projects, issues & sprints

Retain and extend the core Jira-style schema.

### `projects`
- `id` UUID PK
- `name` text not null
- `key` text unique not null, uppercase 2–6 characters
- `description` text nullable
- `issueCounter` integer not null default 0
- `leadId` FK users nullable
- `createdAt`, `updatedAt`

### `projectMembers`
- `projectId` FK projects
- `userId` FK users
- `role` enum: `LEAD`, `MEMBER`, `VIEWER`
- Composite PK `(projectId, userId)`

### `workflowStatuses`
- `id` UUID PK
- `projectId` FK projects
- `name` text not null
- `category` enum: `TODO`, `IN_PROGRESS`, `DONE`
- `orderIndex` integer
- `color` text nullable

### `sprints`
- `id` UUID PK
- `projectId` FK projects
- `name` text not null
- `goal` text nullable
- `startDate`, `endDate` timestamptz/date as a consistent chosen convention
- `capacityPoints` integer default 40
- `status` enum: `PLANNED`, `ACTIVE`, `COMPLETED`
- `createdAt`, `updatedAt`

Enforce at most one active sprint per project unless multi-active sprint behavior is deliberately approved.

### `issues`
- `id` UUID PK
- `projectId` FK projects
- `issueKey` text unique not null (e.g. `CORE-1`)
- `title` text not null
- `description` text nullable (Markdown)
- `type` enum: `EPIC`, `STORY`, `TASK`, `BUG`
- `priority` enum: `LOW`, `MEDIUM`, `HIGH`, `URGENT`
- `statusId` FK workflowStatuses
- `sprintId` FK sprints nullable
- `parentId` FK issues nullable
- `assigneeId` FK users nullable
- `reporterId` FK users
- `storyPoints` integer nullable
- `estimateMinutes` integer nullable
- `isBlocked` boolean default false
- `blockerReason` text nullable
- `rankOrder` text not null
- `dueDate` timestamptz/date nullable
- `createdAt`, `updatedAt`

### `issueComments`
- `id` UUID PK
- `issueId` FK issues
- `authorId` FK users
- `body` text not null
- `createdAt`

### `activityLogs`
- `id` UUID PK
- `issueId` FK issues nullable
- `actorId` FK users nullable
- `entityType` text
- `entityId` UUID
- `action` text
- `meta` jsonb
- `createdAt`

Use a general activity log for important HR, attendance, leave, project, and issue events. Restrict who can read sensitive HR activity.

## 5.5 Task time tracking

### `timeEntries`
- `id` UUID PK
- `employeeId` FK employees
- `issueId` FK issues
- `startedAt` timestamptz not null
- `endedAt` timestamptz nullable
- `durationMinutes` integer nullable (finalized on stop)
- `description` text nullable
- `source` enum: `TIMER`, `MANUAL`
- `status` enum: `RUNNING`, `COMPLETED`, `VOIDED`
- `createdAt`, `updatedAt`

Rules:
- At most one running timer per employee.
- A running timer must have `endedAt = null`.
- Stopping a timer calculates duration on the server.
- Prevent negative or zero-duration entries unless explicitly permitted.
- Manual entries require permission and validation.
- Employees can edit/delete only within an approved policy window; managers/admins may have broader permission.
- Time entries are separate from attendance records.
- If an employee checks out while a task timer is still running, show a warning and apply the configured rule (default: block check-out until timer is stopped, unless an admin policy explicitly allows automatic stop).

## 5.6 Notifications & audit

### `notifications`
- `id` UUID PK
- `userId` FK users
- `type` text/enum
- `title` text
- `message` text
- `entityType`, `entityId` nullable
- `readAt` timestamptz nullable
- `createdAt`

### `auditLogs`
- `id` UUID PK
- `actorId` FK users nullable
- `action` text
- `entityType` text
- `entityId` UUID nullable
- `beforeData`, `afterData` jsonb nullable (exclude secrets)
- `ipAddress` text nullable (only if policy permits)
- `createdAt`

Do not store passwords, session tokens, secrets, or unnecessary sensitive personal information in logs.

## 5.7 Organization settings

### `organizationSettings`
- `id` UUID PK
- `organizationName` text
- `timezone` text default `Asia/Kolkata` (configurable)
- `dateFormat` text
- `weekStartsOn` integer
- `defaultAttendancePolicyId` FK attendancePolicies nullable
- `createdAt`, `updatedAt`

## 5.8 Database indexes and invariants

Add indexes for common filters and joins:
- Employees by department, manager, status, employee code.
- Attendance by employee/work date, work date/status, open sessions.
- Leave requests by employee/status/date range and reviewer/status.
- Issues by project/status/sprint/assignee/priority.
- Sprints by project/status/date.
- Time entries by employee/issue/start date/status.
- Notifications by user/read state/created date.
- Audit logs by entity and creation date.

Use database constraints/transactions to prevent:
- Duplicate employee code or email.
- More than one open attendance session per employee.
- More than one open break per attendance session.
- More than one running task timer per employee.
- Invalid date ranges.
- Negative minutes or invalid balances.
- Duplicate leave approval effects.
- Multiple active sprints per project, if that is the selected rule.

---

# 6. Module A — HRMS / Employee Management

## 6.1 Employee directory

Features:
- Search by name, employee code, email.
- Filter by department, designation, manager, employment status, and work location.
- Paginated employee list.
- Employee profile with overview, employment details, manager, department, attendance summary, leave summary, and assigned work.
- Create and edit employee.
- Activate/deactivate employee.
- Employee code generation with uniqueness checks.
- Import/export CSV only after validation and permission checks.

## 6.2 Employee profile

Tabs:
1. Overview
2. Employment
3. Attendance
4. Leave
5. Projects & Issues
6. Time Entries
7. Documents (later phase)
8. Activity (restricted)

Employees can edit only allowed personal/profile fields. HR/admin controls employment fields.

## 6.3 Department and designation management

- Create, edit, deactivate departments.
- Assign department head.
- Create and edit designations.
- Assign employees to departments/designations.
- Prevent deleting records referenced by employees; use deactivation or reassignment.

## 6.4 Organization chart

- Display manager-to-employee hierarchy.
- Search employees.
- Prevent manager cycles.
- Show only information the viewer is allowed to access.

---

# 7. Module B — Attendance & Check-in/Check-out

## 7.1 Employee attendance experience

The employee dashboard should show:
- Current attendance state: `NOT_CHECKED_IN`, `WORKING`, `ON_BREAK`, `CHECKED_OUT`.
- Check-in button when not checked in.
- Start break / end break controls when checked in.
- Check-out button when checked in and not blocked by policy.
- Check-in time, current duration, break duration, and expected end time where available.
- Today's attendance record and recent attendance history.

## 7.2 Check-in rules

1. Derive employee identity from the authenticated session.
2. Resolve current local work date using the assigned attendance policy timezone.
3. Reject a second check-in if an open session already exists.
4. Create or reuse the employee's attendance record for that work date.
5. Create an attendance session with server-generated timestamp.
6. Record source (`WEB` initially).
7. Calculate lateness against policy start time and grace period.
8. Run the operation in a transaction.
9. Return a clear success/error result.
10. Log the event and notify only where useful.

## 7.3 Break rules

- Employee can start a break only during an open attendance session.
- Employee cannot start a second break while one is open.
- Employee must end a break before starting another.
- Break duration is calculated on the server.
- Policy may define paid/unpaid break types and maximum duration.
- Show break history for the day.
- Do not count unpaid breaks as worked time.

## 7.4 Check-out rules

1. Require an open attendance session.
2. Reject check-out if no check-in exists.
3. If a break is open, follow policy: default is to require ending the break first.
4. Check for a running task timer; default is to block check-out and ask the employee to stop it.
5. Set check-out time using server time.
6. Calculate session work duration excluding unpaid breaks.
7. Update attendance record totals transactionally.
8. Calculate early departure if policy supports it.
9. Prevent duplicate check-out.
10. Create audit/activity event.

## 7.5 Attendance calculations

Define and test a single calculation service. Do not calculate totals independently in multiple UI components.

Basic formula:

`Net Worked Minutes = Sum(Attendance Session Minutes) - Sum(Unpaid Break Minutes)`

For the initial one-session-per-day model:
`Session Minutes = CheckOutAt - CheckInAt`

Policy-specific rules determine:
- Grace period.
- Late arrival.
- Required daily minutes.
- Half-day threshold.
- Early departure.
- Paid vs unpaid breaks.
- Overnight shift behavior (future extension).

Do not mark someone absent just because they have not checked in early in the day. Absence should be finalized after the configured workday/attendance cutoff or by an authorized HR process.

## 7.6 Attendance history and calendar

- Daily and monthly calendar.
- Status labels: Present, Late, Half Day, Absent, On Leave, Holiday, Week Off, Pending.
- Detail drawer showing sessions and breaks.
- Filter by employee, department, date range, status.
- Export CSV for authorized users.
- Employees see their own records; managers see permitted team records; HR/admin see organization records.

## 7.7 Attendance correction workflow

- Employee submits correction request with requested times and reason.
- Manager/HR reviews.
- Approve or reject with comment.
- Approval updates attendance in a transaction.
- Preserve original values and reviewer details in audit log.
- Prevent employee from approving their own request unless an explicit admin override is configured.

## 7.8 Attendance policy administration

- Configure work start/end time.
- Configure timezone.
- Grace period.
- Required daily work minutes.
- Break rules.
- Late and half-day thresholds.
- Weekly off days and holidays.
- Assign policies to employees or departments with effective dates.
- Validate overlapping effective-date assignments.

## 7.9 Location and IP controls (optional)

Do not implement location tracking by default. If the organization explicitly approves it:
- Explain the purpose to employees.
- Collect only the minimum required data.
- Define retention and access rules.
- Do not use browser geolocation as proof of identity.
- IP allowlists can be configured as an additional control, not as the sole attendance mechanism.

---

# 8. Module C — Leave Management

## 8.1 Leave types and policies

Initial examples:
- Casual Leave
- Sick Leave
- Paid Leave
- Unpaid Leave

These are configurable examples, not hardcoded business rules.

Policy settings:
- Annual allowance.
- Monthly or annual accrual.
- Carry-forward limit.
- Paid/unpaid.
- Half-day support.
- Negative balance allowed or disallowed.
- Effective date range.
- Approval requirement.

## 8.2 Employee leave application

- Choose leave type and date range.
- Support half-day if allowed by policy.
- Show available balance before submission.
- Require reason where configured.
- Detect overlapping leave requests.
- Detect holidays/weekends according to policy.
- Show estimated leave duration before submit.
- Submit request for approval.
- Allow cancellation while pending; approved leave cancellation follows policy.

## 8.3 Approval workflow

- Manager/reviewer sees pending requests for authorized employees.
- Approve/reject with optional or required comment.
- Notify employee of outcome.
- On approval, create a leave balance transaction and update balance atomically.
- Do not deduct balance for pending/rejected requests.
- Handle retries idempotently.
- Support escalation or HR override in a later phase.

## 8.4 Leave calendar and reports

- Team leave calendar.
- Organization holiday calendar.
- Filter by department and leave type.
- Leave history and balance statement.
- HR export.
- Avoid exposing private leave reasons to users who do not need them.

---

# 9. Module D — Project, Issue & Sprint Management

## 9.1 Projects

- Create, edit, archive projects.
- Project key: uppercase, 2–6 characters, unique.
- Project lead.
- Project members and roles.
- Project description.
- Configurable workflow statuses.
- Project overview with active sprint and issue summary.

## 9.2 Issue types and hierarchy

Types:
- Epic
- Story
- Task
- Bug

Issue fields:
- Key, title, Markdown description.
- Type, priority, workflow status.
- Project, sprint, parent issue.
- Assignee, reporter.
- Story points.
- Estimate minutes/hours.
- Due date.
- Blocked flag and blocker reason.
- Rank order.
- Created/updated timestamps.

Support subtasks and parent-child relationships. Validate parent issue belongs to the same project and prevent circular hierarchies.

## 9.3 Issue operations

- Create, view, edit, delete/archive as policy permits.
- Atomically increment project issue counter to generate keys such as `CORE-12`.
- Issue detail drawer.
- Inline field editing.
- Assign/reassign.
- Comments.
- Activity timeline.
- Blocker toggle.
- Subtask list.
- Search by key/title.
- Filters by assignee, priority, type, status, sprint, blocked, due date.

## 9.4 Backlog and sprint planning

Backlog page sections:
1. Active Sprint
2. Planned Sprints
3. Backlog

Features:
- Create sprint with name, goal, dates, and capacity.
- Drag issues from backlog into planned/active sprint.
- Drag issues between sprints and backlog.
- Capacity bar based on story points.
- Warn when capacity is exceeded; do not silently prevent planning unless policy says so.
- Start sprint.
- Complete sprint.
- On completion, show completed and unfinished issues.
- Move unfinished issues to next planned sprint or backlog in one transaction.
- Preserve sprint history and committed/completed points.

## 9.5 Active sprint board

- Columns generated from project workflow statuses.
- Drag-and-drop across columns and within columns.
- Use fractional indexing (Lexorank or equivalent), not array-index ordering.
- Optimistic UI with rollback on failure.
- Board filters: search, assignee, priority, type, blocked.
- Cards show issue key, title, type, priority, story points, assignee, blocked state.

## 9.6 Standup

- Group active sprint issues by assignee.
- Highlight To Do, In Progress, In Review, Blocked, and Done.
- Show recently updated issues.
- Show overdue issues.
- Support quick filtering by team member.

## 9.7 Sprint reports

- Committed vs completed story points.
- Completed vs unfinished issue count.
- Sprint duration and goal.
- Carry-over issues.
- Velocity history.
- Burndown chart only when enough dated status/change data exists; do not fabricate historical points.

## 9.8 Project permissions

- Only project members or authorized users can access private projects.
- Team leads/project leads can manage sprint and workflow settings within their project scope.
- Employees can update issues assigned to them according to project permissions.
- Admin override should be auditable.

---

# 10. Module E — Task Time Tracking

## 10.1 Timer experience

- Start timer from issue detail and My Work.
- Show currently running timer globally in the app shell.
- Stop timer.
- Switch task: stop current timer and start the next as one safe operation.
- Add description to time entry.
- Display elapsed time using client refresh, but calculate final duration on the server.
- Prevent multiple running timers for one employee.

## 10.2 Manual time entries

- Add time to an issue manually.
- Capture date, duration, description.
- Validate duration and date range.
- Apply configurable edit window.
- Require manager/admin permission for adjustments outside the window.
- Maintain audit history.

## 10.3 Time reports

- Time by employee.
- Time by project.
- Time by issue.
- Time by date range.
- Estimated vs actual time.
- Export CSV for authorized users.

Do not describe time entries as proof of continuous employee activity. They are work-time records entered by timer or manually.

---

# 11. Module F — Notifications & Collaboration

Notifications for:
- Issue assigned/reassigned.
- Issue mentioned/commented.
- Issue status changed where relevant.
- Sprint started/completed.
- Leave submitted/approved/rejected/cancelled.
- Attendance correction submitted/approved/rejected.
- Attendance exceptions for authorized managers/HR.
- Task due date reminders.
- Approval reminders.

Requirements:
- In-app notification list.
- Read/unread state.
- Mark one or all as read.
- Link notification to relevant entity.
- Avoid sending duplicate notifications on retried actions.
- Email/push delivery can be added later; in-app notifications first.

---

# 12. Module G — Reports & Analytics

Role-scoped reports:
- Employee headcount by department/status.
- Daily attendance summary.
- Monthly attendance summary.
- Late arrival and early departure report.
- Leave usage and balance.
- Team workload.
- Sprint velocity.
- Project issue status.
- Blocked/overdue issues.
- Task time by employee/project/issue.
- Estimated vs actual effort.

Requirements:
- Date range and department/project filters.
- Pagination for detailed records.
- Export CSV where permission allows.
- Define every metric in code/documentation.
- Use consistent timezone and date boundaries.
- Never expose private HR information through project reports.

---

# 13. UI/UX Requirements

- Responsive desktop and tablet layouts; mobile-friendly employee self-service.
- Clean sidebar and topbar.
- Global search / command palette (`Ctrl+K` / `Cmd+K`).
- Keyboard shortcuts for common project actions.
- Accessible labels and keyboard navigation.
- Confirmation dialogs for destructive or irreversible operations.
- Consistent badges for status and priority.
- Skeleton loading states.
- Useful empty states with clear actions.
- Error messages that explain how to recover.
- Date/time formatting based on organization timezone.
- Avoid displaying raw database enums to end users.
- Use reusable components and consistent design tokens.

---

# 14. Security, Privacy & Reliability

1. Enforce authentication and authorization on the server.
2. Validate all input with Zod.
3. Protect against IDOR by verifying entity access on every request.
4. Use secure password/session practices through the auth library.
5. Rate-limit login and sensitive endpoints where appropriate.
6. Use CSRF protections as required by the chosen auth/framework setup.
7. Keep secrets out of source control and logs.
8. Use private storage for employee documents.
9. Restrict HR data to authorized roles.
10. Keep audit logs for employee status, attendance corrections, leave decisions, role changes, and administrative changes.
11. Use transactions and idempotency for approvals and financial-like balance changes.
12. Define backup and restore procedures before production.
13. Add error monitoring/logging without exposing sensitive data.
14. Provide data export and retention policy hooks.
15. Do not add biometric, face recognition, continuous GPS, or invasive employee monitoring features unless separately approved and legally reviewed.

---

# 15. Testing & Acceptance Criteria

## 15.1 General

- TypeScript strict compilation succeeds.
- Lint succeeds.
- Migrations run on a clean database.
- Seed script is repeatable or safely guarded.
- Protected pages/actions reject unauthorized users.
- Forms show validation errors.
- Loading, empty, and error states are present.
- No critical console errors in primary flows.

## 15.2 Attendance acceptance tests

- Employee can check in once.
- Duplicate check-in is rejected.
- Employee can start and end a break.
- Duplicate/open overlapping breaks are rejected.
- Employee can check out once.
- Check-out without check-in is rejected.
- Net work time excludes unpaid breaks.
- Timezone and work-date boundary are correct.
- Open task timer follows configured check-out rule.
- Correction approval updates record and audit history.
- Employee cannot view another employee's private attendance data without permission.

## 15.3 Leave acceptance tests

- Employee can submit a valid request.
- Overlapping requests are detected.
- Pending request does not reduce balance.
- Approval deducts balance exactly once.
- Rejection does not deduct balance.
- Cancellation/reversal follows policy.
- Half-day calculation is correct.
- Unauthorized users cannot approve requests.
- Employees cannot approve their own requests by default.

## 15.4 Project/sprint acceptance tests

- Issue keys are unique under concurrent creation.
- Project membership is enforced.
- Issue parent cannot create a cycle.
- Drag-and-drop persists order.
- Failed optimistic mutation rolls back.
- Only permitted users can start/complete sprints.
- Completing a sprint handles unfinished issues transactionally.
- Velocity uses actual completed sprint data.

## 15.5 Time tracking acceptance tests

- One running timer per employee.
- Timer duration is server-calculated.
- Switching tasks does not leave two running timers.
- Manual entries are validated and audited.
- Task time does not modify attendance time.

---

# 16. Phased Implementation Plan for Cursor

**Important:** Complete the phases in order. At the end of every phase:
1. Run TypeScript checks.
2. Run lint and relevant tests.
3. Fix all errors introduced by the phase.
4. Summarize files changed, database changes, and features completed.
5. List known limitations.
6. Stop and ask the user for approval before starting the next phase.

Do not implement all phases in one pass.

## Phase 0 — Repository Audit & Technical Plan

Tasks:
- Inspect repository structure, package manager, framework version, and existing code.
- Inspect current authentication, database, schema, migrations, UI components, and environment variable names.
- Identify existing features that can be reused.
- Identify conflicts between current implementation and this specification.
- Propose final folder structure and incremental migration plan.
- Do not delete or rewrite existing code.
- Do not implement product features in this phase.

Deliverables:
- Repository audit summary.
- Dependency additions/removals proposal.
- Schema gap analysis.
- Phase-by-phase implementation plan tailored to the actual repository.

Acceptance:
- Existing app still runs.
- No unrelated changes.
- User approves the plan.

## Phase 1 — Foundation, Database & Authentication

Tasks:
1. Configure environment validation.
2. Configure PostgreSQL connection and Drizzle.
3. Establish schema/migration conventions.
4. Implement or integrate authentication.
5. Implement session helper `getCurrentUser()`.
6. Add protected dashboard layout.
7. Create initial roles and permission definitions.
8. Add centralized server-side authorization helpers.
9. Add seed script for initial admin and organization settings.
10. Add error/result conventions and base test setup.

Acceptance:
- Login/logout works.
- Protected routes require authentication.
- Unauthorized actions are rejected server-side.
- Migrations and seed run successfully.
- TypeScript and lint pass.

## Phase 2 — Application Shell & Organization Settings

Tasks:
1. Build responsive sidebar and topbar.
2. Add role-aware navigation.
3. Add global command palette shell.
4. Build organization settings page.
5. Configure organization name, timezone, date format, and week start.
6. Add notification menu shell.
7. Build reusable page headers, tables, filters, dialogs, and empty states.

Acceptance:
- Navigation is responsive.
- Menu visibility follows permissions.
- Organization timezone is available through a shared server-side helper.
- No feature pages show fake production data.

## Phase 3 — HRMS Employee & Organization Management

Tasks:
1. Create employee, department, designation, and manager relationship schema.
2. Build employee list with pagination/search/filters.
3. Build create/edit employee forms.
4. Implement employee code generation and uniqueness.
5. Build employee detail page and tabs.
6. Build department CRUD.
7. Build designation CRUD.
8. Build manager assignment with cycle prevention.
9. Build employee activation/deactivation.
10. Add role/permission assignment UI for authorized admins.
11. Add audit events for sensitive changes.

Acceptance:
- HR/admin can manage employees and organization structure.
- Employees can access only permitted profile information.
- Historical records remain intact after deactivation.
- Manager hierarchy cannot contain cycles.

## Phase 4 — Attendance Policies & Core Check-in/Check-out

Tasks:
1. Create attendance policy schema and employee policy assignment.
2. Implement local work-date/timezone helper.
3. Implement check-in server action.
4. Implement check-out server action.
5. Implement open-session invariant.
6. Implement attendance calculation service.
7. Build employee attendance widget.
8. Build today's attendance detail.
9. Build attendance history.
10. Add audit events.
11. Add unit/integration tests for duplicate check-in/out and calculations.

Acceptance:
- Check-in/check-out works reliably.
- Duplicate/open sessions are prevented.
- Calculations use server timestamps and policy timezone.
- Attendance is separate from task time.

## Phase 5 — Break Management & Attendance Administration

Tasks:
1. Implement start-break/end-break actions.
2. Enforce one open break per session.
3. Implement paid/unpaid break calculations.
4. Build break history UI.
5. Build team attendance view.
6. Build attendance calendar.
7. Build filters by department, employee, date, and status.
8. Build attendance correction request workflow.
9. Build manager/HR approval screens.
10. Add attendance policy administration UI.
11. Add attendance CSV export.
12. Add tests for break and correction workflows.

Acceptance:
- Breaks are calculated correctly.
- Corrections are approved only by authorized users.
- Original and corrected values are auditable.
- Team and HR views are scope-restricted.

## Phase 6 — Leave Management

Tasks:
1. Create leave types and policy schema.
2. Create leave balance ledger and balance calculation service.
3. Build leave policy management.
4. Build employee leave application form.
5. Implement overlap and duration calculation.
6. Build approval/rejection workflow.
7. Ensure approval is transactional and idempotent.
8. Build employee leave history and balance view.
9. Build team leave calendar.
10. Build holiday management.
11. Add notifications and tests.

Acceptance:
- Leave balances are correct and auditable.
- Approval/retry cannot double-deduct.
- Pending/rejected requests do not deduct balance.
- Permissions are enforced.

## Phase 7 — Project & Issue Management

Tasks:
1. Create/verify project schema and project membership.
2. Build project list and project creation.
3. Create default workflow statuses.
4. Implement issue key generation transactionally.
5. Build issue create/edit/delete actions.
6. Build issue creation modal.
7. Build issue detail drawer.
8. Implement issue hierarchy and subtasks.
9. Add comments and activity timeline.
10. Add blocker handling.
11. Add project member/role management.
12. Add issue search and filters.
13. Add authorization tests.

Acceptance:
- Projects and issues can be managed.
- Issue keys remain unique under concurrent requests.
- Project access and issue actions are permission-protected.
- Comments/activity appear correctly.

## Phase 8 — Backlog & Sprint Planning

Tasks:
1. Create sprint management actions.
2. Build backlog page with Active Sprint, Planned Sprints, Backlog.
3. Build sprint creation/editing.
4. Add capacity calculation.
5. Add drag-and-drop between backlog and sprints.
6. Implement start sprint.
7. Implement complete sprint modal.
8. Move unfinished issues transactionally.
9. Preserve sprint history.
10. Add tests for sprint transitions and issue movement.

Acceptance:
- Sprint planning works without losing issues.
- Only allowed users can start/complete sprints.
- Unfinished issue handling is transactional.
- Capacity is calculated from story points.

## Phase 9 — Active Sprint Board & Standup

Tasks:
1. Build board columns from workflow statuses.
2. Build issue cards.
3. Implement drag-and-drop across columns.
4. Implement fractional rank ordering.
5. Add optimistic updates and rollback.
6. Add board filters.
7. Build standup grouped by assignee.
8. Highlight blocked and overdue issues.
9. Add tests for moves, rank ordering, and authorization.

Acceptance:
- Board changes persist correctly.
- Ordering is stable.
- Failed requests roll back.
- Standup reflects current sprint data.

## Phase 10 — Task Time Tracking

Tasks:
1. Create time entry schema.
2. Implement start timer.
3. Implement stop timer.
4. Implement atomic switch-task operation.
5. Enforce one running timer per employee.
6. Add active timer indicator in app shell.
7. Add manual time entry form.
8. Add edit/void permissions and audit.
9. Implement check-out behavior when a timer is running.
10. Build time entry history.
11. Build time reports.
12. Add tests for timer concurrency and duration calculation.

Acceptance:
- Task timers work independently from attendance.
- No employee can have two running timers.
- Server calculates final durations.
- Check-out follows the configured running-timer rule.

## Phase 11 — Notifications & Reminders

Tasks:
1. Build notification service.
2. Add in-app notification list.
3. Add read/unread handling.
4. Add notification creation for leave and attendance events.
5. Add notification creation for issue assignment/comments and sprint events.
6. Add due-date reminders if a reliable scheduler is available.
7. Ensure event processing is idempotent.

Acceptance:
- Notifications link to the correct records.
- Read state persists.
- Retries do not create duplicates.

## Phase 12 — Reports & Analytics

Tasks:
1. Build HR dashboard metrics.
2. Build attendance reports.
3. Build leave reports.
4. Build project issue reports.
5. Build sprint velocity reports.
6. Build workload reports.
7. Build time tracking reports.
8. Add date/department/project filters.
9. Add permission-controlled CSV export.
10. Add tests for metric calculations and timezone boundaries.

Acceptance:
- Reports use real database data.
- Metrics are documented and reproducible.
- Sensitive HR information is not exposed to unauthorized roles.

## Phase 13 — Hardening, QA & Production Readiness

Tasks:
1. Review all server actions and API authorization.
2. Review input validation and IDOR protection.
3. Review database constraints and indexes.
4. Add rate limits to sensitive endpoints.
5. Review audit log coverage.
6. Test concurrent attendance, leave approval, issue creation, and timer operations.
7. Add end-to-end tests for core employee, manager, HR, and admin journeys.
8. Verify accessibility and responsive layouts.
9. Verify error handling and loading states.
10. Document environment variables and deployment.
11. Document backup/restore and migration procedure.
12. Run production build and resolve warnings/errors.

Acceptance:
- Critical user journeys pass.
- No known critical authorization/data-integrity defects.
- Production build succeeds.
- Deployment and recovery steps are documented.

---

# 17. Seed / Demo Data

Create development-only seed data:
- One super admin.
- One HR user.
- One manager/team lead.
- Three to five employees.
- Two departments.
- A few designations.
- One attendance policy.
- A small set of leave types and policies.
- A holiday.
- One project with workflow statuses.
- One active sprint and one planned sprint.
- Sample issues across statuses.
- Sample attendance and leave records clearly marked as demo data.

Never seed demo users or predictable passwords into production.

---

# 18. Environment Variables

Use an environment schema and document required values. Example names:

```env
DATABASE_URL=
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=
NEXT_PUBLIC_APP_URL=
```

Add storage, email, or monitoring variables only when those integrations are implemented. Never put server secrets in `NEXT_PUBLIC_*` variables.

---

# 19. Out of Scope for Initial Release

Do not build these unless separately approved:
- Payroll processing and salary disbursement.
- Biometric device integration.
- Face recognition.
- Continuous GPS or employee surveillance.
- Native mobile apps.
- Complex multi-company tenancy.
- Public customer/partner portals.
- Automated performance scoring.
- AI-based employee ranking.
- Email/SMS/WhatsApp delivery integrations.
- Expense reimbursement and asset management.

Design clean extension points, but do not build speculative features.

---

# 20. First Prompt to Run in Cursor

Save this file as `PROJECT_SPEC.md` in the repository root. Then use this prompt in Cursor:

> Read `@PROJECT_SPEC.md` completely. We are building the Company Work Management Platform described in this specification.
>
> **Start with Phase 0 only.**
>
> 1. Inspect the existing repository, package manager, framework, database, authentication, schema, migrations, and current features.
> 2. Do not modify or delete existing code yet.
> 3. Compare the repository against the specification and identify what already exists, what is missing, and what conflicts.
> 4. Propose an incremental implementation plan that preserves working features.
> 5. List any dependencies that need to be added, but do not install them until the plan is approved.
> 6. Do not start Phase 1 or any later phase.
> 7. Summarize the audit and wait for my approval.

## Cursor execution rule for every later phase

After the user approves a phase, use this instruction:

> Implement **Phase N only** from `@PROJECT_SPEC.md`. First restate the phase tasks and relevant acceptance criteria. Inspect existing code before editing. Make the smallest safe changes that fit the existing architecture. Add/update migrations and tests as needed. Run TypeScript, lint, and relevant tests. Fix errors introduced by your changes. Do not start the next phase. At the end, summarize completed tasks, changed files, database changes, test results, and known limitations, then wait for approval.

---

# 21. Decisions to Confirm Before Production

The initial implementation may use the defaults below, but confirm these policies with the organization before using attendance/leave data operationally.

| Decision | Suggested initial default |
|---|---|
| Organization timezone | `Asia/Kolkata`, configurable |
| Attendance method | Employee web check-in/check-out |
| Multiple shifts per day | One session per day initially |
| Break handling | Explicit start/end; unpaid break excluded |
| Check-out with running task timer | Block until timer is stopped |
| Location tracking | Off |
| IP restriction | Off |
| Attendance correction approver | Assigned manager or HR |
| Leave approver | Assigned manager; HR override |
| Leave year | Configurable; do not assume calendar year permanently |
| Half-day leave | Supported only when policy enables it |
| Task time | Timer and permission-controlled manual entries |
| Employee deletion | Deactivate; retain history |
| Payroll | Out of scope |

**End of specification.**
