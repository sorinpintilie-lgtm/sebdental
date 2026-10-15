import { Article } from "@/lib/types";

export const articles: Article[] = [
  {
    id: "a0",
    slug: "cum-citesti-codul-iso-al-unei-freze",
    title: "Cum citești codul ISO al unei freze",
    excerpt: "Cele cinci grupe ale codului ISO 6360 îți spun materialul, tija, forma, granulația și diametrul.",
    sections: [
      {
        heading: "Structura codului",
        bullets: [
          "Exemplu: 806 314 001 524 012. Fiecare grupă de trei cifre descrie o caracteristică.",
          "Grupa 1 (806): materialul părții active, de exemplu 806 diamant, 500 carbură de tungsten.",
          "Grupa 2 (314): tija și lungimea totală, 314 turbină FG, 204 contraunghi RA, 104 piesă dreaptă HP.",
          "Grupa 3 (001): forma, de exemplu 001 sferă, 010 con invers, 249 flacără.",
          "Grupa 4 (524): granulația sau tipul danturii; la diamante 524 înseamnă granulație medie (inel albastru sau fără inel).",
          "Grupa 5 (012): diametrul maxim al părții active în zecimi de milimetru, 012 = 1,2 mm.",
        ],
      },
      {
        heading: "Granulația diamantelor după culoarea inelului",
        bullets: [
          "Alb (494): ultrafină, pentru lustruire.",
          "Galben (504): extrafină, pentru finisare finală.",
          "Roșu (514): fină, pentru finisare.",
          "Albastru sau fără inel (524): medie, granulația standard de preparare.",
          "Verde (534): grosieră, îndepărtare rapidă de material.",
          "Negru (544): super grosieră, degroșare.",
        ],
      },
      {
        heading: "Cum cauți în catalog",
        bullets: [
          "Poți scrie codul complet, cu sau fără spații: 806314001524012 găsește același produs.",
          "Codurile parțiale funcționează: 806 314 001 afișează toate diametrele și granulațiile acelei forme.",
          "Pentru liste lungi folosește Comanda rapidă: lipești codurile cu cantitățile și le adaugi în coș.",
        ],
      },
    ],
  },
  {
    id: "a1",
    slug: "granulatie-fine-medium-coarse-alegerea-rapida",
    title: "Granulație fină, medie sau grosieră: cum alegi rapid",
    excerpt: "Un reper simplu pentru etapizare fără ezitare în cabinet.",
    sections: [
      {
        heading: "Când alegi Fine",
        bullets: [
          "Ajustări finale înainte de lustruire.",
          "Control bun la margini subgingivale.",
          "Încălzire redusă dacă lucrezi intermitent.",
        ],
      },
      {
        heading: "Când alegi Medium",
        bullets: [
          "Corecții de formă în timp scurt.",
          "Bun compromis între viteză și finisaj.",
          "Util pentru restaurări mixte.",
        ],
      },
      {
        heading: "Când alegi Coarse",
        bullets: [
          "Îndepărtare rapidă de material.",
          "Doar cu răcire și presiune controlată.",
          "Urmează obligatoriu cu medium/fine.",
        ],
      },
    ],
  },
  {
    id: "a2",
    slug: "freze-pentru-zirconiu-ce-verifici",
    title: "Freze pentru zirconiu: ce verifici înainte să comanzi",
    excerpt: "Checklist scurt pentru tăiere eficientă și uzură predictibilă.",
    sections: [
      {
        heading: "Verificări rapide",
        bullets: [
          "Granulație potrivită etapei (nu începe cu fine).",
          "Diametru și formă potrivite accesului clinic.",
          "Compatibilitate FG/RA/HP afișată clar.",
        ],
      },
      {
        heading: "Specificații utile",
        bullets: [
          "ISO complet pentru reordonare fără erori.",
          "RPM recomandat pentru material dur.",
          "Stoc real și termen de livrare estimat.",
        ],
      },
    ],
  },
  {
    id: "a3",
    slug: "fg-ra-hp-compatibilitati-si-greseli",
    title: "FG / RA / HP: compatibilități și greșeli frecvente",
    excerpt: "Diferențele esențiale ca să eviți comenzi incompatibile.",
    sections: [
      {
        heading: "Compatibilități pe scurt",
        bullets: [
          "FG: turbină de mare viteză.",
          "RA: contraunghi, control la turații moderate.",
          "HP: piesă de mână, laborator/ajustări extraorale.",
        ],
      },
      {
        heading: "Greșeli frecvente",
        bullets: [
          "Comandă după nume, fără verificare shank.",
          "Ignorarea ISO în reaprovizionare.",
          "Presiune excesivă în loc de etapizare corectă.",
        ],
      },
    ],
  },
];

