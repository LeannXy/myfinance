import { parseBillingSchedule, type GroupBillingSchedule } from "@/lib/groups/billing-schedule";

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageBytes = 5 * 1024 * 1024;
const decimalPattern = /^(?:0|[1-9]\d{0,13})(?:\.\d{1,2})?$/;

export type GroupImageInput = {
  fileName: string;
  mimeType: string;
  base64: string;
};

export type BankAccountInput = {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
};

export type TransactionInput = {
  title: string;
  amount: string;
  type: "income" | "expense";
  category?: string;
  date: string;
  method: string;
  note: string;
  proof: GroupImageInput | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.normalize("NFC").trim().slice(0, maxLength) : "";
}

export function normalizeInviteCode(value: unknown) {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^[A-Z0-9]{2,12}-[A-Z0-9]{4,12}$/.test(code) ? code : null;
}

export function parseGroupCreateInput(value: unknown) {
  if (!isRecord(value)) return null;

  const name = cleanText(value.name, 60);
  const description =
    value.description === undefined ? "Ruang kas bersama untuk keluarga dan rekan." : cleanText(value.description, 500);
  const contributionCycle = value.contributionCycle;
  const rawTarget = value.monthlyTarget;
  const monthlyTarget =
    rawTarget === null || rawTarget === undefined || rawTarget === ""
      ? null
      : String(rawTarget).trim();

  if (
    !name ||
    (value.description !== undefined && typeof value.description !== "string") ||
    (contributionCycle !== undefined && contributionCycle !== "monthly" && contributionCycle !== "anytime") ||
    (monthlyTarget !== null &&
      (!decimalPattern.test(monthlyTarget) || Number(monthlyTarget) <= 0))
  ) {
    return null;
  }

  return {
    name,
    description,
    monthlyTarget,
    contributionCycle: contributionCycle === "monthly" ? "MONTHLY" as const : "ANYTIME" as const,
  };
}

function parseImage(value: unknown): GroupImageInput | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;

  const fileName = cleanText(value.fileName, 255);
  const imageDataUrl = value.imageDataUrl;
  if (typeof imageDataUrl !== "string") return undefined;

  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(imageDataUrl);
  if (!match || !allowedImageTypes.has(match[1]) || !fileName) return undefined;

  const base64 = match[2];
  const imageBytes = Buffer.from(base64, "base64");
  const decodedLength = imageBytes.byteLength;
  if (decodedLength === 0 || decodedLength > maxImageBytes) return undefined;
  if (imageBytes.toString("base64") !== base64) return undefined;

  const isPng =
    match[1] === "image/png" &&
    imageBytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg =
    match[1] === "image/jpeg" &&
    imageBytes[0] === 0xff &&
    imageBytes[1] === 0xd8 &&
    imageBytes[2] === 0xff;
  const isWebp =
    match[1] === "image/webp" &&
    imageBytes.toString("ascii", 0, 4) === "RIFF" &&
    imageBytes.toString("ascii", 8, 12) === "WEBP";
  if (!isPng && !isJpeg && !isWebp) return undefined;

  return { fileName, mimeType: match[1], base64 };
}

export function parseGroupSettingsInput(value: unknown) {
  if (!isRecord(value)) return null;

  const result: {
    name?: string;
    description?: string;
    monthlyTarget?: string | null;
    contributionCycle?: "MONTHLY" | "ANYTIME";
    qris?: GroupImageInput | null;
    bankAccounts?: BankAccountInput[];
    billingSchedule?: GroupBillingSchedule;
  } = {};

  if ("name" in value) {
    const name = cleanText(value.name, 60);
    if (!name) return null;
    result.name = name;
  }
  if ("description" in value) {
    if (typeof value.description !== "string") return null;
    result.description = cleanText(value.description, 500);
  }
  if ("monthlyTarget" in value) {
    const rawTarget = value.monthlyTarget;
    if (rawTarget === null || rawTarget === "") {
      result.monthlyTarget = null;
    } else {
      const target = String(rawTarget).trim();
      if (!decimalPattern.test(target) || Number(target) <= 0) return null;
      result.monthlyTarget = target;
    }
  }
  if ("contributionCycle" in value) {
    if (value.contributionCycle !== "monthly" && value.contributionCycle !== "anytime") return null;
    result.contributionCycle = value.contributionCycle === "monthly" ? "MONTHLY" : "ANYTIME";
  }
  if ("qris" in value) {
    const qris = parseImage(value.qris);
    if (qris === undefined) return null;
    result.qris = qris;
  }
  if ("bankAccounts" in value) {
    if (!Array.isArray(value.bankAccounts) || value.bankAccounts.length > 20) return null;
    const bankAccounts: BankAccountInput[] = [];
    for (const account of value.bankAccounts) {
      if (!isRecord(account)) return null;
      const bankName = cleanText(account.bankName, 80);
      const accountNumber = cleanText(account.accountNumber, 80);
      const accountHolder = cleanText(account.accountHolder, 120);
      if (!bankName || !accountNumber || !accountHolder) return null;
      bankAccounts.push({ bankName, accountNumber, accountHolder });
    }
    if (new Set(bankAccounts.map((account) => account.accountNumber.replace(/\s/g, ""))).size !== bankAccounts.length) {
      return null;
    }
    result.bankAccounts = bankAccounts;
  }
  if ("billingSchedule" in value) {
    const billingSchedule = parseBillingSchedule(value.billingSchedule);
    if (!billingSchedule) return null;
    result.billingSchedule = billingSchedule;
  }

  return Object.keys(result).length ? result : null;
}

function parseDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export function parseGroupTransactionInput(value: unknown): TransactionInput | null {
  if (!isRecord(value)) return null;
  const title = cleanText(value.title, 160);
  const amount = typeof value.amount === "number" || typeof value.amount === "string"
    ? String(value.amount).trim()
    : "";
  const type = value.type;
  const category = value.category === undefined
    ? undefined
    : typeof value.category === "string"
      ? cleanText(value.category, 81)
      : null;
  const date = parseDate(value.date);
  const method = cleanText(value.method, 120) || "Tunai";
  const note = cleanText(value.note, 500);
  const proof = value.proof === undefined || value.proof === null ? null : parseImage(value.proof);

  if (
    !title ||
    !decimalPattern.test(amount) ||
    Number(amount) <= 0 ||
    (type !== "income" && type !== "expense") ||
    (value.category !== undefined &&
      (typeof category !== "string" || !category || category.length > 80)) ||
    !date ||
    (value.method !== undefined && typeof value.method !== "string") ||
    (value.note !== undefined && typeof value.note !== "string") ||
    proof === undefined
  ) {
    return null;
  }

  return {
    title,
    amount,
    type,
    ...(typeof category === "string" ? { category } : {}),
    date: date.toISOString().slice(0, 10),
    method,
    note,
    proof,
  };
}

export function parseReviewInput(
  value: unknown,
): { status: "APPROVED" | "REJECTED"; reviewNote: string } | null {
  if (!isRecord(value)) return null;
  const status = value.status;
  const reviewNote = cleanText(value.reviewNote, 500);
  if (
    (status !== "APPROVED" && status !== "REJECTED") ||
    (value.reviewNote !== undefined && typeof value.reviewNote !== "string")
  ) {
    return null;
  }
  return { status, reviewNote };
}
