// Haalt een webpagina op t.b.v. recept-import. Probeert eerst schema.org
// Recipe-markup (JSON-LD) te vinden -- vrijwel elke kookblog heeft dit voor
// Google's rich snippets, en het levert veel schonere input voor Claude dan
// de ruwe pagina-HTML. Zonder JSON-LD valt het terug op platte tekst van de
// hele pagina.
const BLOCKED_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1", "db", "app"]);
const PRIVATE_IP_RE = /^(10\.|127\.|0\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/;

export function assertSafeImportUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw createError({ statusCode: 400, statusMessage: "Ongeldige URL" });
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw createError({ statusCode: 400, statusMessage: "Alleen http(s)-URL's zijn toegestaan" });
  }
  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.endsWith(".local") || PRIVATE_IP_RE.test(host)) {
    throw createError({ statusCode: 400, statusMessage: "Deze URL is niet toegestaan" });
  }
  return url;
}

async function fetchHtml(url: URL): Promise<string | null> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; WeekschemaRecipeImport/1.0)" },
    signal: AbortSignal.timeout(15000)
  }).catch(() => null);
  if (!res || !res.ok) return null;
  return res.text();
}

const PINTEREST_HOSTS = new Set(["pinterest.com", "www.pinterest.com", "pin.it"]);
// Domeinen waar het niet zinvol is de outbound link naartoe te volgen --
// meestal een inlogmuur of geen bruikbare paginatekst voor niet-ingelogde
// bezoekers.
const UNHELPFUL_OUTBOUND_HOSTS = new Set([
  "facebook.com",
  "www.facebook.com",
  "instagram.com",
  "www.instagram.com",
  "pinterest.com",
  "www.pinterest.com"
]);

// Pinterest-pagina's zijn een client-side gerenderde React-app -- de
// zichtbare/statische HTML bevat vrijwel geen tekst (alles zit in een
// hydration-script), en de pin-beschrijving die daar wél in staat is door
// Pinterest zelf afgekapt tot een korte preview, nooit het volledige
// recept. Het echte recept staat op de site waar de pin naar doorlinkt --
// die outbound-link zit als "link":"https://..." ergens in de pagina.
function extractPinterestOutboundLink(html: string): URL | null {
  const match = html.match(/"link":"((?:[^"\\]|\\.)*)"/);
  if (!match) return null;
  let raw: string;
  try {
    raw = JSON.parse(`"${match[1]}"`);
  } catch {
    return null;
  }
  try {
    const url = new URL(raw);
    if (UNHELPFUL_OUTBOUND_HOSTS.has(url.hostname.toLowerCase())) return null;
    return url;
  } catch {
    return null;
  }
}

export async function fetchPageTextForExtraction(rawUrl: string): Promise<string> {
  const url = assertSafeImportUrl(rawUrl);

  const host = url.hostname.toLowerCase();
  if (TIKTOK_HOSTS.has(host)) return fetchTikTokCaption(url);
  if (INSTAGRAM_HOSTS.has(host)) return fetchInstagramCaption(url);

  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; WeekschemaRecipeImport/1.0)" },
    signal: AbortSignal.timeout(15000)
  }).catch(() => null);

  if (!res || !res.ok) {
    throw createError({ statusCode: 502, statusMessage: "Kon de pagina niet ophalen" });
  }

  const finalHost = new URL(res.url).hostname.toLowerCase();
  const html = await res.text();

  if (PINTEREST_HOSTS.has(finalHost)) {
    const outbound = extractPinterestOutboundLink(html);
    if (outbound) {
      try {
        const safeOutbound = assertSafeImportUrl(outbound.toString());
        const outboundHtml = await fetchHtml(safeOutbound);
        if (outboundHtml) {
          const extracted = extractRecipeJsonLd(outboundHtml) ?? stripHtmlToText(outboundHtml).slice(0, 8000);
          if (extracted.length > 200) return extracted;
        }
      } catch {
        // Outbound-link bleek zelf niet toegestaan (bv. interne/lokale URL)
        // -- gewoon terugvallen op Pinterest's eigen (beperktere) pagina.
      }
    }
  }

  return extractRecipeJsonLd(html) ?? stripHtmlToText(html).slice(0, 8000);
}

// --- Instagram en TikTok ---------------------------------------------------
//
// Beide zijn apps die in de browser worden opgebouwd: de zichtbare HTML bevat
// vrijwel geen tekst (een TikTok-pagina levert na het strippen ~20 tekens
// op), dus de gewone aanpak hierboven vindt nooit een recept. Het recept
// staat bij dit soort posts in de caption, en die is wel op te halen:
// - TikTok: met een gewone browser-User-Agent staat de volledige caption in
//   de JSON van de pagina (__UNIVERSAL_DATA_FOR_REHYDRATION__). Met een
//   mobiele of crawler-UA ontbreekt die JSON. Reserve: TikTok's officiële
//   oEmbed-endpoint (wordt wel snel rate-limited).
// - Instagram: alleen een link-preview-crawler (zoals WhatsApp/Facebook) krijgt
//   zonder inloggen de caption, in og:description -- volledig, met ervoor
//   "123 likes, 4 comments - naam on datum:".
// Staat het recept alleen in de video zelf, dan is het hier niet te vinden;
// de foutmelding verwijst dan naar plakken of een screenshot.

