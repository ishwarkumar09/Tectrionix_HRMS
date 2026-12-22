import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { PollCloseButton, PollCreateForm, PollVoteForm } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { getPollVote, listPolls } from "@/db/queries/experience";
import { hasPermission } from "@/lib/permission-check";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function PollsContent() {
  const access = await requirePageAccess(["engagement.read_self", "engagement.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view polls." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "engagement.manage");
  const employee = await getEmployeeByUserId(access.user.id);
  const polls = await listPolls();
  const votes = employee
    ? await Promise.all(polls.map((poll) => getPollVote(poll.id, employee.id)))
    : [];
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Polls"
        description="Quick company polls. Each employee can vote once."
        actions={manage ? <PollCreateForm /> : null}
      />
      {polls.length === 0 ? (
        <EmptyState title="No polls" description="HR can open a poll for a quick company vote." />
      ) : (
        polls.map((poll, index) => {
          const voted = votes[index];
          const total = poll.votes.reduce((sum, row) => sum + row.count, 0);
          return (
            <article key={poll.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">{poll.question}</h2>
                <Badge>{experienceStatusLabel(poll.status)}</Badge>
              </div>
              <ul className="space-y-1 text-sm">
                {poll.options.map((option) => {
                  const count = poll.votes.find((vote) => vote.optionId === option.id)?.count ?? 0;
                  return (
                    <li key={option.id}>
                      {option.label} · {count} {count === 1 ? "vote" : "votes"}
                      {total ? ` · ${Math.round((count / total) * 100)}%` : ""}
                    </li>
                  );
                })}
              </ul>
              {poll.status === "OPEN" && employee && !voted ? (
                <PollVoteForm
                  pollId={poll.id}
                  options={poll.options.map((option) => ({ id: option.id, label: option.label }))}
                />
              ) : null}
              {voted ? <p className="text-sm text-muted-foreground">You have already voted.</p> : null}
              {manage && poll.status === "OPEN" ? <PollCloseButton pollId={poll.id} /> : null}
            </article>
          );
        })
      )}
    </section>
  );
}

export default function PollsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PollsContent />
    </Suspense>
  );
}
