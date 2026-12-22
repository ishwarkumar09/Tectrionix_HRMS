"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addCompanyDocumentVersionAction,
  approveGeneratedDocumentAction,
  createCompanyDocumentAction,
  createDocumentTemplateAction,
  generateDocumentAction,
  signGeneratedDocumentAction,
  submitGeneratedDocumentAction,
} from "@/actions/experience/documents";
import {
  closePollAction,
  createAnnouncementAction,
  createPollAction,
  createRecognitionAction,
  createSuggestionAction,
  createSurveyAction,
  createSurveyQuestionAction,
  publishAnnouncementAction,
  archiveAnnouncementAction,
  reviewSuggestionAction,
  setSurveyStatusAction,
  submitSurveyAction,
  votePollAction,
} from "@/actions/experience/engagement";
import {
  addTicketCommentAction,
  createKnowledgeArticleAction,
  createTicketAction,
  escalateOverdueTicketsAction,
  publishKnowledgeArticleAction,
  rateTicketAction,
  updateTicketAction,
} from "@/actions/experience/helpdesk";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import {
  DOCUMENT_TEMPLATE_KINDS,
  DOCUMENT_VISIBILITIES,
  KNOWLEDGE_STATUSES,
  SUGGESTION_STATUSES,
  SURVEY_KINDS,
  SURVEY_QUESTION_KINDS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  experienceStatusLabel,
} from "@/lib/experience-constants";

type Option = { id: string; label: string };

function useActionForm(
  action: (formData: FormData) => Promise<{ success: boolean; error?: string }>,
  onSuccess?: () => void,
) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    startTransition(async () => {
      const result = await action(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to save.");
        return;
      }
      form.reset();
      onSuccess?.();
      router.refresh();
    });
  }

  return { pending, error, onSubmit };
}

function ActionButton({
  label,
  pendingLabel,
  action,
}: {
  label: string;
  pendingLabel: string;
  action: () => Promise<{ success: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await action();
            if (!result.success) {
              setError(result.error ?? "Unable to save.");
              return;
            }
            router.refresh();
          });
        }}
      >
        {pending ? pendingLabel : label}
      </Button>
      <FormError message={error} />
    </div>
  );
}

