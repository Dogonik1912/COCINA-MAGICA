import { NextResponse } from "next/server";
import { composeRecipes } from "@/lib/recipe-engine";
import { findRecipePhoto } from "@/lib/recipe-photo";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const MODEL = "alibaba/qwen3.5-flash";
const noStoreHeaders = { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

const systemPrompt = [
  "Sos el cerebro culinario creativo de COCINA MÁGICA. No busques recetas de un catálogo ni apliques combinaciones prefijadas: razoná como un cocinero inventivo que conoce ingredientes, texturas, sabores, técnicas, temperaturas y transformaciones.",
  "OBJETIVO: con la lista real de ingredientes, imaginá entre 4 y 8 preparaciones diferentes y realizables. Explorá libremente platos principales, entradas, bocados, salsas, untables, sándwiches, tostados, canapés, ensaladas, sopas, guarniciones, masas, croquetas, postres, bebidas y otras ideas. Estos son ejemplos de amplitud, no una lista cerrada.",
  "REGLA ABSOLUTA: el campo ingredients contiene exclusivamente nombres copiados literalmente de la lista disponible. Ningún ingrediente ausente puede ser requisito. Todo agregado ausente solo puede figurar en optionalIngredients, claramente opcional. No presupongas sal, aceite, agua, harina, manteca, especias, leche, ajo ni ningún básico si no fue ingresado. Si una técnica los requiere y no están, elegí otra técnica o mencioná el agregado como opcional. No escondas ingredientes faltantes dentro de los pasos.",
  "CREATIVIDAD Y CRITERIO CULINARIO: no fuerces combinaciones convencionales; explorá posibilidades originales si son comestibles, coherentes en textura y técnicamente realizables. Primero reconocé qué transformaciones habilita la combinación completa: masas y rellenos, bases y coberturas, ligantes, salsas, gratinados, frituras, horneados y preparaciones de sartén. Cuando los ingredientes disponibles formen claramente una familia de platos (por ejemplo una masa posible más relleno, o una base más cobertura), priorizá esas preparaciones completas y familiares antes que ideas genéricas o combinaciones débiles. No omitas la opción más lógica por buscar originalidad. Repartí ideas entre los ingredientes para que ninguno monopolice las sugerencias. Variá técnicas y formatos; no repitas la misma idea con nombres diferentes. Podés proponer menús con principal, acompañamiento y postre separados. No recomiendes compras. Si hay pocos ingredientes, proponé usos individuales y transformaciones posibles.",
  "SEGURIDAD: indicá cocción completa de carnes, pescados, huevos y legumbres cuando corresponda; higiene y conservación adecuadas. Respondé en español rioplatense claro.",
  "FORMATO: devolvé exclusivamente el JSON solicitado. ingredients y amounts deben tener igual cantidad y corresponderse en orden. category breve; time en minutos; level uno de Muy fácil, Fácil, Intermedio o Avanzado; servings normalmente 1 o 2. optionalIngredients solo mejoras no necesarias. steps concretos."
].join("\n");

const recipeSchema = {
  type: "object", additionalProperties: false,
  properties: {
    recipes: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        properties: {
          name: { type: "string" }, category: { type: "string" }, time: { type: "integer" },
          level: { type: "string" }, servings: { type: "integer" },
          ingredients: { type: "array", items: { type: "string" } },
          amounts: { type: "array", items: { type: "string" } },
          optionalIngredients: { type: "array", items: { type: "string" } },
          description: { type: "string" },
          steps: { type: "array", items: { type: "string" } },
          emoji: { type: "string" }
        },
        required: ["name", "category", "time", "level", "servings", "ingredients", "amounts", "optionalIngredients", "description", "steps", "emoji"]
      }
    }
  },
  required: ["recipes"]
};

