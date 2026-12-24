export type IssueChangeSnapshot = {
  title: string;
  description: string | null;
  type: string;
  priority: string;
  statusId: string;
  parentId: string | null;
  assigneeId: string | null;
  storyPoints: number | null;
  estimateMinutes: number | null;
  remainingEstimateMinutes: number | null;
  startDate: string | null;
  dueDate: string | null;
};

const FIELD_LABELS: Array<{ key: keyof IssueChangeSnapshot; label: string }> = [
  { key: "title", label: "title" },
  { key: "description", label: "description" },
  { key: "type", label: "type" },
  { key: "priority", label: "priority" },
  { key: "parentId", label: "parent" },
  { key: "assigneeId", label: "assignee" },
  { key: "storyPoints", label: "story points" },
  { key: "estimateMinutes", label: "estimate" },
  { key: "remainingEstimateMinutes", label: "remaining estimate" },
  { key: "startDate", label: "start date" },
  { key: "dueDate", label: "due date" },
];

export function changedIssueFields(
  before: IssueChangeSnapshot,
  after: IssueChangeSnapshot,
) {
  return FIELD_LABELS.filter(({ key }) => (before[key] ?? null) !== (after[key] ?? null)).map(
    ({ label }) => label,
  );
}

export function issueUpdateMessage(input: {
  actorName: string;
  issueKey: string;
  title: string;
  fields: string[];
}) {
  const fieldText =
    input.fields.length === 0
      ? "details"
      : input.fields.length === 1
        ? input.fields[0]
        : `${input.fields.slice(0, -1).join(", ")} and ${input.fields.at(-1)}`;
  return `${input.actorName} updated ${fieldText} on ${input.issueKey} · ${input.title}.`;
}

export function issueStatusMessage(input: {
  actorName: string;
  issueKey: string;
  title: string;
  fromStatusName: string;
  toStatusName: string;
}) {
  return `${input.actorName} moved ${input.issueKey} · ${input.title} from ${input.fromStatusName} to ${input.toStatusName}.`;
}
