"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addIssueCommentAction } from "@/actions/issues/issues";
import {
  deleteIssueCommentAction,
  editIssueCommentAction,
  toggleCommentReactionAction,
} from "@/actions/collaboration/collaboration";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { COMMENT_REACTION_EMOJIS, mentionDisplayToken, renderCommentBody } from "@/lib/collaboration";

type MemberOption = { id: string; name: string; email: string };
type IssueLink = { issueKey: string; issueId: string; projectId: string; visible: boolean };

type CommentRow = {
  id: string;
  parentId?: string | null;
  body: string;
  authorId?: string;
  authorName: string;
  editedAt?: Date | string | null;
  deletedAt?: Date | string | null;
  createdAt: Date | string;
  reactions?: Array<{ userId: string; emoji: string }>;
  issueLinks?: IssueLink[];
};

export function IssueCommentThread({
  issueId,
  comments,
  canComment,
  currentUserId,
  members = [],
}: {
  issueId: string;
  comments: CommentRow[];
  canComment: boolean;
  currentUserId: string;
  members?: MemberOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const mentionQuery = useMemo(() => {
    const match = draft.match(/@([A-Za-z0-9._-]*)$/);
    return match?.[1]?.toLowerCase() ?? null;
  }, [draft]);
  const mentionMatches =
    mentionQuery === null
      ? []
      : members.filter(
          (member) =>
            member.name.toLowerCase().includes(mentionQuery) ||
            mentionDisplayToken(member.name).includes(mentionQuery) ||
            member.email.toLowerCase().includes(mentionQuery),
        );

  function submit(event: FormEvent<HTMLFormElement>, parentId?: string | null) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("issueId", issueId);
    if (parentId) {
      formData.set("parentId", parentId);
    }
    setError(null);
    startTransition(async () => {
      const result = await addIssueCommentAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setDraft("");
      setReplyTo(null);
      router.refresh();
    });
  }

  const roots = comments.filter((comment) => !comment.parentId);
  const children = (parentId: string) => comments.filter((comment) => comment.parentId === parentId);

  function renderComment(comment: CommentRow, nested = false) {
    const html = renderCommentBody({
      body: comment.body,
      issueLinks: comment.issueLinks ?? [],
    });
    return (
      <li key={comment.id} className={`rounded-xl border border-border p-3 ${nested ? "ml-6" : ""}`}>
        <p className="font-medium">
          {comment.authorName}
          {comment.editedAt ? <span className="ml-2 text-xs text-muted-foreground">Edited</span> : null}
        </p>
        <p className="whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: html }} />
        <div className="mt-2 flex flex-wrap gap-2">
          {COMMENT_REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="rounded-lg border border-border px-2 py-1 text-xs"
              aria-label={`React with ${emoji}`}
              onClick={() => {
                const formData = new FormData();
                formData.set("commentId", comment.id);
                formData.set("emoji", emoji);
                startTransition(async () => {
                  await toggleCommentReactionAction(formData);
                  router.refresh();
                });
              }}
            >
              {emoji} {(comment.reactions ?? []).filter((reaction) => reaction.emoji === emoji).length}
            </button>
          ))}
          {canComment && !comment.deletedAt ? (
            <button type="button" className="text-xs underline" onClick={() => setReplyTo(comment.id)}>
              Reply
            </button>
          ) : null}
          {comment.authorId === currentUserId && !comment.deletedAt ? (
            <>
              <button
                type="button"
                className="text-xs underline"
                onClick={() => {
                  const next = window.prompt("Edit comment", comment.body);
                  if (!next) return;
                  const formData = new FormData();
                  formData.set("commentId", comment.id);
                  formData.set("body", next);
                  startTransition(async () => {
                    await editIssueCommentAction(formData);
                    router.refresh();
                  });
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className="text-xs underline"
                onClick={() => {
                  const formData = new FormData();
                  formData.set("commentId", comment.id);
                  startTransition(async () => {
                    await deleteIssueCommentAction(formData);
                    router.refresh();
                  });
                }}
              >
                Delete
              </button>
            </>
          ) : null}
        </div>
        {replyTo === comment.id ? (
          <form onSubmit={(event) => submit(event, comment.id)} className="mt-3 space-y-2">
            <Field label="Reply" htmlFor={`reply-${comment.id}`} required>
              <Textarea id={`reply-${comment.id}`} name="body" required />
            </Field>
            <Button type="submit" variant="secondary" loading={pending}>
              Reply
            </Button>
          </form>
        ) : null}
        {children(comment.id).length > 0 ? (
          <ul className="mt-3 space-y-2">{children(comment.id).map((child) => renderComment(child, true))}</ul>
        ) : null}
      </li>
    );
  }

  return (
    <section className="mt-6">
      <h3 className="text-sm font-medium text-foreground">Comments</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Mention a project member with @Name. Reference work with #CORE-1. Ordinary hashtags stay discussion tags.
      </p>
      <ul className="mt-2 space-y-2 text-sm">{roots.map((comment) => renderComment(comment))}</ul>
      {canComment ? (
        <form onSubmit={(event) => submit(event)} className="mt-3 space-y-3">
          <Field
            label="Comment"
            htmlFor="issue-comment"
            required
            hint="Type @ to mention a project member."
          >
            <Textarea
              id="issue-comment"
              name="body"
              required
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </Field>
          {mentionMatches.length > 0 ? (
            <ul className="rounded-xl border border-border p-2 text-sm" role="listbox" aria-label="Mention suggestions">
              {mentionMatches.slice(0, 6).map((member) => (
                <li key={member.id}>
                  <button
                    type="button"
                    className="w-full rounded-lg px-2 py-1 text-left hover:bg-hover"
                    onClick={() =>
                      setDraft((current) => current.replace(/@([A-Za-z0-9._-]*)$/, `@${mentionDisplayToken(member.name)} `))
                    }
                  >
                    {member.name} · {member.email}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <Button type="submit" variant="secondary" loading={pending}>
            Comment
          </Button>
        </form>
      ) : null}
      {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
    </section>
  );
}
