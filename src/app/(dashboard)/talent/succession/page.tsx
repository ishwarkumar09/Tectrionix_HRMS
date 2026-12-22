import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CriticalRoleCreateForm, SuccessionCandidateForm } from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { listActiveDesignations } from "@/db/queries/designations";
import { listEmployeeOptions } from "@/db/queries/employees";
import { listCriticalRoles, listSuccessionCandidates } from "@/db/queries/talent";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function SuccessionContent() {
  const access = await requirePageAccess(["succession.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Succession planning is limited to HR." />
      </section>
    );
  }
  const [roles, departments, designations, employees] = await Promise.all([
    listCriticalRoles(),
    listActiveDepartments(),
    listActiveDesignations(),
    listEmployeeOptions(),
  ]);
  const withCandidates = await Promise.all(
    roles.map(async (role) => ({
      ...role,
      candidates: await listSuccessionCandidates(role.id),
    })),
  );
  const employeeOptions = employees.map((employee) => ({
    id: employee.id,
    label: employeeDisplayName(employee),
  }));
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="Succession"
        description="Critical roles and successor readiness. Planning records stay separate from the employee master."
      />
      <CriticalRoleCreateForm
        departments={departments.map((item) => ({ id: item.id, label: item.name }))}
        designations={designations.map((item) => ({ id: item.id, label: item.name }))}
        employees={employeeOptions}
      />
      {withCandidates.length === 0 ? (
        <EmptyState title="No critical roles" description="Add a critical role to start succession planning." />
      ) : (
        withCandidates.map((role) => (
          <article key={role.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">{role.title}</h2>
                <p className="text-sm text-muted-foreground">
                  {role.departmentName ?? "Any department"} · {role.designationName ?? "Any designation"}
                  {role.firstName ? ` · ${role.firstName} ${role.lastName}` : ""}
                </p>
              </div>
              <Badge>{talentStatusLabel(role.riskLevel)}</Badge>
            </div>
            <ul className="space-y-1 text-sm">
              {role.candidates.map((candidate) => (
                <li key={candidate.id}>
                  {candidate.firstName} {candidate.lastName} · {talentStatusLabel(candidate.readiness)}
                </li>
              ))}
            </ul>
            <SuccessionCandidateForm roleId={role.id} employees={employeeOptions} />
          </article>
        ))
      )}
    </section>
  );
}

export default function SuccessionPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SuccessionContent />
    </Suspense>
  );
}
