"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ProductSnapshot } from "@/lib/checkout";

export const MAX_COMPARE = 4;

interface CompareStore {
  items: ProductSnapshot[];
  toggle: (product: ProductSnapshot) => void;
  clear: () => void;
}

export const useCompareStore = create<CompareStore>()(
  persist(
    (set) => ({
      items: [],
      toggle: (product) =>
        set((state) => {
          if (state.items.some((p) => p.id === product.id)) {
            return { items: state.items.filter((p) => p.id !== product.id) };
          }
          if (state.items.length >= MAX_COMPARE) return state;
          return { items: [...state.items, product] };
        }),
      clear: () => set({ items: [] }),
    }),
    {
      name: "sebdental-compare",
      version: 2,
      storage: createJSONStorage(() => sessionStorage),
      migrate: () => ({ items: [] }),
    },
  ),
);
