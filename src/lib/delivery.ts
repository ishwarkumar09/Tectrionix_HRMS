export function linkedWorkProgress(
  items: Array<{ statusCategory?: string | null }>,
) {
  const total = items.length;
  const completed = items.filter((item) => item.statusCategory === "DONE").length;
  return {
    total,
    completed,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

export function riskSeverity(probability: number, impact: number) {
  const score = probability * impact;
  if (score >= 16) return "CRITICAL";
  if (score >= 10) return "HIGH";
  if (score >= 5) return "MEDIUM";
  return "LOW";
}

export function generateReleaseNotes(input: {
  name: string;
  version: string;
  issues: Array<{ issueKey: string; title: string; statusCategory?: string | null; type?: string }>;
}) {
  const completed = input.issues.filter((issue) => issue.statusCategory === "DONE");
  const unresolved = input.issues.filter((issue) => issue.statusCategory !== "DONE");
  const bugs = unresolved.filter((issue) => issue.type === "BUG");
  const lines = [
    `${input.name} (${input.version})`,
    "",
    "Completed work",
    ...(completed.length === 0
      ? ["- None"]
      : completed.map((issue) => `- ${issue.issueKey} ${issue.title}`)),
    "",
    "Unresolved work",
    ...(unresolved.length === 0
      ? ["- None"]
      : unresolved.map((issue) => `- ${issue.issueKey} ${issue.title}`)),
    "",
    `Unresolved bugs: ${bugs.length}`,
  ];
  return lines.join("\n");
}

export function releaseReadiness(input: {
  unresolvedCount: number;
  unresolvedBugs: number;
  checklistDone: number;
  checklistTotal: number;
  failedTests: number;
}) {
  if (input.unresolvedBugs > 0 || input.failedTests > 0) {
    return "AT_RISK";
  }
  if (input.unresolvedCount > 0 || input.checklistDone < input.checklistTotal) {
    return "IN_PROGRESS";
  }
  return "READY";
}

export function nextTestCaseKey(existingKeys: string[], projectKey: string) {
  const prefix = `${projectKey}-TC-`;
  const numbers = existingKeys
    .filter((key) => key.startsWith(prefix))
    .map((key) => Number(key.slice(prefix.length)))
    .filter((value) => Number.isFinite(value));
  const next = (numbers.length === 0 ? 0 : Math.max(...numbers)) + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

export function canConvertFailedTest(status: string, bugIssueId: string | null) {
  return status === "FAIL" && !bugIssueId;
}
