import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata(
  "Politica de cookies",
  "Ce cookie-uri folosește magazinul online SebDental și cum le poți controla.",
  "/politica-cookies",
);

export default function CookiesPage() {
  return (
    <article className="prose-doc">
      <h1>Politica de cookies</h1>
      <p>Acest site poate folosi cookie-uri și tehnologii similare pentru funcționarea corectă a paginilor, îmbunătățirea experienței de navigare și, dacă este cazul, pentru analiză sau marketing.</p>
      <h2>Ce sunt cookie-urile</h2>
      <p>Cookie-urile sunt fișiere de mici dimensiuni salvate în browserul utilizatorului atunci când acesta accesează un site. Acestea pot permite recunoașterea browserului, păstrarea unor preferințe sau funcționarea anumitor elemente ale site-ului.</p>
      <h2>Tipuri de cookie-uri folosite</h2>
      <p>Site-ul poate folosi:</p>
      <ul>
        <li>cookie-uri necesare, esențiale pentru funcționarea site-ului, coșului de cumpărături, formularelor sau securității;</li>
        <li>cookie-uri funcționale, care ajută la păstrarea preferințelor utilizatorului;</li>
        <li>cookie-uri de analiză, dacă vor fi integrate instrumente de măsurare a traficului;</li>
        <li>cookie-uri de marketing, dacă vor fi integrate instrumente de promovare sau remarketing.</li>
      </ul>
      <h2>Cookie-uri pentru coș și comandă</h2>
      <p>Pentru funcționarea magazinului online, site-ul poate folosi cookie-uri necesare pentru păstrarea produselor adăugate în coș, finalizarea comenzii și asigurarea unei experiențe corecte de cumpărare.</p>
      <h2>Cookie-uri de analiză și marketing</h2>
      <p>În prezent site-ul nu folosește cookie-uri de analiză sau de marketing (de exemplu Google Analytics, Google Ads sau Meta Pixel). Dacă vor fi introduse, această politică va fi actualizată, iar acordul tău va fi cerut înainte de activarea lor.</p>
      <h2>Stocare locală în browser</h2>
      <p>Coșul de cumpărături, lista de favorite, produsele selectate pentru comparație, istoricul comenzilor plasate de pe dispozitiv și datele de livrare introduse la ultima comandă se păstrează local, în browserul tău (localStorage), și nu sunt transmise către noi până la plasarea unei comenzi. Le poți șterge oricând din setările browserului.</p>
      <p>Pe site este afișată sigla NETOPIA Payments, încărcată de pe serverele NETOPIA, iar plata se face pe pagina securizată NETOPIA, care poate folosi propriile cookie-uri necesare procesării plății.</p>
      <h2>Controlul cookie-urilor</h2>
      <p>Utilizatorul poate controla, bloca sau șterge cookie-urile din setările browserului folosit.</p>
      <p>Dezactivarea cookie-urilor necesare poate afecta funcționarea corectă a site-ului, inclusiv coșul de cumpărături, formularele sau alte funcții tehnice.</p>
      <h2>Actualizări</h2>
      <p>Dacă ulterior vor fi adăugate instrumente noi de analiză, marketing sau servicii externe care folosesc cookie-uri, această politică va fi actualizată corespunzător.</p>
    </article>
  );
}