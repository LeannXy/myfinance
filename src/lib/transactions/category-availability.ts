import "server-only";

import {
  defaultCategories,
  normalizeCategoryName,
  type CategoryFlow,
} from "@/lib/category-options";
import { prisma } from "@/lib/db/prisma";

export async function isTransactionCategoryAvailable(
  workspaceId: string,
  type: CategoryFlow,
  name: string,
) {
  const normalizedName = normalizeCategoryName(name);
  if (
    defaultCategories.some(
      (category) =>
        category.type === type &&
        normalizeCategoryName(category.name) === normalizedName,
    )
  ) {
    return true;
  }

  const category = await prisma.category.findFirst({
    where: {
      workspaceId,
      type: type === "income" ? "INCOME" : "EXPENSE",
      normalizedName,
    },
    select: { id: true },
  });
  return Boolean(category);
}
