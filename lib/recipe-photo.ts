type CommonsPage = {
  title?: string;
  imageinfo?: Array<{
    thumburl?: string;
    url?: string;
    mime?: string;
    extmetadata?: Record<string, { value?: string }>;
  }>;
};

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const stopWords = new Set(["de", "del", "la", "las", "el", "los", "con", "y", "al", "a", "en", "estilo", "casero", "casera", "tradicional"]);

const synonyms: Record<string, string[]> = {
  pollo: ["pollo", "chicken", "poulet"], carne: ["carne", "beef", "meat", "boeuf"],
  cerdo: ["cerdo", "pork", "porc"], pescado: ["pescado", "fish", "poisson"],
  arroz: ["arroz", "rice"], fideos: ["fideos", "noodles", "pasta"],
  papa: ["papa", "potato", "patata"], papas: ["papas", "potatoes", "patatas"],
  cebolla: ["cebolla", "onion", "oignon"], zanahoria: ["zanahoria", "carrot"],
  limon: ["limon", "lemon", "citron"], aceitunas: ["aceitunas", "olives", "olive"],
  huevo: ["huevo", "egg"], queso: ["queso", "cheese", "fromage"],
  lentejas: ["lentejas", "lentils"], tomate: ["tomate", "tomato"],
  berenjena: ["berenjena", "eggplant", "aubergine"], garbanzos: ["garbanzos", "chickpeas"],
  yassa: ["yassa"], paprikash: ["paprikash"], tandoori: ["tandoori"],
  moussaka: ["moussaka"], bibimbap: ["bibimbap"], teriyaki: ["teriyaki"],
  pho: ["pho"], jambalaya: ["jambalaya"], shakshuka: ["shakshuka"],
  ceviche: ["ceviche"], ratatouille: ["ratatouille"], pierogi: ["pierogi"],
  khachapuri: ["khachapuri"], dolma: ["dolma"], harira: ["harira"],
  poutine: ["poutine"], moqueca: ["moqueca"], fesenjan: ["fesenjan"],
  "pollo saya": ["poulet yassa", "chicken yassa", "yassa chicken"],
  "pollo yassa": ["poulet yassa", "chicken yassa", "yassa chicken"]
};

function tokenForms(token: string) {
  const singular = token.length > 4 && token.endsWith("es") ? token.slice(0, -2) : token.length > 3 && token.endsWith("s") ? token.slice(0, -1) : token;
  return [...new Set([token, singular])];
}

function isRelevant(title: string, description: string, query: string) {
  const haystack = normalize((title + " " + description).replace(/<[^>]*>/g, " "));
  const tokens = normalize(query).split(/[^a-z0-9]+/).filter((word) => word.length > 2 && !stopWords.has(word));
  if (!tokens.length) return false;
  let matched = 0;
  for (const token of tokens) {
    const options = synonyms[token] ?? tokenForms(token);
    if (options.some((option) => haystack.includes(normalize(option)))) matched++;
  }
  const required = tokens.length === 1 ? 1 : Math.max(2, Math.ceil(tokens.length * 0.65));
  return matched >= required;
}

function searchTerms(name: string) {
  const key = normalize(name).trim().replace(/\s+/g, " ");
  const known = synonyms[key];
  return known?.length ? known : [name];
}

export type RecipePhotoMatch = { url: string; credit: string; license: string; sourceUrl: string };

export async function findRecipePhoto(name: string): Promise<RecipePhotoMatch | null> {
  const cleanName = name.trim().slice(0, 100);
  if (!cleanName) return null;

  for (const term of searchTerms(cleanName)) {
    try {
      const params = new URLSearchParams({
        action: "query",
        generator: "search",
        gsrsearch: term,
        gsrnamespace: "6",
        gsrlimit: "10",
        prop: "imageinfo",
        iiprop: "url|extmetadata",
        iiurlwidth: "1200",
        format: "json"
      });
      const response = await fetch("https://commons.wikimedia.org/w/api.php?" + params.toString(), {
        headers: { "User-Agent": "CocinaMagica/1.0 (recipe-specific photo lookup)" },
        next: { revalidate: 86400 },
        signal: AbortSignal.timeout(6000)
      });
      if (!response.ok) continue;
      const payload = await response.json() as { query?: { pages?: Record<string, CommonsPage> } };
      const pages = Object.values(payload.query?.pages ?? {});
      for (const page of pages) {
        const info = page.imageinfo?.[0];
        const url = info?.thumburl || info?.url;
        if (!url || !url.startsWith("https://upload.wikimedia.org/") || (info?.mime && !info.mime.startsWith("image/"))) continue;
        const metadata = info?.extmetadata ?? {};
        const description = [metadata.ImageDescription?.value, metadata.ObjectName?.value, metadata.Categories?.value].filter(Boolean).join(" ");
        if (!isRelevant(page.title || "", description, term)) continue;
        const credit = (metadata.Artist?.value || metadata.Credit?.value || "Wikimedia Commons").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
        const license = metadata.LicenseShortName?.value;
        if (!license) continue;
        const sourceUrl = "https://commons.wikimedia.org/wiki/" + encodeURIComponent((page.title || "").replace(/ /g, "_"));
        return { url, credit, license, sourceUrl };
      }
    } catch {
      // Si Commons no responde o no confirma una coincidencia, no se inventa una foto.
    }
  }
  return null;
}
