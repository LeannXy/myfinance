import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";

const enabled = process.env.AUTH_INTEGRATION === "1";
const integrationDescribe = enabled ? describe : describe.skip;
const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const mailpitURL = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";
const email = `otw-${randomUUID()}@example.test`;
const adminEmail = `otw-admin-${randomUUID()}@example.test`;
const password = "test-password-123";

type AuthModules = {
  auth: (typeof import("@/lib/auth"))["auth"];
  prisma: (typeof import("@/lib/db/prisma"))["prisma"];
  settingsGet: (typeof import("@/app/api/user/settings/route"))["GET"];
  settingsPatch: (typeof import("@/app/api/user/settings/route"))["PATCH"];
  incomeGet: (typeof import("@/app/api/user/income/route"))["GET"];
  incomePost: (typeof import("@/app/api/user/income/route"))["POST"];
  expenseGet: (typeof import("@/app/api/user/expense/route"))["GET"];
  expensePost: (typeof import("@/app/api/user/expense/route"))["POST"];
  categoriesGet: (typeof import("@/app/api/user/categories/route"))["GET"];
  categoriesPost: (typeof import("@/app/api/user/categories/route"))["POST"];
  categoryPatch: (typeof import("@/app/api/user/categories/[id]/route"))["PATCH"];
  categoryDelete: (typeof import("@/app/api/user/categories/[id]/route"))["DELETE"];
  exportGet: (typeof import("@/app/api/user/export/route"))["GET"];
  deleteAccount: (typeof import("@/app/api/user/account/route"))["DELETE"];
  adminDeletedUsersGet: (typeof import("@/app/api/admin/deleted-users/route"))["GET"];
  restoreUser: (typeof import("@/app/api/admin/users/[id]/restore/route"))["POST"];
};

let modules: AuthModules | undefined;
let createdUserId: string | undefined;
let createdAdminId: string | undefined;

function getCookieHeader(response: Response) {
  return response.headers
    .getSetCookie()
    .map((value) => value.split(";", 1)[0])
    .join("; ");
}

