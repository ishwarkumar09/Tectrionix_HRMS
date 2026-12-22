import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { AttendanceHistory } from "@/components/attendance/attendance-history";
import { EmployeeSelfForm } from "@/components/employees/employee-self-form";
import { EmployeeStatusActions } from "@/components/employees/employee-status-actions";
import { RoleAssignmentForm } from "@/components/employees/role-assignment-form";
import {
  ArchiveDocumentButton,
  DocumentUploadForm,
} from "@/components/employees/document-forms";
import {
  FinancialProfileForm,
  PersonalProfileForm,
  ProfessionalProfileForm,
  ProfileCorrectionForm,
} from "@/components/employees/profile-forms";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { TabNav } from "@/components/ui/tabs";
import {
  getDefaultAttendancePolicy,
  listAttendanceHistory,
} from "@/db/queries/attendance";
import {
  getEmployeeDetail,
  listAuditLogsForEntity,
  listManagerLinks,
} from "@/db/queries/employees";
import { listAssignableRoles } from "@/db/queries/roles";
import {
  getFinancialProfile,
  getPersonalProfile,
  getProfessionalProfile,
  listEmployeeDocuments,
  listEmploymentHistory,
} from "@/db/queries/employee-profile";
import { getOrgLabels } from "@/db/queries/org-structure";
import {
  listEmployeeLeaveBalances,
  listLeaveRequests,
} from "@/db/queries/leave";
import { listAssignedIssues } from "@/db/queries/projects";
import {
  listCourseEnrollments,
  listEmployeeSkills,
  listObjectives,
  listPerformanceReviews,
} from "@/db/queries/talent";
import { filterIssuesByVisibleProjects } from "@/lib/visible-assigned-issues";
import type { CurrentUser } from "@/lib/session";
import { listTimeEntries } from "@/db/queries/time-tracking";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { currentLeaveYear, leaveStatusLabel } from "@/lib/leave-constants";
import { formatDate, formatDateTime, formatDurationMinutes } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import {
  accountStatusLabel,
  employmentStatusLabel,
  employmentTypeLabel,
  timeEntryStatusLabel,
  workLocationLabel,
  documentCategoryLabel,
  genderLabel,
  lifecycleEventLabel,
} from "@/lib/status-labels";
import {
  canManageEmployeeDocuments,
  canReadEmployeeDocuments,
  canViewFinancialEmployeeFields,
  canViewSensitiveEmployeeFields,
  maskAccountNumber,
  maskPan,
} from "@/lib/employee-field-access";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";
import { visibleLeaveEmployeeIds } from "@/lib/leave-access";
import { canViewEmployeeAttendance } from "@/lib/attendance-access";
import { canManageEmployees, canViewEmployee } from "@/lib/employee-access";
import { getViewerEmployeeScope } from "@/lib/employee-viewer";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { talentStatusLabel } from "@/lib/talent-constants";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "personal", label: "Personal" },
  { id: "employment", label: "Employment" },
  { id: "professional", label: "Professional" },
  { id: "financial", label: "Financial" },
  { id: "documents", label: "Documents" },
  { id: "history", label: "History" },
  { id: "attendance", label: "Attendance" },
  { id: "leave", label: "Leave" },
  { id: "work", label: "Projects & Issues" },
  { id: "time", label: "Time Entries" },
  { id: "activity", label: "Activity" },
  { id: "talent", label: "Talent" },
] as const;

type TabId = (typeof TABS)[number]["id"];

