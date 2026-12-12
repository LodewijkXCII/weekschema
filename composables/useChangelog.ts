// Wat er in de loop van de tijd bij is gekomen, nieuwste bovenaan -- getoond
// op /changelog. Met de hand bijgehouden in gewone taal (geen commit-
// berichten): voeg bij elke merkbare wijziging een item toe aan de bovenste
// dag, of begin een nieuwe dag.

export type ChangeSoort = "nieuw" | "verbeterd" | "opgelost" | "techniek";

export interface ChangelogDag {
  datum: string; // YYYY-MM-DD
  titel: string;
  items: { soort: ChangeSoort; tekst: string }[];
}

export const CHANGE_SOORT_LABELS: Record<ChangeSoort, string> = {
  nieuw: "Nieuw",
  verbeterd: "Verbeterd",
  opgelost: "Opgelost",
  techniek: "Techniek"
};

export const CHANGELOG: ChangelogDag[] = [
  {
    datum: "2026-12-12",
    titel: "Nieuw adres: weekschema.zweersdesign.xyz",
    items: [
      { soort: "techniek", tekst: "Weekschema draait nu op de server in plaats van op de keuken-Pi, en is ook bereikbaar via https://weekschema.zweersdesign.xyz." },
      { soort: "opgelost", tekst: "Inloggen via het nieuwe adres gaf \"Invalid origin\"; dat werkt nu." },
      { soort: "verbeterd", tekst: "Het app-icoon op je telefoon is nu helemaal oranje, zonder witte rand eromheen." }
    ]
  },
  {
    datum: "2026-12-11",
    titel: "Voedingswaarden van Albert Heijn werken weer",
    items: [
      { soort: "opgelost", tekst: "Bij het zoeken naar een ingrediënt komen de producten van Albert Heijn weer mét voedingswaarden terug. AH had de manier veranderd waarop hun app productdetails ophaalt." },
      { soort: "techniek", tekst: "Nieuwe versies worden nu bij GitHub gebouwd in plaats van op de keuken-Pi. Een update is daardoor binnen een paar minuten live, en de app blijft tijdens een update gewoon werken." }
    ]
  },
  {
    datum: "2026-10-22",
    titel: "Recepten van Instagram en TikTok, rustiger menu en beter zoeken",
    items: [
      { soort: "nieuw", tekst: "Recepten importeren vanaf een Instagram- of TikTok-link: het recept wordt uit de beschrijving van de post gehaald." },
      { soort: "nieuw", tekst: "Android: deel een post vanuit Instagram of TikTok direct naar Weekschema (Delen → Weekschema) en de import start vanzelf. Werkt in de geïnstalleerde app." },
      { soort: "verbeterd", tekst: "Staat het recept alleen in de video, dan krijg je een duidelijke melding in plaats van een verzonnen recept." },
      { soort: "verbeterd", tekst: "Het receptformulier past nu op een telefoonscherm." },
      { soort: "nieuw", tekst: "Recepten zoeken op naam, tag én ingrediënt (\"kip\" vindt alles waar kip in zit), sorteren op naam, nieuwste, kcal, eiwit of beoordeling, en filteren op kcal per portie en meerdere tags tegelijk. Je filters blijven bewaard als je terugkomt." },
      { soort: "verbeterd", tekst: "Het menu bovenin toont alleen Week, Boodschappen en Recepten; Ingrediënten, Trends, Kiosk, Instellingen en Uitloggen staan onderaan elke pagina." },
      { soort: "opgelost", tekst: "Weken worden weer onder de juiste maandag opgeslagen (gingen door een tijdzonefout onder de zondag ervóór). Bestaande weken zijn automatisch verplaatst, dubbele weken samengevoegd." },
      { soort: "opgelost", tekst: "Trends tonen de juiste datum per dag." },
      { soort: "verbeterd", tekst: "Kcal heeft een eigen kleur (indigo), zodat dagen boven je doel (rood) in trends en op het weekbord direct opvallen." },
      { soort: "techniek", tekst: "Bij elke update wordt eerst een backup van de database gemaakt." }
    ]
  },
  {
    datum: "2026-10-21",
    titel: "Nieuw weekbord, eigen kleuren en een slimmere boodschappenlijst",
    items: [
      { soort: "nieuw", tekst: "Boodschappenlijst: kies per week welke gerechten je wilt kopen; de rest gaat van de lijst." },
      { soort: "nieuw", tekst: "Boodschappenlijst: afvinken wat in je mandje ligt wordt opgeslagen en gedeeld -- jullie zien elkaars vinkjes binnen 10 seconden." },
      { soort: "nieuw", tekst: "Recepten kunnen bij meerdere eetmomenten horen, bv. lunch én diner." },
      { soort: "nieuw", tekst: "Subrecept bekijken tijdens het koken: klik in een recept op een onderdeel (bv. pizzadeeg) en zie meteen hoeveel je daarvan moet maken." },
      { soort: "nieuw", tekst: "Deze changelog-pagina." },
      { soort: "verbeterd", tekst: "Weekbord opnieuw ontworpen: één kaart per dag die meeschaalt met je scherm, acties per vakje in een ⋯-menu, en geen bewerk-/opslaan-modus meer." },
      { soort: "verbeterd", tekst: "Nieuw kleurschema: tomaatrood op crème, met een nieuw app-icoon." },
      { soort: "verbeterd", tekst: "Op mobiel staat de navigatie op één regel." },
      { soort: "techniek", tekst: "Slepen van gerechten naar het weekbord is verwijderd (werd niet gebruikt)." },
      { soort: "techniek", tekst: "Vast testaccount voor de ontwikkelomgeving." }
    ]
  },
  {
    datum: "2026-10-12",
    titel: "Recepten in recepten",
    items: [
      { soort: "nieuw", tekst: "Een recept kan een ander recept als ingrediënt gebruiken (bv. een pizzabodem in een pizza), in porties of gram. Macro's en boodschappen tellen automatisch mee." },
      { soort: "nieuw", tekst: "Recepten verwijderen." },
      { soort: "verbeterd", tekst: "Een recept dat je vanaf het weekbord opent, toont meteen de hoeveelheden voor het aantal personen van dat vakje." },
      { soort: "verbeterd", tekst: "Elke pagina heeft een eigen titel in je browsertab." },
      { soort: "verbeterd", tekst: "De geïnstalleerde app opent direct de kiosk-weergave." }
    ]
  },
  {
    datum: "2026-09-29",
    titel: "Macrobalken en mobiel weekbord",
    items: [
      { soort: "nieuw", tekst: "Mobiele weergave voor weekbord en kiosk: één dag tegelijk." },
      { soort: "verbeterd", tekst: "Macro's als horizontale balken ten opzichte van je dagdoel." },
      { soort: "verbeterd", tekst: "De uitnodigingscode voor een huishouden kan ook nog ná het registreren worden ingevoerd." },
      { soort: "opgelost", tekst: "Receptfoto's blijven bewaard na een update van de app." }
    ]
  },
  {
    datum: "2026-09-26",
    titel: "Versie-indicator",
    items: [
      { soort: "nieuw", tekst: "In de header staat welke versie er draait, met een link naar de wijziging op GitHub." },
      { soort: "techniek", tekst: "Automatisch uitrollen naar de Raspberry Pi krijgt meer tijd per update." }
    ]
  },
  {
    datum: "2026-09-24",
    titel: "Personen per vakje",
    items: [
      { soort: "nieuw", tekst: "Per vakje op het weekbord instellen met hoeveel personen jullie eten; de boodschappenlijst schaalt mee." },
      { soort: "nieuw", tekst: "Te installeren als app op telefoon en tablet, met eigen icoon." },
      { soort: "verbeterd", tekst: "Niet ingelogd? Dan kom je direct op de inlogpagina." }
    ]
  },
  {
    datum: "2026-09-23",
    titel: "Donkere modus",
    items: [
      { soort: "nieuw", tekst: "Donkere modus, volgt de instelling van je apparaat (de kiosk kan het ook los omschakelen)." },
      { soort: "opgelost", tekst: "Hoeveelheden in 'stuks' worden opnieuw berekend als het gewicht per stuk van een ingrediënt verandert." }
    ]
  },
  {
    datum: "2026-09-22",
    titel: "Ingrediënten en eenheden",
    items: [
      { soort: "nieuw", tekst: "Ingrediëntenoverzicht met bewerken, en het NEVO-bestand (RIVM) als terugval naast Albert Heijn voor rauwe/generieke ingrediënten." },
      { soort: "nieuw", tekst: "Hoeveelheden invoeren in eetlepels, theelepels, stuks, ml enz. -- de app rekent zelf om naar gram." },
      { soort: "nieuw", tekst: "Een vakje op het weekbord vullen met één los ingrediënt, bv. een handje noten." },
      { soort: "opgelost", tekst: "Inloggen werkt ook als de app via een ander adres wordt geopend." }
    ]
  },
  {
    datum: "2026-09-14",
    titel: "De eerste versie",
    items: [
      { soort: "nieuw", tekst: "Weekbord met 5 eetmomenten per dag, recepten met macro's, boodschappenlijst, trends en een kiosk-weergave voor de keukentablet." },
      { soort: "nieuw", tekst: "Samen plannen: twee accounts in één huishouden via een uitnodigingscode." },
      { soort: "nieuw", tekst: "Recepten importeren vanaf een link, tekst of foto." },
      { soort: "nieuw", tekst: "Ingrediënten zoeken met voedingswaarden van Albert Heijn, en dagdoelen voor kcal en macro's (ook meerdere profielen)." },
      { soort: "techniek", tekst: "Draait op een eigen Raspberry Pi, bereikbaar via Twingate." }
    ]
  }
];
