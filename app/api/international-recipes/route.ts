import { franc } from "franc-min";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 3600;
export const maxDuration = 60;

const ARCHIVE = "https://raw.githubusercontent.com/AdamBouhmad/open-recipe-archive/main";
type Collection = { slug: string; name: string; culture: string; recipe_count: number; source_years: string[] };
type ArchiveRow = { title?: string; slug?: string; collection?: string; collection_name?: string; culture?: string; author?: string; body?: string; source_title?: string; source_url?: string; source_year?: string; license?: string; tags?: string[] };

const regionMap: Record<string, string> = {
  argentina:"América Latina", chile:"América Latina", mexico:"América Latina", guatemala:"América Latina",
  brazil:"América Latina", "us-louisiana":"América del Norte", "united-kingdom":"Europa", france:"Europa",
  italy:"Mediterráneo", spain:"Mediterráneo", portugal:"Mediterráneo", germany:"Europa", austria:"Europa", poland:"Europa",
  czechia:"Europa", denmark:"Europa", finland:"Europa", sweden:"Europa", norway:"Europa",
  netherlands:"Europa", hungary:"Europa", australia:"Oceanía", canada:"América del Norte",
  "american-historical":"América del Norte", china:"Asia", japan:"Asia", india:"Asia",
  philippines:"Asia", turkey:"Medio Oriente y Asia", "jewish-diaspora":"Cocinas de diáspora",
  "west-indies":"Caribe"
};

async function getCollections(): Promise<Collection[]> {
  const response = await fetch(`${ARCHIVE}/index/collections.json`, { next: { revalidate: 86400 } });
  if (!response.ok) throw new Error("No se pudo consultar el índice del archivo gastronómico.");
  return response.json();
}

function parseSections(body: string) {
  const sections = body.replace(/^##\s+/, "").split(/\n##\s+/);
  const ingredients: string[] = [];
  const steps: string[] = [];
  for (const section of sections) {
    const newline = section.indexOf("\n");
    if (newline < 0) continue;
    const heading = section.slice(0, newline).trim().toLowerCase();
    const lines = section.slice(newline + 1).split("\n").map(line => line.trim()).filter(Boolean);
    if (/(ingredient|ingrediente|zutaten|ingrédients|ingredientes)/i.test(heading)) {
      ingredients.push(...lines.filter(line => /^[-*•]/.test(line)).map(line => line.replace(/^[-*•]\s*/, "").trim()));
    } else if (/(direction|instruction|method|preparation|preparación|preparacion|modo de|elaboration|procedimiento)/i.test(heading)) {
      steps.push(...lines.map(line => line.replace(/^\d+[.)]\s*/, "").replace(/^[-*•]\s*/, "").trim()).filter(Boolean));
    }
  }
  return { ingredients, steps };
}

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ingredientAliases: Record<string, string[]> = {
  papa:["potato","potatoes","patata","patatas"], tomate:["tomato","tomatoes"], cebolla:["onion"], huevo:["egg","eggs"],
  pollo:["chicken"], carne:["beef","meat"], cerdo:["pork"], pescado:["fish"], arroz:["rice"], harina:["flour"],
  leche:["milk"], queso:["cheese"], zanahoria:["carrot"], ajo:["garlic"], limón:["lemon"], limon:["lemon"],
  fideos:["pasta","noodles"], porotos:["beans"], lentejas:["lentils"], garbanzos:["chickpeas"], manzana:["apple"],
  banana:["banana"], manteca:["butter"], aceite:["oil"], azúcar:["sugar"], maíz:["corn","maize"], zapallo:["pumpkin","squash"]
};
function matchesIngredient(line: string, available: string) {
  const a = normalize(line), b = normalize(available);
  if (!a || !b) return false;
  if (a.includes(b) || b.includes(a)) return true;
  const baseKey = b.replace(/s$/, "");
  const aliases = ingredientAliases[b] || ingredientAliases[baseKey] || [];
  return aliases.some(alias => a.includes(normalize(alias)));
}

async function fetchCollectionRows(collection: Collection): Promise<ArchiveRow[]> {
  const response = await fetch(`${ARCHIVE}/collections/${encodeURIComponent(collection.slug)}/recipes.jsonl`, { next: { revalidate: 86400 } });
  if (!response.ok) return [];
  const text = await response.text();
  return text.split("\n").filter(Boolean).flatMap(line => {
    try { return [JSON.parse(line) as ArchiveRow]; } catch { return []; }
  });
}

