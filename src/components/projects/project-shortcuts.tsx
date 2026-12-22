"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function ProjectShortcuts({ projectId }: { projectId: string }) {
  const router = useRouter();

  useEffect(() => {
    function isTypingTarget(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) {
        return;
      }
      if (event.key === "c") {
        event.preventDefault();
        window.dispatchEvent(new Event("tectrionix:create-issue"));
      }
      if (event.key === "b") {
        router.push(`/projects/${projectId}/board`);
      }
      if (event.key === "i") {
        router.push(`/projects/${projectId}`);
      }
      if (event.key === "l") {
        router.push(`/projects/${projectId}/backlog`);
      }
      if (event.key === "s") {
        router.push(`/projects/${projectId}/standup`);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [projectId, router]);

  return (
    <p className="text-xs text-muted-foreground">
      Shortcuts: C create issue, B board, I issues, L backlog, S standup.
    </p>
  );
}
