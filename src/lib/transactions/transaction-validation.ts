const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxImageBytes = 5 * 1024 * 1024;

export type TransactionInput = {
  description: string;
  amount: string;
  category: string;
  date: string;
  proof?: TransactionProofInput | null;
};

export type TransactionProofInput = {
  fileName: string;
  mimeType: string;
  base64: string;
};

type TransactionInputResult =
  | { success: true; data: TransactionInput }
  | { success: false; error: string };

type TransactionProofResult =
  | { success: true; data: TransactionProofInput | null }
  | { success: false };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseTransactionProof(value: unknown): TransactionProofResult {
  if (value === null) return { success: true, data: null };
  if (!isRecord(value)) return { success: false };

  const fileName =
    typeof value.fileName === "string" ? value.fileName.trim() : "";
  const imageDataUrl = value.imageDataUrl;
  if (!fileName || fileName.length > 255 || typeof imageDataUrl !== "string") {
    return { success: false };
  }

  const match =
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      imageDataUrl,
    );
  if (!match || !allowedImageTypes.has(match[1])) {
    return { success: false };
  }

  const base64 = match[2];
  const imageBytes = Buffer.from(base64, "base64");
  if (
    imageBytes.byteLength === 0 ||
    imageBytes.byteLength > maxImageBytes ||
    imageBytes.toString("base64") !== base64
  ) {
    return { success: false };
  }

  const isPng =
    match[1] === "image/png" &&
    imageBytes
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg =
    match[1] === "image/jpeg" &&
    imageBytes[0] === 0xff &&
    imageBytes[1] === 0xd8 &&
    imageBytes[2] === 0xff;
  const isWebp =
    match[1] === "image/webp" &&
    imageBytes.toString("ascii", 0, 4) === "RIFF" &&
    imageBytes.toString("ascii", 8, 12) === "WEBP";
  if (!isPng && !isJpeg && !isWebp) {
    return { success: false };
  }

  return {
    success: true,
    data: { fileName, mimeType: match[1], base64 },
  };
}

export function parseTransactionInput(value: unknown): TransactionInputResult {
  if (!isRecord(value)) {
    return { success: false, error: "Invalid transaction payload." };
  }

  const description =
    typeof value.description === "string" ? value.description.trim() : "";
  const amount = typeof value.amount === "string" ? value.amount.trim() : "";
  const category =
    typeof value.category === "string" ? value.category.trim() : "";
  const date = typeof value.date === "string" ? value.date : "";
  const proof =
    value.proof === undefined
      ? undefined
      : parseTransactionProof(value.proof);

  if (
    !description ||
    description.length > 160 ||
    !category ||
    category.length > 80
  ) {
    return { success: false, error: "Invalid description or category." };
  }

  if (proof !== undefined && !proof.success) {
    return {
      success: false,
      error: "Proof must be a valid JPEG, PNG, or WebP image up to 5 MB.",
    };
  }

  if (
    !/^(?:0|[1-9]\d{0,13})(?:\.\d{1,2})?$/.test(amount) ||
    Number(amount) <= 0
  ) {
    return { success: false, error: "Amount must be a positive decimal value." };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { success: false, error: "Date must use the YYYY-MM-DD format." };
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    return { success: false, error: "Date is not a valid calendar date." };
  }

  return {
    success: true,
    data: {
      description,
      amount,
      category,
      date,
      ...(proof === undefined ? {} : { proof: proof.data }),
    },
  };
}