const TIKTOK_HOSTS = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]);
const INSTAGRAM_HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com", "instagr.am"]);

const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36";
const LINK_PREVIEW_UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

// Korter dan dit is geen recept (hooguit een titel of een paar hashtags).
const MIN_CAPTION_LENGTE = 40;

function geenCaptionFout(platform: string) {
  return createError({
    statusCode: 422,
    statusMessage: `Kon de beschrijving van deze ${platform}-post niet ophalen (soms blokkeert ${platform} dit). Kopieer de caption en gebruik "Tekst", of maak een screenshot en gebruik "Foto".`
  });
}

async function fetchMetVerwijzingen(url: URL, userAgent: string) {
  const res = await fetch(url, {
    headers: { "User-Agent": userAgent, "Accept-Language": "nl,en;q=0.8" },
    signal: AbortSignal.timeout(15000)
  }).catch(() => null);
  if (!res || !res.ok) return null;
  return { html: await res.text(), finalUrl: res.url };
}

async function fetchTikTokCaption(url: URL): Promise<string> {
  // Korte deel-links (vm./vt.tiktok.com) verwijzen door naar de video; fetch
  // volgt dat vanzelf.
  const pagina = await fetchMetVerwijzingen(url, BROWSER_UA);
  let caption: string | null = null;
  let auteur: string | null = null;

  if (pagina) {
    const json = pagina.html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
    try {
      const item = JSON.parse(json ?? "")?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct;
      caption = item?.desc || null;
      auteur = item?.author?.uniqueId ?? null;
    } catch {
      // Geen of andere JSON -- door naar de reserve hieronder.
    }
    caption ??= metaContent(pagina.html, "og:description") ?? metaContent(pagina.html, "description");
  }

  if (!caption || caption.length < MIN_CAPTION_LENGTE) {
    const oembed = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(pagina?.finalUrl ?? url.toString())}`, {
      signal: AbortSignal.timeout(15000)
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (oembed?.title && oembed.title.length > (caption?.length ?? 0)) {
      caption = oembed.title;
      auteur ??= oembed.author_unique_id ?? null;
    }
  }

  if (!caption || caption.length < MIN_CAPTION_LENGTE) throw geenCaptionFout("TikTok");
  return `Bron: TikTok-video${auteur ? ` van @${auteur}` : ""}. Het recept staat in de beschrijving hieronder.\n\n${caption}`;
}

async function fetchInstagramCaption(url: URL): Promise<string> {
  const pagina = await fetchMetVerwijzingen(url, LINK_PREVIEW_UA);
  const og = pagina ? (metaContent(pagina.html, "og:description") ?? metaContent(pagina.html, "description")) : null;

  // "771K likes, 8,955 comments - naam on June 11, 2025: "caption"." -> caption
  // (in het Nederlands "… - naam op 11 juni 2025: …", dus niet op "on" leunen).
  const match = og?.match(/^[\s\S]*? - ([\w.]+)[^:"]*:\s*"([\s\S]*)"\.?\s*$/);
  const caption = match ? match[2] : og;
  const auteur = match ? match[1] : null;

  if (!caption || caption.length < MIN_CAPTION_LENGTE) throw geenCaptionFout("Instagram");
  return `Bron: Instagram-post${auteur ? ` van @${auteur}` : ""}. Het recept staat in de beschrijving hieronder.\n\n${caption}`;
}

// Waarde van <meta property|name="…" content="…">, in beide volgordes van de
// attributen, met HTML-entiteiten omgezet naar tekst.
function metaContent(html: string, naam: string): string | null {
  const n = naam.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m =
    html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*content=(["'])([\\s\\S]*?)\\1`, "i")) ??
    html.match(new RegExp(`<meta[^>]+content=(["'])([\\s\\S]*?)\\1[^>]*(?:property|name)=["']${n}["']`, "i"));
  return m ? decodeEntities(m[2]).trim() || null : null;
}

function decodeEntities(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function extractRecipeJsonLd(html: string): string | null {
  const scripts = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);

  for (const match of scripts) {
    let data: any;
    try {
      data = JSON.parse(match[1]);
    } catch {
      continue;
    }

    const candidates: any[] = Array.isArray(data) ? data : Array.isArray(data?.["@graph"]) ? data["@graph"] : [data];

    for (const item of candidates) {
      const types = Array.isArray(item?.["@type"]) ? item["@type"] : [item?.["@type"]];
      if (!types.includes("Recipe")) continue;

      const ingredients: string[] = Array.isArray(item.recipeIngredient) ? item.recipeIngredient : [];
      const instructionsRaw = item.recipeInstructions;
      const instructions: string = Array.isArray(instructionsRaw)
        ? instructionsRaw.map((s: any) => (typeof s === "string" ? s : (s?.text ?? ""))).join("\n")
        : typeof instructionsRaw === "string"
          ? instructionsRaw
          : "";

      return [
        `Naam: ${item.name ?? ""}`,
        `Aantal porties: ${item.recipeYield ?? ""}`,
        `Ingrediënten:\n${ingredients.join("\n")}`,
        `Bereiding:\n${instructions}`
      ].join("\n\n");
    }
  }

  return null;
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}
