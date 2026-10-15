import type { Metadata } from "next";
import { OrdersList } from "@/components/account/OrdersList";

export const metadata: Metadata = {
  title: "Comenzile mele",
  description: "Istoricul comenzilor plasate de pe acest dispozitiv, gata de comandat din nou.",
  robots: { index: false, follow: false },
};

export default function ContPage() {
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Comenzile mele</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Comenzile plasate de pe acest dispozitiv. Le poți repune în coș cu un singur click, pentru reaprovizionarea cabinetului.
      </p>
      <OrdersList />
    </div>
  );
}