async function postAuth(path: string, body: Record<string, string>) {
  if (!modules) {
    throw new Error("Auth integration test modules are not initialized.");
  }

  return modules.auth.handler(
    new Request(`${baseURL}/api/auth/${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: baseURL,
      },
      body: JSON.stringify(body),
    }),
  );
}

async function waitForOtp(recipient: string) {
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    try {
      const listResponse = await fetch(`${mailpitURL}/api/v1/messages`);
      if (!listResponse.ok) {
        throw new Error(`Mailpit returned ${listResponse.status}.`);
      }

      const list = (await listResponse.json()) as {
        messages?: Array<{ ID: string; To?: unknown }>;
      };

      for (const message of list.messages ?? []) {
        if (!JSON.stringify(message.To ?? "").includes(recipient)) {
          continue;
        }

        const messageResponse = await fetch(
          `${mailpitURL}/api/v1/message/${encodeURIComponent(message.ID)}`,
        );
        if (!messageResponse.ok) {
          continue;
        }

        const details = (await messageResponse.json()) as {
          Text?: string;
          HTML?: string;
        };
        const otp = `${details.Text ?? ""} ${details.HTML ?? ""}`.match(
          /(?:^|\D)(\d{6})(?:\D|$)/,
        )?.[1];

        if (otp) {
          return otp;
        }
      }
    } catch (error) {
      if (Date.now() >= deadline) {
        throw error;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error("No verification OTP email arrived in Mailpit.");
}

integrationDescribe("database-backed authentication", () => {
  it("requires email verification before signing in and provisions a personal workspace", async () => {
    process.env.DATABASE_URL ??=
      "postgresql://otw_test:otw_test@localhost:5432/otw_test?schema=public";
    process.env.BETTER_AUTH_SECRET ??=
      "integration-test-secret-with-at-least-32-characters";
    process.env.BETTER_AUTH_URL = baseURL;
    process.env.SMTP_HOST ??= "127.0.0.1";
    process.env.SMTP_PORT ??= "1025";
    process.env.SMTP_FROM ??= "OTW <noreply@otw.local>";

    modules = {
      auth: (await import("@/lib/auth")).auth,
      prisma: (await import("@/lib/db/prisma")).prisma,
      settingsGet: (await import("@/app/api/user/settings/route")).GET,
      settingsPatch: (await import("@/app/api/user/settings/route")).PATCH,
      incomeGet: (await import("@/app/api/user/income/route")).GET,
      incomePost: (await import("@/app/api/user/income/route")).POST,
      expenseGet: (await import("@/app/api/user/expense/route")).GET,
      expensePost: (await import("@/app/api/user/expense/route")).POST,
      categoriesGet: (await import("@/app/api/user/categories/route")).GET,
      categoriesPost: (await import("@/app/api/user/categories/route")).POST,
      categoryPatch: (await import("@/app/api/user/categories/[id]/route")).PATCH,
      categoryDelete: (await import("@/app/api/user/categories/[id]/route")).DELETE,
      exportGet: (await import("@/app/api/user/export/route")).GET,
      deleteAccount: (await import("@/app/api/user/account/route")).DELETE,
      adminDeletedUsersGet: (await import("@/app/api/admin/deleted-users/route")).GET,
      restoreUser: (await import("@/app/api/admin/users/[id]/restore/route")).POST,
    };

    const signUpResponse = await postAuth("sign-up/email", {
      name: "Integration Test",
      email,
      password,
    });
    expect(signUpResponse.ok).toBe(true);

    const user = await modules.prisma.user.findUnique({
      where: { email },
      include: { workspaceMemberships: true },
    });
    createdUserId = user?.id;

    expect(user).not.toBeNull();
    expect(user?.emailVerified).toBe(false);
    expect(user?.workspaceMemberships).toHaveLength(1);
    expect(user?.workspaceMemberships[0].role).toBe("OWNER");
    expect(
      await modules.prisma.session.count({ where: { userId: user!.id } }),
    ).toBe(0);

    const otp = await waitForOtp(email);
    const verifyResponse = await postAuth("email-otp/verify-email", {
      email,
      otp,
    });
    expect(verifyResponse.ok).toBe(true);
    expect(
      (await modules.prisma.user.findUnique({ where: { email } }))
        ?.emailVerified,
    ).toBe(true);

    const loginResponse = await postAuth("sign-in/email", {
      email,
      password,
    });
    expect(loginResponse.ok).toBe(true);

    const sessionCount = await modules.prisma.session.count({
      where: { userId: user!.id },
    });
    expect(sessionCount).toBeGreaterThan(0);

    const account = await modules.prisma.account.findFirst({
      where: { userId: user!.id },
    });
    expect(account?.password).not.toBe(password);

    const cookie = getCookieHeader(loginResponse);
    expect(cookie).not.toBe("");

    const categoryPayload = {
      name: "Kopi dan jajan",
      type: "expense",
      icon: "pie",
    };
    const createCategoryResponse = await modules.categoriesPost(
      new Request(`${baseURL}/api/user/categories`, {
        method: "POST",
        headers: {
          cookie,
          origin: baseURL,
          "content-type": "application/json",
        },
        body: JSON.stringify(categoryPayload),
      }),
    );
    expect(createCategoryResponse.status).toBe(201);
    const createdCategory = (await createCategoryResponse.json()) as {
      category: { id: string; name: string };
    };
    const duplicateCategoryResponse = await modules.categoriesPost(
      new Request(`${baseURL}/api/user/categories`, {
        method: "POST",
        headers: {
          cookie,
          origin: baseURL,
          "content-type": "application/json",
        },
        body: JSON.stringify({ ...categoryPayload, name: "KOPI DAN JAJAN" }),
      }),
    );
    expect(duplicateCategoryResponse.status).toBe(409);

    const unauthenticatedIncomeResponse = await modules.incomeGet(
      new Request(`${baseURL}/api/user/income`),
    );
    expect(unauthenticatedIncomeResponse.status).toBe(401);

    const incomePayload = {
      description: "Gaji integrasi",
      amount: "1250000.50",
      category: "Gaji",
      date: "2026-12-17",
    };
    const untrustedIncomeResponse = await modules.incomePost(
      new Request(`${baseURL}/api/user/income`, {
        method: "POST",
        headers: {
          cookie: getCookieHeader(loginResponse),
          origin: "https://untrusted.example",
          "content-type": "application/json",
        },
        body: JSON.stringify(incomePayload),
      }),
    );
    expect(untrustedIncomeResponse.status).toBe(403);

    const invalidIncomeResponse = await modules.incomePost(
      new Request(`${baseURL}/api/user/income`, {
        method: "POST",
        headers: {
          cookie,
          origin: baseURL,
          "content-type": "application/json",
        },
        body: JSON.stringify({ ...incomePayload, date: "2026-02-30" }),
      }),
    );
    expect(invalidIncomeResponse.status).toBe(400);

    const createIncomeResponse = await modules.incomePost(
      new Request(`${baseURL}/api/user/income`, {
        method: "POST",
        headers: {
          cookie,
          origin: baseURL,
          "content-type": "application/json",
        },
        body: JSON.stringify(incomePayload),
      }),
    );
    expect(createIncomeResponse.status).toBe(201);
    const createdIncome = (await createIncomeResponse.json()) as {
      record: { id: string; amount: string; date: string };
    };
    expect(createdIncome.record.amount).toBe("1250000.5");
    expect(createdIncome.record.date).toBe("2026-12-17");

    const savedTransaction = await modules.prisma.financeTransaction.findUnique({
      where: { id: createdIncome.record.id },
    });
    expect(savedTransaction?.createdByUserId).toBe(user!.id);
    expect(savedTransaction?.type).toBe("INCOME");

    const incomeListResponse = await modules.incomeGet(
      new Request(`${baseURL}/api/user/income`, { headers: { cookie } }),
    );
    expect(incomeListResponse.status).toBe(200);
    const incomeList = (await incomeListResponse.json()) as {
      records: Array<{ id: string }>;
    };
    expect(incomeList.records.map((record) => record.id)).toContain(
      createdIncome.record.id,
    );

    const expensePayload = {
      description: "Belanja kebutuhan integrasi",
      amount: "450000.75",
      category: "Makan & kebutuhan",
      date: "2026-12-18",
    };
    const invalidCategoryResponse = await modules.expensePost(
      new Request(`${baseURL}/api/user/expense`, {
        method: "POST",
        headers: {
          cookie,
          origin: baseURL,
          "content-type": "application/json",
        },
        body: JSON.stringify({ ...expensePayload, category: "Tidak terdaftar" }),
      }),
    );
    expect(invalidCategoryResponse.status).toBe(400);

    const createExpenseResponse = await modules.expensePost(
      new Request(`${baseURL}/api/user/expense`, {
        method: "POST",
        headers: {
          cookie,
          origin: baseURL,
          "content-type": "application/json",
        },
        body: JSON.stringify(expensePayload),
      }),
    );
    expect(createExpenseResponse.status).toBe(201);
    const createdExpense = (await createExpenseResponse.json()) as {
      record: { id: string; amount: string; date: string };
    };
    expect(createdExpense.record.amount).toBe("450000.75");
    expect(createdExpense.record.date).toBe("2026-12-18");

    const savedExpense = await modules.prisma.financeTransaction.findUnique({
      where: { id: createdExpense.record.id },
    });
    expect(savedExpense?.createdByUserId).toBe(user!.id);
    expect(savedExpense?.type).toBe("EXPENSE");

    const expenseListResponse = await modules.expenseGet(
      new Request(`${baseURL}/api/user/expense`, { headers: { cookie } }),
    );
    expect(expenseListResponse.status).toBe(200);
    const expenseList = (await expenseListResponse.json()) as {
      records: Array<{ id: string }>;
    };
    expect(expenseList.records.map((record) => record.id)).toContain(
      createdExpense.record.id,
    );
    expect(incomeList.records.map((record) => record.id)).not.toContain(
      createdExpense.record.id,
    );

    const customExpenseResponse = await modules.expensePost(
      new Request(`${baseURL}/api/user/expense`, {
        method: "POST",
        headers: {
          cookie,
          origin: baseURL,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          ...expensePayload,
          description: "Kopi integration",
          amount: "28000",
          category: "Kopi dan jajan",
        }),
      }),
    );
    expect(customExpenseResponse.status).toBe(201);
    const customExpense = (await customExpenseResponse.json()) as {
      record: { id: string };
    };

    const categoryListResponse = await modules.categoriesGet(
      new Request(`${baseURL}/api/user/categories`, { headers: { cookie } }),
    );
    expect(categoryListResponse.status).toBe(200);
    const categoryList = (await categoryListResponse.json()) as {
      categories: Array<{
        id: string;
        name: string;
        transactionCount: number;
      }>;
    };
    expect(categoryList.categories).toContainEqual(
      expect.objectContaining({
        id: createdCategory.category.id,
        name: "Kopi dan jajan",
        transactionCount: 1,
      }),
    );

    const renameCategoryResponse = await modules.categoryPatch(
      new Request(
        `${baseURL}/api/user/categories/${createdCategory.category.id}`,
        {
          method: "PATCH",
          headers: {
            cookie,
            origin: baseURL,
            "content-type": "application/json",
          },
          body: JSON.stringify({ name: "Kopi & Jajan", icon: "wallet" }),
        },
      ),
      { params: Promise.resolve({ id: createdCategory.category.id }) },
    );
    expect(renameCategoryResponse.status).toBe(200);
    expect(
      (
        await modules.prisma.financeTransaction.findUnique({
          where: { id: customExpense.record.id },
        })
      )?.category,
    ).toBe("Kopi & Jajan");
    const deleteUsedCategoryResponse = await modules.categoryDelete(
      new Request(
        `${baseURL}/api/user/categories/${createdCategory.category.id}`,
        { method: "DELETE", headers: { cookie, origin: baseURL } },
      ),
      { params: Promise.resolve({ id: createdCategory.category.id }) },
    );
    expect(deleteUsedCategoryResponse.status).toBe(409);

    const disposableCategoryResponse = await modules.categoriesPost(
      new Request(`${baseURL}/api/user/categories`, {
        method: "POST",
        headers: {
          cookie,
          origin: baseURL,
          "content-type": "application/json",
        },
        body: JSON.stringify({ name: "Kategori sementara", type: "income", icon: "grid" }),
      }),
    );
    expect(disposableCategoryResponse.status).toBe(201);
    const disposableCategory = (await disposableCategoryResponse.json()) as {
      category: { id: string };
    };
    const deleteUnusedCategoryResponse = await modules.categoryDelete(
      new Request(`${baseURL}/api/user/categories/${disposableCategory.category.id}`, {
        method: "DELETE",
        headers: { cookie, origin: baseURL },
      }),
      { params: Promise.resolve({ id: disposableCategory.category.id }) },
    );
    expect(deleteUnusedCategoryResponse.status).toBe(204);

    const exportResponse = await modules.exportGet(
      new Request(`${baseURL}/api/user/export`, { headers: { cookie } }),
    );
    expect(exportResponse.status).toBe(200);
    const exportedData = (await exportResponse.json()) as {
      incomeTransactions: Array<{ amount: string; description: string }>;
      expenseTransactions: Array<{ amount: string; description: string }>;
      customCategories: Array<{ name: string; type: string }>;
    };
    expect(exportedData.incomeTransactions).toContainEqual(
      expect.objectContaining({
        amount: "1250000.5",
        description: "Gaji integrasi",
      }),
    );
    expect(exportedData.expenseTransactions).toContainEqual(
      expect.objectContaining({
        amount: "450000.75",
        description: "Belanja kebutuhan integrasi",
      }),
    );
    expect(exportedData.customCategories).toContainEqual(
      expect.objectContaining({ name: "Kopi & Jajan", type: "expense" }),
    );

    const settingsHeaders = new Headers({
      cookie,
      origin: baseURL,
      "content-type": "application/json",
    });
    const settingsResponse = await modules.settingsGet(
      new Request(`${baseURL}/api/user/settings`, { headers: settingsHeaders }),
    );
    expect(settingsResponse.status).toBe(200);
    const adminResponse = await modules.adminDeletedUsersGet(
      new Request(`${baseURL}/api/admin/deleted-users`, {
        headers: settingsHeaders,
      }),
    );
    expect(adminResponse.status).toBe(403);
    expect(
      (await modules.prisma.userPreference.findUnique({
        where: { userId: user!.id },
      }))?.currency,
    ).toBe("IDR");

    const updatedSettingsResponse = await modules.settingsPatch(
      new Request(`${baseURL}/api/user/settings`, {
        method: "PATCH",
        headers: settingsHeaders,
        body: JSON.stringify({
          name: "Updated Integration Test",
          preferences: {
            currency: "USD",
            periodStart: 25,
            quickAmounts: false,
            dailyReminder: true,
            sharedActivity: false,
            weeklySummary: true,
          },
        }),
      }),
    );
    expect(updatedSettingsResponse.status).toBe(200);
    expect(
      (await modules.prisma.userPreference.findUnique({
        where: { userId: user!.id },
      }))?.currency,
    ).toBe("USD");

    const previousPlatformSettings = await modules.prisma.platformSetting.findUnique({
      where: { id: "global" },
    });
    await modules.prisma.platformSetting.update({
      where: { id: "global" },
      data: { maintenanceMode: true },
    });
    try {
      const maintenanceResponse = await modules.settingsGet(
        new Request(`${baseURL}/api/user/settings`, { headers: settingsHeaders }),
      );
      expect(maintenanceResponse.status).toBe(503);
    } finally {
      await modules.prisma.platformSetting.update({
        where: { id: "global" },
        data: { maintenanceMode: previousPlatformSettings?.maintenanceMode ?? false },
      });
    }

    const deletionResponse = await modules.deleteAccount(
      new Request(`${baseURL}/api/user/account`, {
        method: "DELETE",
        headers: settingsHeaders,
        body: JSON.stringify({ password, confirmation: email }),
      }),
    );
    expect(deletionResponse.status).toBe(200);

    const deletedUser = await modules.prisma.user.findUnique({
      where: { id: user!.id },
      include: { workspaceMemberships: { include: { workspace: true } } },
    });
    expect(deletedUser?.deletedAt).not.toBeNull();
    expect(deletedUser?.workspaceMemberships[0].workspace.deletedAt).not.toBeNull();
    expect(
      await modules.prisma.session.count({ where: { userId: user!.id } }),
    ).toBe(0);
    const deletedLoginResponse = await postAuth("sign-in/email", {
      email,
      password,
    });
    expect(deletedLoginResponse.ok).toBe(false);
    expect(
      await modules.prisma.session.count({ where: { userId: user!.id } }),
    ).toBe(0);

    const adminSignUpResponse = await postAuth("sign-up/email", {
      name: "Integration Admin",
      email: adminEmail,
      password,
    });
    expect(adminSignUpResponse.ok).toBe(true);

    const adminUser = await modules.prisma.user.findUnique({
      where: { email: adminEmail },
    });
    createdAdminId = adminUser?.id;
    expect(adminUser).not.toBeNull();

    const adminOtp = await waitForOtp(adminEmail);
    const adminVerifyResponse = await postAuth("email-otp/verify-email", {
      email: adminEmail,
      otp: adminOtp,
    });
    expect(adminVerifyResponse.ok).toBe(true);
    await modules.prisma.user.update({
      where: { id: adminUser!.id },
      data: { role: "PLATFORM_ADMIN" },
    });

    const adminLoginResponse = await postAuth("sign-in/email", {
      email: adminEmail,
      password,
    });
    expect(adminLoginResponse.ok).toBe(true);
    const adminCookie = getCookieHeader(adminLoginResponse);

    const adminIncomeResponse = await modules.incomeGet(
      new Request(`${baseURL}/api/user/income`, {
        headers: { cookie: adminCookie },
      }),
    );
    expect(adminIncomeResponse.status).toBe(200);
    const adminIncome = (await adminIncomeResponse.json()) as {
      records: Array<{ id: string }>;
    };
    expect(adminIncome.records.map((record) => record.id)).not.toContain(
      createdIncome.record.id,
    );
    const adminExpenseResponse = await modules.expenseGet(
      new Request(`${baseURL}/api/user/expense`, {
        headers: { cookie: adminCookie },
      }),
    );
    expect(adminExpenseResponse.status).toBe(200);
    const adminExpenses = (await adminExpenseResponse.json()) as {
      records: Array<{ id: string }>;
    };
    expect(adminExpenses.records.map((record) => record.id)).not.toContain(
      createdExpense.record.id,
    );
    const adminCategoriesResponse = await modules.categoriesGet(
      new Request(`${baseURL}/api/user/categories`, {
        headers: { cookie: adminCookie },
      }),
    );
    expect(adminCategoriesResponse.status).toBe(200);
    const adminCategories = (await adminCategoriesResponse.json()) as {
      categories: Array<{ name: string }>;
    };
    expect(adminCategories.categories.map((category) => category.name)).not.toContain(
      "Kopi & Jajan",
    );

    const lastAdminDeleteResponse = await modules.deleteAccount(
      new Request(`${baseURL}/api/user/account`, {
        method: "DELETE",
        headers: {
          cookie: adminCookie,
          origin: baseURL,
          "content-type": "application/json",
        },
        body: JSON.stringify({ password, confirmation: adminEmail }),
      }),
    );
    expect(lastAdminDeleteResponse.status).toBe(409);

    const restoreResponse = await modules.restoreUser(
      new Request(
        `${baseURL}/api/admin/users/${encodeURIComponent(user!.id)}/restore`,
        {
          method: "POST",
          headers: { cookie: adminCookie, origin: baseURL },
        },
      ),
      { params: Promise.resolve({ id: user!.id }) },
    );
    expect(restoreResponse.status).toBe(200);

    const restoredUser = await modules.prisma.user.findUnique({
      where: { id: user!.id },
      include: { workspaceMemberships: { include: { workspace: true } } },
    });
    expect(restoredUser?.deletedAt).toBeNull();
    expect(restoredUser?.workspaceMemberships[0].workspace.deletedAt).toBeNull();
  });

  afterAll(async () => {
    const createdUserIds = [createdUserId, createdAdminId].filter(
      (id): id is string => Boolean(id),
    );
    if (modules && createdUserIds.length > 0) {
      await modules.prisma.workspace.deleteMany({
        where: { members: { some: { userId: { in: createdUserIds } } } },
      });
      await modules.prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await modules?.prisma.$disconnect();
  });
});
