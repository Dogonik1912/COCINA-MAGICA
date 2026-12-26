import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 0;

export async function GET() {
  return NextResponse.json({
    error: "Las fotografías del recetario se consultan exclusivamente desde el catálogo almacenado en Cocina Mágica."
  }, {
    status: 410,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}
