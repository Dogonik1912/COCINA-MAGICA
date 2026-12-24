import { NextResponse } from "next/server";
import { composeRecipes } from "../../../lib/recipe-engine";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const ingredients = Array.isArray(body.ingredients)
      ? body.ingredients
          .filter((item: unknown): item is string => typeof item === "string")
          .map((item: string) => item.trim())
          .filter(Boolean)
          .slice(0, 20)
      : [];

    if (!ingredients.length) {
      return NextResponse.json({ error: "Agregá al menos un ingrediente para crear tus recetas." }, { status: 400 });
    }
    if (ingredients.some((item: string) => item.length > 80)) {
      return NextResponse.json({ error: "Cada ingrediente debe tener como máximo 80 caracteres." }, { status: 400 });
    }

    const recipes = composeRecipes(ingredients).slice(0, 2).map((recipe) => ({
      name: recipe.name,
      category: recipe.category,
      time: recipe.time,
      level: recipe.level,
      servings: 2,
      availableIngredientsUsed: recipe.ingredients,
      optionalIngredients: recipe.extras,
      missingIngredients: recipe.missing,
      description: recipe.description,
      steps: recipe.steps,
      emoji: recipe.emoji,
      color: recipe.color,
      photo: recipe.photo,
    }));

    return NextResponse.json({ recipes, model: "culinary-engine-v3" });
  } catch {
    return NextResponse.json({ error: "No pudimos interpretar los ingredientes. Revisá la lista e intentá otra vez." }, { status: 400 });
  }
}
