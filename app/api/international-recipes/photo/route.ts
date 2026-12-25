import { NextRequest, NextResponse } from "next/server";
import { findRecipePhoto } from "@/lib/recipe-photo";

export const runtime = "nodejs";
export const revalidate = 86400;

export async function GET(request: NextRequest) {
  const name = (request.nextUrl.searchParams.get("name") || "").trim().slice(0, 100);
  if (!name) return NextResponse.json({ error: "Falta el nombre del plato." }, { status: 400 });
  const photo = await findRecipePhoto(name);
  if (!photo) return NextResponse.json({ error: "No se encontró una fotografía específica con licencia verificable." }, { status: 404 });
  return NextResponse.json({ url: photo.url, credit: photo.credit, license: photo.license }, {
    headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" }
  });
}
