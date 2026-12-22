import { describe, expect, it } from "vitest";
import {
  extractDiscussionTags,
  extractIssueKeys,
  renderCommentBody,
  resolveMentionedUsers,
} from "@/lib/collaboration";

describe("collaboration parsing", () => {
  it("extracts issue keys without treating ordinary hashtags as records", () => {
    expect(extractIssueKeys("See #CORE-1 and #frontend")).toEqual(["CORE-1"]);
    expect(extractDiscussionTags("See #CORE-1 and #frontend")).toEqual(["frontend"]);
  });

  it("resolves mentions and skips the author", () => {
    const users = [
      { id: "a", name: "Super Admin", email: "admin@tectrionix.local" },
      { id: "b", name: "Demo Lead", email: "lead@tectrionix.local" },
    ];
    expect(resolveMentionedUsers("Please review @DemoLead", users, "a").map((user) => user.id)).toEqual(["b"]);
    expect(resolveMentionedUsers("Note to @SuperAdmin", users, "a")).toEqual([]);
  });

  it("hides inaccessible issue titles in references", () => {
    expect(
      renderCommentBody({
        body: "Blocked by #CORE-9",
        issueLinks: [{ issueKey: "CORE-9", issueId: "id", projectId: "p", visible: false }],
      }),
    ).toContain("#restricted");
  });

  it("links visible issue references and escapes HTML", () => {
    const html = renderCommentBody({
      body: "See #CORE-1 <script>",
      issueLinks: [{ issueKey: "CORE-1", issueId: "issue-1", projectId: "proj-1", visible: true }],
    });
    expect(html).toContain('href="/projects/proj-1?issue=issue-1"');
    expect(html).toContain("&lt;script&gt;");
  });
});
