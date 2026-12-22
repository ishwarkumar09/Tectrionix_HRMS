import { formatIssueProgress, type IssueProgress } from "@/lib/issue-progress";

export function IssueProgressMeter({
  progress,
  compact = false,
}: {
  progress: IssueProgress;
  compact?: boolean;
}) {
  const label = formatIssueProgress(progress);
  if (!label) {
    return null;
  }

  return (
    <div className={compact ? "space-y-1" : "space-y-1.5"}>
      <p className={compact ? "text-xs text-muted-foreground" : "text-sm text-muted-foreground"}>
        {label}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-border">
        <div
          className="h-full bg-primary"
          style={{ width: `${Math.min(100, progress.percent)}%` }}
        />
      </div>
    </div>
  );
}
