import { ModulePlaceholder } from "@/components/layout/module-placeholder";

export default function TimeTrackingPage() {
  return (
    <ModulePlaceholder
      title="Time Tracking"
      description="Task timers and manual time entries stay separate from attendance."
      emptyTitle="No time entries yet"
      emptyDescription="Task time tracking is scheduled for a later phase."
      anyOf={["issues.read", "employees.read_self"]}
    />
  );
}
