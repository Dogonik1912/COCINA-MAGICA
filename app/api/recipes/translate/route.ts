import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { franc } from "franc-min";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const CONTACT_EMAIL = "cocinamagicapromo@gmail.com";
const languageCodes: Record<string, string> = {
  eng:"en", fra:"fr", deu:"de", ita:"it", por:"pt", nld:"nl", swe:"sv", dan:"da",
  nor:"no", fin:"fi", pol:"pl", ces:"cs", rus:"ru", jpn:"ja", cmn:"zh-CN", arb:"ar",
  hin:"hi", ben:"bn", ind:"id", tur:"tr", ell:"el", hun:"hu", ron:"ro", tha:"th",
  vie:"vi", kor:"ko", heb:"he", ukr:"uk", cat:"ca", slk:"sk", hrv:"hr", srp:"sr",
  bul:"bg", slv:"sl", lit:"lt", lav:"lv", est:"et", fas:"fa", urd:"ur", tam:"ta",
  tel:"te", mar:"mr", kan:"kn", mal:"ml", guj:"gu", pan:"pa", nep:"ne", swa:"sw",
  aze:"az", uzb:"uz", kaz:"kk", afr:"af", yor:"yo", hau:"ha", amh:"am", zul:"zu",
  isl:"is", gle:"ga", cym:"cy", glg:"gl", eus:"eu", mkd:"mk", bel:"be", bos:"bs",
  yue:"zh-CN", fil:"tl", jav:"jw", msa:"ms", mya:"my", khm:"km", lao:"lo",
  sin:"si", hye:"hy", kat:"ka", sqi:"sq", mlt:"mt", lat:"la", aze:"az", uzn:"uz"
};

type RecipeInput = {
  id: string;
  title: string;
  body: string;
  ingredients: string[];
  steps: string[];
};

function splitIntoChunks(input: string, maxBytes = 440): string[] {
  const clean = input.trim();
  if (!clean) return [""];
  const sentences = clean.match(/[^.!?;]+[.!?;]*/gu) || [clean];
  const chunks: string[] = [];
  let current = "";
  const push = () => { if (current.trim()) chunks.push(current.trim()); current = ""; };
  for (const sentence of sentences) {
    const candidate = current ? current + " " + sentence : sentence;
    if (Buffer.byteLength(candidate, "utf8") <= maxBytes) {
      current = candidate;
      continue;
    }
    push();
    if (Buffer.byteLength(sentence, "utf8") <= maxBytes) {
      current = sentence;
      continue;
    }
    let part = "";
    for (const word of sentence.split(/\s+/u)) {
      const next = part ? part + " " + word : word;
      if (Buffer.byteLength(next, "utf8") > maxBytes) {
        if (part) chunks.push(part);
        part = word;
      } else part = next;
    }
    current = part;
  }
  push();
  return chunks;
}

function decodeEntities(value: string) {
  return value
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)));
}

async function translateText(value: string, source: string, counter: { count: number }) {
  const chunks = splitIntoChunks(value);
  if (counter.count + chunks.length > 70) throw new Error("La receta es demasiado extensa para traducirla de una sola vez.");
  const translated: string[] = [];
  for (const chunk of chunks) {
    if (!chunk) { translated.push(""); continue; }
    if (counter.count > 0) await new Promise(resolve => setTimeout(resolve, 250));
    const params = new URLSearchParams({ q: chunk, langpair: source + "|es", mt: "1", de: CONTACT_EMAIL });
    const response = await fetch("https://api.mymemory.translated.net/get?" + params.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12000),
      cache: "no-store"
    });
    if (!response.ok) throw new Error("El servicio gratuito de traducción no respondió correctamente.");
    const data = await response.json() as {
      responseStatus?: number;
      responseDetails?: string;
      quotaFinished?: boolean;
      responseData?: { translatedText?: string };
    };
    if (data.quotaFinished || data.responseStatus !== 200 || !data.responseData?.translatedText) {
      throw new Error(data.responseDetails || "Se alcanzó el límite diario gratuito. Probá nuevamente mañana.");
    }
    translated.push(decodeEntities(data.responseData.translatedText));
    counter.count++;
  }
  return translated.join(" ");
}

export async function POST(request: NextRequest) {
  try {
    const input = await request.json() as RecipeInput;
    if (!input || typeof input.id !== "string" || !input.id.startsWith("archive:")
      || typeof input.title !== "string" || typeof input.body !== "string"
      || !Array.isArray(input.ingredients) || !Array.isArray(input.steps)
      || input.ingredients.length > 100 || input.steps.length > 100) {
      return NextResponse.json({ error: "Datos de receta no válidos." }, { status: 400 });
    }
    const recipe: RecipeInput = {
      id: input.id.slice(0, 300),
      title: input.title.slice(0, 500),
      body: input.body.slice(0, 24000),
      ingredients: input.ingredients.filter(v => typeof v === "string").map(v => v.slice(0, 3000)),
      steps: input.steps.filter(v => typeof v === "string").map(v => v.slice(0, 5000))
    };
    const sourceText = [recipe.title, recipe.body, ...recipe.ingredients, ...recipe.steps].join("\n").slice(0, 6000);
    const detected = franc(sourceText, { minLength: 30 });
    if (detected === "spa") {
      return NextResponse.json({ error: "Esta receta ya está en castellano.", sourceLanguage: "spa" }, { status: 422 });
    }
    const source = languageCodes[detected];
    if (!source) {
      return NextResponse.json({ error: "No pudimos identificar con suficiente seguridad el idioma de esta receta o el servicio no lo admite todavía." }, { status: 422 });
    }

    const sourceHash = createHash("sha256").update(JSON.stringify(recipe)).digest("hex");
    const supabase = await createClient();
    const { data: cached, error: cacheReadError } = await supabase
      .from("recipe_translations")
      .select("source_language,translated_title,translated_ingredients,translated_steps")
      .eq("recipe_id", recipe.id)
      .eq("source_hash", sourceHash)
      .maybeSingle();
    if (cacheReadError) throw new Error("No se pudo consultar la memoria de traducciones.");
    if (cached) {
      return NextResponse.json({
        sourceLanguage: detected,
        translation: {
          title: cached.translated_title,
          ingredients: cached.translated_ingredients,
          steps: cached.translated_steps
        },
        cached: true
      }, { headers: { "Cache-Control": "private, no-store" } });
    }

    const counter = { count: 0 };
    const title = await translateText(recipe.title, source, counter);
    const ingredients: string[] = [];
    for (const item of recipe.ingredients) ingredients.push(await translateText(item, source, counter));
    const steps: string[] = [];
    for (const item of recipe.steps) steps.push(await translateText(item, source, counter));

    const translation = { title, ingredients, steps };
    await supabase.from("recipe_translations").insert({
      recipe_id: recipe.id,
      source_hash: sourceHash,
      source_language: detected,
      translated_title: title,
      translated_ingredients: ingredients,
      translated_steps: steps
    });
    return NextResponse.json({ sourceLanguage: detected, translation, cached: false }, {
      headers: { "Cache-Control": "private, no-store" }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo completar la traducción.";
    const status = message.includes("demasiado extensa") ? 413 : 503;
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
