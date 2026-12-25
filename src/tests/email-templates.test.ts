import { describe, expect, it } from "vitest";
import { inviteEmail, notificationEmail } from "@/lib/email-templates";

const baseUrl = "https://hrms.example.com/";

describe("email templates", () => {
  it("renders the invite as HTML with a plain-text fallback", () => {
    const url = "https://hrms.example.com/invite/token-1";
    const email = inviteEmail({ firstName: "Priya", url });
    expect(email.subject).toBe("You are invited to Tectrionix Projects");
    expect(email.html).toContain(`href="${url}"`);
    expect(email.html).toContain("Hi Priya,");
    expect(email.text).toContain(`Accept invite: ${url}`);
    expect(email.text).toContain("This invite expires in 7 days.");
    expect(email.text).not.toContain("<");
  });

  it("escapes user-written content in HTML", () => {
    const email = notificationEmail({
      type: "project.announcement",
      title: "<b>Launch</b>",
      message: '<script>alert("x")</script>\nSecond line',
      recipientName: "A & B",
      href: "/projects/p1",
      baseUrl,
    });
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<b>Launch</b>");
    expect(email.html).toContain("&lt;/script&gt;<br>Second line");
    expect(email.html).toContain("Hi A &amp; B,");
    expect(email.subject).toBe("<b>Launch</b>");
  });

  it.each([
    ["issue.assigned", "/projects/p1?issue=i1", "Assigned to you", "View issue"],
    ["sprint.started", "/projects/p1/backlog", "Sprint started", "View sprint"],
    ["project.announcement", "/projects/p1", "Announcement", "View project"],
    ["leave.requested", "/leave", "Leave request", "Review request"],
    ["leave.approved", "/leave", "Leave approved", "View leave"],
    ["something.new", "/notifications", "Notification", "View notifications"],
  ])("labels %s emails", (type, href, badge, action) => {
    const email = notificationEmail({
      type,
      title: "Title",
      message: "Message",
      href,
      baseUrl,
    });
    expect(email.html).toContain(`>${badge}</td>`);
    expect(email.html).toContain(`>${action}</a>`);
    expect(email.text).toContain(`${action}: https://hrms.example.com${href}`);
  });
});