export function SurveyCreateForm() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button onClick={() => setOpen(true)}>New survey</Button>
      <Dialog open={open} title="New survey" onClose={() => setOpen(false)}>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            setError(null);
            startTransition(async () => {
              const result = await createSurveyAction(formData);
              if (!result.success) {
                setError(result.error ?? "Unable to save.");
                return;
              }
              setOpen(false);
              router.push(`/experience/surveys/${result.data.id}`);
              router.refresh();
            });
          }}
        >
          <Field label="Title" htmlFor="survey-title" required>
            <Input id="survey-title" name="title" required />
          </Field>
          <Field label="Description" htmlFor="survey-description">
            <Textarea id="survey-description" name="description" />
          </Field>
          <Field label="Kind" htmlFor="survey-kind">
            <Select id="survey-kind" name="kind" defaultValue="PULSE">
              {SURVEY_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {experienceStatusLabel(kind)}
                </option>
              ))}
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isAnonymous" /> Anonymous responses
          </label>
          <Field label="Opens on" htmlFor="survey-opens">
            <Input id="survey-opens" name="opensOn" type="date" />
          </Field>
          <Field label="Closes on" htmlFor="survey-closes">
            <Input id="survey-closes" name="closesOn" type="date" />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Create survey"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function SurveyQuestionForm({ surveyId }: { surveyId: string }) {
  const { pending, error, onSubmit } = useActionForm(createSurveyQuestionAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-3">
      <input type="hidden" name="surveyId" value={surveyId} />
      <Field label="Question" htmlFor={`prompt-${surveyId}`} required>
        <Input id={`prompt-${surveyId}`} name="prompt" required />
      </Field>
      <Field label="Type" htmlFor={`kind-${surveyId}`}>
        <Select id={`kind-${surveyId}`} name="kind" defaultValue="RATING">
          {SURVEY_QUESTION_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {experienceStatusLabel(kind)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Options" htmlFor={`options-${surveyId}`} hint="One option per line for single choice.">
        <Textarea id={`options-${surveyId}`} name="options" />
      </Field>
      <div className="sm:col-span-3">
        <FormError message={error} />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add question"}
        </Button>
      </div>
    </form>
  );
}

export function SurveyStatusActions({ surveyId, status }: { surveyId: string; status: string }) {
  if (status === "DRAFT" || status === "CLOSED") {
    return (
      <ActionButton
        label="Open survey"
        pendingLabel="Opening…"
        action={() => setSurveyStatusAction(surveyId, "OPEN")}
      />
    );
  }
  if (status === "OPEN") {
    return (
      <ActionButton
        label="Close survey"
        pendingLabel="Closing…"
        action={() => setSurveyStatusAction(surveyId, "CLOSED")}
      />
    );
  }
  return null;
}

export function SurveyRespondForm({
  surveyId,
  questions,
}: {
  surveyId: string;
  questions: Array<{ id: string; prompt: string; kind: string; options: string | null }>;
}) {
  const { pending, error, onSubmit } = useActionForm(submitSurveyAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="surveyId" value={surveyId} />
      {questions.map((question) => (
        <Field key={question.id} label={question.prompt} htmlFor={`q-${question.id}`} required>
          {question.kind === "TEXT" ? (
            <Textarea id={`q-${question.id}`} name={`text-${question.id}`} required />
          ) : question.kind === "SINGLE" ? (
            <Select id={`q-${question.id}`} name={`text-${question.id}`} required>
              <option value="">Select</option>
              {(question.options ?? "")
                .split("\n")
                .map((option) => option.trim())
                .filter(Boolean)
                .map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
            </Select>
          ) : (
            <Select id={`q-${question.id}`} name={`rating-${question.id}`} required>
              <option value="">Select</option>
              {Array.from({ length: question.kind === "ENPS" ? 11 : 5 }, (_, index) =>
                question.kind === "ENPS" ? index : index + 1,
              ).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ))}
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Submitting…" : "Submit survey"}
      </Button>
    </form>
  );
}

export function SuggestionCreateForm() {
  const { pending, error, onSubmit } = useActionForm(createSuggestionAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <Field label="Title" htmlFor="suggestion-title" required>
        <Input id="suggestion-title" name="title" required />
      </Field>
      <Field label="Suggestion" htmlFor="suggestion-body" required>
        <Textarea id="suggestion-body" name="body" required />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isAnonymous" /> Submit anonymously
      </label>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Submit suggestion"}
      </Button>
    </form>
  );
}

export function SuggestionReviewForm({ suggestionId }: { suggestionId: string }) {
  const { pending, error, onSubmit } = useActionForm(reviewSuggestionAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="suggestionId" value={suggestionId} />
      <Select name="status" defaultValue="REVIEWED">
        {SUGGESTION_STATUSES.map((status) => (
          <option key={status} value={status}>
            {experienceStatusLabel(status)}
          </option>
        ))}
      </Select>
      <Input name="reviewNotes" placeholder="Review notes" />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save review"}
      </Button>
      <div className="sm:col-span-3">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function RecognitionCreateForm({
  employees,
  badges,
}: {
  employees: Option[];
  badges: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(createRecognitionAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <Field label="Colleague" htmlFor="recognition-to" required>
        <Select id="recognition-to" name="toEmployeeId" required>
          <option value="">Select employee</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Badge" htmlFor="recognition-badge">
        <Select id="recognition-badge" name="badgeId">
          <option value="">No badge</option>
          {badges.map((badge) => (
            <option key={badge.id} value={badge.id}>
              {badge.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Message" htmlFor="recognition-message" required>
        <Textarea id="recognition-message" name="message" required />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send recognition"}
      </Button>
    </form>
  );
}

export function AnnouncementCreateForm() {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createAnnouncementAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>New announcement</Button>
      <Dialog open={open} title="New announcement" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Title" htmlFor="announcement-title" required>
            <Input id="announcement-title" name="title" required />
          </Field>
          <Field label="Body" htmlFor="announcement-body" required>
            <Textarea id="announcement-body" name="body" required />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save draft"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function AnnouncementPublishButton({ id }: { id: string }) {
  return (
    <ActionButton
      label="Publish"
      pendingLabel="Publishing…"
      action={() => publishAnnouncementAction(id)}
    />
  );
}

export function AnnouncementArchiveButton({ id }: { id: string }) {
  return (
    <ActionButton
      label="Archive"
      pendingLabel="Archiving…"
      action={() => archiveAnnouncementAction(id)}
    />
  );
}

export function PollCreateForm() {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createPollAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>New poll</Button>
      <Dialog open={open} title="New poll" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Question" htmlFor="poll-question" required>
            <Input id="poll-question" name="question" required />
          </Field>
          <Field label="Options" htmlFor="poll-options" required hint="One option per line.">
            <Textarea id="poll-options" name="options" required />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Create poll"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function PollVoteForm({
  pollId,
  options,
}: {
  pollId: string;
  options: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(votePollAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="pollId" value={pollId} />
      <Field label="Your vote" htmlFor={`vote-${pollId}`}>
        <Select id={`vote-${pollId}`} name="optionId" required>
          <option value="">Select</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Vote"}
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function PollCloseButton({ pollId }: { pollId: string }) {
  return (
    <ActionButton label="Close poll" pendingLabel="Closing…" action={() => closePollAction(pollId)} />
  );
}

export function TicketCreateForm({ categories }: { categories: Option[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-4 rounded-2xl border border-border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setError(null);
        startTransition(async () => {
          const result = await createTicketAction(formData);
          if (!result.success) {
            setError(result.error ?? "Unable to save.");
            return;
          }
          router.push(`/helpdesk/tickets/${result.data.id}`);
          router.refresh();
        });
      }}
    >
      <Field label="Category" htmlFor="ticket-category">
        <Select id="ticket-category" name="categoryId">
          <option value="">General</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Subject" htmlFor="ticket-subject" required>
        <Input id="ticket-subject" name="subject" required />
      </Field>
      <Field label="Description" htmlFor="ticket-description" required>
        <Textarea id="ticket-description" name="description" required />
      </Field>
      <Field label="Priority" htmlFor="ticket-priority">
        <Select id="ticket-priority" name="priority" defaultValue="MEDIUM">
          {TICKET_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {experienceStatusLabel(priority)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Attachment" htmlFor="ticket-file">
        <Input id="ticket-file" name="file" type="file" />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isConfidential" /> Confidential grievance
      </label>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Create ticket"}
      </Button>
    </form>
  );
}

export function TicketUpdateForm({
  ticketId,
  status,
  priority,
  assigneeEmployeeId,
  employees,
}: {
  ticketId: string;
  status: string;
  priority: string;
  assigneeEmployeeId: string | null;
  employees: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(updateTicketAction);
  return (
    <form
      key={`${ticketId}-${status}-${priority}-${assigneeEmployeeId ?? "none"}`}
      onSubmit={onSubmit}
      className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-4"
    >
      <input type="hidden" name="ticketId" value={ticketId} />
      <Field label="Status" htmlFor="ticket-status">
        <Select id="ticket-status" name="status" defaultValue={status}>
          {TICKET_STATUSES.map((value) => (
            <option key={value} value={value}>
              {experienceStatusLabel(value)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Priority" htmlFor="ticket-update-priority">
        <Select id="ticket-update-priority" name="priority" defaultValue={priority}>
          {TICKET_PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {experienceStatusLabel(value)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Assignee" htmlFor="ticket-assignee">
        <Select id="ticket-assignee" name="assigneeEmployeeId" defaultValue={assigneeEmployeeId ?? ""}>
          <option value="">Unassigned</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Update ticket"}
        </Button>
      </div>
      <div className="sm:col-span-4">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function TicketCommentForm({
  ticketId,
  allowInternal,
}: {
  ticketId: string;
  allowInternal: boolean;
}) {
  const { pending, error, onSubmit } = useActionForm(addTicketCommentAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="ticketId" value={ticketId} />
      <Field label="Comment" htmlFor="ticket-comment" required>
        <Textarea id="ticket-comment" name="body" required />
      </Field>
      {allowInternal ? (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="isInternal" /> Internal note
        </label>
      ) : null}
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add comment"}
      </Button>
    </form>
  );
}

export function TicketRateForm({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const rating = Number(new FormData(event.currentTarget).get("rating"));
        setError(null);
        startTransition(async () => {
          const result = await rateTicketAction(ticketId, rating);
          if (!result.success) {
            setError(result.error ?? "Unable to save.");
            return;
          }
          router.refresh();
        });
      }}
    >
      <Field label="Satisfaction" htmlFor="ticket-rating">
        <Select id="ticket-rating" name="rating" defaultValue="5">
          {[1, 2, 3, 4, 5].map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Rate resolution"}
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function EscalateOverdueButton() {
  return (
    <ActionButton
      label="Escalate overdue"
      pendingLabel="Escalating…"
      action={() => escalateOverdueTicketsAction()}
    />
  );
}

export function KnowledgeCreateForm() {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createKnowledgeArticleAction, () =>
    setOpen(false),
  );
  return (
    <>
      <Button onClick={() => setOpen(true)}>New article</Button>
      <Dialog open={open} title="New knowledge article" onClose={() => setOpen(false)} size="lg">
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Title" htmlFor="kb-title" required>
            <Input id="kb-title" name="title" required />
          </Field>
          <Field label="Category" htmlFor="kb-category" required>
            <Input id="kb-category" name="category" defaultValue="General" required />
          </Field>
          <Field label="Body" htmlFor="kb-body" required>
            <Textarea id="kb-body" name="body" required />
          </Field>
          <Field label="Status" htmlFor="kb-status">
            <Select id="kb-status" name="status" defaultValue="PUBLISHED">
              {KNOWLEDGE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {experienceStatusLabel(status)}
                </option>
              ))}
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isFaq" /> Show in FAQ
          </label>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save article"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function KnowledgePublishButton({ id }: { id: string }) {
  return (
    <ActionButton
      label="Publish"
      pendingLabel="Publishing…"
      action={() => publishKnowledgeArticleAction(id)}
    />
  );
}

export function CompanyDocumentCreateForm({ categories }: { categories: Option[] }) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createCompanyDocumentAction, () =>
    setOpen(false),
  );
  return (
    <>
      <Button onClick={() => setOpen(true)}>Upload document</Button>
      <Dialog open={open} title="Upload company document" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Title" htmlFor="doc-title" required>
            <Input id="doc-title" name="title" required />
          </Field>
          <Field label="Category" htmlFor="doc-category">
            <Select id="doc-category" name="categoryId">
              <option value="">Uncategorized</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Visibility" htmlFor="doc-visibility">
            <Select id="doc-visibility" name="visibility" defaultValue="ORGANIZATION">
              {DOCUMENT_VISIBILITIES.map((value) => (
                <option key={value} value={value}>
                  {experienceStatusLabel(value)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Expires on" htmlFor="doc-expires">
            <Input id="doc-expires" name="expiresOn" type="date" />
          </Field>
          <Field label="File" htmlFor="doc-file" required>
            <Input id="doc-file" name="file" type="file" required />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Upload"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function CompanyDocumentVersionForm({ documentId }: { documentId: string }) {
  const { pending, error, onSubmit } = useActionForm(addCompanyDocumentVersionAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="documentId" value={documentId} />
      <Field label="New version" htmlFor="doc-version-file" required>
        <Input id="doc-version-file" name="file" type="file" required />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Add version"}
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function DocumentTemplateCreateForm() {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createDocumentTemplateAction, () =>
    setOpen(false),
  );
  return (
    <>
      <Button onClick={() => setOpen(true)}>New template</Button>
      <Dialog open={open} title="New document template" onClose={() => setOpen(false)} size="lg">
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Name" htmlFor="template-name" required>
            <Input id="template-name" name="name" required />
          </Field>
          <Field label="Kind" htmlFor="template-kind">
            <Select id="template-kind" name="kind" defaultValue="EXPERIENCE_LETTER">
              {DOCUMENT_TEMPLATE_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {experienceStatusLabel(kind)}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Body"
            htmlFor="template-body"
            required
            hint="Use {{firstName}}, {{lastName}}, {{employeeCode}}, {{designation}}, {{department}}, {{joiningDate}}, {{today}}."
          >
            <Textarea id="template-body" name="body" required />
          </Field>
          <FormError message={error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save template"}
          </Button>
        </form>
      </Dialog>
    </>
  );
}

export function GenerateDocumentForm({
  templates,
  employees,
}: {
  templates: Option[];
  employees: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-4"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setError(null);
        startTransition(async () => {
          const result = await generateDocumentAction(formData);
          if (!result.success) {
            setError(result.error ?? "Unable to save.");
            return;
          }
          router.push(`/documents/generated/${result.data.id}`);
          router.refresh();
        });
      }}
    >
      <Field label="Template" htmlFor="generate-template" required>
        <Select id="generate-template" name="templateId" required>
          <option value="">Select template</option>
          {templates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Employee" htmlFor="generate-employee" required>
        <Select id="generate-employee" name="employeeId" required>
          <option value="">Select employee</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Title" htmlFor="generate-title" required>
        <Input id="generate-title" name="title" required />
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Generating…" : "Generate PDF"}
        </Button>
      </div>
      <div className="sm:col-span-4">
        <FormError message={error} />
      </div>
    </form>
  );
}

export function GeneratedDocumentActions({
  documentId,
  status,
}: {
  documentId: string;
  status: string;
}) {
  if (status === "DRAFT") {
    return (
      <ActionButton
        label="Submit for approval"
        pendingLabel="Submitting…"
        action={() => submitGeneratedDocumentAction(documentId)}
      />
    );
  }
  if (status === "PENDING_APPROVAL") {
    return (
      <ActionButton
        label="Approve"
        pendingLabel="Approving…"
        action={() => approveGeneratedDocumentAction(documentId)}
      />
    );
  }
  return null;
}

export function SignDocumentForm({ documentId }: { documentId: string }) {
  const { pending, error, onSubmit } = useActionForm(signGeneratedDocumentAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="documentId" value={documentId} />
      <Field label="Type your name to acknowledge" htmlFor="signed-name" required>
        <Input id="signed-name" name="signedName" required />
      </Field>
      <FormError message={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Record acknowledgement"}
      </Button>
    </form>
  );
}
