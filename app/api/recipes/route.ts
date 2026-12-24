import { NextResponse } from "next/server";
import { composeRecipes } from "../../../lib/recipe-engine";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 8 * 1024;
const noStoreHeaders = { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" };

class RequestBodyError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function readJsonLimited(request: Request): Promise<unknown> {
  const contentType = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new RequestBodyError("El contenido debe enviarse como JSON.", 415);
  }

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    throw new RequestBodyError("La solicitud supera el tamaño permitido.", 413);
  }

  if (!request.body) {
    throw new RequestBodyError("La solicitud está vacía.", 400);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new RequestBodyError("La solicitud supera el tamaño permitido.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new RequestBodyError("El JSON recibido no es válido.", 400);
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readJsonLimited(request);
  } catch (error) {
    const status = error instanceof RequestBodyError ? error.status : 400;
    const message = error instanceof RequestBodyError ? error.message : "No se pudo leer la solicitud.";
    return NextResponse.json({ error: message }, { status, headers: noStoreHeaders });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "La solicitud no tiene el formato esperado." }, { status: 400, headers: noStoreHeaders });
  }

  const rawBody = body as { ingredients?: unknown; servings?: unknown };
  const requestedServings = rawBody.servings === undefined ? 2 : rawBody.servings;
  if (typeof requestedServings !== "number" || !Number.isInteger(requestedServings) || requestedServings < 1 || requestedServings > 20) {
    return NextResponse.json({ error: "Las porciones deben estar entre 1 y 20." }, { status: 400, headers: noStoreHeaders });
  }
  const rawIngredients = rawBody.ingredients;
  if (!Array.isArray(rawIngredients) || rawIngredients.length === 0) {
    return NextResponse.json({ error: "Agregá al menos un ingrediente para crear tus recetas." }, { status: 400, headers: noStoreHeaders });
  }
  if (rawIngredients.length > 20 || rawIngredients.some((item) => typeof item !== "string")) {
    return NextResponse.json({ error: "Ingresá hasta 20 ingredientes válidos." }, { status: 400, headers: noStoreHeaders });
  }

  const ingredients = rawIngredients
    .map((item: string) => item.trim())
    .filter(Boolean);

  if (!ingredients.length) {
    return NextResponse.json({ error: "Agregá al menos un ingrediente para crear tus recetas." }, { status: 400, headers: noStoreHeaders });
  }
  if (ingredients.some((item) => item.length > 80 || /[\u0000-\u001F\u007F]/.test(item))) {
    return NextResponse.json({ error: "Cada ingrediente debe tener hasta 80 caracteres y no contener caracteres de control." }, { status: 400, headers: noStoreHeaders });
  }

  try {
    const recipes = composeRecipes(ingredients).slice(0, 2).map((recipe) => ({
      name: recipe.name,
      category: recipe.category,
      time: recipe.time,
      level: recipe.level,
      servings: requestedServings,
      availableIngredientsUsed: recipe.ingredients,
      optionalIngredients: recipe.extras,
      missingIngredients: recipe.missing,
      description: recipe.description,
      steps: recipe.steps,
      emoji: recipe.emoji,
      color: recipe.color,
      photo: recipe.photo,
    }));

    return NextResponse.json({ recipes, model: "culinary-engine-v5", requestedServings }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: "No pudimos generar las recetas en este momento." }, { status: 500, headers: noStoreHeaders });
  }
}
