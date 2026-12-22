import type { IssueProgress } from "@/lib/issue-progress";

export type HierarchyIssueRow = {
  id: string;
  projectId: string;
  parentId: string | null;
  issueKey: string;
  title: string;
  type: string;
  statusId: string;
  statusName: string;
  statusCategory: string;
  assigneeId: string | null;
  assigneeName: string | null;
  reporterId: string;
  sprintId: string | null;
};

export type IssueTreeNode = HierarchyIssueRow & {
  childCount: number;
  progress: IssueProgress;
  children: IssueTreeNode[];
};
