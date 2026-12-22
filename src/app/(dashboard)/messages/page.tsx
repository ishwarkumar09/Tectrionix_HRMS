import { Suspense } from "react";
import Link from "next/link";
import { DirectMessageForm, StartConversationForm } from "@/components/collaboration/collaboration-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  countUnreadMessages,
  getConversationMembership,
  listConversationMessages,
  listMessageableUsers,
  listUserConversations,
  markConversationRead,
} from "@/db/queries/collaboration";
import { requirePageAccess } from "@/lib/page-access";
import { isProjectAdmin } from "@/lib/project-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function MessagesContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view messages." />
      </section>
    );
  }

  const raw = await searchParams;
  const conversationId = firstValue(raw.conversation) ?? "";
  const [conversations, people] = await Promise.all([
    listUserConversations(access.user.id),
    listMessageableUsers(access.user.id, isProjectAdmin(access.user)),
  ]);
  const withUnread = await Promise.all(
    conversations.map(async (conversation) => ({
      ...conversation,
      unread: await countUnreadMessages(conversation.id, access.user.id, conversation.lastReadAt),
    })),
  );
  const membership = conversationId ? await getConversationMembership(conversationId, access.user.id) : null;
  const messages = membership ? await listConversationMessages(conversationId) : [];
  if (membership) {
    await markConversationRead(conversationId, access.user.id);
  }
  const selected = withUnread.find((conversation) => conversation.id === conversationId);

  return (
    <section className="space-y-6">
      <PageHeader title="Messages" description="Direct conversations are visible only to their members." />
      <StartConversationForm users={people.map((person) => ({ id: person.id, label: `${person.name} · ${person.email}` }))} />
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <aside>
          {withUnread.length === 0 ? (
            <EmptyState title="No conversations" description="Start a direct message with a teammate." />
          ) : (
            <ul className="space-y-1 text-sm">
              {withUnread.map((conversation) => {
                const others = conversation.members.filter((member) => member.userId !== access.user.id);
                return (
                  <li key={conversation.id}>
                    <Link
                      href={`/messages?conversation=${conversation.id}`}
                      className={`block rounded-lg px-3 py-2 ${conversation.id === conversationId ? "bg-hover" : "hover:bg-hover"}`}
                    >
                      {others.map((member) => member.name).join(", ") || "Conversation"}
                      {conversation.unread > 0 ? ` · ${conversation.unread} unread` : ""}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
        <div className="space-y-4">
          {membership && selected ? (
            <>
              <h2 className="text-base font-semibold">
                {selected.members
                  .filter((member) => member.userId !== access.user.id)
                  .map((member) => member.name)
                  .join(", ")}
              </h2>
              <ul className="space-y-2">
                {messages.map((message) => (
                  <li key={message.id} className="rounded-xl border border-border p-3 text-sm">
                    <p className="font-medium">{message.authorName}</p>
                    <p className="whitespace-pre-wrap">{message.deletedAt ? "This message was deleted." : message.body}</p>
                  </li>
                ))}
              </ul>
              <DirectMessageForm conversationId={conversationId} />
            </>
          ) : conversationId ? (
            <EmptyState title="Conversation unavailable" description="You are not a member of this conversation." />
          ) : (
            <EmptyState title="Select a conversation" description="Choose a thread or start a new one." />
          )}
        </div>
      </div>
    </section>
  );
}

export default function MessagesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MessagesContent searchParams={searchParams} />
    </Suspense>
  );
}
