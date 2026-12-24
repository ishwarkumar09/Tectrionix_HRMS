import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { portalInvites, user } from "@/db/schema";

export async function listPendingInvites() {
  return db
    .select({
      id: portalInvites.id,
      email: portalInvites.email,
      firstName: portalInvites.firstName,
      lastName: portalInvites.lastName,
      expiresAt: portalInvites.expiresAt,
      lastSentAt: portalInvites.lastSentAt,
      invitedByName: user.name,
    })
    .from(portalInvites)
    .innerJoin(user, eq(portalInvites.invitedBy, user.id))
    .where(and(isNull(portalInvites.acceptedAt), isNull(portalInvites.revokedAt)))
    .orderBy(desc(portalInvites.lastSentAt));
}

export async function getPendingInviteByEmail(email: string) {
  const [row] = await db
    .select()
    .from(portalInvites)
    .where(
      and(
        eq(portalInvites.email, email),
        isNull(portalInvites.acceptedAt),
        isNull(portalInvites.revokedAt),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function getInviteByTokenHash(tokenHash: string) {
  const [row] = await db
    .select()
    .from(portalInvites)
    .where(eq(portalInvites.tokenHash, tokenHash))
    .limit(1);
  return row ?? null;
}
