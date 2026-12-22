import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { HireCandidateForm, OfferCreateForm, OfferStatusForm } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { listActiveDesignations } from "@/db/queries/designations";
import { listEmployeeOptions } from "@/db/queries/employees";
import { listApplications, listOffers } from "@/db/queries/hiring";
import { addMonths, hiringStatusLabel } from "@/lib/hiring-constants";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function OffersContent() {
  const access = await requirePageAccess(["hiring.read", "hiring.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Offer records are limited to authorized roles." />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "hiring.manage");
  const [offers, applications, departments, designations, employees, dateFormat] = await Promise.all([
    listOffers(),
    listApplications(),
    listActiveDepartments(),
    listActiveDesignations(),
    listEmployeeOptions(),
    getOrganizationDateFormat(),
  ]);
  const offerable = applications.filter((row) => ["INTERVIEW", "OFFER"].includes(row.stage));

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Hiring"
        title="Offers"
        description="Create offers, record acceptance, and hire without duplicating employees."
        actions={
          canManage ? (
            <OfferCreateForm
              applications={offerable.map((row) => ({
                id: row.id,
                label: `${row.firstName} ${row.lastName} · ${row.postingTitle}`,
              }))}
            />
          ) : null
        }
      />
      {offers.length === 0 ? (
        <EmptyState title="No offers" description="Create an offer after interviews are complete." />
      ) : (
        <div className="space-y-4">
          {offers.map((offer) => (
            <article key={offer.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-medium">
                  {offer.firstName} {offer.lastName}
                </h2>
                <Badge>{hiringStatusLabel(offer.status)}</Badge>
                <span className="text-sm text-muted-foreground">{offer.jobTitle}</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Joining {formatDate(offer.joiningDate, dateFormat)} · {offer.postingTitle}
              </p>
              {offer.letterFileName ? (
                <a href={`/api/hiring-files/offer/${offer.id}`} className="text-sm underline-offset-4 hover:underline">
                  {offer.letterFileName}
                </a>
              ) : null}
              {canManage && !offer.hiredEmployeeId ? (
                <OfferStatusForm offerId={offer.id} status={offer.status} />
              ) : null}
              {canManage && offer.status === "ACCEPTED" && !offer.hiredEmployeeId ? (
                <HireCandidateForm
                  offerId={offer.id}
                  defaults={{
                    workEmail: offer.email,
                    joiningDate: offer.joiningDate,
                    departmentId: offer.departmentId ?? "",
                    designationId: offer.designationId ?? "",
                    managerId: offer.hiringManagerId ?? "",
                    employmentType: offer.employmentType,
                    workLocation: offer.workLocation,
                    probationEndDate:
                      offer.probationMonths > 0
                        ? addMonths(offer.joiningDate, offer.probationMonths)
                        : "",
                  }}
                  departments={departments.map((row) => ({ id: row.id, label: row.name }))}
                  designations={designations.map((row) => ({ id: row.id, label: row.name }))}
                  managers={employees.map((row) => ({
                    id: row.id,
                    label: `${row.employeeCode} · ${employeeDisplayName(row)}`,
                  }))}
                />
              ) : null}
              {offer.hiredEmployeeId ? (
                <p className="text-sm">Employee record created. Onboarding has started.</p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function OffersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OffersContent />
    </Suspense>
  );
}
