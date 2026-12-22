import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { AssistantAskForm } from "@/components/automation/automation-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getAssistantThread, listAssistantThreads } from "@/db/queries/automation";
import { assistantProviderStatus } from "@/lib/automation-constants";
import { requirePageAccess } from "@/lib/page-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function AssistantContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["assistant.use"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="The assistant is available to signed-in employees." />
      </section>
    );
  }
  const raw = await searchParams;
  const threadId = Array.isArray(raw.thread) ? raw.thread[0] : raw.thread;
  const [threads, thread] = await Promise.all([
    listAssistantThreads(access.user.id),
    threadId ? getAssistantThread(threadId, access.user.id) : Promise.resolve(null),
  ]);
  const provider = assistantProviderStatus();
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Automation"
        title="HR assistant"
        description="Answers use the same permissions as the rest of the HR system. Generated text is labeled and never treated as a verified decision."
      />
      <p className="rounded-2xl border border-border bg-card p-4 text-sm">{provider.message}</p>
      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <aside className="space-y-2">
          <h2 className="text-sm font-semibold">Conversations</h2>
          {threads.length === 0 ? (
            <p className="text-sm text-muted-foreground">No conversations yet.</p>
          ) : (
            threads.map((item) => (
              <Link
                key={item.id}
                href={`/assistant?thread=${item.id}`}
                className="block rounded-lg border border-border px-3 py-2 text-sm hover:bg-hover"
              >
                {item.title}
              </Link>
            ))
          )}
        </aside>
        <div className="space-y-4">
          {thread ? (
            <div className="space-y-3">
              {thread.messages.map((message) => (
                <article key={message.id} className="rounded-2xl border border-border bg-card p-4">
                  <div className="mb-2 flex items-center gap-2">
                    <p className="text-sm font-medium">{message.role === "assistant" ? "Assistant" : "You"}</p>
                    {message.generated ? <Badge>Generated</Badge> : <Badge tone="neutral">Verified question</Badge>}
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{message.content}</p>
                </article>
              ))}
              {thread.actions.some((action) => action.status === "PROPOSED") ? (
                <p className="text-sm text-muted-foreground">
                  A consequential action was proposed. Confirm it on the original HR page. The assistant will not submit it.
                </p>
              ) : null}
            </div>
          ) : (
            <EmptyState title="Ask a question" description="The assistant retrieves authorized local records and labels generated answers." />
          )}
          <AssistantAskForm threadId={thread?.id} />
        </div>
      </div>
    </section>
  );
}

export default function AssistantPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AssistantContent searchParams={searchParams} />
    </Suspense>
  );
}