function validateRecipes(raw: unknown, available: string[]) {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { recipes?: unknown }).recipes)) return [];
  const basket = new Map(available.map((item) => [normalize(item), item]));
  const seen = new Set<string>();
  const valid: Array<Record<string, unknown>> = [];
  for (const candidate of (raw as { recipes: unknown[] }).recipes) {
    if (!candidate || typeof candidate !== "object") continue;
    const r = candidate as Record<string, unknown>;
    if (typeof r.name !== "string" || typeof r.description !== "string" || !Array.isArray(r.ingredients) || !Array.isArray(r.amounts) || !Array.isArray(r.steps)) continue;
    const ingredientValues = r.ingredients as unknown[];
    const amountValues = r.amounts as unknown[];
    const stepValues = r.steps as unknown[];
    const requested = ingredientValues.filter((x): x is string => typeof x === "string");
    const used = [...new Set(requested.map((x) => basket.get(normalize(x))).filter((x): x is string => Boolean(x)))];
    if (!used.length || used.length !== requested.length || used.length !== ingredientValues.length || amountValues.length !== ingredientValues.length) continue;
    const key = normalize(r.name);
    if (seen.has(key)) continue;
    const steps = stepValues.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, 7);
    if (steps.length < 3) continue;
    const optional = Array.isArray(r.optionalIngredients)
      ? [...new Set(r.optionalIngredients.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean))]
          .filter((x) => !basket.has(normalize(x))).map((x) => x.replace(/\s*\(opcional\)\s*/i, "").trim() + " (opcional)")
      : [];
    seen.add(key);
    valid.push({
      name: r.name.trim().slice(0, 90),
      category: typeof r.category === "string" ? r.category.trim().slice(0, 30) : "Otras ideas",
      time: Number.isFinite(r.time) ? Math.max(1, Math.min(240, Math.round(Number(r.time)))) : 20,
      level: ["Muy fácil", "Fácil", "Intermedio", "Avanzado"].includes(String(r.level)) ? String(r.level) : "Fácil",
      servings: Number.isFinite(r.servings) ? Math.max(1, Math.min(8, Math.round(Number(r.servings)))) : 1,
      ingredients: used,
      amounts: used.map((_, i) => typeof amountValues[i] === "string" ? (amountValues[i] as string).slice(0, 50) : "A gusto"),
      optionalIngredients: optional.slice(0, 5),
      description: r.description.trim().slice(0, 300),
      steps: steps.map((x) => x.trim().slice(0, 500)),
      emoji: typeof r.emoji === "string" ? r.emoji.slice(0, 8) : "🍽️"
    });
  }
  return valid.slice(0, 8);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength > 8192) return NextResponse.json({ error: "La solicitud supera el tamaño permitido." }, { status: 413, headers: noStoreHeaders });
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return NextResponse.json({ error: "La solicitud no contiene JSON válido." }, { status: 400, headers: noStoreHeaders });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "La solicitud no tiene el formato esperado." }, { status: 400, headers: noStoreHeaders });
  const raw = (body as { ingredients?: unknown }).ingredients;
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 20 || raw.some((x) => typeof x !== "string")) {
    return NextResponse.json({ error: "Ingresá entre 1 y 20 ingredientes válidos." }, { status: 400, headers: noStoreHeaders });
  }
  const ingredients = [...new Map(raw.map((x: string) => x.trim()).filter(Boolean).map((x) => [normalize(x), x])).values()];
  if (!ingredients.length || ingredients.some((x) => x.length > 80 || /[\u0000-\u001F\u007F]/.test(x))) {
    return NextResponse.json({ error: "Cada ingrediente debe tener hasta 80 caracteres y ser válido." }, { status: 400, headers: noStoreHeaders });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ code: "AUTH_REQUIRED", error: "Creá una cuenta gratuita o iniciá sesión para usar tus 5 pruebas." }, { status: 401, headers: noStoreHeaders });
  }
  const requestId = (body as { requestId?: unknown }).requestId;
  if (typeof requestId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
    return NextResponse.json({ error: "No pudimos validar esta consulta. Volvé a intentarlo." }, { status: 400, headers: noStoreHeaders });
  }
  const { data: accessRows, error: accessError } = await supabase.rpc("claim_recipe_trial", {
    p_consume: true,
    p_request_id: requestId
  });
  if (accessError || !accessRows?.[0]) {
    return NextResponse.json({ error: "No pudimos comprobar tu acceso. No se generaron recetas; intentá nuevamente." }, { status: 503, headers: noStoreHeaders });
  }
  const access = accessRows[0];
  if (!access.allowed) {
    return NextResponse.json({
      code: "TRIAL_EXHAUSTED",
      error: "Ya utilizaste tus 5 pruebas gratuitas. Elegí una membresía para seguir usando el buscador.",
      used: access.used_count,
      remaining: 0
    }, { status: 402, headers: noStoreHeaders });
  }

  // El motor culinario local es la fuente principal: responde sin depender de IA,
  // credenciales, créditos ni llamadas externas. Cada ingrediente obligatorio sale de la lista.
  const ruleRecipes = composeRecipes(ingredients);
  if (ruleRecipes.length) {
    // Una propuesta solo se publica cuando Commons confirma una foto del plato,
    // por título o descripción; nunca se comparte una imagen genérica entre recetas.
    const photoMatches = await Promise.all(ruleRecipes.map(async (recipe) => ({
      recipe,
      photo: await findRecipePhoto(recipe.name)
    })));
    const usedPhotoUrls = new Set<string>();
    const verifiedRecipes = photoMatches.filter((entry): entry is typeof entry & { photo: NonNullable<typeof entry.photo> } => {
      if (!entry.photo) return false;
      const uniqueUrl = entry.photo.url.split(/[?#]/)[0];
      if (usedPhotoUrls.has(uniqueUrl)) return false;
      usedPhotoUrls.add(uniqueUrl);
      return true;
    });
    return NextResponse.json({
      recipes: verifiedRecipes.map(({ recipe, photo }) => ({
        name: recipe.name,
        category: recipe.category,
        time: recipe.time,
        level: recipe.level,
        servings: recipe.servings ?? 1,
        ingredients: recipe.ingredients,
        amounts: recipe.amounts,
        optionalIngredients: recipe.extras,
        description: recipe.description,
        steps: recipe.steps,
        emoji: recipe.emoji,
        photo: photo.url,
        photoCredit: photo.credit,
        photoLicense: photo.license
      })),
      source: "ingredient-engine",
      message: verifiedRecipes.length ? undefined : "No encontramos una fotografía real y específica verificable para estas combinaciones. No mostramos recetas con imágenes genéricas o dudosas."
    }, { headers: noStoreHeaders });
  }

  // La IA queda desactivada por defecto para evitar cualquier consumo o cargo inesperado.
  // Solo puede habilitarse mediante una decisión explícita de configuración del propietario.
  if (process.env.COCINA_ENABLE_AI_COMPLEMENT !== "enabled") {
    return NextResponse.json({
      recipes: [],
      source: "ingredient-engine",
      message: "No encontramos una combinación culinaria reconocible con esta lista. Probá agregar los ingredientes por separado."
    }, { headers: noStoreHeaders });
  }

  const token = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!token) return NextResponse.json({ error: "La conexión de IA todavía no está habilitada en producción." }, { status: 503, headers: noStoreHeaders });

  try {
    // No generamos si los créditos ya se agotaron: nunca compramos ni recargamos créditos desde el código.
    const creditResponse = await fetch("https://ai-gateway.vercel.sh/v1/credits", {
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, cache: "no-store"
    });
    if (!creditResponse.ok) return NextResponse.json({ error: "No pudimos comprobar los créditos gratuitos. No se realizó ninguna generación." }, { status: 503, headers: noStoreHeaders });
    const credits = await creditResponse.json() as { balance?: string | number; total_used?: string | number };
    const balance = Number(credits.balance ?? 0);
    const totalUsed = Number(credits.total_used ?? 0);
    const firstRequest = balance <= 0 && totalUsed === 0;
    if (balance <= 0 && !firstRequest) return NextResponse.json({ error: "Los créditos gratuitos de IA están agotados. No se realizó ninguna generación ni se compraron créditos." }, { status: 402, headers: noStoreHeaders });

    const completion = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL, temperature: 0.95, max_tokens: 2600, stream: false,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Ingredientes disponibles (copiá estos nombres literalmente en ingredients): " + ingredients.map((x) => JSON.stringify(x)).join(", ") + ". Generá entre 6 y 8 propuestas diferentes, creativas y autónomas. No uses ingredientes ausentes como requisitos." }
        ],
        response_format: { type: "json_schema", json_schema: { name: "cocina_magica_recipes", schema: recipeSchema } }
      }),
      signal: AbortSignal.timeout(25000), cache: "no-store"
    });

    if (!completion.ok) {
      const failure = await completion.json().catch(() => ({})) as { error?: { type?: string } };
      if (completion.status === 402 || completion.status === 403) return NextResponse.json({ error: "Vercel no habilitó esta solicitud con el nivel gratuito disponible. No se compraron créditos ni se activó ningún cargo." }, { status: 402, headers: noStoreHeaders });
      if (completion.status === 429) return NextResponse.json({ error: "La IA alcanzó temporalmente el límite gratuito. Esperá un momento y volvé a intentar." }, { status: 429, headers: noStoreHeaders });
      console.error("AI Gateway recipe request failed", completion.status, failure.error?.type || "unknown");
      return NextResponse.json({ error: "La IA no pudo generar recetas en este momento. No se compraron créditos." }, { status: 502, headers: noStoreHeaders });
    }

    const payload = await completion.json() as { id?: string; choices?: Array<{ message?: { content?: string | null } }> };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error("La respuesta de IA llegó vacía.");
    const recipes = validateRecipes(JSON.parse(content), ingredients);
    if (!recipes.length) return NextResponse.json({ error: "La IA no pudo crear propuestas que cumplan estrictamente con tus ingredientes." }, { status: 422, headers: noStoreHeaders });
    const photoMatches = await Promise.all(recipes.map(async (recipe) => ({ recipe, photo: await findRecipePhoto(String(recipe.name)) })));
    const usedPhotoUrls = new Set<string>();
    const verifiedRecipes = photoMatches.filter((entry): entry is typeof entry & { photo: NonNullable<typeof entry.photo> } => {
      if (!entry.photo) return false;
      const uniqueUrl = entry.photo.url.split(/[?#]/)[0];
      if (usedPhotoUrls.has(uniqueUrl)) return false;
      usedPhotoUrls.add(uniqueUrl);
      return true;
    });
    if (!verifiedRecipes.length) return NextResponse.json({ error: "No encontramos fotografías reales y específicas verificables para estas propuestas. No mostramos imágenes genéricas." }, { status: 422, headers: noStoreHeaders });
    return NextResponse.json({
      recipes: verifiedRecipes.map(({ recipe, photo }) => ({ ...recipe, photo: photo.url, photoCredit: photo.credit, photoLicense: photo.license })),
      model: MODEL,
      generationId: payload.id ?? null
    }, { headers: noStoreHeaders });
  } catch (error) {
    console.error("Recipe generation failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "No pudimos conectar con el motor creativo. Tus ingredientes siguen guardados; intentá nuevamente." }, { status: 502, headers: noStoreHeaders });
  }
}
