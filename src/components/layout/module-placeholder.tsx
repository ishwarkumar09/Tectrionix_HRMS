import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requirePageAccess } from "@/lib/page-access";
import type { PermissionKey } from "@/lib/permission-catalog";

type ModulePlaceholderProps = {
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  anyOf?: PermissionKey[];
};

export async function ModulePlaceholder({
  title,
  description,
  emptyTitle,
  emptyDescription,
  anyOf,
}: ModulePlaceholderProps) {
  const access = await requirePageAccess(anyOf);

  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader
          title="Access denied"
          description="You do not have permission to view this page."
        />
        <EmptyState
          title="Permission required"
          description="Ask an administrator if you need access to this area."
        />
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <PageHeader title={title} description={description} />
      <EmptyState title={emptyTitle} description={emptyDescription} />
    </section>
  );
}
