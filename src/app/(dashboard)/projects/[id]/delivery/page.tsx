import { Suspense } from "react";
import Link from "next/link";
import {
  DecisionCreateForm,
  InitiativeCreateForm,
  InitiativeEpicForm,
  MilestoneCreateForm,
  MilestoneIssueForm,
  RiskCreateForm,
  RiskStatusForm,
} from "@/components/delivery/delivery-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  listAccessibleInitiatives,
  listInitiativeEpics,
  listProjectDecisions,
  listProjectMilestoneIssues,
  listProjectMilestones,
  listProjectReleases,
  listProjectRisks,
} from "@/db/queries/delivery";
import { getProjectById, getProjectMembership, listProjectIssues, listProjectMembers } from "@/db/queries/projects";
import { listProjectSprints } from "@/db/queries/sprints";
import { linkedWorkProgress, riskSeverity } from "@/lib/delivery";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { canManageProject, canViewProject } from "@/lib/project-access";
import { projectIssueHref } from "@/lib/project-issue-href";

async function DeliveryContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view delivery planning." />
      </section>
    );
  }
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) {
    return (
      <section className="space-y-6">
        <PageHeader title="Project not found" />
        <EmptyState title="No project" description="This project does not exist." />
      </section>
    );
  }
  const membership = await getProjectMembership(project.id, access.user.id);
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open delivery planning." />
      </section>
    );
  }
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const [milestones, milestoneLinks, risks, decisions, members, issues, sprints, releases, initiatives] = await Promise.all([
    listProjectMilestones(project.id),
    listProjectMilestoneIssues(project.id),
    listProjectRisks(project.id),
    listProjectDecisions(project.id),
    listProjectMembers(project.id),
    listProjectIssues(project.id, {}),
    listProjectSprints(project.id),
    listProjectReleases(project.id),
    listAccessibleInitiatives([project.id]),
  ]);
  const initiativeEpics = await listInitiativeEpics(initiatives.map((initiative) => initiative.id));
  const manage = canManageProject(access.user, membership?.role ?? null);
  const memberOptions = members.map((member) => ({ id: member.userId, label: member.name }));
  const issueOptions = issues.map((issue) => ({ id: issue.id, label: `${issue.issueKey} · ${issue.title}` }));

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.key} delivery`}
        description="Milestones, risks, and decisions. Progress uses linked work counted once."
      />
      <ProjectSectionNav projectId={project.id} current="delivery" />

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Initiatives</h2>
        {manage ? <InitiativeCreateForm projectId={project.id} /> : null}
        {initiatives.length === 0 ? (
          <EmptyState title="No initiatives" description="Create a cross-project initiative and link epics." />
        ) : (
          <ul className="space-y-3">
            {initiatives.map((initiative) => (
              <li key={initiative.id} className="space-y-2 rounded-2xl border border-border p-4">
                <p className="font-medium">{initiative.name}</p>
                <p className="text-sm text-muted-foreground">
                  {initiative.status} · {initiative.startDate ?? "No start"} → {initiative.targetDate ?? "No target"}
                </p>
                <p className="text-sm">
                  {initiativeEpics
                    .filter((epic) => epic.initiativeId === initiative.id)
                    .map((epic) => epic.issueKey)
                    .join(", ") || "No linked epics"}
                </p>
                {manage ? (
                  <InitiativeEpicForm
                    initiativeId={initiative.id}
                    epics={issues
                      .filter((issue) => issue.type === "EPIC")
                      .map((issue) => ({ id: issue.id, label: `${issue.issueKey} · ${issue.title}` }))}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Milestones</h2>
        {manage ? (
          <MilestoneCreateForm
            projectId={project.id}
            members={memberOptions}
            sprints={sprints.map((sprint) => ({ id: sprint.id, label: sprint.name }))}
            releases={releases.map((release) => ({ id: release.id, label: `${release.name} · ${release.version}` }))}
          />
        ) : null}
        {milestones.length === 0 ? (
          <EmptyState title="No milestones" description="Add a dated checkpoint with completion criteria." />
        ) : (
          <ul className="space-y-3">
            {milestones.map((milestone) => {
              const linked = milestoneLinks.filter((row) => row.milestoneId === milestone.id);
              const progress = linkedWorkProgress(linked);
              const overdue = Boolean(milestone.dueDate && milestone.dueDate < today && milestone.status !== "COMPLETED");
              return (
                <li key={milestone.id} className="space-y-2 rounded-2xl border border-border p-4">
                  <p className="font-medium">{milestone.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {milestone.status} · risk {milestone.risk} · due {milestone.dueDate ?? "none"}
                    {overdue ? " · overdue" : ""} · {progress.completed}/{progress.total} linked items ({progress.percent}%)
                  </p>
                  {milestone.completionCriteria ? <p className="text-sm">{milestone.completionCriteria}</p> : null}
                  <ul className="text-sm">
                    {linked.map((issue) => (
                      <li key={issue.id}>
                        <Link href={projectIssueHref(project.id, issue.id)} className="underline">
                          {issue.issueKey} · {issue.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {manage ? <MilestoneIssueForm milestoneId={milestone.id} issues={issueOptions} /> : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Risk register</h2>
        {manage ? <RiskCreateForm projectId={project.id} members={memberOptions} issues={issueOptions} /> : null}
        {risks.length === 0 ? (
          <EmptyState title="No risks" description="Record probability, impact, owner, and mitigation." />
        ) : (
          <ul className="space-y-3">
            {risks.map((risk) => (
              <li key={risk.id} className="space-y-2 rounded-2xl border border-border p-4">
                <p className="font-medium">{risk.title}</p>
                <p className="text-sm text-muted-foreground">
                  {risk.status} · {riskSeverity(risk.probability, risk.impact)} · P{risk.probability} × I{risk.impact} ·{" "}
                  {risk.ownerName ?? "Unassigned"}
                </p>
                {risk.mitigationPlan ? <p className="text-sm">{risk.mitigationPlan}</p> : null}
                {manage ? <RiskStatusForm key={`${risk.id}-${risk.status}`} riskId={risk.id} status={risk.status} /> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Decisions</h2>
        {manage ? <DecisionCreateForm projectId={project.id} members={memberOptions} issues={issueOptions} /> : null}
        {decisions.length === 0 ? (
          <EmptyState title="No decisions" description="Record context, options, and the selected decision." />
        ) : (
          <ul className="space-y-3">
            {decisions.map((decision) => (
              <li key={decision.id} className="rounded-2xl border border-border p-4">
                <p className="font-medium">{decision.title}</p>
                <p className="text-sm text-muted-foreground">
                  {decision.decisionDate ?? "No date"} · {decision.ownerName ?? "Unassigned"}
                </p>
                {decision.selectedDecision ? <p className="mt-2 text-sm">{decision.selectedDecision}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

export default function ProjectDeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DeliveryContent params={params} />
    </Suspense>
  );
}
