const test = require("node:test");
const assert = require("node:assert/strict");
const { composeRecipes } = require("../.test-dist/recipe-engine.js");

test("genera recetas con una combinación compatible de ingredientes", () => {
  const result = composeRecipes(["pollo", "tomate", "cebolla", "arroz", "sal"]);
  assert.ok(result.length >= 1);
  assert.ok(result.length <= 6);
  assert.ok(result.every((recipe) => recipe.ingredients.length > 0));
});

test("los identificadores de recetas personalizadas son estables y únicos", () => {
  const basket = ["pollo", "tomate", "cebolla", "arroz"];
  const first = composeRecipes(basket);
  const second = composeRecipes(basket);
  assert.deepEqual(first.map((recipe) => recipe.id), second.map((recipe) => recipe.id));
  assert.equal(new Set(first.map((recipe) => recipe.id)).size, first.length);
});

test("las recetas informan porciones y una cantidad por ingrediente", () => {
  const result = composeRecipes(["leche", "cacao", "azúcar"]);
  assert.ok(result.length > 0);
  assert.ok(result.every((recipe) => recipe.servings === 2));
  assert.ok(result.every((recipe) => recipe.amounts.length === recipe.ingredients.length));
});

test("no inventa una receta cuando solo recibe ingredientes desconocidos", () => {
  assert.deepEqual(composeRecipes(["objeto desconocido", "otro elemento"]), []);
});

test("ofrece una preparación útil incluso con un único alimento reconocido", () => {
  const result = composeRecipes(["pollo"]);
  assert.ok(result.length >= 1);
  assert.ok(result.some((recipe) => recipe.ingredients.includes("pollo")));
});

test("propone alternativas flexibles para una combinación sin receta especializada", () => {
  const result = composeRecipes(["tofu", "berenjena", "pimiento"]);
  assert.ok(result.length >= 1);
  assert.ok(result.every((recipe) => recipe.ingredients.length >= 1));
});

test("también ofrece una idea cuando el usuario ingresa una sola fruta", () => {
  const result = composeRecipes(["banana"]);
  assert.ok(result.length >= 1);
  assert.ok(result[0].ingredients.includes("banana"));
});
