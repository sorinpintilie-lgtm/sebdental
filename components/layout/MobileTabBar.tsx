"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, House, LayoutGrid, ListChecks, ShoppingBag } from "lucide-react";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";
import { cartCount, useCartStore } from "@/stores/useCartStore";
import { useWishlistStore } from "@/stores/useWishlistStore";

// Pages that render their own bottom action bar instead (buy bar, pay bar).
const HIDDEN_ON = [/^\/produs\//, /^\/checkout/, /^\/plata\//];

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-2.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums text-primary-foreground ring-2 ring-surface">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function MobileTabBar() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const count = useCartStore((s) => cartCount(s.items));
  const openCart = useCartStore((s) => s.open);
  const favs = useWishlistStore((s) => s.items.length);

  if (HIDDEN_ON.some((r) => r.test(pathname))) return null;

  const item = "flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium";
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const tone = (on: boolean) => (on ? "text-primary" : "text-muted-foreground");

  const links = [
    { href: "/", label: "Acasă", icon: House },
    { href: "/produse", label: "Produse", icon: LayoutGrid },
    { href: "/comanda-rapida", label: "După cod", icon: ListChecks },
    { href: "/listele-mele", label: "Favorite", icon: Heart, badge: hydrated ? favs : 0 },
  ];

  return (
    <nav className="mobile-bar lg:hidden" aria-label="Navigare rapidă">
      <div className="mx-auto flex h-16 max-w-xl items-stretch">
        {links.map(({ href, label, icon: Icon, badge }) => {
          const on = active(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn(item, tone(on))}>
              <span className="relative">
                <Icon className="size-[22px]" strokeWidth={on ? 2.2 : 1.8} />
                {badge ? <Badge n={badge} /> : null}
              </span>
              {label}
            </Link>
          );
        })}
        <button type="button" onClick={openCart} className={cn(item, tone(false))} aria-label={`Coș, ${hydrated ? count : 0} produse`}>
          <span className="relative">
            <ShoppingBag className="size-[22px]" strokeWidth={1.8} />
            <Badge n={hydrated ? count : 0} />
          </span>
          Coș
        </button>
      </div>
    </nav>
  );
}
