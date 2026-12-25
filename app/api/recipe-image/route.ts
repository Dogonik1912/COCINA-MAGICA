import { NextRequest, NextResponse } from "next/server";
import { findRecipePhoto } from "@/lib/recipe-photo";

export const runtime = "nodejs";
export const revalidate = 86400;

export async function GET(request: NextRequest) {
  const name = (request.nextUrl.searchParams.get("name") || "").trim().slice(0, 100);
  if (!name) return NextResponse.json({ error: "Falta el nombre del plato." }, { status: 400 });

  const photo = await findRecipePhoto(name);
  if (!photo) {
    return NextResponse.json(
      { error: "No se encontró una fotografía real y específica verificable para este plato." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.redirect(photo.url, {
    status: 302,
    headers: {
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      "X-Photo-Credit": photo.credit,
      "X-Photo-License": photo.license
    }
  });
}
