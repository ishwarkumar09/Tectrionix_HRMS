import { eq } from "drizzle-orm";
import { db } from "@/db";
import { employees, portalInvites, user } from "@/db/schema";
import { getInviteByTokenHash, getPendingInviteByEmail } from "@/db/queries/invites";
import { writeAuditLog } from "@/lib/audit";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import {
  createInviteToken,
  hashInviteToken,
  inviteExpiresAt,
  inviteUrl,
} from "@/lib/invite-token";
import { createEmployeeRecord } from "@/services/employees/create";

async function accountExists(email: string) {
  const [existingUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);
  if (existingUser) {
    return true;
  }
  const [existingEmployee] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.workEmail, email))
    .limit(1);
  return Boolean(existingEmployee);
}

async function deliverInvite(input: {
  email: string;
  firstName: string;
  token: string;
}) {
  const url = inviteUrl(env.NEXT_PUBLIC_APP_URL, input.token);
  const delivery = await sendEmail({
    to: input.email,
    subject: "You are invited to Tectrionix Projects",
    text: `Hi ${input.firstName},\n\nYou have been invited to the Tectrionix project portal. Open this link to set your password and join:\n\n${url}\n\nThis invite expires in 7 days.\n`,
  });
  return { url, delivery };
}

export async function createOrResendInvite(input: {
  actorId: string;
  firstName: string;
  lastName: string;
  email: string;
}) {
  const email = input.email.trim().toLowerCase();
  if (await accountExists(email)) {
    throw new Error("An account with that work email already exists.");
  }

  const token = createInviteToken();
  const tokenHash = hashInviteToken(token);
  const expiresAt = inviteExpiresAt();
  const existing = await getPendingInviteByEmail(email);

  const inviteId = existing
    ? existing.id
    : (
        await db
          .insert(portalInvites)
          .values({
            email,
            firstName: input.firstName,
            lastName: input.lastName,
            tokenHash,
            invitedBy: input.actorId,
            expiresAt,
          })
          .returning({ id: portalInvites.id })
      )[0]?.id;

  if (!inviteId) {
    throw new Error("Unable to create the invite.");
  }

  if (existing) {
    await db
      .update(portalInvites)
      .set({
        firstName: input.firstName,
        lastName: input.lastName,
        tokenHash,
        invitedBy: input.actorId,
        expiresAt,
        lastSentAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(portalInvites.id, existing.id));
  }

  const { url, delivery } = await deliverInvite({
    email,
    firstName: input.firstName,
    token,
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: existing ? "invite.resent" : "invite.created",
    entityType: "portal_invite",
    entityId: inviteId,
    afterData: { email, status: delivery.status },
  });

  return {
    id: inviteId,
    inviteUrl: url,
    emailStatus: delivery.status,
  };
}

export async function resendInvite(input: { actorId: string; inviteId: string }) {
  const [invite] = await db
    .select()
    .from(portalInvites)
    .where(eq(portalInvites.id, input.inviteId))
    .limit(1);
  if (!invite || invite.acceptedAt || invite.revokedAt) {
    throw new Error("That invite is no longer pending.");
  }
  return createOrResendInvite({
    actorId: input.actorId,
    firstName: invite.firstName,
    lastName: invite.lastName,
    email: invite.email,
  });
}

export async function revokeInvite(input: { actorId: string; inviteId: string }) {
  const [invite] = await db
    .select()
    .from(portalInvites)
    .where(eq(portalInvites.id, input.inviteId))
    .limit(1);
  if (!invite || invite.acceptedAt || invite.revokedAt) {
    throw new Error("That invite is no longer pending.");
  }

  await db
    .update(portalInvites)
    .set({
      revokedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(portalInvites.id, invite.id));

  await writeAuditLog({
    actorId: input.actorId,
    action: "invite.revoked",
    entityType: "portal_invite",
    entityId: invite.id,
    afterData: { email: invite.email },
  });
}

export async function getInvitePreview(token: string) {
  const invite = await getInviteByTokenHash(hashInviteToken(token));
  if (!invite || invite.revokedAt) {
    return { ok: false as const, error: "This invite is not valid." };
  }
  if (invite.acceptedAt) {
    return { ok: false as const, error: "This invite has already been used." };
  }
  if (invite.expiresAt.getTime() < Date.now()) {
    return { ok: false as const, error: "This invite has expired. Ask an administrator to send a new one." };
  }
  return {
    ok: true as const,
    invite: {
      email: invite.email,
      firstName: invite.firstName,
      lastName: invite.lastName,
    },
  };
}

export async function acceptInvite(input: {
  token: string;
  password: string;
}) {
  if (input.password.length < 12) {
    throw new Error("Password must be at least 12 characters.");
  }

  const invite = await getInviteByTokenHash(hashInviteToken(input.token));
  if (!invite || invite.revokedAt) {
    throw new Error("This invite is not valid.");
  }
  if (invite.acceptedAt) {
    throw new Error("This invite has already been used.");
  }
  if (invite.expiresAt.getTime() < Date.now()) {
    throw new Error("This invite has expired. Ask an administrator to send a new one.");
  }
  if (await accountExists(invite.email)) {
    throw new Error("An account with that work email already exists.");
  }

  const created = await createEmployeeRecord({
    actorId: invite.invitedBy,
    password: input.password,
    historyNote: "Joined from a portal invite",
    data: {
      firstName: invite.firstName,
      lastName: invite.lastName,
      workEmail: invite.email,
      phone: null,
      employeeCode: "",
      departmentId: null,
      designationId: null,
      managerId: null,
      secondaryManagerId: null,
      joiningDate: new Date().toISOString().slice(0, 10),
      confirmationDate: null,
      probationEndDate: null,
      employmentType: "FULL_TIME",
      employmentStatus: "ACTIVE",
      workLocation: "OFFICE",
      legalEntityId: null,
      officeId: null,
      businessUnitId: null,
      costCenterId: null,
      jobGradeId: null,
      jobLevelId: null,
    },
  });

  await db
    .update(portalInvites)
    .set({
      acceptedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(portalInvites.id, invite.id));

  await writeAuditLog({
    actorId: invite.invitedBy,
    action: "invite.accepted",
    entityType: "portal_invite",
    entityId: invite.id,
    afterData: { email: invite.email, employeeId: created.id },
  });

  return { email: invite.email };
}
