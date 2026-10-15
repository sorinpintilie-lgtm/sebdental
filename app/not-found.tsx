import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center text-center">
      <p className="code text-sm text-muted-foreground">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Pagina nu există</h1>
      <p className="mt-3 text-muted-foreground">Poate produsul și-a schimbat adresa. Caută-l după cod în catalog.</p>
      <form action="/produse" className="mt-6 flex w-full gap-2" role="search">
        <label htmlFor="nf-q" className="sr-only">
          Caută
        </label>
        <input id="nf-q" name="q" className="field" placeholder="Cod sau nume produs" />
        <Button type="submit">Caută</Button>
      </form>
      <Link href="/" className="mt-6 text-sm text-primary hover:underline">
        Înapoi la pagina principală
      </Link>
    </section>
  );
}