async function searchByIngredients(ingredients: string[], collections: Collection[]) {
  const rows: Array<{ row: ArchiveRow; collection: Collection; parsed: ReturnType<typeof parseSections> }> = [];
  // Consultamos el archivo completo en grupos pequeños para no abrir decenas de conexiones simultáneas.
  for (let offset = 0; offset < collections.length; offset += 5) {
    const batch = await Promise.all(collections.slice(offset, offset + 5).map(async collection => ({
      collection, rows: await fetchCollectionRows(collection)
    })));
    for (const item of batch) for (const row of item.rows) {
      const parsed = parseSections(row.body || "");
      if (parsed.ingredients.length && parsed.steps.length >= 3) rows.push({ row, collection: item.collection, parsed });
    }
  }
  const ranked = rows.map(({ row, collection, parsed }) => {
    const matched = parsed.ingredients.filter(line => ingredients.some(available => matchesIngredient(line, available)));
    const missing = parsed.ingredients.filter(line => !matched.includes(line));
    return { row, collection, parsed, matched, missing, score: matched.length / Math.max(1, parsed.ingredients.length) };
  }).filter(item => item.matched.length > 0 && item.score >= 0.25)
    .sort((a, b) => b.score - a.score || b.matched.length - a.matched.length);

  return ranked.map((item, index) => {
    const title = item.row.title || "Receta internacional";
    const row = item.row;
    const mealText = normalize(`${title} ${item.parsed.ingredients.join(" ")}`);
    const breakfast = /breakfast|pancake|waffle|porridge|omelet|omelette|scrambled egg|french toast|crepe|desayuno|panqueque|tostada|granola|muesli/.test(mealText);
    const dessert = /dessert|pudding|sweet course|cake|cookie|biscuit|tart|muffin|scone|brownie|torta|budin|galleta|bizcocho|pastel|donut|doughnut|ice cream|custard|flan|gelatin|jelly|compote|merengue|cheesecake|pie sweet/.test(mealText);
    const snack = /merienda|tea time|jam|marmalade|sandwich|scone/.test(mealText);
    const category = breakfast ? "Desayuno" : dessert ? "Postres" : snack ? "Merienda" : "Almuerzo y Cena";
    return {
      id: `archive:${row.collection || item.collection.slug}:${row.slug || index}`,
      name: title,
      category: "Cocina internacional",
      time: 0,
      level: "Histórica",
      servings: 2,
      ingredients: item.parsed.ingredients,
      amounts: [],
      extras: [],
      missing: item.missing,
      matched: item.matched.length,
      matchedIngredients: item.matched,
      description: `${item.collection.name} · ${row.source_year || "Receta histórica"} · transcripción de fuente original.`,
      steps: item.parsed.steps,
      emoji: "🌍",
      color: "peach",
      photo: "",
      origin: item.collection.name,
      originDetail: `Fuente: ${row.source_title || "archivo histórico"}.`,
      sourceUrl: row.source_url || "",
      sourceLicense: row.license || "Consultar fuente",
      historical: true,
      mealSlots: category === "Almuerzo y Cena" ? ["Almuerzo", "Cena"] : category === "Postres" ? ["Postres"] : category === "Merienda" ? ["Merienda", "Postres"] : [category]
    };
  });
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const ingredientsParam = params.get("ingredients");
    const collections = await getCollections();
    const enriched = collections.map(collection => ({ ...collection, region: regionMap[collection.culture] || "Cocinas del mundo" }));
    if (ingredientsParam !== null) {
      const ingredients = [...new Set(ingredientsParam.split(",").map(value => value.trim()).filter(Boolean))].slice(0, 20);
      if (!ingredients.length || ingredients.some(value => value.length > 80)) {
        return NextResponse.json({ error: "Ingresá ingredientes válidos para buscar en el recetario." }, { status: 400 });
      }
      const recipes = await searchByIngredients(ingredients, collections);
      return NextResponse.json({ recipes, total: recipes.length, source: "Open Recipe Archive", searchedCollections: collections.length }, {
        headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }
      });
    }

    const slug = (params.get("collection") || "").trim();
    const q = (params.get("q") || "").trim().slice(0, 100).toLocaleLowerCase();
    const page = Math.max(1, Math.min(10000, Number(params.get("page") || 1) || 1));
    const pageSize = 18;
    if (!slug) return NextResponse.json({ collections: enriched, total: collections.reduce((sum, item) => sum + item.recipe_count, 0), source: "Open Recipe Archive" }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
    const selected = collections.find(item => item.slug === slug);
    if (!selected) return NextResponse.json({ error: "Colección no disponible." }, { status: 404 });
    const rows = await fetchCollectionRows(selected);
    const normalized = rows.map(row => {
      const body = typeof row.body === "string" ? row.body : "";
      const parsed = parseSections(body);
      return {
        id: `archive:${row.collection || slug}:${row.slug || ""}`,
        slug: row.slug || "",
        title: row.title || "Receta sin título",
        sourceLanguage: franc([row.title || "", body].join("\n"), { minLength: 30 }),
        collection: row.collection || slug,
        collectionName: row.collection_name || selected.name,
        culture: row.culture || selected.culture,
        region: regionMap[row.culture || selected.culture] || "Cocinas del mundo",
        author: row.author || "Autoría no indicada",
        sourceTitle: row.source_title || "Fuente histórica no indicada",
        sourceUrl: row.source_url || "",
        sourceYear: row.source_year || "",
        license: row.license || "Consultar fuente",
        body,
        ingredients: parsed.ingredients,
        steps: parsed.steps,
        historical: true
      };
    });
    const filtered = q ? normalized.filter(item => `${item.title} ${item.body} ${item.collectionName}`.toLocaleLowerCase().includes(q)) : normalized;
    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return NextResponse.json({
      collection: { ...selected, region: regionMap[selected.culture] || "Cocinas del mundo" },
      recipes: filtered.slice(start, start + pageSize),
      page, pageSize, total, pages: Math.max(1, Math.ceil(total / pageSize)),
      source: "Open Recipe Archive"
    }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch {
    return NextResponse.json({ error: "El recetario internacional no está disponible temporalmente. Intentá nuevamente." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