async function EmployeeDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const access = await requirePageAccess(["employees.read_self"]);
  const { id } = await params;
  const rawTab = (await searchParams).tab;
  const tab = TABS.some((item) => item.id === rawTab)
    ? (rawTab as TabId)
    : "overview";

  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view employee profiles."
        />
      </section>
    );
  }

  const scope = await getViewerEmployeeScope(access.user);
  if (!canViewEmployee(access.user, id, scope.viewerEmployee?.id ?? null, scope.links)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You can only open employee profiles you are allowed to view."
        />
      </section>
    );
  }

  const detail = await getEmployeeDetail(id);
  if (!detail) {
    return (
      <section className="space-y-6">
        <PageHeader title="Employee not found" />
        <EmptyState
          title="No employee record"
          description="This employee does not exist or is no longer available."
        />
      </section>
    );
  }

  const canManage = canManageEmployees(access.user);
  const isSelf = scope.viewerEmployee?.id === detail.employee.id;
  const dateFormat = await getOrganizationDateFormat();
  const timezone = await getOrganizationTimezone();
  const canAssignRoles = hasPermission(access.user, "users.update");
  const canReadAudit = hasPermission(access.user, "audit.read");
  const roles = canAssignRoles
    ? await listAssignableRoles(hasPermission(access.user, "settings.manage"))
    : [];
  const activity =
    tab === "activity" && canReadAudit
      ? await listAuditLogsForEntity("employee", detail.employee.id)
      : [];

  return (
    <section className="space-y-6">
      <PageHeader
        title={employeeDisplayName(detail.employee)}
        description={`${detail.employee.employeeCode} · ${detail.employee.workEmail}`}
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/people/employees/${detail.employee.id}/edit`}
                className={buttonClassName({ variant: "secondary" })}
              >
                Edit
              </Link>
              <EmployeeStatusActions
                employeeId={detail.employee.id}
                status={detail.employee.employmentStatus}
              />
            </div>
          ) : null
        }
      />
      <TabNav
        current={tab}
        items={TABS.map((item) => ({
          id: item.id,
          label: item.label,
          href: `/people/employees/${detail.employee.id}?tab=${item.id}`,
        }))}
      />
      {tab === "overview" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <InfoCard
            title="Overview"
            rows={[
              ["Status", employmentStatusLabel(detail.employee.employmentStatus)],
              ["Department", detail.department?.name ?? "Not assigned"],
              ["Designation", detail.designation?.name ?? "Not assigned"],
              [
                "Manager",
                detail.manager ? employeeDisplayName(detail.manager) : "Not assigned",
              ],
              ["Location", workLocationLabel(detail.employee.workLocation)],
              ["Phone", detail.employee.phone ?? "Not available"],
            ]}
          />
          <InfoCard
            title="Account"
            rows={[
              ["Login email", detail.account?.email ?? "None"],
              ["Account status", accountStatusLabel(detail.account?.status)],
              [
                "Roles",
                detail.roles.map((role) => role.name).join(", ") || "None",
              ],
            ]}
          />
          {isSelf && !canManage ? (
            <EmployeeSelfForm phone={detail.employee.phone ?? ""} />
          ) : null}
        </div>
      ) : null}
      {tab === "personal" ? (
        <PersonalTab
          employeeId={detail.employee.id}
          canEdit={canManage || isSelf}
          canView={canViewSensitiveEmployeeFields(
            access.user,
            detail.employee.id,
            scope.viewerEmployee?.id ?? null,
          )}
          isSelf={isSelf}
        />
      ) : null}
      {tab === "employment" ? (
        <div className="space-y-4">
          <EmploymentCard
            employee={detail.employee}
            reports={detail.reports}
            dateFormat={dateFormat}
          />
          {canAssignRoles ? (
            <RoleAssignmentForm
              employeeId={detail.employee.id}
              assigned={detail.roles.map((role) => role.key)}
              roles={roles.map((role) => ({ key: role.key, name: role.name }))}
            />
          ) : null}
        </div>
      ) : null}
      {tab === "professional" ? (
        <ProfessionalTab employeeId={detail.employee.id} canEdit={canManage} />
      ) : null}
      {tab === "financial" ? (
        <FinancialTab
          employeeId={detail.employee.id}
          canView={canViewFinancialEmployeeFields(
            access.user,
            detail.employee.id,
            scope.viewerEmployee?.id ?? null,
          )}
        />
      ) : null}
      {tab === "documents" ? (
        <DocumentsTab
          employeeId={detail.employee.id}
          canRead={canReadEmployeeDocuments(
            access.user,
            detail.employee.id,
            scope.viewerEmployee?.id ?? null,
            true,
          )}
          canManage={canManageEmployeeDocuments(access.user)}
          canUpload={
            canManageEmployeeDocuments(access.user) ||
            (isSelf && hasPermission(access.user, "documents.read_self"))
          }
          dateFormat={dateFormat}
        />
      ) : null}
      {tab === "history" ? (
        <HistoryTab employeeId={detail.employee.id} dateFormat={dateFormat} />
      ) : null}
      {tab === "attendance" ? (
        canViewEmployeeAttendance(
          access.user,
          detail.employee.id,
          scope.viewerEmployee?.id ?? null,
          scope.links,
        ) ? (
          <AttendanceHistory
            rows={await listAttendanceHistory(detail.employee.id)}
            timezone={
              (await getDefaultAttendancePolicy())?.timezone ?? "Asia/Kolkata"
            }
            dateFormat={dateFormat}
          />
        ) : (
          <EmptyState
            title="Attendance is restricted"
            description="You can only view attendance you are allowed to access."
          />
        )
      ) : null}
      {tab === "leave" ? (
        <EmployeeLeaveTab
          employeeId={detail.employee.id}
          user={access.user}
          viewerEmployeeId={scope.viewerEmployee?.id ?? null}
        />
      ) : null}
      {tab === "work" ? (
        <EmployeeWorkTab userId={detail.employee.userId} viewer={access.user} />
      ) : null}
      {tab === "time" ? (
        <EmployeeTimeTab employeeId={detail.employee.id} />
      ) : null}
      {tab === "talent" ? (
        <EmployeeTalentTab employeeId={detail.employee.id} />
      ) : null}
      {tab === "activity" ? (
        canReadAudit ? (
          activity.length === 0 ? (
            <EmptyState
              title="No activity yet"
              description="Sensitive employee changes will appear here."
            />
          ) : (
            <ul className="space-y-3">
              {activity.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-2xl border border-border bg-card p-4 text-sm"
                >
                  <p className="font-medium">{entry.action}</p>
                  <p className="text-muted-foreground">
                    {formatDateTime(entry.createdAt, timezone, dateFormat)}
                  </p>
                </li>
              ))}
            </ul>
          )
        ) : (
          <EmptyState
            title="Activity is restricted"
            description="Audit history is available only to users with audit access."
          />
        )
      ) : null}
    </section>
  );
}

async function EmployeeLeaveTab({
  employeeId,
  user,
  viewerEmployeeId,
}: {
  employeeId: string;
  user: { id: string; permissions: readonly string[]; roles: readonly string[] };
  viewerEmployeeId: string | null;
}) {
  const links = await listManagerLinks();
  const visible = visibleLeaveEmployeeIds(user, viewerEmployeeId, links);
  if (visible && !visible.has(employeeId)) {
    return (
      <EmptyState
        title="Leave is restricted"
        description="You can only view leave you are allowed to access."
      />
    );
  }

  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const year = currentLeaveYear(getLocalWorkDate(new Date(), timezone));
  await ensureLeaveBalancesForEmployee(employeeId, year);
  const [balances, requests] = await Promise.all([
    listEmployeeLeaveBalances(employeeId, year),
    listLeaveRequests({ employeeId }),
  ]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {balances.map((balance) => (
          <article key={balance.id} className="rounded-2xl border border-border bg-card p-5 text-sm">
            <h2 className="font-medium">{balance.leaveTypeName}</h2>
            <p className="mt-2">Available {Number(balance.available)}</p>
          </article>
        ))}
      </div>
      {requests.length === 0 ? (
        <EmptyState
          title="No leave requests"
          description="Leave requests for this employee will appear here."
        />
      ) : (
        <ul className="space-y-2 text-sm">
          {requests.map((request) => (
            <li key={request.id} className="rounded-2xl border border-border bg-card p-4">
              {request.leaveTypeName} · {formatDate(request.startDate, dateFormat)} to {formatDate(request.endDate, dateFormat)} ·{" "}
              {leaveStatusLabel(request.status)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function EmployeeTimeTab({ employeeId }: { employeeId: string }) {
  const entries = await listTimeEntries({ employeeId });
  if (entries.length === 0) {
    return (
      <EmptyState
        title="No time entries"
        description="Task timers and manual time for this employee will appear here."
      />
    );
  }

  return (
    <ul className="space-y-2 text-sm">
      {entries.map((entry) => (
        <li key={entry.id} className="rounded-2xl border border-border bg-card p-4">
          <Link href={`/projects/${entry.projectId}?issue=${entry.issueId}`} className="font-medium underline">
            {entry.issueKey} · {entry.issueTitle}
          </Link>
          <p className="text-muted-foreground">
            {entry.source === "TIMER" ? "Timer" : "Manual"} · {timeEntryStatusLabel(entry.status)}
            {entry.durationMinutes != null ? ` · ${formatDurationMinutes(entry.durationMinutes)}` : " · Running"}
          </p>
        </li>
      ))}
    </ul>
  );
}

async function EmployeeWorkTab({
  userId,
  viewer,
}: {
  userId: string;
  viewer: CurrentUser;
}) {
  const issues = await filterIssuesByVisibleProjects(
    await listAssignedIssues(userId),
    viewer,
  );
  if (issues.length === 0) {
    return (
      <EmptyState
        title="No assigned work"
        description="Issues assigned to this employee will appear here."
      />
    );
  }

  return (
    <ul className="space-y-2 text-sm">
      {issues.map((issue) => (
        <li key={issue.id} className="rounded-2xl border border-border bg-card p-4">
          <Link href={`/projects/${issue.projectId}?issue=${issue.id}`} className="font-medium underline">
            {issue.issueKey} · {issue.title}
          </Link>
          <p className="text-muted-foreground">
            {issue.projectName} · {issue.statusName}
          </p>
        </li>
      ))}
    </ul>
  );
}

async function EmploymentCard({
  employee,
  reports,
  dateFormat,
}: {
  employee: {
    joiningDate: string;
    confirmationDate: string | null;
    probationEndDate: string | null;
    employmentType: string;
    employmentStatus: string;
    workLocation: string;
    legalEntityId: string | null;
    officeId: string | null;
    businessUnitId: string | null;
    costCenterId: string | null;
    jobGradeId: string | null;
    jobLevelId: string | null;
    secondaryManagerId: string | null;
  };
  reports: Array<{ firstName: string; lastName: string }>;
  dateFormat: string;
}) {
  const labels = await getOrgLabels(employee);
  return (
    <InfoCard
      title="Employment"
      rows={[
        ["Joining date", formatDate(employee.joiningDate, dateFormat)],
        [
          "Confirmation date",
          employee.confirmationDate
            ? formatDate(employee.confirmationDate, dateFormat)
            : "Not confirmed",
        ],
        [
          "Probation end",
          employee.probationEndDate
            ? formatDate(employee.probationEndDate, dateFormat)
            : "Not set",
        ],
        ["Employment type", employmentTypeLabel(employee.employmentType)],
        ["Employment status", employmentStatusLabel(employee.employmentStatus)],
        ["Work arrangement", workLocationLabel(employee.workLocation)],
        ["Legal entity", labels.legalEntityName ?? "Not assigned"],
        ["Office", labels.officeName ?? "Not assigned"],
        ["Business unit", labels.businessUnitName ?? "Not assigned"],
        ["Cost center", labels.costCenterName ?? "Not assigned"],
        ["Job grade", labels.jobGradeName ?? "Not assigned"],
        ["Job level", labels.jobLevelName ?? "Not assigned"],
        ["Secondary manager", labels.secondaryManagerName ?? "Not assigned"],
        [
          "Direct reports",
          reports.length === 0
            ? "None"
            : reports.map((report) => employeeDisplayName(report)).join(", "),
        ],
      ]}
    />
  );
}

async function PersonalTab({
  employeeId,
  canEdit,
  canView,
  isSelf,
}: {
  employeeId: string;
  canEdit: boolean;
  canView: boolean;
  isSelf: boolean;
}) {
  if (!canView) {
    return (
      <EmptyState
        title="Personal information is restricted"
        description="You can only view personal details you are allowed to access."
      />
    );
  }
  const personal = await getPersonalProfile(employeeId);
  return (
    <div className="space-y-4">
      <InfoCard
        title="Personal information"
        rows={[
          ["Date of birth", personal?.dateOfBirth ?? "Not recorded"],
          ["Gender", personal?.gender ? genderLabel(personal.gender) : "Not recorded"],
          ["Personal email", personal?.personalEmail ?? "Not recorded"],
          [
            "Address",
            [personal?.addressLine1, personal?.city, personal?.country]
              .filter(Boolean)
              .join(", ") || "Not recorded",
          ],
          [
            "Emergency contact",
            personal?.emergencyContactName
              ? [personal.emergencyContactName, personal.emergencyContactPhone]
                  .filter(Boolean)
                  .join(" · ")
              : "Not recorded",
          ],
        ]}
      />
      {canEdit ? (
        <PersonalProfileForm
          employeeId={employeeId}
          defaults={{
            dateOfBirth: personal?.dateOfBirth ?? "",
            gender: personal?.gender ?? "",
            personalEmail: personal?.personalEmail ?? "",
            addressLine1: personal?.addressLine1 ?? "",
            addressLine2: personal?.addressLine2 ?? "",
            city: personal?.city ?? "",
            state: personal?.state ?? "",
            postalCode: personal?.postalCode ?? "",
            country: personal?.country ?? "",
            nationality: personal?.nationality ?? "",
            emergencyContactName: personal?.emergencyContactName ?? "",
            emergencyContactPhone: personal?.emergencyContactPhone ?? "",
            emergencyContactRelation: personal?.emergencyContactRelation ?? "",
          }}
        />
      ) : null}
      {isSelf ? <ProfileCorrectionForm /> : null}
    </div>
  );
}

async function ProfessionalTab({
  employeeId,
  canEdit,
}: {
  employeeId: string;
  canEdit: boolean;
}) {
  const professional = await getProfessionalProfile(employeeId);
  return (
    <div className="space-y-4">
      <InfoCard
        title="Professional information"
        rows={[
          ["Skills", professional?.skills.join(", ") || "Not recorded"],
          ["Qualifications", professional?.qualifications.join(", ") || "Not recorded"],
          ["Certifications", professional?.certifications.join(", ") || "Not recorded"],
          ["Languages", professional?.languages.join(", ") || "Not recorded"],
          ["Job description", professional?.jobDescription ?? "Not recorded"],
        ]}
      />
      {canEdit ? (
        <ProfessionalProfileForm
          employeeId={employeeId}
          defaults={{
            skills: professional?.skills.join(", ") ?? "",
            qualifications: professional?.qualifications.join(", ") ?? "",
            certifications: professional?.certifications.join(", ") ?? "",
            languages: professional?.languages.join(", ") ?? "",
            previousExperience: professional?.previousExperience ?? "",
            jobDescription: professional?.jobDescription ?? "",
            professionalInterests: professional?.professionalInterests ?? "",
          }}
        />
      ) : null}
    </div>
  );
}

async function FinancialTab({
  employeeId,
  canView,
}: {
  employeeId: string;
  canView: boolean;
}) {
  if (!canView) {
    return (
      <EmptyState
        title="Financial information is restricted"
        description="Bank and tax details are visible only to the employee and authorized payroll or HR roles."
      />
    );
  }
  const financial = await getFinancialProfile(employeeId);
  return (
    <div className="space-y-4">
      <InfoCard
        title="Financial and statutory information"
        rows={[
          ["Bank", financial?.bankName ?? "Not recorded"],
          ["Account holder", financial?.accountHolderName ?? "Not recorded"],
          ["Account number", maskAccountNumber(financial?.accountNumber) ?? "Not recorded"],
          ["IFSC", financial?.ifscCode ?? "Not recorded"],
          ["PAN", maskPan(financial?.panNumber) ?? "Not recorded"],
          ["Tax regime", financial?.taxRegime ?? "Not recorded"],
        ]}
      />
      <FinancialProfileForm
        employeeId={employeeId}
        defaults={{
          bankName: financial?.bankName ?? "",
          accountHolderName: financial?.accountHolderName ?? "",
          accountNumber: financial?.accountNumber ?? "",
          ifscCode: financial?.ifscCode ?? "",
          panNumber: financial?.panNumber ?? "",
          taxRegime: financial?.taxRegime ?? "",
        }}
      />
    </div>
  );
}

async function DocumentsTab({
  employeeId,
  canRead,
  canManage,
  canUpload,
  dateFormat,
}: {
  employeeId: string;
  canRead: boolean;
  canManage: boolean;
  canUpload: boolean;
  dateFormat: string;
}) {
  if (!canRead) {
    return (
      <EmptyState
        title="Documents are restricted"
        description="You can only open documents you are allowed to access."
      />
    );
  }
  const documents = await listEmployeeDocuments(employeeId);
  return (
    <div className="space-y-4">
      {canUpload ? <DocumentUploadForm employeeId={employeeId} /> : null}
      {documents.length === 0 ? (
        <EmptyState
          title="No documents yet"
          description="Uploaded employee documents will appear here."
        />
      ) : (
        <ul className="space-y-2 text-sm">
          {documents.map((document) => (
            <li
              key={document.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <div>
                <a href={`/api/documents/${document.id}`} className="font-medium underline">
                  {document.title}
                </a>
                <p className="text-muted-foreground">
                  {documentCategoryLabel(document.category)}
                  {document.expiresOn
                    ? ` · Expires ${formatDate(document.expiresOn, dateFormat)}`
                    : ""}
                </p>
              </div>
              {canManage ? <ArchiveDocumentButton documentId={document.id} /> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function HistoryTab({
  employeeId,
  dateFormat,
}: {
  employeeId: string;
  dateFormat: string;
}) {
  const rows = await listEmploymentHistory(employeeId);
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No lifecycle history"
        description="Joining, transfers, and status changes will appear here."
      />
    );
  }
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
          <p className="font-medium">{lifecycleEventLabel(row.eventType)}</p>
          <p className="text-muted-foreground">
            {formatDate(row.effectiveDate, dateFormat)}
            {row.fromValue || row.toValue
              ? ` · ${row.fromValue ?? "—"} → ${row.toValue ?? "—"}`
              : ""}
          </p>
          {row.notes ? <p className="mt-1">{row.notes}</p> : null}
        </li>
      ))}
    </ul>
  );
}

function InfoCard({
  title,
  rows,
}: {
  title: string;
  rows: [string, string][];
}) {
  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">{title}</h2>
      <dl className="mt-3 space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt>{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

async function EmployeeTalentTab({ employeeId }: { employeeId: string }) {
  const [reviews, goals, learning, skills] = await Promise.all([
    listPerformanceReviews({ employeeId }),
    listObjectives({ ownerEmployeeId: employeeId }),
    listCourseEnrollments({ employeeId }),
    listEmployeeSkills(employeeId),
  ]);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <article className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-medium">Reviews</h2>
        {reviews.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No performance reviews yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {reviews.map((row) => (
              <li key={row.id}>
                <Link href={`/talent/reviews/${row.id}`} className="underline-offset-4 hover:underline">
                  {row.cycleName}
                </Link>
                {` · ${talentStatusLabel(row.status)}`}
                {row.overallRating ? ` · ${row.overallRating}` : ""}
              </li>
            ))}
          </ul>
        )}
      </article>
      <article className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-medium">Goals</h2>
        {goals.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No goals yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {goals.map((row) => (
              <li key={row.id}>
                <Link href={`/talent/goals/${row.id}`} className="underline-offset-4 hover:underline">
                  {row.title}
                </Link>
                {` · ${row.progress}% · ${talentStatusLabel(row.status)}`}
              </li>
            ))}
          </ul>
        )}
      </article>
      <article className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-medium">Learning</h2>
        {learning.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No course enrollments yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {learning.map((row) => (
              <li key={row.id}>
                <Link href={`/talent/courses/${row.courseId}`} className="underline-offset-4 hover:underline">
                  {row.courseTitle}
                </Link>
                {` · ${talentStatusLabel(row.status)} · ${row.progress}%`}
              </li>
            ))}
          </ul>
        )}
      </article>
      <article className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-medium">Skills</h2>
        {skills.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No skill assessments yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {skills.map((row) => (
              <li key={row.id}>
                {row.skillName} · level {row.level}
              </li>
            ))}
          </ul>
        )}
      </article>
    </div>
  );
}

export default function EmployeeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EmployeeDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
