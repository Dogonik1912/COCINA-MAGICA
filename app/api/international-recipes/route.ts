import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 3600;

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

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const slug = (params.get("collection") || "").trim();
    const q = (params.get("q") || "").trim().slice(0, 100).toLocaleLowerCase();
    const page = Math.max(1, Math.min(10000, Number(params.get("page") || 1) || 1));
    const pageSize = 18;
    const collections = await getCollections();
    const enriched = collections.map(collection => ({ ...collection, region: regionMap[collection.culture] || "Cocinas del mundo" }));
    if (!slug) return NextResponse.json({ collections: enriched, total: collections.reduce((sum, item) => sum + item.recipe_count, 0), source: "Open Recipe Archive" }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
    const selected = collections.find(item => item.slug === slug);
    if (!selected) return NextResponse.json({ error: "Colección no disponible." }, { status: 404 });
    const response = await fetch(`${ARCHIVE}/collections/${encodeURIComponent(slug)}/recipes.jsonl`, { next: { revalidate: 86400 } });
    if (!response.ok) return NextResponse.json({ error: "No se pudo cargar esta colección en este momento." }, { status: 502 });
    const text = await response.text();
    const rows: ArchiveRow[] = text.split("\n").filter(Boolean).flatMap(line => {
      try { return [JSON.parse(line) as ArchiveRow]; } catch { return []; }
    });
    const normalized = rows.map(row => {
      const body = typeof row.body === "string" ? row.body : "";
      const parsed = parseSections(body);
      return {
        id: `archive:${row.collection || slug}:${row.slug || ""}`,
        slug: row.slug || "",
        title: row.title || "Receta sin título",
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
