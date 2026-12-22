const ISSUE_KEY_PATTERN = /#([A-Z][A-Z0-9]{1,5}-\d+)/g;
const HASHTAG_PATTERN = /(^|\s)#([A-Za-z][A-Za-z0-9_-]{1,40})/g;

export function extractIssueKeys(body: string) {
  return [...new Set([...body.matchAll(ISSUE_KEY_PATTERN)].map((match) => match[1]))];
}

export function extractDiscussionTags(body: string) {
  const keys = new Set(extractIssueKeys(body));
  return [...body.matchAll(HASHTAG_PATTERN)]
    .map((match) => match[2])
    .filter((tag) => !keys.has(tag) && !/^[A-Z][A-Z0-9]{1,5}-\d+$/.test(tag));
}

export function mentionDisplayToken(name: string) {
  return name.toLowerCase().replaceAll(" ", "");
}

export function resolveMentionedUsers(
  body: string,
  users: Array<{ id: string; name: string; email: string }>,
  actorId: string,
) {
  const tokens = new Set(
    (body.match(/@([A-Za-z0-9._%+-]+(?:@[A-Za-z0-9.-]+\.[A-Za-z]{2,})?)/g) ?? []).map((token) =>
      token.slice(1).toLowerCase(),
    ),
  );
  return users.filter((user) => {
    if (user.id === actorId) {
      return false;
    }
    const email = user.email.toLowerCase();
    const local = email.split("@")[0] ?? "";
    return tokens.has(email) || tokens.has(local) || tokens.has(mentionDisplayToken(user.name));
  });
}

export function renderCommentBody(input: {
  body: string;
  issueLinks: Array<{ issueKey: string; issueId: string; projectId: string; visible: boolean }>;
}) {
  let html = input.body
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  for (const link of input.issueLinks) {
    const token = `#${link.issueKey}`;
    if (!html.includes(token)) {
      continue;
    }
    html = html.replaceAll(
      token,
      link.visible
        ? `<a href="/projects/${link.projectId}?issue=${link.issueId}">${token}</a>`
        : "#restricted",
    );
  }
  return html;
}

export const COMMENT_REACTION_EMOJIS = ["👍", "👀", "✅"] as const;
