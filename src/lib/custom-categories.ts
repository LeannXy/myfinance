import type { IconName } from "@/components/ui/icon";

export type CategoryFlow = "income" | "expense";

export const categoryIconOptions: { name: IconName; label: string }[] = [
  { name: "pie", label: "Makan" },
  { name: "layers", label: "Tagihan" },
  { name: "arrow-up-right", label: "Transportasi" },
  { name: "wallet", label: "Keuangan" },
  { name: "chart", label: "Tren" },
  { name: "grid", label: "Belanja" },
  { name: "shield", label: "Kesehatan" },
  { name: "check", label: "Lainnya" },
];

export type CustomCategory = {
  id: string;
  name: string;
  type: CategoryFlow;
  icon: IconName;
};

export const customCategoriesChangedEvent = "kasku:custom-categories-changed";

const storageKey = "kasku.custom-categories";

function isCategoryFlow(value: unknown): value is CategoryFlow {
  return value === "income" || value === "expense";
}

function isIconName(value: unknown): value is IconName {
  return categoryIconOptions.some((option) => option.name === value);
}

function isCustomCategory(value: unknown): value is CustomCategory {
  if (typeof value !== "object" || value === null) return false;
  if (!("id" in value) || !("name" in value) || !("type" in value) || !("icon" in value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    isCategoryFlow(value.type) &&
    isIconName(value.icon)
  );
}

export function readCustomCategories(): CustomCategory[] {
  const serialized = window.localStorage.getItem(storageKey);
  if (!serialized) return [];

  const parsed: unknown = JSON.parse(serialized);
  if (!Array.isArray(parsed) || !parsed.every(isCustomCategory)) {
    throw new Error("Data kategori kustom tidak valid. Coba muat ulang atau hapus data kategori tersimpan.");
  }
  return parsed;
}

export function saveCustomCategories(categories: CustomCategory[]) {
  window.localStorage.setItem(storageKey, JSON.stringify(categories));
  window.dispatchEvent(new Event(customCategoriesChangedEvent));
}
