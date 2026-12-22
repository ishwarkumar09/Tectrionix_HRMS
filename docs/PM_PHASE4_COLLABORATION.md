# Phase 4 — Collaboration

Closeout date: 22 Dec 2026

Phase 4 adds threaded issue discussion, project channels, direct messages, private attachments, announcements, project watching, and a project activity stream on top of existing issues, membership, and notifications.

## 1. Features implemented

- Threaded issue comments with reply, edit, and soft delete
- `@` mention autocomplete for project members
- `#ISSUE-KEY` references that hide inaccessible titles
- Ordinary hashtags remain discussion tags
- Comment reactions
- Project watch and unwatch
- Project activity stream with actor, action, timestamp, and issue link
- Project channels with public and private visibility
- Default General channel
- Direct messages with membership checks and unread counts
- Private project attachments with authorized download
- Project announcements with pin and optional acknowledgment

## 2. Existing features reused

- Issue comments table and existing comment notifications
- Issue watchers
- Project membership and comment permissions
- Activity logs
- Private disk storage pattern used by other HRMS files
- In-app notification writer and dedupe keys

## 3. Routes added

- `/projects/[id]/chat`
- `/projects/[id]/documents`
- `/projects/[id]/activity`
- `/messages`
- `/api/project-files/[id]`

## 4. Routes modified

- `/projects/[id]` — threaded comments, attachments, Chat, Documents, and Activity navigation
- Project section navigation now includes Chat, Documents, and Activity
- Work Management navigation now includes Messages

## 5. Database migrations

- `drizzle/0022_misty_living_tribunal.sql`
- `issue_comments.parent_id`, `edited_at`, `deleted_at`
- New tables: `comment_reactions`, `comment_mentions`, `project_watchers`, `project_channels`, `channel_members`, `channel_messages`, `dm_conversations`, `dm_members`, `dm_messages`, `project_attachments`, `project_announcements`, `announcement_acks`

## 6. Services added

- `src/lib/collaboration.ts`
- `src/db/queries/collaboration.ts`
- `src/actions/collaboration/collaboration.ts`
- `saveProjectFile` / `readProjectFile` in `src/lib/document-storage.ts`

## 7. Shared components added

- `src/components/issues/issue-comment-thread.tsx`
- `src/components/collaboration/collaboration-forms.tsx`

## 8. Permission changes

Project membership is required for chat, documents, activity, and attachments. Private channels require channel membership. Direct messages require conversation membership. Comment edit and delete are limited to the author or a project manager. Mention notifications are limited to project members.

## 9. Integration changes

None. Chat uses server actions and refresh. No external messaging provider was added.

## 10. Tests added

- `src/tests/collaboration.test.ts`
- Navigation test updated for Messages

## 11. Test results

- `npm run typecheck` passed
- `npm run lint` passed
- `npm test` passed: 28 files, 180 tests
- `npm run build` passed: 137 routes, including `/projects/[id]/chat`, `/projects/[id]/documents`, `/projects/[id]/activity`, `/messages`, and `/api/project-files/[id]`

## 12. Browser workflows tested

Logged in as Super Admin:

- CORE-1 comment posted with `#CORE-2` rendered as a link and `#frontend` left as a discussion tag
- Threaded reply `Threaded reply on CORE-1.` persisted
- Thumbs-up reaction count became 1
- CORE chat created the General channel and posted `Sprint 1 coordination note for CORE.`
- Announcement `CORE sprint reminder` published and pinned
- Project watch persisted
- Activity stream showed the new CORE-1 comments
- Direct conversation with Demo Lead started and message `Direct message check for CORE collaboration.` persisted
- Documents page listed `phase4-note.txt`
- Unauthenticated download returned 401; authenticated download returned the file body

## 13. Known limitations

- Chat and messages refresh after each action; there is no websocket or typing indicator
- Comment edit uses a browser prompt
- Mention suggestions show name and email
- Channel search, pin, reactions, and message edit are not complete
- Direct message edit and delete are not complete
- Browser file-picker upload was not exercised; download authorization was verified with a stored private file
- Next.js hydration overlay on `AppShell` still appears in development

## 14. Outstanding decisions

- Whether chat should later use server-sent events
- Whether private channel membership should be self-join or manager-assigned only

## 15. Next phase plan

Phase 5: meeting management, notes, action items, sprint ceremonies connected to existing standups, unified calendar architecture, and Google or Microsoft calendar only after real credentials are available.
