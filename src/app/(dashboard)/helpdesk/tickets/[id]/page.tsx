import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  TicketCommentForm,
  TicketRateForm,
  TicketUpdateForm,
} from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, getEmployeeRecord, listEmployeeOptions } from "@/db/queries/employees";
import {
  getHelpdeskTicket,
  listHelpdeskAttachments,
  listHelpdeskComments,
} from "@/db/queries/experience";
import { canAccessHelpdeskTicket } from "@/lib/experience-access";
import { formatDate } from "@/lib/format";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function TicketDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess([
    "helpdesk.read_self",
    "helpdesk.manage",
    "helpdesk.confidential",
  ]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this ticket." />
      </section>
    );
  }
  const ticket = await getHelpdeskTicket(id);
  if (!ticket || !(await canAccessHelpdeskTicket(access.user, ticket))) {
    return (
      <section className="space-y-6">
        <PageHeader title="Ticket not found" />
        <EmptyState title="No ticket" description="This ticket is unavailable or restricted." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "helpdesk.manage") || hasPermission(access.user, "helpdesk.confidential");
  const viewer = await getEmployeeByUserId(access.user.id);
  const owner = await getEmployeeRecord(ticket.employeeId);
  const [comments, attachments, employees, dateFormat] = await Promise.all([
    listHelpdeskComments(ticket.id, manage),
    listHelpdeskAttachments(ticket.id),
    manage ? listEmployeeOptions() : Promise.resolve([]),
    getOrganizationDateFormat(),
  ]);
  const overdue =
    ticket.resolutionDueAt &&
    ticket.status !== "RESOLVED" &&
    ticket.status !== "CLOSED" &&
    ticket.resolutionDueAt < new Date();
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title={`${ticket.ticketNumber} · ${ticket.subject}`}
        description={owner ? employeeDisplayName(owner) : "Employee request"}
      />
      <div className="flex flex-wrap gap-2">
        <Badge>{experienceStatusLabel(ticket.status)}</Badge>
        <Badge>{experienceStatusLabel(ticket.priority)}</Badge>
        {ticket.isConfidential ? <Badge tone="strong">Confidential</Badge> : null}
        {overdue ? <Badge tone="danger">SLA overdue</Badge> : null}
      </div>
      <article className="rounded-2xl border border-border bg-card p-4">
        <p className="whitespace-pre-wrap text-sm">{ticket.description}</p>
        <p className="mt-3 text-xs text-muted-foreground">
          Opened {formatDate(ticket.createdAt, dateFormat)}
          {ticket.responseDueAt ? ` · Response due ${formatDate(ticket.responseDueAt, dateFormat)}` : ""}
          {ticket.resolutionDueAt ? ` · Resolution due ${formatDate(ticket.resolutionDueAt, dateFormat)}` : ""}
        </p>
      </article>
      {manage ? (
        <TicketUpdateForm
          ticketId={ticket.id}
          status={ticket.status}
          priority={ticket.priority}
          assigneeEmployeeId={ticket.assigneeEmployeeId}
          employees={employees.map((employee) => ({
            id: employee.id,
            label: `${employeeDisplayName(employee)} · ${employee.employeeCode}`,
          }))}
        />
      ) : null}
      {attachments.length > 0 ? (
        <article className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium">Attachments</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {attachments.map((file) => (
              <li key={file.id}>
                <a href={`/api/helpdesk-files/${file.id}`} className="underline">
                  {file.fileName}
                </a>
              </li>
            ))}
          </ul>
        </article>
      ) : null}
      <article className="space-y-3">
        <h2 className="text-sm font-medium">Conversation</h2>
        {comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No comments yet.</p>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">
                {comment.firstName ? `${comment.firstName} ${comment.lastName}` : "HR"}
                {comment.isInternal ? " · Internal note" : ""}
                {` · ${formatDate(comment.createdAt, dateFormat)}`}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm">{comment.body}</p>
            </div>
          ))
        )}
      </article>
      <TicketCommentForm ticketId={ticket.id} allowInternal={manage} />
      {viewer?.id === ticket.employeeId &&
      (ticket.status === "RESOLVED" || ticket.status === "CLOSED") &&
      !ticket.satisfactionRating ? (
        <TicketRateForm ticketId={ticket.id} />
      ) : null}
      {ticket.satisfactionRating ? (
        <p className="text-sm text-muted-foreground">Satisfaction rating: {ticket.satisfactionRating}/5</p>
      ) : null}
    </section>
  );
}

export default function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TicketDetailContent params={params} />
    </Suspense>
  );
}
