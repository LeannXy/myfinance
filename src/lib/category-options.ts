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

export type DefaultCategory = {
  name: string;
  type: CategoryFlow;
  icon: IconName;
};

export const defaultCategories: DefaultCategory[] = [
  { name: "Gaji", type: "income", icon: "wallet" },
  { name: "Proyek lepas", type: "income", icon: "grid" },
  { name: "Investasi", type: "income", icon: "chart" },
  { name: "Bonus", type: "income", icon: "check" },
  { name: "Lainnya", type: "income", icon: "layers" },
  { name: "Makan & kebutuhan", type: "expense", icon: "pie" },
  { name: "Tagihan & rutin", type: "expense", icon: "layers" },
  { name: "Transportasi", type: "expense", icon: "arrow-up-right" },
  { name: "Lainnya", type: "expense", icon: "wallet" },
];

export function isCategoryFlow(value: unknown): value is CategoryFlow {
  return value === "income" || value === "expense";
}

export function isCategoryIcon(value: unknown): value is IconName {
  return categoryIconOptions.some((option) => option.name === value);
}

export function normalizeCategoryName(value: string) {
  return value.normalize("NFC").trim().toLocaleLowerCase("id-ID");
}
