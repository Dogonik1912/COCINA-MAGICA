import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 86400;

const FALLBACK = "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=85";

export async function GET(request: NextRequest) {
  const name = (request.nextUrl.searchParams.get("name") || "").trim().slice(0, 100);
  if (!name) return NextResponse.redirect(FALLBACK, 302);

  try {
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: name + " food dish",
      gsrnamespace: "6",
      gsrlimit: "8",
      prop: "imageinfo",
      iiprop: "url",
      iiurlwidth: "1000",
      format: "json"
    });
    const response = await fetch("https://commons.wikimedia.org/w/api.php?" + params.toString(), {
      headers: { "User-Agent": "CocinaMagica/1.0 (recipe image lookup)" },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(7000)
    });
    if (response.ok) {
      const payload = await response.json() as {
        query?: { pages?: Record<string, { imageinfo?: Array<{ thumburl?: string; url?: string }> }> }
      };
      const pages = Object.values(payload.query?.pages ?? {});
      const image = pages.map((page) => page.imageinfo?.[0]?.thumburl || page.imageinfo?.[0]?.url)
        .find((url): url is string => typeof url === "string" && url.startsWith("https://upload.wikimedia.org/"));
      if (image) return NextResponse.redirect(image, { status: 302, headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
    }
  } catch {
    // La imagen de respaldo mantiene visible la tarjeta si el catálogo externo no responde.
  }
  return NextResponse.redirect(FALLBACK, { status: 302, headers: { "Cache-Control": "public, s-maxage=3600" } });
}
