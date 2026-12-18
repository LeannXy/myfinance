import "server-only";

import { getActiveAccount, hasTrustedOrigin, isMaintenanceRestricted } from "@/lib/auth/guards";
import { prisma } from "@/lib/db/prisma";

type GroupApiAuthorization =
  | { success: false; response: Response }
  | {
      success: true;
      account: NonNullable<Awaited<ReturnType<typeof getActiveAccount>>>;
    };

export async function authorizeGroupApi(
  request: Request,
  mutation = false,
): Promise<GroupApiAuthorization> {
  if (mutation && !hasTrustedOrigin(request)) {
    return {
      success: false,
      response: Response.json({ error: "Untrusted request origin." }, { status: 403 }),
    };
  }

  const account = await getActiveAccount(request.headers);
  if (!account) {
    return {
      success: false,
      response: Response.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (isMaintenanceRestricted(account)) {
    return {
      success: false,
      response: Response.json({ error: "The service is under maintenance." }, { status: 503 }),
    };
  }

  return { success: true, account };
}

export async function getGroupMembership(groupId: string, userId: string) {
  return prisma.workspaceMember.findFirst({
    where: {
      workspaceId: groupId,
      userId,
      workspace: { type: "GROUP", deletedAt: null },
    },
    select: { role: true },
  });
}

export function isGroupAdmin(role: string) {
  return role === "OWNER" || role === "ADMIN";
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
