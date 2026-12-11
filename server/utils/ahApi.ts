// Zoekt producten + voedingswaarden op bij Albert Heijn, zodat je bij het
// toevoegen van een ingrediënt niet zelf kcal/eiwit/vet/koolhydraten hoeft
// op te zoeken en over te typen.
//
// Let op: dit gebruikt AH's *onofficiële*, niet-gedocumenteerde mobiele
// app-API (dezelfde die de Appie-app zelf gebruikt). Die kan zonder
// aankondiging wijzigen of stoppen met werken -- vandaar dat het
// ingrediënt-formulier de velden altijd ook gewoon handmatig laat invullen
// als fallback.
const AH_HEADERS = {
  "X-Application": "AHWEBSHOP",
  "User-Agent": "Appie/8.0 (iPhone; iOS 16.0; Scale/2.00)"
};

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.token;

  const res = await fetch("https://api.ah.nl/mobile-auth/v1/auth/token/anonymous", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: "appie" })
  });
  if (!res.ok) throw new Error(`AH-authenticatie mislukt (${res.status})`);
  const data = await res.json();

  cachedToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return cachedToken.token;
}

// AH geeft voedingswaarden als tekst, bv. "367.0 kJ (87.0 kcal)", "9.7 g" of
// "<0.5 g". Pakt het getal dat bij de gevraagde eenheid hoort.
function parseNutrientValue(raw: unknown, unit: "g" | "kcal"): number | null {
  if (typeof raw !== "string") return null;
  const re = unit === "kcal" ? /([\d.,]+)\s*kcal/i : /<?\s*([\d.,]+)\s*g\b/i;
  const m = raw.match(re);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function extractMacros(product: any) {
  const nutritions: any[] = product?.tradeItem?.nutritions ?? [];
  // Alleen waarden "per 100 [eenheid]" vertrouwen we 1-op-1 als "per 100g" --
  // dat is verreweg de gangbare basis bij AH en scheelt herrekenen. Bij
  // meerdere tabellen (onbereid/bereid) heeft de onbereide de voorkeur.
  const per100 = nutritions.filter((n) => /^100([.,]0+)?\s/.test(n?.basisQuantity ?? ""));
  const table = per100.find((n) => /onbereid/i.test(n?.preparationState ?? "")) ?? per100[0];
  if (!table) return null;

  const find = (code: string, unit: "g" | "kcal") =>
    parseNutrientValue(table.nutrients?.find((n: any) => n?.type === code)?.value, unit);

  const kcal = find("ENER-", "kcal");
  const eiwit = find("PRO-", "g");
  const vet = find("FAT", "g");
  const koolhydraten = find("CHOAVL", "g");

  if (kcal === null || eiwit === null || vet === null || koolhydraten === null) return null;

  return {
    kcalPer100g: kcal,
    eiwitPer100g: eiwit,
    vetPer100g: vet,
    koolhydratenPer100g: koolhydraten
  };
}

// De oude REST-detailroute (/mobile-services/product/detail/v4/fir/:id) geeft
// sinds december 2026 alleen nog 404; de app haalt productdetails nu via
// GraphQL op. Eén request per product: één mislukt product in een gebundelde
// query maakt het hele antwoord leeg.
const PRODUCT_NUTRITION_QUERY = `query ProductNutrition($id: Int!) {
  product(id: $id) {
    id
    tradeItem { nutritions { basisQuantity preparationState nutrients { type value } } }
  }
}`;

async function fetchProductNutrition(id: number, headers: Record<string, string>) {
  const res = await fetch("https://api.ah.nl/graphql", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ query: PRODUCT_NUTRITION_QUERY, variables: { id } })
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.data?.product ?? null;
}

export interface AhProductMatch {
  id: number;
  naam: string;
  merk: string | null;
  inhoud: string | null;
  afbeeldingUrl: string | null;
  winkelCategorie: string | null;
  kcalPer100g: number;
  eiwitPer100g: number;
  vetPer100g: number;
  koolhydratenPer100g: number;
  bron: "ah";
}

export async function searchAhProducts(query: string, limit = 8): Promise<AhProductMatch[]> {
  const token = await getToken();
  const headers = { Authorization: `Bearer ${token}`, ...AH_HEADERS };

  const searchRes = await fetch(
    `https://api.ah.nl/mobile-services/product/search/v2?query=${encodeURIComponent(query)}&size=${limit}`,
    { headers }
  );
  if (!searchRes.ok) throw new Error(`AH-zoekopdracht mislukt (${searchRes.status})`);
  const searchData = await searchRes.json();
  const products: any[] = searchData.products ?? [];

  const results = await Promise.all(
    products.map(async (p): Promise<AhProductMatch | null> => {
      try {
        const product = await fetchProductNutrition(p.webshopId, headers);
        const macros = extractMacros(product);
        if (!macros) return null;

        return {
          id: p.webshopId,
          naam: p.title,
          merk: p.brand ?? null,
          inhoud: p.salesUnitSize ?? null,
          afbeeldingUrl: p.images?.find((i: any) => i.width === 200)?.url ?? p.images?.[0]?.url ?? null,
          winkelCategorie: p.mainCategory ?? null,
          ...macros,
          bron: "ah" as const
        };
      } catch {
        return null;
      }
    })
  );

  return results.filter((r): r is AhProductMatch => r !== null);
}
