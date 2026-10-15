"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { MAX_QTY, type ProductSnapshot } from "@/lib/checkout";

export interface CartItem {
  productId: string;
  qty: number;
  product: ProductSnapshot;
}

interface CartStore {
  items: CartItem[];
  isOpen: boolean;
  add: (product: ProductSnapshot, qty?: number, openDrawer?: boolean) => void;
  remove: (productId: string) => void;
  setQty: (productId: string, qty: number) => void;
  open: () => void;
  close: () => void;
  clear: () => void;
  /** Replace stored snapshots with fresh server data (prices may have changed). */
  refresh: (fresh: ProductSnapshot[]) => void;
}

const clampQty = (n: number) => Math.min(MAX_QTY, Math.max(1, Math.floor(Number.isFinite(n) ? n : 1)));

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      add: (product, qty = 1, openDrawer = true) =>
        set((state) => {
          if (product.priceLei == null) return state;
          const existing = state.items.find((i) => i.productId === product.id);
          const items = existing
            ? state.items.map((i) =>
                i.productId === product.id ? { ...i, product, qty: clampQty(i.qty + qty) } : i,
              )
            : [...state.items, { productId: product.id, qty: clampQty(qty), product }];
          return { items, isOpen: openDrawer ? true : state.isOpen };
        }),
      remove: (productId) => set((state) => ({ items: state.items.filter((i) => i.productId !== productId) })),
      setQty: (productId, qty) =>
        set((state) => ({
          items: state.items.map((i) => (i.productId === productId ? { ...i, qty: clampQty(qty) } : i)),
        })),
      open: () => set({ isOpen: true }),
      close: () => set({ isOpen: false }),
      clear: () => set({ items: [] }),
      refresh: (fresh) =>
        set((state) => {
          const byId = new Map(fresh.map((p) => [p.id, p]));
          return {
            items: state.items
              .map((i) => (byId.has(i.productId) ? { ...i, product: byId.get(i.productId)! } : i))
              .filter((i) => i.product.priceLei != null),
          };
        }),
    }),
    {
      name: "sebdental-cart",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items }),
      // v1 stored bare product ids without snapshots; those can't be priced, so drop them.
      migrate: () => ({ items: [] }),
    },
  ),
);

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.qty, 0);
export const cartSubtotal = (items: CartItem[]) =>
  Math.round(items.reduce((s, i) => s + (i.product.priceLei ?? 0) * i.qty, 0) * 100) / 100;
