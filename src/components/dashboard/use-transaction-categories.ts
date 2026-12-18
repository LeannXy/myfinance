"use client";

import { useEffect, useState } from "react";
import {
  defaultCategories,
  type CategoryFlow,
} from "@/lib/category-options";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function useTransactionCategories(type: CategoryFlow) {
  const [categories, setCategories] = useState(
    defaultCategories.filter((category) => category.type === type).map((category) => category.name),
  );
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCategories() {
      try {
        const response = await fetch("/api/user/categories", { cache: "no-store" });
        if (!response.ok) {
          let message = `Gagal memuat kategori (HTTP ${response.status}).`;
          try {
            const payload: unknown = await response.json();
            if (isRecord(payload) && typeof payload.error === "string") {
              message = payload.error;
            }
          } catch {
            // Keep the status-based message for responses without JSON.
          }
          throw new Error(message);
        }

        const payload: unknown = await response.json();
        if (!isRecord(payload) || !Array.isArray(payload.categories)) {
          throw new Error("Respons kategori dari server tidak valid.");
        }
        const names = payload.categories.flatMap((category) => {
          if (
            isRecord(category) &&
            category.type === type &&
            typeof category.name === "string"
          ) {
            return [category.name];
          }
          return [];
        });
        if (active) {
          setCategories([...new Set(names)]);
          setError("");
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Gagal memuat kategori.");
        }
      }
    }

    void loadCategories();
    return () => {
      active = false;
    };
  }, [type]);

  return { categories, error };
}
