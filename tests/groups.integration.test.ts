import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { getJakartaDateParts } from "@/lib/groups/billing-schedule";

const enabled = process.env.AUTH_INTEGRATION === "1";
const integrationDescribe = enabled ? describe : describe.skip;
const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const mailpitURL = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";
const password = "test-password-123";
const ownerEmail = `otw-group-owner-${randomUUID()}@example.test`;
const memberEmail = `otw-group-member-${randomUUID()}@example.test`;

type GroupModules = {
  auth: (typeof import("@/lib/auth"))["auth"];
  prisma: (typeof import("@/lib/db/prisma"))["prisma"];
  groupsGet: (typeof import("@/app/api/user/groups/route"))["GET"];
  groupsPost: (typeof import("@/app/api/user/groups/route"))["POST"];
  groupPreviewGet: (typeof import("@/app/api/user/groups/preview/route"))["GET"];
  groupJoinPost: (typeof import("@/app/api/user/groups/join/route"))["POST"];
  groupGet: (typeof import("@/app/api/user/groups/[groupId]/route"))["GET"];
  groupPatch: (typeof import("@/app/api/user/groups/[groupId]/route"))["PATCH"];
  groupInviteReset: (typeof import("@/app/api/user/groups/[groupId]/invitation-code/route"))["POST"];
  groupMemberDelete: (typeof import("@/app/api/user/groups/[groupId]/members/[userId]/route"))["DELETE"];
  groupExportGet: (typeof import("@/app/api/user/groups/[groupId]/export/route"))["GET"];
  groupReminderPost: (typeof import("@/app/api/cron/group-reminders/route"))["POST"];
  groupTransactionPost: (typeof import("@/app/api/user/groups/[groupId]/transactions/route"))["POST"];
  groupTransactionReview: (typeof import("@/app/api/user/groups/[groupId]/transactions/[transactionId]/route"))["PATCH"];
  categoriesGet: (typeof import("@/app/api/user/categories/route"))["GET"];
  categoriesPost: (typeof import("@/app/api/user/categories/route"))["POST"];
};

let modules: GroupModules | undefined;
const createdUserIds: string[] = [];

function getCookieHeader(response: Response) {
  return response.headers
    .getSetCookie()
    .map((value) => value.split(";", 1)[0])
    .join("; ");
}

async function postAuth(path: string, body: Record<string, string>) {
  if (!modules) throw new Error("Group integration modules are not initialized.");
  return modules.auth.handler(
    new Request(`${baseURL}/api/auth/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL },
      body: JSON.stringify(body),
    }),
  );
}

async function waitForOtp(recipient: string) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const listResponse = await fetch(`${mailpitURL}/api/v1/messages`);
    if (!listResponse.ok) throw new Error(`Mailpit returned ${listResponse.status}.`);
    const list = (await listResponse.json()) as { messages?: Array<{ ID: string; To?: unknown }> };

    for (const message of list.messages ?? []) {
      if (!JSON.stringify(message.To ?? "").includes(recipient)) continue;
      const messageResponse = await fetch(
        `${mailpitURL}/api/v1/message/${encodeURIComponent(message.ID)}`,
      );
      if (!messageResponse.ok) continue;
      const details = (await messageResponse.json()) as { Text?: string; HTML?: string };
      const otp = `${details.Text ?? ""} ${details.HTML ?? ""}`.match(/(?:^|\D)(\d{6})(?:\D|$)/)?.[1];
      if (otp) return otp;
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No verification OTP email arrived for ${recipient}.`);
}

async function createVerifiedUser(name: string, email: string) {
  const signUp = await postAuth("sign-up/email", { name, email, password });
  expect(signUp.ok).toBe(true);

  if (!modules) throw new Error("Group integration modules are not initialized.");
  const user = await modules.prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`User ${email} was not created.`);
  createdUserIds.push(user.id);

  const verify = await postAuth("email-otp/verify-email", { email, otp: await waitForOtp(email) });
  expect(verify.ok).toBe(true);
  const login = await postAuth("sign-in/email", { email, password });
  expect(login.ok).toBe(true);
  return { user, cookie: getCookieHeader(login) };
}

