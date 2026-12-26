import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { findRecipePhoto } from "@/lib/recipe-photo";

export const runtime = "nodejs";
export const maxDuration = 60;

const ARCHIVE = "https://raw.githubusercontent.com/AdamBouhmad/open-recipe-archive/main";
const PAGE_SIZE = 18;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

type ArchiveRow = { title?: string; slug?: string; collection?: string };

function safeSegment(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.email?.toLowerCase() !== "elgallegodogonik@gmail.com" || !user.email_confirmed_at) {
    return NextResponse.json({ error: "Acceso exclusivo para el administrador verificado." }, { status: 401 });
  }

  let body: { collection?: string; page?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 }); }
  const collection = typeof body.collection === "string" ? body.collection.trim() : "";
  const page = Math.max(1, Math.min(10000, Math.floor(Number(body.page) || 1)));
  if (!/^[a-z0-9-]{1,80}$/.test(collection)) return NextResponse.json({ error: "Colección inválida." }, { status: 400 });

  try {
    const response = await fetch(`${ARCHIVE}/collections/${encodeURIComponent(collection)}/recipes.jsonl`, {
      headers: { "User-Agent": "CocinaMagica/1.0 (catalog photo preparation)" },
      signal: AbortSignal.timeout(15000),
      next: { revalidate: 86400 }
    });
    if (!response.ok) return NextResponse.json({ error: "No se pudo leer la colección del archivo." }, { status: 502 });
    const raw = await response.text();
    const rows: ArchiveRow[] = raw.split("\n").filter(Boolean).flatMap(line => {
      try { return [JSON.parse(line) as ArchiveRow]; } catch { return []; }
    });
    const recipes = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).flatMap((row, index) => {
      const slug = typeof row.slug === "string" ? row.slug : "";
      const title = typeof row.title === "string" ? row.title.trim() : "";
      if (!slug || !title) return [];
      return [{ id: `archive:${row.collection || collection}:${slug}`, slug, title, collection: row.collection || collection, index }];
    });
    if (!recipes.length) return NextResponse.json({ collection, page, totalPages: Math.max(1, Math.ceil(rows.length / PAGE_SIZE)), processed: 0, stored: 0, notFound: 0, skipped: 0, errors: [], message: "No hay recetas en esta página." });

    const ids = recipes.map(recipe => recipe.id);
    const { data: existing, error: existingError } = await supabase.from("recipe_photo_catalog").select("recipe_id,status").in("recipe_id", ids);
    if (existingError) throw existingError;
    const known = new Map((existing || []).map((row: { recipe_id: string; status: string }) => [row.recipe_id, row.status]));
    const pending = recipes.filter(recipe => !known.has(recipe.id));
    let stored = 0;
    let notFound = 0;
    const errors: string[] = [];

    for (let offset = 0; offset < pending.length; offset += 3) {
      const group = pending.slice(offset, offset + 3);
      await Promise.all(group.map(async recipe => {
        try {
          const match = await findRecipePhoto(recipe.title);
          if (!match) {
            const { error } = await supabase.from("recipe_photo_catalog").upsert({
              recipe_id: recipe.id, recipe_title: recipe.title, status: "not_found", checked_at: new Date().toISOString()
            }, { onConflict: "recipe_id" });
            if (error) throw error;
            notFound++;
            return;
          }

          const imageResponse = await fetch(match.url, {
            headers: { "User-Agent": "CocinaMagica/1.0 (licensed recipe photo archive)" },
            signal: AbortSignal.timeout(15000)
          });
          if (!imageResponse.ok) throw new Error("No se pudo descargar la fotografía.");
          const mime = (imageResponse.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
          const extension = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "";
          const length = Number(imageResponse.headers.get("content-length") || 0);
          if (!extension || (length > 0 && length > MAX_IMAGE_BYTES)) throw new Error("Formato no permitido o archivo demasiado grande.");
          const bytes = new Uint8Array(await imageResponse.arrayBuffer());
          if (!bytes.byteLength || bytes.byteLength > MAX_IMAGE_BYTES) throw new Error("La fotografía supera el límite de 8 MB.");
          const path = `${safeSegment(recipe.collection)}/${safeSegment(recipe.slug)}.${extension}`;
          const { error: uploadError } = await supabase.storage.from("recipe-photos").upload(path, bytes, {
            contentType: mime, cacheControl: "31536000", upsert: true
          });
          if (uploadError) throw uploadError;
          const photoUrl = supabase.storage.from("recipe-photos").getPublicUrl(path).data.publicUrl;
          const { error: saveError } = await supabase.from("recipe_photo_catalog").upsert({
            recipe_id: recipe.id,
            recipe_title: recipe.title,
            status: "ready",
            photo_url: photoUrl,
            storage_path: path,
            credit: match.credit,
            license: match.license,
            source_url: match.sourceUrl,
            checked_at: new Date().toISOString()
          }, { onConflict: "recipe_id" });
          if (saveError) throw saveError;
          stored++;
        } catch (error) {
          errors.push(`${recipe.title}: ${error instanceof Error ? error.message : "Error al preparar la imagen"}`);
        }
      }));
    }

    return NextResponse.json({
      collection, page, totalPages: Math.max(1, Math.ceil(rows.length / PAGE_SIZE)),
      processed: pending.length, stored, notFound, skipped: recipes.length - pending.length, errors
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudo preparar esta página de fotografías." }, { status: 500 });
  }
}
