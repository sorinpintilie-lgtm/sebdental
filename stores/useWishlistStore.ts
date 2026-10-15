"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ProductSnapshot } from "@/lib/checkout";

interface WishlistStore {
  items: ProductSnapshot[];
  toggle: (product: ProductSnapshot) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

export const useWishlistStore = create<WishlistStore>()(
  persist(
    (set) => ({
      items: [],
      toggle: (product) =>
        set((state) => ({
          items: state.items.some((p) => p.id === product.id)
            ? state.items.filter((p) => p.id !== product.id)
            : [product, ...state.items],
        })),
      remove: (productId) => set((state) => ({ items: state.items.filter((p) => p.id !== productId) })),
      clear: () => set({ items: [] }),
    }),
    {
      name: "sebdental-favorite",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      migrate: () => ({ items: [] }),
    },
  ),
);
