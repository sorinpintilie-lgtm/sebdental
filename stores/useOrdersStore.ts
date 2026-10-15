"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ProductSnapshot } from "@/lib/checkout";

export type LocalOrderStatus = "pending" | "paid" | "failed" | "refunded";

export interface LocalOrder {
  orderId: string;
  ntpID: string | null;
  createdAt: string;
  total: number;
  status: LocalOrderStatus;
  items: { product: ProductSnapshot; qty: number }[];
}

interface OrdersStore {
  orders: LocalOrder[];
  record: (order: LocalOrder) => void;
  setStatus: (orderId: string, status: LocalOrderStatus) => void;
}

/** Order history kept on this device, so a cabinet can reorder without an account. */
export const useOrdersStore = create<OrdersStore>()(
  persist(
    (set) => ({
      orders: [],
      record: (order) =>
        set((state) => ({
          orders: [order, ...state.orders.filter((o) => o.orderId !== order.orderId)].slice(0, 30),
        })),
      setStatus: (orderId, status) =>
        set((state) => ({
          orders: state.orders.map((o) => (o.orderId === orderId ? { ...o, status } : o)),
        })),
    }),
    { name: "sebdental-comenzi", version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);
