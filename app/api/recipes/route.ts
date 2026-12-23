import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

type GeneratedRecipe = {
  name: string;
  category: string;
  time: number;
  level: string;
  servings: number;
  availableIngredientsUsed: string[];
  optionalIngredients: string[];
  missingIngredients: string[];
  description: string;
  steps: string[];
  emoji: string;
  color: string;
};

const MODEL = "openai/gpt-5.2";
const categories = new Set(["Desayuno", "Almuerzo", "Merienda", "Cena", "Postres", "Entradas", "Bebidas"]);
const levels = new Set(["Muy fácil", "Fácil", "Intermedio", "Avanzado"]);
const requestWindow = 60_000;
const requestLimit = 5;
const requests = new Map<string, number[]>();

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function stringArray(value: unknown, max = 16): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, max);
}

function cleanRecipe(value: unknown, supplied: string[]): GeneratedRecipe | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const name = typeof item.name === "string" ? item.name.trim().slice(0, 90) : "";
  const category = typeof item.category === "string" && categories.has(item.category) ? item.category : "Almuerzo";
  const level = typeof item.level === "string" && levels.has(item.level) ? item.level : "Fácil";
  const availableRaw = stringArray(item.availableIngredientsUsed);
  const missingRaw = stringArray(item.missingIngredients);
  const optionalIngredients = stringArray(item.optionalIngredients);
  const availableIngredientsUsed: string[] = [];
  const missingIngredients = [...missingRaw];

  for (const ingredient of availableRaw) {
    const normalized = normalize(ingredient);
    const exists = supplied.some((given) => {
      const candidate = normalize(given);
      return candidate === normalized || candidate.includes(normalized) || normalized.includes(candidate);
    });
    if (exists) availableIngredientsUsed.push(ingredient);
    else if (!missingIngredients.some((missing) => normalize(missing) === normalized)) missingIngredients.push(ingredient);
  }

  const steps = stringArray(item.steps, 10);
  if (!name || availableIngredientsUsed.length === 0 || steps.length < 2) return null;

  const time = Number(item.time);
  const servings = Number(item.servings);
  return {
    name,
    category,
    time: Number.isFinite(time) ? Math.min(240, Math.max(5, Math.round(time))) : 25,
    level,
    servings: Number.isFinite(servings) ? Math.min(20, Math.max(1, Math.round(servings))) : 2,
    availableIngredientsUsed,
    optionalIngredients,
    missingIngredients: [...new Set(missingIngredients)],
    description: typeof item.description === "string" ? item.description.trim().slice(0, 240) : "Una idea preparada con los ingredientes que tenés.",
    steps,
    emoji: typeof item.emoji === "string" ? item.emoji.slice(0, 8) : "🍽️",
    color: ["peach", "yellow", "green"].includes(String(item.color)) ? String(item.color) : "peach",
  };
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const now = Date.now();
  const recent = (requests.get(forwarded) ?? []).filter((timestamp) => now - timestamp < requestWindow);
  if (recent.length >= requestLimit) {
    return NextResponse.json({ error: "Llegaste al límite de consultas por un momento. Esperá un minuto y volvé a intentar." }, { status: 429 });
  }
  recent.push(now);
  requests.set(forwarded, recent);

  try {
    const body = await request.json();
    const ingredients = Array.isArray(body.ingredients)
      ? body.ingredients.filter((item: unknown): item is string => typeof item === "string").map((item: string) => item.trim()).filter(Boolean).slice(0, 20)
      : [];

    if (ingredients.length === 0) {
      return NextResponse.json({ error: "Agregá al menos un ingrediente para crear tus recetas." }, { status: 400 });
    }
    if (ingredients.some((item: string) => item.length > 80)) {
      return NextResponse.json({ error: "Cada ingrediente debe tener como máximo 80 caracteres." }, { status: 400 });
    }

    const token = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
    if (!token) {
      return NextResponse.json({ error: "El motor inteligente todavía no está habilitado en el servidor. Revisá la autenticación de AI Gateway en Vercel." }, { status: 503 });
    }

    const system = `Sos un chef y tecnólogo de alimentos experto en cocina casera argentina y latinoamericana. Tu tarea es crear recetas culinariamente reales, seguras, variadas y realizables a partir de ingredientes escritos libremente por una persona. No dependas de catálogos cerrados ni inventes que un ingrediente fue aportado.

Respondé únicamente con un objeto JSON válido con esta forma:
{"recipes":[{"name":"...","category":"Desayuno|Almuerzo|Merienda|Cena|Postres|Entradas|Bebidas","time":25,"level":"Muy fácil|Fácil|Intermedio|Avanzado","servings":2,"availableIngredientsUsed":["..."],"optionalIngredients":["..."],"missingIngredients":["..."],"description":"...","steps":["...","..."],"emoji":"🍽️","color":"peach|yellow|green"}]}

Reglas obligatorias:
- Proponé dos recetas distintas cuando los ingredientes lo permitan; no repitas la misma preparación con otro nombre.
- Explorá todas las categorías, incluidos postres, entradas y bebidas; elegí las más coherentes con los ingredientes.
- availableIngredientsUsed debe contener SOLO ingredientes realmente escritos por la persona, respetando sus nombres. No agregues sal, aceite, harina, agua, azúcar ni ningún básico como disponible si no fue escrito.
- optionalIngredients son agregados prescindibles que mejoran la receta. missingIngredients son ingredientes verdaderamente necesarios que no están en la lista; mantenelos al mínimo y nunca los presentes como disponibles.
- Priorizá recetas que puedan hacerse sin compras. Usá solo parte de la lista si algunos ingredientes no combinan entre sí; explicá con naturalidad que no hace falta mezclarlos todos.
- Si hay una combinación poco habitual, pensá como chef: buscá una preparación posible y segura, por ejemplo entrada, postre, bebida o combinación agridulce, sin forzar mezclas desagradables.
- Si la lista contiene un solo ingrediente comestible, buscá una preparación realista que lo aproveche. Si no es alimento o no existe una preparación razonable y segura, devolvé recipes: [].
- No inventes cantidades imposibles. Indicá cantidades aproximadas en los pasos cuando sea razonable.
- Instrucciones en español rioplatense, claras y ordenadas. Adaptá dificultad y tiempo a la preparación real.
- Seguridad: no recomiendes consumir huevo, carne, pescado ni alcohol crudos de forma insegura. En preparaciones con huevo, indicá cocción segura; carnes y pescados deben cocinarse completamente. Aclará alérgenos o precauciones relevantes en description si corresponde.
- No asumas equipamiento especial. Evitá técnicas profesionales innecesarias.`;

    const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: `Estos son los ingredientes que tengo: ${ingredients.join(", ")}. Generá hasta dos recetas realmente posibles con ellos.` },
        ],
        max_completion_tokens: 3200,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(25_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("AI Gateway request failed:", response.status, detail.slice(0, 500));
      if (response.status === 401) return NextResponse.json({ error: "AI Gateway no autorizó la solicitud. Revisá la conexión de Vercel." }, { status: 503 });
      if (response.status === 402 || response.status === 403) return NextResponse.json({ error: "El crédito gratuito de IA no está habilitado para este equipo. Vercel puede requerir verificar un medio de pago o disponer de crédito." }, { status: 503 });
      if (response.status === 429) return NextResponse.json({ error: "El servicio de recetas está ocupado. Esperá un momento y volvé a intentar." }, { status: 429 });
      return NextResponse.json({ error: "No pudimos generar las recetas en este momento. Intentá nuevamente." }, { status: 502 });
    }

    const payload = await response.json();
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("AI Gateway devolvió una respuesta vacía.");
    const parsed = JSON.parse(content);
    const recipes = Array.isArray(parsed.recipes)
      ? parsed.recipes.map((recipe: unknown) => cleanRecipe(recipe, ingredients)).filter(Boolean).slice(0, 2)
      : [];

    return NextResponse.json({ recipes, model: MODEL });
  } catch (error) {
    console.error("Recipe generation error:", error);
    return NextResponse.json({ error: "No pudimos interpretar los ingredientes. Revisá la lista e intentá otra vez." }, { status: 500 });
  }
}
