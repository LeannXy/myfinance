import type { Prisma } from "@/generated/prisma/client";
import { parseBillingSchedule } from "@/lib/groups/billing-schedule";

export const groupDetailsInclude = {
  members: {
    include: { user: { select: { name: true, email: true } } },
    orderBy: { joinedAt: "asc" },
  },
  transactions: {
    include: {
      createdBy: { select: { name: true, email: true } },
    },
    orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
  },
  bankAccounts: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.WorkspaceInclude;

type GroupWithDetails = Prisma.WorkspaceGetPayload<{ include: typeof groupDetailsInclude }>;

export function serializeGroup(
  group: GroupWithDetails,
  currentUserId: string,
  currentUserName: string,
) {
  const currentMembership = group.members.find((member) => member.user.email && member.userId === currentUserId);
  const isAdmin = currentMembership?.role === "OWNER" || currentMembership?.role === "ADMIN";
  const ownerName =
    group.members.find((member) => member.role === "OWNER")?.user.name ?? "Pemilik grup";

  return {
    id: group.id,
    name: group.name,
    description: group.description ?? "",
    joinCode: isAdmin ? group.invitationCode ?? "" : "",
    ownerName,
    role: isAdmin ? "ADMIN" as const : "MEMBER" as const,
    currentUserRole: currentMembership?.role ?? "MEMBER",
    currentUser: currentUserName,
    members: group.members.map((member) => ({
      ...(isAdmin ? { userId: member.userId } : {}),
      isCurrentUser: member.userId === currentUserId,
      name: member.user.name,
      contact: member.user.email,
      role: member.role,
      joinedAt: member.joinedAt.toISOString(),
    })),
    transactions: group.transactions.map((transaction) => ({
      id: transaction.id,
      title: transaction.description,
      amount: Number(transaction.amount.toString()),
      type: transaction.type === "INCOME" ? "income" as const : "expense" as const,
      category: transaction.category,
      date: transaction.occurredOn.toISOString().slice(0, 10),
      createdBy: transaction.createdBy.name,
      createdByContact: transaction.createdBy.email,
      method: transaction.paymentMethod,
      note: transaction.note,
      status: transaction.reviewStatus,
      ...(transaction.proofData && transaction.proofMimeType && transaction.proofFileName
        ? {
            proof: {
              fileName: transaction.proofFileName,
              imageDataUrl: `data:${transaction.proofMimeType};base64,${Buffer.from(transaction.proofData).toString("base64")}`,
            },
          }
        : {}),
      ...(transaction.reviewNote ? { reviewNote: transaction.reviewNote } : {}),
    })),
    monthlyTarget: group.monthlyTarget === null ? null : Number(group.monthlyTarget.toString()),
    contributionCycle: group.contributionCycle === "MONTHLY" ? "monthly" as const : "anytime" as const,
    billingSchedule: parseBillingSchedule(group.billingSchedule),
    qris:
      group.qrisImage && group.qrisFileName && group.qrisMimeType
        ? {
            fileName: group.qrisFileName,
            imageDataUrl: `data:${group.qrisMimeType};base64,${Buffer.from(group.qrisImage).toString("base64")}`,
          }
        : null,
    bankAccounts: group.bankAccounts.map((account) => ({
      id: account.id,
      bankName: account.bankName,
      accountNumber: account.accountNumber,
      accountHolder: account.accountHolder,
    })),
  };
}
