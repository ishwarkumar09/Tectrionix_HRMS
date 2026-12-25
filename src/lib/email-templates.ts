const APP_NAME = "Tectrionix Projects";

const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

type Tone = "neutral" | "info" | "success" | "warning" | "danger";

const TONES: Record<Tone, { background: string; text: string }> = {
  neutral: { background: "#f4f4f5", text: "#3f3f46" },
  info: { background: "#eff6ff", text: "#1d4ed8" },
  success: { background: "#f0fdf4", text: "#15803d" },
  warning: { background: "#fffbeb", text: "#b45309" },
  danger: { background: "#fef2f2", text: "#b91c1c" },
};

export type EmailContent = {
  subject: string;
  html: string;
  text: string;
};

type EmailLayout = {
  subject: string;
  badge: { label: string; tone: Tone };
  heading: string;
  greetingName?: string | null;
  paragraphs: string[];
  action: { label: string; url: string };
  /** Shown under the button, for example an expiry note. */
  note?: string;
  /** Prints the raw URL for people whose mail client blocks buttons. */
  showActionUrl?: boolean;
  footer: string;
};

export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function multiline(value: string) {
  return escapeHtml(value).replace(/\r?\n/g, "<br>");
}

// Mail clients drop stylesheets and modern layout, so this uses tables and
// inline styles only.
function renderEmail(input: EmailLayout): EmailContent {
  const tone = TONES[input.badge.tone];
  const url = escapeHtml(input.action.url);
  const greeting = input.greetingName ? `Hi ${input.greetingName},` : null;
  const bodyLines = [...(greeting ? [greeting] : []), ...input.paragraphs];

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(input.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.paragraphs[0] ?? input.heading)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f5;">
<tr>
<td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr>
<td style="padding:0 4px 16px;font-family:${FONT};font-size:16px;font-weight:700;color:#18181b;">${APP_NAME}</td>
</tr>
<tr>
<td style="padding:32px;background-color:#ffffff;border:1px solid #e4e4e7;border-radius:16px;font-family:${FONT};">
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
<tr>
<td bgcolor="${tone.background}" style="padding:4px 12px;background-color:${tone.background};border-radius:999px;font-family:${FONT};font-size:12px;line-height:18px;font-weight:600;color:${tone.text};">${escapeHtml(input.badge.label)}</td>
</tr>
</table>
<h1 style="margin:16px 0 12px;font-family:${FONT};font-size:22px;line-height:30px;font-weight:700;color:#09090b;">${escapeHtml(input.heading)}</h1>
${bodyLines
  .map(
    (line) =>
      `<p style="margin:0 0 12px;font-family:${FONT};font-size:15px;line-height:24px;color:#3f3f46;">${multiline(line)}</p>`,
  )
  .join("\n")}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;">
<tr>
<td align="center" bgcolor="#18181b" style="background-color:#18181b;border-radius:10px;mso-padding-alt:12px 24px;">
<a href="${url}" target="_blank" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;">${escapeHtml(input.action.label)}</a>
</td>
</tr>
</table>
${
  input.note
    ? `<p style="margin:20px 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:#71717a;">${multiline(input.note)}</p>`
    : ""
}
${
  input.showActionUrl
    ? `<p style="margin:12px 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:#71717a;">If the button does not work, copy this link into your browser:<br><a href="${url}" style="color:#1d4ed8;word-break:break-all;">${url}</a></p>`
    : ""
}
</td>
</tr>
<tr>
<td style="padding:20px 4px 0;font-family:${FONT};font-size:12px;line-height:18px;color:#71717a;">${escapeHtml(input.footer)}</td>
</tr>
</table>
</td>
</tr>
</table>
</body>
</html>`;

  const text = [
    ...bodyLines,
    `${input.action.label}: ${input.action.url}`,
    ...(input.note ? [input.note] : []),
  ].join("\n\n");

  return { subject: input.subject, html, text: `${text}\n` };
}

export function inviteEmail(input: { firstName: string; url: string }): EmailContent {
  return renderEmail({
    subject: `You are invited to ${APP_NAME}`,
    badge: { label: "Invitation", tone: "info" },
    heading: `Join ${APP_NAME}`,
    greetingName: input.firstName,
    paragraphs: [
      "You have been invited to the Tectrionix project portal. Set your password to activate your account and join your team.",
    ],
    action: { label: "Accept invite", url: input.url },
    note: "This invite expires in 7 days.",
    showActionUrl: true,
    footer: "If you were not expecting this invite, you can ignore this email.",
  });
}

const NOTIFICATION_BADGES: Record<string, { label: string; tone: Tone }> = {
  "issue.assigned": { label: "Assigned to you", tone: "info" },
  "issue.updated": { label: "Issue updated", tone: "neutral" },
  "issue.status_changed": { label: "Stage changed", tone: "info" },
  "issue.commented": { label: "New comment", tone: "neutral" },
  "issue.mentioned": { label: "Mention", tone: "info" },
  "issue.due_soon": { label: "Due soon", tone: "warning" },
  "issue.overdue": { label: "Overdue", tone: "danger" },
  "sprint.started": { label: "Sprint started", tone: "info" },
  "sprint.completed": { label: "Sprint completed", tone: "success" },
  "project.announcement": { label: "Announcement", tone: "info" },
  "leave.requested": { label: "Leave request", tone: "warning" },
  "leave.approved": { label: "Leave approved", tone: "success" },
  "leave.rejected": { label: "Leave rejected", tone: "danger" },
};

function notificationActionLabel(type: string, href: string) {
  if (href.includes("?issue=")) {
    return "View issue";
  }
  if (href.endsWith("/backlog")) {
    return "View sprint";
  }
  if (href.startsWith("/projects/")) {
    return "View project";
  }
  if (href === "/leave") {
    return type === "leave.requested" ? "Review request" : "View leave";
  }
  return "View notifications";
}

export function notificationEmail(input: {
  type: string;
  title: string;
  message: string;
  recipientName?: string | null;
  /** App-relative path, joined to baseUrl. */
  href: string;
  baseUrl: string;
}): EmailContent {
  return renderEmail({
    subject: input.title,
    badge: NOTIFICATION_BADGES[input.type] ?? { label: "Notification", tone: "neutral" },
    heading: input.title,
    greetingName: input.recipientName,
    paragraphs: [input.message],
    action: {
      label: notificationActionLabel(input.type, input.href),
      url: `${input.baseUrl.replace(/\/$/, "")}${input.href}`,
    },
    footer: `You received this email because of your ${APP_NAME} notification settings. Open Notifications in the app to change them.`,
  });
}
