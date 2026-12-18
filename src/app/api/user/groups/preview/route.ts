import { authorizeGroupApi } from "@/lib/groups/api-auth";
import { normalizeInviteCode } from "@/lib/groups/validation";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: Request) {
  const authorization = await authorizeGroupApi(request);
  if ("response" in authorization) return authorization.response;

  const code = normalizeInviteCode(new URL(request.url).searchParams.get("code"));
  if (!code) {
    return Response.json({ error: "Invalid invitation code." }, { status: 400 });
  }

  const group = await prisma.workspace.findFirst({
    where: { type: "GROUP", deletedAt: null, invitationCode: code },
    select: {
      id: true,
      name: true,
      invitationCode: true,
      _count: { select: { members: true } },
      members: {
        where: { role: "OWNER" },
        select: { user: { select: { name: true } } },
        take: 1,
      },
    },
  });
  if (!group) {
    return Response.json({ error: "Invitation code not found." }, { status: 404 });
  }

  return Response.json(
    {
      group: {
        id: group.id,
        name: group.name,
        joinCode: group.invitationCode,
        ownerName: group.members[0]?.user.name ?? "Pemilik grup",
        memberCount: group._count.members,
      },
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
