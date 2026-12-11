import type { Metadata } from "next";
import { SHIPPING } from "@/lib/shop";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata(
  "Termeni și condiții",
  "Termenii și condițiile magazinului online SebDental: comenzi, prețuri, plată, livrare și garanție pentru instrumentarul ACURATA.",
  "/termeni-si-conditii",
);

export default function TermeniPage() {
  return (
    <article className="prose-doc">
      <h1>Termeni și condiții</h1>
      <h2>Informații despre comerciant</h2>
      <p>Acest site este administrat de:</p>
      <p>SEBDENTAL STORE S.R.L.<br />
      CUI: RO4529355<br />
      Nr. Reg. Com.: J2022000302353<br />
      Sediu social: Str. Liviu Rebreanu, nr. 51, camera 1, Sat Dumbrăvița, Com. Dumbrăvița, Jud. Timiș, România<br />
      Email: contact@sebdentalstore.ro<br />
      Telefon: 0737 523 888</p>
      <h2>Despre site</h2>
      <p>Site-ul are rol de magazin online și catalog de produse, instrumente și materiale destinate domeniului dentar.</p>
      <p>Prin intermediul site-ului, utilizatorii pot consulta produse, categorii, descrieri, imagini, coduri, disponibilitate și prețuri, precum și pot transmite comenzi sau solicitări comerciale.</p>
      <h2>Produse și informații afișate</h2>
      <p>Descrierile, imaginile, codurile, specificațiile tehnice și informațiile despre produse sunt publicate cu scop informativ și comercial.</p>
      <p>Pot exista diferențe minore între imaginile de prezentare și produsul livrat, în funcție de producător, lot, ambalaj sau actualizări ale produsului.</p>
      <p>Ne rezervăm dreptul de a actualiza, modifica sau corecta informațiile afișate pe site fără notificare prealabilă.</p>
      <h2>Prețuri</h2>
      <p>Prețurile afișate pe site sunt exprimate în lei și pot include TVA, acolo unde este aplicabil.</p>
      <p>În cazul unor erori de afișare, erori tehnice sau actualizări de preț, ne rezervăm dreptul de a contacta clientul pentru confirmarea comenzii înainte de procesare.</p>
      <h2>Comenzi</h2>
      <p>Plasarea unei comenzi pe site reprezintă transmiterea unei solicitări de cumpărare pentru produsele selectate.</p>
      <p>Comanda devine fermă după confirmarea acesteia de către comerciant, prin email, telefon sau alt mijloc de comunicare disponibil.</p>
      <p>Ne rezervăm dreptul de a refuza sau anula o comandă în cazul în care produsul nu este disponibil, datele furnizate sunt incomplete sau incorecte, există suspiciuni de utilizare abuzivă a site-ului sau apar erori evidente de preț ori de stoc.</p>
      <h2>Plată</h2>
      <p>Plata comenzilor plasate pe site se face online, cu cardul bancar (Visa, Mastercard), prin procesatorul autorizat NETOPIA Payments. Datele cardului se introduc exclusiv pe pagina securizată NETOPIA; SEBDENTAL STORE S.R.L. nu are acces la ele și nu le stochează.</p>
      <p>Pentru produsele cu mențiunea „Preț la cerere” se emite o ofertă separată, iar modalitatea de plată se stabilește la confirmarea ofertei.</p>
      <h2>Livrare</h2>
      <p>Livrarea se face prin curier, la adresa indicată de client, pe teritoriul României.</p>
      <p>Costul livrării este de {SHIPPING.feeLei} lei. Comenzile cu valoarea produselor de minimum {SHIPPING.freeFromLei} lei beneficiază de livrare gratuită. Costul livrării este afișat în coș și în pagina de finalizare a comenzii, înainte de plată.</p>
      <p>Clientul are obligația de a furniza date corecte și complete pentru facturare și livrare.</p>
      <h2>Retur și drept de retragere</h2>
      <p>Consumatorii beneficiază de dreptul de retragere din contractele încheiate la distanță, în condițiile legislației aplicabile.</p>
      <p>Termenul general de retragere este de 14 zile calendaristice de la primirea produselor, fără obligația de a justifica decizia de retragere.</p>
      <p>Pentru exercitarea dreptului de retragere, clientul trebuie să transmită o notificare scrisă folosind datele de contact disponibile pe site.</p>
      <p>Pot exista excepții de la dreptul de retragere, conform legislației, inclusiv pentru produse sigilate care nu pot fi returnate din motive de protecție a sănătății sau igienă, dacă acestea au fost desigilate după livrare.</p>
      <p>Procedura completă de retur și adresa de retur sunt descrise în <a href="/politica-de-retur">Politica de retur</a>.</p>
      <h2>Garanții și conformitate</h2>
      <p>Produsele comercializate beneficiază de garanțiile legale aplicabile, în funcție de tipul produsului și calitatea clientului.</p>
      <p>În cazul în care un produs prezintă neconformități, clientul trebuie să ne contacteze folosind datele disponibile pe site, împreună cu detalii despre comandă și produsul reclamat.</p>
      <h2>Produse destinate domeniului dentar</h2>
      <p>Produsele afișate pe site sunt destinate domeniului dentar.</p>
      <h2>Răspundere</h2>
      <p>SEBDENTAL STORE S.R.L. depune eforturi pentru ca informațiile afișate pe site să fie corecte și actualizate. Cu toate acestea, pot apărea erori tehnice, erori de afișare sau actualizări întârziate ale informațiilor.</p>
      <p>Utilizarea site-ului se face pe propria răspundere a utilizatorului, în limitele prevăzute de lege.</p>
      <h2>Drepturi de proprietate intelectuală</h2>
      <p>Conținutul site-ului, inclusiv textele, imaginile, elementele grafice, structura paginilor și materialele publicate, este protejat de legislația privind drepturile de autor și proprietatea intelectuală.</p>
      <p>Este interzisă copierea, distribuirea sau utilizarea conținutului fără acordul prealabil al SEBDENTAL STORE S.R.L., cu excepția cazurilor permise de lege.</p>
      <h2>Soluționarea litigiilor</h2>
      <p>Eventualele neînțelegeri vor fi soluționate pe cale amiabilă. În cazul în care acest lucru nu este posibil, se vor aplica prevederile legislației române în vigoare.</p>
      <p>Consumatorii pot apela și la mecanismele de soluționare alternativă a litigiilor puse la dispoziție de autoritățile competente.</p>
      <p>Utilizarea site-ului presupune acceptarea acestor termeni și condiții.</p>
    </article>
  );
}