integrationDescribe("database-backed shared groups", () => {
  it("isolates group access and requires admin approval before cash is counted", async () => {
    process.env.DATABASE_URL ??=
      "postgresql://otw_test:otw_test@localhost:5432/otw_test?schema=public";
    process.env.BETTER_AUTH_SECRET ??=
      "integration-test-secret-with-at-least-32-characters";
    process.env.GROUP_REMINDER_CRON_SECRET ??=
      "integration-reminder-secret-with-at-least-32-characters";
    process.env.BETTER_AUTH_URL = baseURL;
    process.env.SMTP_HOST ??= "127.0.0.1";
    process.env.SMTP_PORT ??= "1025";
    process.env.SMTP_FROM ??= "OTW <noreply@otw.local>";

    modules = {
      auth: (await import("@/lib/auth")).auth,
      prisma: (await import("@/lib/db/prisma")).prisma,
      groupsGet: (await import("@/app/api/user/groups/route")).GET,
      groupsPost: (await import("@/app/api/user/groups/route")).POST,
      groupPreviewGet: (await import("@/app/api/user/groups/preview/route")).GET,
      groupJoinPost: (await import("@/app/api/user/groups/join/route")).POST,
      groupGet: (await import("@/app/api/user/groups/[groupId]/route")).GET,
      groupPatch: (await import("@/app/api/user/groups/[groupId]/route")).PATCH,
      groupInviteReset: (await import("@/app/api/user/groups/[groupId]/invitation-code/route")).POST,
      groupMemberDelete: (await import("@/app/api/user/groups/[groupId]/members/[userId]/route")).DELETE,
      groupExportGet: (await import("@/app/api/user/groups/[groupId]/export/route")).GET,
      groupReminderPost: (await import("@/app/api/cron/group-reminders/route")).POST,
      groupTransactionPost: (await import("@/app/api/user/groups/[groupId]/transactions/route")).POST,
      groupTransactionReview: (await import("@/app/api/user/groups/[groupId]/transactions/[transactionId]/route")).PATCH,
      categoriesGet: (await import("@/app/api/user/categories/route")).GET,
      categoriesPost: (await import("@/app/api/user/categories/route")).POST,
    };

    const owner = await createVerifiedUser("Kas Group Owner", ownerEmail);
    const member = await createVerifiedUser("Kas Group Member", memberEmail);

    const createResponse = await modules.groupsPost(
      new Request(`${baseURL}/api/user/groups`, {
        method: "POST",
        headers: { cookie: owner.cookie, origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({
          name: "Kas Integrasi",
          description: "Grup untuk integration test.",
          monthlyTarget: "250000",
          contributionCycle: "monthly",
        }),
      }),
    );
    expect(createResponse.status).toBe(201);
    const created = (await createResponse.json()) as {
      group: { id: string; joinCode: string; role: string };
    };
    expect(created.group.role).toBe("ADMIN");
    expect(created.group.joinCode).toMatch(/^KSK-[A-Z0-9]{10}$/);

    const settingsResponse = await modules.groupPatch(
      new Request(`${baseURL}/api/user/groups/${created.group.id}`, {
        method: "PATCH",
        headers: { cookie: owner.cookie, origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({
          billingSchedule: { frequency: "DAILY" },
          qris: {
            fileName: "qris-kas.png",
            imageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
          },
          bankAccounts: [{
            bankName: "BCA",
            accountNumber: "001234567890",
            accountHolder: "Kas Integrasi",
          }],
        }),
      }),
      { params: Promise.resolve({ groupId: created.group.id }) },
    );
    expect(settingsResponse.status).toBe(200);

    const previewResponse = await modules.groupPreviewGet(
      new Request(
        `${baseURL}/api/user/groups/preview?code=${created.group.joinCode}`,
        { headers: { cookie: member.cookie } },
      ),
    );
    expect(previewResponse.status).toBe(200);
    expect(await previewResponse.json()).toMatchObject({
      group: { id: created.group.id, memberCount: 1 },
    });

    const resetResponse = await modules.groupInviteReset(
      new Request(`${baseURL}/api/user/groups/${created.group.id}/invitation-code`, {
        method: "POST",
        headers: { cookie: owner.cookie, origin: baseURL },
      }),
      { params: Promise.resolve({ groupId: created.group.id }) },
    );
    expect(resetResponse.status).toBe(200);
    const reset = (await resetResponse.json()) as { joinCode: string };
    expect(reset.joinCode).not.toBe(created.group.joinCode);

    const expiredCodePreview = await modules.groupPreviewGet(
      new Request(
        `${baseURL}/api/user/groups/preview?code=${created.group.joinCode}`,
        { headers: { cookie: member.cookie } },
      ),
    );
    expect(expiredCodePreview.status).toBe(404);

    const newCodePreview = await modules.groupPreviewGet(
      new Request(
        `${baseURL}/api/user/groups/preview?code=${reset.joinCode}`,
        { headers: { cookie: member.cookie } },
      ),
    );
    expect(newCodePreview.status).toBe(200);

    const joinResponse = await modules.groupJoinPost(
      new Request(`${baseURL}/api/user/groups/join`, {
        method: "POST",
        headers: { cookie: member.cookie, origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({ code: reset.joinCode.toLowerCase() }),
      }),
    );
    expect(joinResponse.status).toBe(201);

    const memberGroupResponse = await modules.groupGet(
      new Request(`${baseURL}/api/user/groups/${created.group.id}`, {
        headers: { cookie: member.cookie },
      }),
      { params: Promise.resolve({ groupId: created.group.id }) },
    );
    expect(memberGroupResponse.status).toBe(200);
    const memberGroup = (await memberGroupResponse.json()) as {
      group: {
        joinCode: string;
        role: string;
        billingSchedule: { frequency: string };
        qris: { fileName: string; imageDataUrl: string };
        bankAccounts: Array<{ bankName: string; accountNumber: string; accountHolder: string }>;
        members: Array<{ userId?: string; isCurrentUser: boolean }>;
      };
    };
    expect(memberGroup.group).toMatchObject({ joinCode: "", role: "MEMBER" });
    expect(memberGroup.group.billingSchedule).toEqual({ frequency: "DAILY" });
    expect(memberGroup.group.qris).toMatchObject({
      fileName: "qris-kas.png",
      imageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
    });
    expect(memberGroup.group.bankAccounts).toEqual([expect.objectContaining({
      bankName: "BCA",
      accountNumber: "001234567890",
      accountHolder: "Kas Integrasi",
    })]);
    expect(memberGroup.group.members.find(({ isCurrentUser }) => isCurrentUser)?.userId).toBeUndefined();

    const forbiddenInviteReset = await modules.groupInviteReset(
      new Request(`${baseURL}/api/user/groups/${created.group.id}/invitation-code`, {
        method: "POST",
        headers: { cookie: member.cookie, origin: baseURL },
      }),
      { params: Promise.resolve({ groupId: created.group.id }) },
    );
    expect(forbiddenInviteReset.status).toBe(403);

    const previousReminderSecret = process.env.GROUP_REMINDER_CRON_SECRET;
    let unauthorizedReminderRun: Response;
    try {
      process.env.GROUP_REMINDER_CRON_SECRET = "integration-only-secret";
      unauthorizedReminderRun = await modules.groupReminderPost(
        new Request(`${baseURL}/api/cron/group-reminders`, { method: "POST" }),
      );
    } finally {
      if (previousReminderSecret === undefined) {
        delete process.env.GROUP_REMINDER_CRON_SECRET;
      } else {
        process.env.GROUP_REMINDER_CRON_SECRET = previousReminderSecret;
      }
    }
    expect(unauthorizedReminderRun.status).toBe(401);

    const forbiddenSettings = await modules.groupPatch(
      new Request(`${baseURL}/api/user/groups/${created.group.id}`, {
        method: "PATCH",
        headers: { cookie: member.cookie, origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({ name: "Member must not change this" }),
      }),
      { params: Promise.resolve({ groupId: created.group.id }) },
    );
    expect(forbiddenSettings.status).toBe(403);

    const customCategoryResponse = await modules.categoriesPost(
      new Request(`${baseURL}/api/user/categories`, {
        method: "POST",
        headers: { cookie: member.cookie, origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({ name: "Iuran keluarga", type: "income", icon: "wallet" }),
      }),
    );
    expect(customCategoryResponse.status).toBe(201);
    const categoryListResponse = await modules.categoriesGet(
      new Request(`${baseURL}/api/user/categories`, { headers: { cookie: member.cookie } }),
    );
    const categoryList = (await categoryListResponse.json()) as {
      categories: Array<{ name: string; type: string }>;
    };
    expect(categoryList.categories).toContainEqual(
      expect.objectContaining({ name: "Iuran keluarga", type: "income" }),
    );

    const transactionParams = { params: Promise.resolve({ groupId: created.group.id }) };
    const transactionProof = {
      fileName: "proof.png",
      imageDataUrl: "data:image/png;base64,iVBORw0KGgo=",
    };
    const invalidCategoryResponse = await modules.groupTransactionPost(
      new Request(`${baseURL}/api/user/groups/${created.group.id}/transactions`, {
        method: "POST",
        headers: { cookie: member.cookie, origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({
          title: "Setoran anggota",
          amount: "125000",
          type: "income",
          category: "Kategori tidak tersedia",
          date: getJakartaDateParts(new Date()).isoDate,
          method: "Transfer",
          note: "Iuran bulanan.",
          proof: transactionProof,
        }),
      }),
      transactionParams,
    );
    expect(invalidCategoryResponse.status).toBe(400);

    const pendingResponse = await modules.groupTransactionPost(
      new Request(`${baseURL}/api/user/groups/${created.group.id}/transactions`, {
        method: "POST",
        headers: { cookie: member.cookie, origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({
          title: "Setoran anggota",
          amount: "125000",
          type: "income",
          category: "Iuran keluarga",
          date: getJakartaDateParts(new Date()).isoDate,
          method: "Transfer",
          note: "Iuran bulanan.",
          proof: transactionProof,
        }),
      }),
      transactionParams,
    );
    expect(pendingResponse.status).toBe(201);
    const pending = (await pendingResponse.json()) as { transactionId: string; status: string };
    expect(pending.status).toBe("PENDING");

    const pendingGroupResponse = await modules.groupGet(
      new Request(`${baseURL}/api/user/groups/${created.group.id}`, {
        headers: { cookie: member.cookie },
      }),
      { params: Promise.resolve({ groupId: created.group.id }) },
    );
    const pendingGroup = (await pendingGroupResponse.json()) as {
      group: { transactions: Array<{ status: string; amount: number; type: string; category: string }> };
    };
    expect(pendingGroup.group.transactions).toHaveLength(1);
    expect(pendingGroup.group.transactions[0].status).toBe("PENDING");
    expect(pendingGroup.group.transactions[0].category).toBe("Iuran keluarga");
    const pendingBalance = pendingGroup.group.transactions
      .filter((transaction) => transaction.status === "APPROVED")
      .reduce(
        (sum, transaction) =>
          sum + (transaction.type === "income" ? transaction.amount : -transaction.amount),
        0,
      );
    expect(pendingBalance).toBe(0);

    const memberReview = await modules.groupTransactionReview(
      new Request(`${baseURL}/api/user/groups/${created.group.id}/transactions/${pending.transactionId}`, {
        method: "PATCH",
        headers: { cookie: member.cookie, origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({ status: "APPROVED" }),
      }),
      {
        params: Promise.resolve({
          groupId: created.group.id,
          transactionId: pending.transactionId,
        }),
      },
    );
    expect(memberReview.status).toBe(403);

    const ownerReview = await modules.groupTransactionReview(
      new Request(`${baseURL}/api/user/groups/${created.group.id}/transactions/${pending.transactionId}`, {
        method: "PATCH",
        headers: { cookie: owner.cookie, origin: baseURL, "content-type": "application/json" },
        body: JSON.stringify({ status: "APPROVED", reviewNote: "Bukti sesuai." }),
      }),
      {
        params: Promise.resolve({
          groupId: created.group.id,
          transactionId: pending.transactionId,
        }),
      },
    );
    expect(ownerReview.status).toBe(200);

    const ownerGroupResponse = await modules.groupGet(
      new Request(`${baseURL}/api/user/groups/${created.group.id}`, {
        headers: { cookie: owner.cookie },
      }),
      { params: Promise.resolve({ groupId: created.group.id }) },
    );
    const ownerGroup = (await ownerGroupResponse.json()) as {
      group: { transactions: Array<{ status: string; amount: number; type: string }> };
    };
    const approvedIncome = ownerGroup.group.transactions
      .filter((transaction) => transaction.status === "APPROVED" && transaction.type === "income")
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    expect(approvedIncome).toBe(125000);

    const exportResponse = await modules.groupExportGet(
      new Request(`${baseURL}/api/user/groups/${created.group.id}/export`, {
        headers: { cookie: member.cookie },
      }),
      { params: Promise.resolve({ groupId: created.group.id }) },
    );
    expect(exportResponse.status).toBe(200);
    expect(exportResponse.headers.get("content-type")).toContain("spreadsheetml.sheet");
    const workbookBytes = Buffer.from(await exportResponse.arrayBuffer());
    expect(workbookBytes.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]));

    const forbiddenMemberRemoval = await modules.groupMemberDelete(
      new Request(`${baseURL}/api/user/groups/${created.group.id}/members/${owner.user.id}`, {
        method: "DELETE",
        headers: { cookie: member.cookie, origin: baseURL },
      }),
      { params: Promise.resolve({ groupId: created.group.id, userId: owner.user.id }) },
    );
    expect(forbiddenMemberRemoval.status).toBe(403);

    const removalResponse = await modules.groupMemberDelete(
      new Request(`${baseURL}/api/user/groups/${created.group.id}/members/${member.user.id}`, {
        method: "DELETE",
        headers: { cookie: owner.cookie, origin: baseURL },
      }),
      { params: Promise.resolve({ groupId: created.group.id, userId: member.user.id }) },
    );
    expect(removalResponse.status).toBe(200);
    const removedMemberGroup = await modules.groupGet(
      new Request(`${baseURL}/api/user/groups/${created.group.id}`, {
        headers: { cookie: member.cookie },
      }),
      { params: Promise.resolve({ groupId: created.group.id }) },
    );
    expect(removedMemberGroup.status).toBe(404);

    const auditActions = await modules.prisma.auditEvent.findMany({
      where: { workspaceId: created.group.id },
      select: { action: true },
    });
    expect(auditActions.map(({ action }) => action)).toEqual(
      expect.arrayContaining([
        "GROUP_CREATED",
        "GROUP_MEMBER_JOINED",
        "GROUP_MEMBER_REMOVED",
        "GROUP_INVITATION_CODE_RESET",
        "GROUP_TRANSACTION_SUBMITTED",
        "GROUP_TRANSACTION_APPROVED",
      ]),
    );
  });

  afterAll(async () => {
    if (!modules) return;
    if (createdUserIds.length > 0) {
      await modules.prisma.workspace.deleteMany({
        where: { members: { some: { userId: { in: createdUserIds } } } },
      });
      await modules.prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await modules.prisma.$disconnect();
  });
});
