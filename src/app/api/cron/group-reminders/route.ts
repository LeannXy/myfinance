import { getJakartaDateParts, isBillingDueOn, parseBillingSchedule } from "@/lib/groups/billing-schedule";
import { sendGroupContributionReminderEmail } from "@/lib/auth/email";
import { isValidGroupReminderToken } from "@/lib/groups/reminder-token";
import { prisma } from "@/lib/db/prisma";

function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

async function claimDelivery(
  workspaceId: string,
  userId: string,
  dueOn: Date,
  now: Date,
) {
  try {
    await prisma.groupReminderDelivery.create({
      data: { workspaceId, userId, dueOn, status: "SENDING", attemptedAt: now },
    });
    return true;
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
  }

  const delivery = await prisma.groupReminderDelivery.findUnique({
    where: { workspaceId_userId_dueOn: { workspaceId, userId, dueOn } },
    select: { id: true, status: true },
  });
  if (!delivery || delivery.status === "SENT") return false;

  const staleAttempt = new Date(now.getTime() - 30 * 60 * 1000);
  const claimed = await prisma.groupReminderDelivery.updateMany({
    where: {
      id: delivery.id,
      OR: [
        { status: "PENDING" },
        { status: "FAILED" },
        { status: "SENDING", attemptedAt: { lt: staleAttempt } },
      ],
    },
    data: { status: "SENDING", attemptedAt: now, lastError: null },
  });
  return claimed.count === 1;
}

export async function POST(request: Request) {
  const secret = process.env.GROUP_REMINDER_CRON_SECRET;
  if (!secret) {
    return Response.json({ error: "Group reminder worker is not configured." }, { status: 503 });
  }
  if (!isValidGroupReminderToken(request, secret)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const { year, month, isoDate } = getJakartaDateParts(now);
  const dateStart = new Date(`${isoDate}T00:00:00.000Z`);
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const nextMonthStart = new Date(Date.UTC(year, month, 1));
  const dueDate = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  }).format(now);
  const groups = await prisma.workspace.findMany({
    where: {
      type: "GROUP",
      deletedAt: null,
      monthlyTarget: { not: null },
    },
    select: {
      id: true,
      name: true,
      monthlyTarget: true,
      billingSchedule: true,
      members: {
        select: {
          userId: true,
          role: true,
          user: { select: { email: true, emailVerified: true } },
        },
      },
    },
  });

  const dueGroups = groups.filter((group) => {
    const schedule = parseBillingSchedule(group.billingSchedule);
    return schedule !== null && isBillingDueOn(schedule, isoDate);
  });
  const groupUrl = new URL("/dashboard/kas-bersama", process.env.BETTER_AUTH_URL).toString();
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const group of dueGroups) {
    const schedule = parseBillingSchedule(group.billingSchedule);
    const target = Number(group.monthlyTarget?.toString() ?? 0);
    if (!schedule || target <= 0) continue;

    const approvedIncome = await prisma.financeTransaction.groupBy({
      by: ["createdByUserId"],
      where: {
        workspaceId: group.id,
        type: "INCOME",
        reviewStatus: "APPROVED",
        occurredOn: { gte: monthStart, lt: nextMonthStart },
      },
      _sum: { amount: true },
    });
    const paidByUserId = new Map(
      approvedIncome.map((row) => [row.createdByUserId, Number(row._sum.amount?.toString() ?? 0)]),
    );

    for (const member of group.members) {
      const paid = paidByUserId.get(member.userId) ?? 0;
      if (member.role === "VIEWER" || !member.user.emailVerified || paid >= target) {
        skipped += 1;
        continue;
      }

      const claimed = await claimDelivery(group.id, member.userId, dateStart, now);
      if (!claimed) {
        skipped += 1;
        continue;
      }

      try {
        await sendGroupContributionReminderEmail({
          email: member.user.email,
          groupName: group.name,
          target,
          paid,
          dueDate,
          groupUrl,
        });
        await prisma.groupReminderDelivery.update({
          where: {
            workspaceId_userId_dueOn: {
              workspaceId: group.id,
              userId: member.userId,
              dueOn: dateStart,
            },
          },
          data: { status: "SENT", sentAt: new Date(), lastError: null },
        });
        sent += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Email delivery failed.";
        await prisma.groupReminderDelivery.update({
          where: {
            workspaceId_userId_dueOn: {
              workspaceId: group.id,
              userId: member.userId,
              dueOn: dateStart,
            },
          },
          data: { status: "FAILED", lastError: message.slice(0, 500) },
        });
        console.error("Group contribution reminder failed.", {
          groupId: group.id,
          userId: member.userId,
          error: message,
        });
        failed += 1;
      }
    }
  }

  const result = { date: isoDate, dueGroups: dueGroups.length, sent, skipped, failed };
  return Response.json(result, { status: failed ? 503 : 200 });
}
