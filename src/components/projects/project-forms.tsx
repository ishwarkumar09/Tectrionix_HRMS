"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  archiveProjectAction,
  changeProjectStatusAction,
  createProjectAction,
  createWorkflowStatusAction,
  removeProjectMemberAction,
  updateProjectAction,
  upsertProjectMemberAction,
} from "@/actions/projects/projects";
import {
  createProjectComponentAction,
  createProjectLabelAction,
  createWorkflowTransitionAction,
  deleteWorkflowTransitionAction,
} from "@/actions/work/foundation";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, FormSuccess, Input, Select, Textarea } from "@/components/ui/field";
import { FormDialog, FormDialogActions } from "@/components/ui/form-dialog";
import {
  CAPACITY_AGGREGATIONS,
  ESTIMATION_METHODS,
  PROJECT_METHODOLOGIES,
  PROJECT_PRIORITIES,
  PROJECT_ROLES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  PROJECT_VISIBILITIES,
  WORKFLOW_CATEGORIES,
} from "@/lib/project-constants";
import {
  projectRoleLabel,
  projectStatusLabel,
  projectTypeLabel,
  workflowCategoryLabel,
} from "@/lib/status-labels";

type UserOption = { userId: string; label: string };
type IdOption = { id: string; label: string };

export function ProjectCreateForm({
  users,
  templates = [],
  departments = [],
  businessUnits = [],
}: {
  users: UserOption[];
  templates?: IdOption[];
  departments?: IdOption[];
  businessUnits?: IdOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await createProjectAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.push(`/projects/${result.data.id}`);
      router.refresh();
    });
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Create project</Button>
      <Dialog
        open={open}
        title="Create project"
        description="Add a project key, owners, dates, and delivery defaults."
        onClose={() => {
          if (!pending) {
            setOpen(false);
          }
        }}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Project name" htmlFor="project-name" required>
            <Input id="project-name" name="name" required />
          </Field>
          <Field label="Key" htmlFor="project-key" required hint="Short identifier, for example CORE.">
            <Input id="project-key" name="key" required />
          </Field>
          <Field label="Description" htmlFor="project-description">
            <Textarea id="project-description" name="description" />
          </Field>
          <Field label="Lead" htmlFor="project-lead">
            <Select id="project-lead" name="leadId" defaultValue="">
              <option value="">Lead: you</option>
              {users.map((user) => (
                <option key={user.userId} value={user.userId}>
                  {user.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Template" htmlFor="project-template">
              <Select id="project-template" name="templateId" defaultValue="">
                <option value="">No template</option>
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Type" htmlFor="project-type">
              <Select id="project-type" name="projectType" defaultValue="SOFTWARE">
                {PROJECT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {projectTypeLabel(type)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Status" htmlFor="project-status">
              <Select id="project-status" name="status" defaultValue="ACTIVE">
                {PROJECT_STATUSES.filter((status) => status !== "ARCHIVED").map((status) => (
                  <option key={status} value={status}>
                    {projectStatusLabel(status)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Methodology" htmlFor="project-methodology">
              <Select id="project-methodology" name="methodology" defaultValue="SCRUM">
                {PROJECT_METHODOLOGIES.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Priority" htmlFor="project-priority">
              <Select id="project-priority" name="priority" defaultValue="MEDIUM">
                {PROJECT_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Visibility" htmlFor="project-visibility">
              <Select id="project-visibility" name="visibility" defaultValue="MEMBERS">
                {PROJECT_VISIBILITIES.map((visibility) => (
                  <option key={visibility} value={visibility}>
                    {visibility === "MEMBERS" ? "Project members" : "Organization"}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Start date" htmlFor="project-start">
              <Input id="project-start" name="startDate" type="date" />
            </Field>
            <Field label="Target end date" htmlFor="project-end">
              <Input id="project-end" name="targetEndDate" type="date" />
            </Field>
            <Field label="Department" htmlFor="project-department">
              <Select id="project-department" name="departmentId" defaultValue="">
                <option value="">No department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Business unit" htmlFor="project-bu">
              <Select id="project-bu" name="businessUnitId" defaultValue="">
                <option value="">No business unit</option>
                {businessUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Creating..." : "Create project"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function ProjectSettingsForm({
  project,
  users,
  departments = [],
  businessUnits = [],
}: {
  project: {
    id: string;
    name: string;
    key: string;
    description: string | null;
    leadId: string | null;
    status: string;
    projectType: string;
    category: string | null;
    visibility: string;
    methodology: string;
    priority: string;
    startDate: string | null;
    targetEndDate: string | null;
    deadline: string | null;
    ownerId: string | null;
    managerId: string | null;
    productOwnerId: string | null;
    scrumMasterId: string | null;
    departmentId: string | null;
    businessUnitId: string | null;
    budget: string | null;
    currency: string;
    plannedEffortMinutes: number | null;
    defaultSprintDays: number;
    estimationMethod: string;
    capacityAggregation: string;
    dailyHours: number;
  };
  users: UserOption[];
  departments?: IdOption[];
  businessUnits?: IdOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("projectId", project.id);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await updateProjectAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage("Project saved.");
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Edit project"
      title="Project settings"
      description="Update project details, owners, dates, and delivery defaults."
      size="xl"
      triggerVariant="secondary"
    >
      {(close) => (
    <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
      <Field label="Project name" htmlFor="settings-name" required>
        <Input id="settings-name" name="name" required defaultValue={project.name} />
      </Field>
      <Field label="Key" htmlFor="settings-key" required>
        <Input id="settings-key" name="key" required defaultValue={project.key} />
      </Field>
      <Field label="Description" htmlFor="settings-description">
        <Textarea id="settings-description" name="description" defaultValue={project.description ?? ""} />
      </Field>
      <Field label="Lead" htmlFor="settings-lead">
        <Select id="settings-lead" name="leadId" defaultValue={project.leadId ?? ""}>
          <option value="">No lead</option>
          {users.map((user) => (
            <option key={user.userId} value={user.userId}>
              {user.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Status" htmlFor="settings-status">
          <Select id="settings-status" name="status" defaultValue={project.status}>
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {projectStatusLabel(status)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type" htmlFor="settings-type">
          <Select id="settings-type" name="projectType" defaultValue={project.projectType}>
            {PROJECT_TYPES.map((type) => (
              <option key={type} value={type}>
                {projectTypeLabel(type)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Methodology" htmlFor="settings-methodology">
          <Select id="settings-methodology" name="methodology" defaultValue={project.methodology}>
            {PROJECT_METHODOLOGIES.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Priority" htmlFor="settings-priority">
          <Select id="settings-priority" name="priority" defaultValue={project.priority}>
            {PROJECT_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Visibility" htmlFor="settings-visibility">
          <Select id="settings-visibility" name="visibility" defaultValue={project.visibility}>
            {PROJECT_VISIBILITIES.map((visibility) => (
              <option key={visibility} value={visibility}>
                {visibility === "MEMBERS" ? "Project members" : "Organization"}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Category" htmlFor="settings-category">
          <Input id="settings-category" name="category" defaultValue={project.category ?? ""} />
        </Field>
        <Field label="Start date" htmlFor="settings-start">
          <Input id="settings-start" name="startDate" type="date" defaultValue={project.startDate ?? ""} />
        </Field>
        <Field label="Target end date" htmlFor="settings-target">
          <Input
            id="settings-target"
            name="targetEndDate"
            type="date"
            defaultValue={project.targetEndDate ?? ""}
          />
        </Field>
        <Field label="Deadline" htmlFor="settings-deadline">
          <Input id="settings-deadline" name="deadline" type="date" defaultValue={project.deadline ?? ""} />
        </Field>
        <Field label="Owner" htmlFor="settings-owner">
          <Select id="settings-owner" name="ownerId" defaultValue={project.ownerId ?? ""}>
            <option value="">No owner</option>
            {users.map((user) => (
              <option key={user.userId} value={user.userId}>
                {user.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Project manager" htmlFor="settings-manager">
          <Select id="settings-manager" name="managerId" defaultValue={project.managerId ?? ""}>
            <option value="">No manager</option>
            {users.map((user) => (
              <option key={user.userId} value={user.userId}>
                {user.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Product owner" htmlFor="settings-po">
          <Select id="settings-po" name="productOwnerId" defaultValue={project.productOwnerId ?? ""}>
            <option value="">No product owner</option>
            {users.map((user) => (
              <option key={user.userId} value={user.userId}>
                {user.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Scrum master" htmlFor="settings-sm">
          <Select id="settings-sm" name="scrumMasterId" defaultValue={project.scrumMasterId ?? ""}>
            <option value="">No scrum master</option>
            {users.map((user) => (
              <option key={user.userId} value={user.userId}>
                {user.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Department" htmlFor="settings-department">
          <Select id="settings-department" name="departmentId" defaultValue={project.departmentId ?? ""}>
            <option value="">No department</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Business unit" htmlFor="settings-bu">
          <Select id="settings-bu" name="businessUnitId" defaultValue={project.businessUnitId ?? ""}>
            <option value="">No business unit</option>
            {businessUnits.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Budget" htmlFor="settings-budget">
          <Input id="settings-budget" name="budget" defaultValue={project.budget ?? ""} />
        </Field>
        <Field label="Currency" htmlFor="settings-currency">
          <Input id="settings-currency" name="currency" defaultValue={project.currency} />
        </Field>
        <Field label="Planned effort (minutes)" htmlFor="settings-effort">
          <Input
            id="settings-effort"
            name="plannedEffortMinutes"
            type="number"
            min={0}
            defaultValue={project.plannedEffortMinutes ?? ""}
          />
        </Field>
        <Field label="Default sprint days" htmlFor="settings-sprint-days">
          <Input
            id="settings-sprint-days"
            name="defaultSprintDays"
            type="number"
            min={1}
            defaultValue={project.defaultSprintDays}
          />
        </Field>
        <Field label="Estimation method" htmlFor="settings-estimation">
          <Select id="settings-estimation" name="estimationMethod" defaultValue={project.estimationMethod}>
            {ESTIMATION_METHODS.map((method) => (
              <option key={method} value={method}>
                {method.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Capacity aggregation"
          htmlFor="settings-capacity-aggregation"
          hint="Historical sprint totals stay unchanged. New capacity views use this setting. The default still sums parents and children."
        >
          <Select
            id="settings-capacity-aggregation"
            name="capacityAggregation"
            defaultValue={project.capacityAggregation}
          >
            {CAPACITY_AGGREGATIONS.map((strategy) => (
              <option key={strategy} value={strategy}>
                {strategy.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Daily hours" htmlFor="settings-daily-hours">
          <Input
            id="settings-daily-hours"
            name="dailyHours"
            type="number"
            min={1}
            max={24}
            defaultValue={project.dailyHours}
          />
        </Field>
      </div>
      <FormError message={error} />
      <FormSuccess message={message} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ConfirmButton
          label="Archive project"
          title="Archive this project?"
          description="Archived projects leave the active list. Issue history is retained."
          confirmLabel="Archive project"
          destructive
          disabled={pending}
          onConfirm={async () => {
            const result = await archiveProjectAction(project.id);
            if (!result.success) {
              setError(result.error);
              return;
            }
            router.push("/projects");
            router.refresh();
          }}
        />
        <FormDialogActions pending={pending} onCancel={close} submitLabel="Save project" />
      </div>
    </form>
      )}
    </FormDialog>
  );
}

export function ProjectMemberForm({
  projectId,
  users,
}: {
  projectId: string;
  users: UserOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await upsertProjectMemberAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Add member"
      title="Add or update member"
      description="Choose a person and their role on this project."
    >
      {(close) => (
    <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
      <Field label="Person" htmlFor="member-user" required>
        <Select id="member-user" name="userId" required defaultValue="">
          <option value="">Select person</option>
          {users.map((user) => (
            <option key={user.userId} value={user.userId}>
              {user.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Role" htmlFor="member-role">
        <Select id="member-role" name="role" defaultValue="MEMBER">
          {PROJECT_ROLES.map((role) => (
            <option key={role} value={role}>
              {projectRoleLabel(role)}
            </option>
          ))}
        </Select>
      </Field>
      <FormError message={error} />
      <FormSuccess message={message} />
      <FormDialogActions pending={pending} onCancel={close} submitLabel="Save member" />
    </form>
      )}
    </FormDialog>
  );
}

export function RemoveMemberButton({
  projectId,
  userId,
}: {
  projectId: string;
  userId: string;
}) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Remove"
      title="Remove this project member?"
      description="They will lose access to this project's issues and board."
      confirmLabel="Remove member"
      destructive
      onConfirm={async () => {
        await removeProjectMemberAction(projectId, userId);
        router.refresh();
      }}
    />
  );
}

export function WorkflowStatusForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await createWorkflowStatusAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Add status"
      title="Add workflow status"
      description="Create a status this project can use on the board."
      triggerVariant="secondary"
    >
      {(close) => (
    <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
      <Field label="Status name" htmlFor="status-name" required>
        <Input id="status-name" name="name" required />
      </Field>
      <Field label="Category" htmlFor="status-category">
        <Select id="status-category" name="category" defaultValue="TODO">
          {WORKFLOW_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {workflowCategoryLabel(category)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Color" htmlFor="status-color" hint="Optional display color for this status.">
        <Input id="status-color" name="color" />
      </Field>
      <FormError message={error} />
      <FormSuccess message={message} />
      <FormDialogActions pending={pending} onCancel={close} submitLabel="Add status" />
    </form>
      )}
    </FormDialog>
  );
}

export function ProjectLifecycleForm({
  projectId,
  status,
}: {
  projectId: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("projectId", projectId);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await changeProjectStatusAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage("Project status updated.");
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Update lifecycle"
      title="Project lifecycle"
      description="Change the project status."
      triggerVariant="secondary"
    >
      {(close) => (
    <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
      <Field label="Project status" htmlFor="lifecycle-status">
        <Select id="lifecycle-status" name="status" defaultValue={status}>
          {PROJECT_STATUSES.map((value) => (
            <option key={value} value={value}>
              {projectStatusLabel(value)}
            </option>
          ))}
        </Select>
      </Field>
      <FormError message={error} />
      <FormSuccess message={message} />
      <FormDialogActions pending={pending} onCancel={close} submitLabel="Update status" />
    </form>
      )}
    </FormDialog>
  );
}

export function ProjectLabelForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    startTransition(async () => {
      const result = await createProjectLabelAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Add label"
      title="Add label"
      description="Create a label that issues in this project can use."
      triggerVariant="secondary"
    >
      {(close) => (
    <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
      <Field label="Label name" htmlFor="label-name" required>
        <Input id="label-name" name="name" required />
      </Field>
      <FormError message={error} />
      <FormDialogActions pending={pending} onCancel={close} submitLabel="Add label" />
    </form>
      )}
    </FormDialog>
  );
}

export function ProjectComponentForm({
  projectId,
  users,
}: {
  projectId: string;
  users: UserOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    startTransition(async () => {
      const result = await createProjectComponentAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Add component"
      title="Add component"
      description="Create a component that issues in this project can use."
      triggerVariant="secondary"
    >
      {(close) => (
    <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
      <Field label="Component name" htmlFor="component-name" required>
        <Input id="component-name" name="name" required />
      </Field>
      <Field label="Description" htmlFor="component-description">
        <Textarea id="component-description" name="description" />
      </Field>
      <Field label="Component lead" htmlFor="component-lead">
        <Select id="component-lead" name="leadId" defaultValue="">
          <option value="">No lead</option>
          {users.map((user) => (
            <option key={user.userId} value={user.userId}>
              {user.label}
            </option>
          ))}
        </Select>
      </Field>
      <FormError message={error} />
      <FormDialogActions pending={pending} onCancel={close} submitLabel="Add component" />
    </form>
      )}
    </FormDialog>
  );
}

export function WorkflowTransitionForm({
  projectId,
  statuses,
}: {
  projectId: string;
  statuses: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    startTransition(async () => {
      const result = await createWorkflowTransitionAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Add transition"
      title="Add workflow transition"
      description="Allow issues to move from one status to another."
      triggerVariant="secondary"
    >
      {(close) => (
    <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
      <Field label="From status" htmlFor="transition-from">
        <Select id="transition-from" name="fromStatusId" defaultValue={statuses[0]?.id ?? ""}>
          {statuses.map((status) => (
            <option key={status.id} value={status.id}>
              {status.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="To status" htmlFor="transition-to">
        <Select id="transition-to" name="toStatusId" defaultValue={statuses[1]?.id ?? statuses[0]?.id ?? ""}>
          {statuses.map((status) => (
            <option key={status.id} value={status.id}>
              {status.name}
            </option>
          ))}
        </Select>
      </Field>
      <FormError message={error} />
      <FormDialogActions pending={pending} onCancel={close} submitLabel="Add transition" />
    </form>
      )}
    </FormDialog>
  );
}

export function DeleteTransitionButton({ transitionId }: { transitionId: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Remove"
      title="Remove this transition?"
      description="Issues will no longer be able to use this status change."
      confirmLabel="Remove transition"
      destructive
      onConfirm={async () => {
        await deleteWorkflowTransitionAction(transitionId);
        router.refresh();
      }}
    />
  );
}
