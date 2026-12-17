import type { Metadata } from "next";
import { CategoryView } from "@/components/dashboard/category-view";

export const metadata: Metadata = {
  title: "Kategori | OTW",
};

export default function CategoryPage() {
  return <CategoryView />;
}
