import { ModulePlaceholder } from "@/components/layout/module-placeholder";

export default function ReportsPage() {
  return (
    <ModulePlaceholder
      title="Reports"
      description="Role-scoped attendance, leave, project, and time reports."
      emptyTitle="No reports yet"
      emptyDescription="Analytics are scheduled for a later phase. This page does not show sample metrics."
      anyOf={["reports.read"]}
    />
  );
}
