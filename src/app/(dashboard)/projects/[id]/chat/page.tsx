import { Suspense } from "react";
import Link from "next/link";
import {
  AcknowledgeAnnouncementButton,
  AnnouncementForm,
  ChannelCreateForm,
  ChannelMemberForm,
  ChannelMessageForm,
  WatchProjectButton,
} from "@/components/collaboration/collaboration-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  canAccessChannel,
  ensureDefaultChannel,
  isWatchingProject,
  listAnnouncementAcks,
  listChannelMessages,
  listProjectAnnouncements,
  listProjectChannels,
} from "@/db/queries/collaboration";
import { getProjectById, getProjectMembership, listProjectMembers } from "@/db/queries/projects";
import { requirePageAccess } from "@/lib/page-access";
import { canManageProject, canViewProject, isProjectAdmin } from "@/lib/project-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function ChatContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view this project." />
      </section>
    );
  }

  const { id } = await params;
  const raw = await searchParams;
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
        <EmptyState title="Project access required" description="Only project members can open project chat." />
      </section>
    );
  }

  await ensureDefaultChannel(project.id, access.user.id);
  const [channels, members, announcements, watching] = await Promise.all([
    listProjectChannels(project.id, access.user.id),
    listProjectMembers(project.id),
    listProjectAnnouncements(project.id),
    isWatchingProject(project.id, access.user.id),
  ]);
  const selectedId = firstValue(raw.channel) ?? channels[0]?.id;
  const selected = selectedId
    ? await canAccessChannel(selectedId, access.user.id, isProjectAdmin(access.user))
    : null;
  const messages = selected && selected.projectId === project.id ? await listChannelMessages(selected.id) : [];
  const manage = canManageProject(access.user, membership?.role ?? null);
  const announcementAcks = await Promise.all(
    announcements.map(async (announcement) => ({
      id: announcement.id,
      acked: (await listAnnouncementAcks(announcement.id)).some((ack) => ack.userId === access.user.id),
    })),
  );
  const ackById = new Map(announcementAcks.map((row) => [row.id, row.acked]));

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.key} chat`}
        description="Project channels, announcements, and membership-checked discussion."
        actions={<WatchProjectButton projectId={project.id} watching={watching} />}
      />
      <ProjectSectionNav projectId={project.id} current="chat" />
      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <aside className="space-y-3">
          <h2 className="text-sm font-medium">Channels</h2>
          <ul className="space-y-1 text-sm">
            {channels.map((channel) => (
              <li key={channel.id}>
                <Link
                  href={`/projects/${project.id}/chat?channel=${channel.id}`}
                  className={`block rounded-lg px-3 py-2 ${selected?.id === channel.id ? "bg-hover" : "hover:bg-hover"}`}
                >
                  {channel.name}
                  {channel.visibility === "PRIVATE" ? " · Private" : ""}
                </Link>
              </li>
            ))}
          </ul>
          {manage ? <ChannelCreateForm projectId={project.id} /> : null}
        </aside>
        <div className="space-y-4">
          {selected ? (
            <>
              <div>
                <h2 className="text-base font-semibold">{selected.name}</h2>
                <p className="text-sm text-muted-foreground">{selected.description ?? "No description"}</p>
              </div>
              {manage && selected.visibility === "PRIVATE" ? (
                <ChannelMemberForm
                  channelId={selected.id}
                  members={members.map((member) => ({ id: member.userId, label: member.name }))}
                />
              ) : null}
              <ul className="space-y-2">
                {messages.map((message) => (
                  <li key={message.id} className="rounded-xl border border-border p-3 text-sm">
                    <p className="font-medium">{message.authorName}</p>
                    <p className="whitespace-pre-wrap">{message.deletedAt ? "This message was deleted." : message.body}</p>
                  </li>
                ))}
              </ul>
              {messages.length === 0 ? (
                <EmptyState title="No messages yet" description="Start the conversation in this channel." />
              ) : null}
              <ChannelMessageForm channelId={selected.id} />
            </>
          ) : (
            <EmptyState title="Channel unavailable" description="This channel is private or does not exist." />
          )}
        </div>
      </div>
      <section className="space-y-3">
        <h2 className="text-base font-semibold">Announcements</h2>
        {manage ? <AnnouncementForm projectId={project.id} /> : null}
        {announcements.length === 0 ? (
          <EmptyState title="No announcements" description="Project announcements will appear here." />
        ) : (
          <ul className="space-y-3">
            {announcements.map((announcement) => (
              <li key={announcement.id} className="rounded-2xl border border-border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{announcement.title}</h3>
                  {announcement.pinned ? <Badge>Pinned</Badge> : null}
                  <Badge>{announcement.priority}</Badge>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm">{announcement.body}</p>
                <p className="mt-2 text-xs text-muted-foreground">{announcement.authorName ?? "System"}</p>
                {announcement.requiresAck && !ackById.get(announcement.id) ? (
                  <div className="mt-3">
                    <AcknowledgeAnnouncementButton announcementId={announcement.id} projectId={project.id} />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

export default function ProjectChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ChatContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
