"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { updateIssueScheduleAction } from "@/actions/views/views";
import { ScheduleForm } from "@/components/views/schedule-form";
import { addDays, barOffsetPercent, inclusiveDayCount, issueWindow } from "@/lib/schedule";

type TimelineIssue = {
  id: string;
  issueKey: string;
  title: string;
  startDate: string | null;
  dueDate: string | null;
  type: string;
  assigneeName: string | null;
};

export function TimelineBoard({
  issues,
  rangeStart,
  rangeEnd,
  canEdit,
}: {
  issues: TimelineIssue[];
  rangeStart: string;
  rangeEnd: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const dragStartX = useRef<number | null>(null);
  const trackWidth = useRef(1);
  const rangeDays = inclusiveDayCount(rangeStart, rangeEnd);

  async function shiftIssue(issue: TimelineIssue, days: number) {
    const window = issueWindow(issue);
    if (!window || !canEdit || days === 0) {
      return;
    }
    const formData = new FormData();
    formData.set("issueId", issue.id);
    formData.set("startDate", addDays(window.startDate, days));
    formData.set("dueDate", addDays(window.dueDate, days));
    const result = await updateIssueScheduleAction(formData);
    if (!result.success) {
      setMessage(result.error);
      return;
    }
    setMessage(`${issue.issueKey} moved by ${days} day${Math.abs(days) === 1 ? "" : "s"}. Dependent dates were not changed.`);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Range {rangeStart} → {rangeEnd}. Drag a scheduled bar to change its dates. Dependent work is never moved automatically.
      </p>
      {message ? <p className="text-sm">{message}</p> : null}
      <div className="overflow-x-auto rounded-2xl border border-border">
        <div className="min-w-[48rem] divide-y divide-border">
          {issues.map((issue) => {
            const window = issueWindow(issue);
            const left = window ? barOffsetPercent(rangeStart, rangeEnd, window.startDate) : 0;
            const endPercent = window
              ? barOffsetPercent(rangeStart, rangeEnd, addDays(window.dueDate, 1))
              : 0;
            const width = Math.max(2, endPercent - left);
            return (
              <div key={issue.id} className="grid gap-3 p-3 md:grid-cols-[16rem_1fr]">
                <div>
                  <p className="text-sm font-medium">
                    {issue.issueKey} · {issue.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {issue.type} · {issue.assigneeName ?? "Unassigned"}
                    {issue.type === "MILESTONE" ? " · Milestone" : ""}
                  </p>
                  <div className="mt-2">
                    <ScheduleForm
                      issueId={issue.id}
                      issueKey={issue.issueKey}
                      startDate={issue.startDate}
                      dueDate={issue.dueDate}
                      canEdit={canEdit}
                    />
                  </div>
                </div>
                <div
                  className="relative h-10 rounded-lg bg-hover"
                  onDragOver={(event) => event.preventDefault()}
                >
                  {window ? (
                    <button
                      type="button"
                      draggable={canEdit}
                      aria-label={`Reschedule ${issue.issueKey}`}
                      className="absolute top-2 h-6 rounded-md bg-foreground"
                      style={{ left: `${left}%`, width: `${width}%` }}
                      title={`${window.startDate} → ${window.dueDate}`}
                      onDragStart={(event) => {
                        dragStartX.current = event.clientX;
                        trackWidth.current = event.currentTarget.parentElement?.clientWidth ?? 1;
                      }}
                      onDragEnd={(event) => {
                        if (dragStartX.current === null) {
                          return;
                        }
                        const deltaPx = event.clientX - dragStartX.current;
                        const days = Math.round((deltaPx / trackWidth.current) * rangeDays);
                        dragStartX.current = null;
                        void shiftIssue(issue, days);
                      }}
                    />
                  ) : (
                    <p className="px-3 py-2 text-xs text-muted-foreground">Unscheduled</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
