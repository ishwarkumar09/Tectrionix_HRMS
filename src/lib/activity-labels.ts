const ACTIVITY_LABELS: Record<string, string> = {
  "issue.created": "Created",
  "issue.child_created": "Child created",
  "issue.updated": "Updated",
  "issue.parent_changed": "Parent changed",
  "issue.status_changed": "Status changed",
  "issue.assigned": "Assignee changed",
  "issue.commented": "Commented",
  "issue.linked": "Linked",
  "issue.child_linked": "Child linked",
  "issue.unlinked": "Unlinked",
  "issue.child_unlinked": "Child unlinked",
  "issue.deleted": "Deleted",
  "issue.child_deleted": "Child deleted",
  "issue.board_moved": "Moved on board",
  "issue.reordered": "Reordered",
  "issue.sprint_changed": "Sprint changed",
  "issue.completed_with_open_descendants": "Completed with open descendants",
  "issue.label_added": "Label added",
  "issue.dependency_created": "Dependency created",
  "issue.watched": "Watch started",
  "issue.unwatched": "Watch stopped",
  "file.attached": "File attached",
  "project.announced": "Announcement published",
};

export function activityActionLabel(action: string) {
  return ACTIVITY_LABELS[action] ?? action.replaceAll(".", " ").replaceAll("_", " ");
}
