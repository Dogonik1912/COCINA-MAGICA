import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fields = "code,product_name,brands,quantity,categories,ingredients_text,image_url";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const barcode = (params.get("barcode") || "").replace(/\D/g, "").slice(0, 14);
  const query = (params.get("q") || "").trim().slice(0, 100);
  if (!barcode && query.length < 3) {
    return NextResponse.json({ message: "Ingresá un código de barras o al menos tres caracteres del producto." }, { status: 400 });
  }

  try {
    const headers = { "User-Agent": "CocinaMagica/1.0 (Argentina; product ingredient recognition)" };
    if (barcode) {
      const url = new URL(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}`);
      url.searchParams.set("cc", "ar");
      url.searchParams.set("lc", "es");
      url.searchParams.set("fields", fields);
      const response = await fetch(url, { headers, next: { revalidate: 3600 } });
      if (!response.ok) return NextResponse.json({ found: false, message: "El catálogo no respondió. Intentá nuevamente." }, { status: 502 });
      const data = await response.json();
      if (data.status !== 1 || !data.product) return NextResponse.json({ found: false, message: "Código no encontrado en Open Food Facts." }, { status: 404 });
      return NextResponse.json({ found: true, product: data.product, source: "Open Food Facts" });
    }

    const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
    url.searchParams.set("search_terms", query);
    url.searchParams.set("search_simple", "1");
    url.searchParams.set("action", "process");
    url.searchParams.set("json", "1");
    url.searchParams.set("page_size", "6");
    url.searchParams.set("fields", fields);
    url.searchParams.set("tagtype_0", "countries");
    url.searchParams.set("tag_contains_0", "contains");
    url.searchParams.set("tag_0", "argentina");
    const response = await fetch(url, { headers, next: { revalidate: 3600 } });
    if (!response.ok) return NextResponse.json({ products: [], message: "No se pudo consultar el catálogo." }, { status: 502 });
    const data = await response.json();
    const products = Array.isArray(data.products) ? data.products : [];
    return NextResponse.json({ products, source: "Open Food Facts Argentina" });
  } catch {
    return NextResponse.json({ message: "No pudimos conectar con el catálogo gratuito de productos." }, { status: 502 });
  }
}
