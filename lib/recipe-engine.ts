export type GeneratedRecipe = {
  id: number; name: string; category: string; time: number; level: string;
  ingredients: string[]; amounts: string[]; extras: string[]; missing: string[];
  description: string; steps: string[]; emoji: string; color: string; photo?: string;
};

const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

type Role = "protein" | "vegetable" | "fruit" | "starch" | "dairy" | "legume" | "sweet" | "seasoning" | "liquid" | "nut" | "unknown";
const aliases: Record<Exclude<Role, "unknown">, string[]> = {
  protein: ["pollo","pechuga","muslo","carne","ternera","vaca","res","cerdo","bondiola","cordero","pescado","atun","sardina","salmon","merluza","camaron","langostino","mariscos","jamon","panceta","tocino","salchicha","chorizo","huevo","huevos","tofu","tempeh","seitan"],
  vegetable: ["papa","patata","batata","boniato","zanahoria","zapallo","calabaza","zapallito","zucchini","berenjena","tomate","tomates","cebolla","cebolla de verdeo","ajo","morron","pimiento","pepino","lechuga","acelga","espinaca","brocoli","coliflor","repollo","rucula","esparrago","apio","remolacha","rabanito","choclo","maiz","arveja","chaucha","puerro","hinojo","jengibre","hongos","champinon","setas","kale"],
  fruit: ["manzana","pera","banana","platano","frutilla","fresa","durazno","melocoton","ciruela","uva","kiwi","naranja","mandarina","limon","lima","pomelo","anana","pina","melon","sandia","mango","papaya","palta","aguacate","cereza","arandano","frambuesa","higo","membrillo","coco","granada"],
  starch: ["arroz","fideos","pasta","tallarines","espagueti","avena","quinoa","polenta","cuscus","couscous","trigo","cebada","harina","pan","tortilla","tapioca","masa","pan rallado","sandwich","pizza"],
  dairy: ["leche","queso","muzarella","mozzarella","ricota","requeson","yogur","yogurt","crema","nata","manteca","mantequilla","kefir"],
  legume: ["lenteja","lentejas","garbanzo","garbanzos","poroto","porotos","frijol","frijoles","soja","arvejas secas"],
  sweet: ["azucar","miel","dulce de leche","chocolate","cacao","mermelada","vainilla","canela","pasas","datiles","edulcorante"],
  seasoning: ["sal","pimienta","aceite","aceite de oliva","vinagre","oregano","comino","pimenton","aji molido","nuez moscada","romero","tomillo","perejil","albahaca","cilantro","salsa de soja","mostaza","mayonesa","ketchup","caldo"],
  liquid: ["agua","jugo","zumo","vino","cerveza","cafe","te","mate"],
  nut: ["nuez","nueces","almendra","almendras","mani","cacahuate","avellana","pistacho","chia","sesamo","semillas de girasol","semillas de zapallo"],
};
const classify = (value: string): Role => {
  let v = normalize(value).replace(/^\d+[\s,.]*/, "");
  v = v.replace(/^(?:una?\s+)?(?:lata|latas|conserva|conservas|frasco|paquete|envase)\s+de\s+/, "");
  v = v.replace(/\s+(?:en\s+)?(?:lata|latas|conserva|conservas|aceite|agua)$/, "");
  for (const role of Object.keys(aliases) as Exclude<Role,"unknown">[]) {
    if (aliases[role].some((a) => v === normalize(a) || v === normalize(a) + "s" || v.startsWith(normalize(a) + " "))) return role;
  }
  return "unknown";
};
const select = (items: string[], role: Role) => items.filter((x) => classify(x) === role);
const isEgg = (s: string) => /\bhuevos?\b/.test(normalize(s));
const isBread = (s: string) => /\bpan\b|tostada|rebanada/.test(normalize(s));
const isPotato = (s: string) => /papa|patata/.test(normalize(s));
const isRice = (s: string) => /arroz/.test(normalize(s));
const isPasta = (s: string) => /fideo|pasta|tallar|espagueti/.test(normalize(s));
const isMayoOrSauce = (s: string) => /mayonesa|mostaza|ketchup|salsa/.test(normalize(s));
const isBasicSeasoning = (s: string) => /^(sal|pimienta|aceite|aceite de oliva|vinagre|oregano|comino|pimenton|aji molido|romero|tomillo|perejil|albahaca|cilantro|agua|caldo)$/i.test(normalize(s));

function recipe(items: string[], name: string, category: string, time: number, level: string, emoji: string, color: string, steps: string[], used: string[]): GeneratedRecipe {
  const selected = [...new Set(used)].filter((x) => items.some((item) => normalize(item) === normalize(x)));
  return {
    id: 0, name, category, time, level, ingredients: selected,
    amounts: selected.map((item) => isBasicSeasoning(item) ? "A gusto" : "Cantidad necesaria"),
    extras: [], missing: [],
    description: `Preparación creada con tus ingredientes: ${selected.join(", ")}. No requiere ingredientes adicionales.`,
    steps, emoji, color
  };
}

/**
 * Generador local basado en compatibilidad culinaria y técnicas.
 * Cada receta declara únicamente ingredientes ingresados por la persona.
 * Si una combinación no permite un plato único, propone preparaciones sencillas
 * usando subconjuntos compatibles; nunca completa una receta con ingredientes ausentes.
 */
export function composeRecipes(input: string[]): GeneratedRecipe[] {
  const items = [...new Map(input.map((s) => s.trim()).filter(Boolean).map((s) => [normalize(s), s])).values()];
  if (!items.length) return [];

  const proteins = select(items, "protein");
  const eggs = proteins.filter(isEgg);
  const otherProteins = proteins.filter((x) => !isEgg(x));
  const vegetables = select(items, "vegetable");
  const fruits = select(items, "fruit");
  const starches = select(items, "starch");
  const dairy = select(items, "dairy");
  const legumes = select(items, "legume");
  const sweets = select(items, "sweet");
  const nuts = select(items, "nut");
  const sauces = items.filter(isMayoOrSauce);
  const usefulSeasonings = items.filter((x) => classify(x) === "seasoning" && !isBasicSeasoning(x));
  const food = items.filter((x) => !isBasicSeasoning(x) && classify(x) !== "liquid");
  const out: GeneratedRecipe[] = [];
  const add = (r: GeneratedRecipe) => {
    if (r.ingredients.length && !out.some((x) => x.name === r.name)) out.push(r);
  };
  const seasoningsFor = (subset: string[]) => usefulSeasonings.filter((x) => subset.includes(x));
  const withSeasonings = (subset: string[]) => [...subset, ...seasoningsFor(subset)];

  // Starchy bases are only paired with proteins/vegetables that are actually present.
  for (const base of starches) {
    if (isRice(base) && (otherProteins.length || vegetables.length || legumes.length || eggs.length)) {
      const additions = [...otherProteins.slice(0, 1), ...vegetables.slice(0, 2), ...legumes.slice(0, 1), ...eggs.slice(0, 1)];
      const used = withSeasonings([base, ...additions]);
      const title = `${base[0].toUpperCase() + base.slice(1)} salteado con ${additions.map((x) => x.toLowerCase()).join(" y ")}`;
      add(recipe(items, title, "Almuerzo", 30, "Fácil", "🍚", "yellow", [
        `Cociná ${base} hasta que esté tierno y escurrilo si corresponde.`,
        ...otherProteins.slice(0, 1).map((x) => `Cociná completamente ${x} en una sartén; reservá.`),
        ...vegetables.slice(0, 2).map((x) => `Cortá ${x} y cocinalo hasta que esté tierno.`),
        ...eggs.slice(0, 1).map((x) => `Cociná ${x} completamente, revuelto o incorporado al final.`),
        "Uní solamente los ingredientes preparados, mezclá y calentá un minuto. Terminá con los condimentos incluidos, si los hay."
      ], used));
    } else if (isPasta(base) && (otherProteins.length || vegetables.length || dairy.length || legumes.length)) {
      const additions = [...otherProteins.slice(0, 1), ...vegetables.slice(0, 2), ...dairy.slice(0, 1), ...legumes.slice(0, 1)];
      const used = withSeasonings([base, ...additions]);
      add(recipe(items, `${base} con ${additions.map((x) => x.toLowerCase()).join(" y ")}`, "Almuerzo", 25, "Fácil", "🍝", "peach", [
        `Cociná ${base} en agua hasta que esté a punto y escurrilo.`,
        ...otherProteins.slice(0, 1).map((x) => `Cociná completamente ${x} en una sartén.`),
        ...vegetables.slice(0, 2).map((x) => `Cortá ${x} y saltealo o cocinalo hasta que esté tierno.`),
        ...dairy.slice(0, 1).map((x) => `Incorporá ${x} al final para unir la preparación, sin dejar que se queme.`),
        "Mezclá con la pasta y serví caliente."
      ], used));
    }
  }

  // Egg-based preparations: the chosen additions must be present and compatible.
  if (eggs.length) {
    if (vegetables.length || dairy.length || otherProteins.length) {
      const additions = [...vegetables.slice(0, 2), ...dairy.slice(0, 1), ...otherProteins.slice(0, 1)];
      const used = withSeasonings([...eggs.slice(0, 1), ...additions]);
      add(recipe(items, `Tortilla tierna de ${additions.map((x) => x.toLowerCase()).join(" y ")}`, "Almuerzo", 20, "Fácil", "🍳", "yellow", [
        ...additions.map((x) => `Cortá ${x} en trozos pequeños y cocinalo previamente si necesita cocción.`),
        `Batí ${eggs[0]} y mezclalo con los ingredientes preparados.`,
        "Cociná a fuego bajo en sartén antiadherente hasta que el centro esté completamente firme. Dala vuelta con cuidado si hace falta."
      ], used));
    }
    if (starches.some(isBread)) {
      const bread = starches.find(isBread)!;
      const fillings = [...vegetables.slice(0, 1), ...dairy.slice(0, 1), ...sauces.slice(0, 1), ...otherProteins.slice(0, 1)];
      const used = withSeasonings([bread, eggs[0], ...fillings]);
      add(recipe(items, `Preparación de pan y huevo con ${fillings.map((x) => x.toLowerCase()).join(" y ")}`, "Merienda", 15, "Fácil", "🍞", "peach", [
        `Prepará ${bread} en rebanadas o porciones.`,
        `Cociná ${eggs[0]} completamente, en la forma que prefieras.`,
        ...fillings.map((x) => `Prepará ${x} para usarlo como relleno o cobertura.`),
        "Armá porciones individuales combinando los ingredientes preparados. Serví enseguida."
      ], used));
    }
    if (eggs.length === 1 && !vegetables.length && !starches.length && !dairy.length && !otherProteins.length) {
      add(recipe(items, "Huevos cocidos o revueltos", "Desayuno", 10, "Muy fácil", "🍳", "yellow", [
        `Cociná ${eggs[0]} completamente: hervido o revuelto en sartén antiadherente.`,
        "Serví con los condimentos que hayas ingresado, si corresponde."
      ], withSeasonings([eggs[0]])));
    }
  }

  // Potato, legumes and protein pairings.
  if (vegetables.some(isPotato) && eggs.length) {
    const potato = vegetables.find(isPotato)!;
    const used = withSeasonings([potato, eggs[0], ...sauces.slice(0, 1)]);
    add(recipe(items, `Tortilla de ${potato} y huevo`, "Almuerzo", 30, "Fácil", "🥔", "yellow", [
      `Cortá ${potato} en láminas finas o cubos y cocinala hasta que esté tierna.`,
      `Batí ${eggs[0]} y mezclalo con la papa.`,
      "Cociná a fuego bajo hasta que el huevo esté completamente firme. Serví con la salsa ingresada, si la hay."
    ], used));
  }
  if (vegetables.some(isPotato) && (otherProteins.length || sauces.length)) {
    const potato = vegetables.find(isPotato)!;
    const additions = [...otherProteins.slice(0, 1), ...sauces.slice(0, 1)];
    add(recipe(items, `Ensalada templada de ${potato} con ${additions.map((x) => x.toLowerCase()).join(" y ")}`, "Almuerzo", 25, "Fácil", "🥗", "green", [
      `Cociná ${potato} en agua hasta que esté tierna; dejá entibiar.`,
      ...otherProteins.slice(0, 1).map((x) => `Si ${x} necesita cocción, cocinalo completamente y dejalo enfriar.`),
      "Cortá los ingredientes en porciones pequeñas, mezclá suavemente y agregá la salsa ingresada."
    ], withSeasonings([potato, ...additions])));
  }
  if (legumes.length && (vegetables.length || otherProteins.length || eggs.length)) {
    const additions = [...vegetables.slice(0, 2), ...otherProteins.slice(0, 1), ...eggs.slice(0, 1)];
    add(recipe(items, `Guiso suave de ${[legumes[0], ...additions].map((x) => x.toLowerCase()).join(" y ")}`, "Almuerzo", 45, "Fácil", "🍲", "green", [
      `Cociná ${legumes[0]} hasta que esté tierno; si ya está cocido, enjuagalo y escurrilo.`,
      ...additions.map((x) => `Prepará ${x}; cociná por completo los ingredientes que lo requieran.`),
      "Uní los ingredientes en una olla y cociná a fuego bajo unos minutos para integrar. No agregues ingredientes que no estén en tu lista."
    ], withSeasonings([legumes[0], ...additions])));
  }
  if (otherProteins.length && vegetables.length) {
    const additions = [...otherProteins.slice(0, 1), ...vegetables.slice(0, 3)];
    add(recipe(items, `Salteado de ${additions.map((x) => x.toLowerCase()).join(" y ")}`, "Almuerzo", 25, "Fácil", "🥘", "green", [
      `Cortá ${additions.join(", ")} en piezas parejas.`,
      ...otherProteins.slice(0, 1).map((x) => `Cociná completamente ${x} primero.`),
      "Agregá las verduras según su dureza, comenzando por las que necesitan más tiempo.",
      "Terminá la cocción cuando todo esté tierno y la proteína esté completamente cocida."
    ], withSeasonings(additions)));
  }
  if (vegetables.length >= 2 && !otherProteins.length && !eggs.length && !starches.length) {
    const additions = vegetables.slice(0, 4);
    add(recipe(items, `Verduras doradas de ${additions.map((x) => x.toLowerCase()).join(" y ")}`, "Cena", 30, "Fácil", "🥕", "green", [
      `Lavá y cortá ${additions.join(", ")} en piezas de tamaño similar.`,
      "Cociná en horno o sartén antiadherente, comenzando por las verduras más firmes.",
      "Retirá cuando estén tiernas y doradas. Usá únicamente los condimentos que ingresaste."
    ], withSeasonings(additions)));
  }

  // Bread as a flexible base for a filled or topped preparation.
  if (starches.some(isBread)) {
    const bread = starches.find(isBread)!;
    const toppings = [...vegetables.slice(0, 2), ...dairy.slice(0, 1), ...otherProteins.slice(0, 1), ...sauces.slice(0, 1), ...fruits.slice(0, 1)];
    if (toppings.length) {
      add(recipe(items, `Pan con cobertura de ${toppings.map((x) => x.toLowerCase()).join(" y ")}`, "Merienda", 12, "Muy fácil", "🥪", "peach", [
        `Tostá o calentá ${bread} según la textura que prefieras.`,
        ...toppings.map((x) => `Cortá o prepará ${x} para usarlo como cobertura o relleno.`),
        "Distribuí los ingredientes sobre el pan o armá un relleno. Los ingredientes que requieran cocción deben cocinarse por completo antes de servir."
      ], withSeasonings([bread, ...toppings])));
    }
  }

  // Fruit, dairy and sweet combinations.
  if (fruits.length && (dairy.length || sweets.length || nuts.length)) {
    const additions = [...dairy.slice(0, 1), ...sweets.slice(0, 1), ...nuts.slice(0, 1)];
    add(recipe(items, `Postre de ${[fruits[0], ...additions].map((x) => x.toLowerCase()).join(" y ")}`, "Postres", 12, "Muy fácil", "🍓", "peach", [
      ...fruits.slice(0, 3).map((x) => `Lavá y cortá ${x}.`),
      ...additions.map((x) => `Prepará ${x} para acompañar la fruta.`),
      "Combiná en porciones individuales y serví frío."
    ], withSeasonings([...fruits.slice(0, 3), ...additions])));
  }
  if (starches.some((x) => /harina|avena/.test(normalize(x))) && eggs.length && (dairy.length || fruits.length || sweets.length)) {
    const base = starches.find((x) => /harina|avena/.test(normalize(x)))!;
    const additions = [eggs[0], ...dairy.slice(0, 1), ...fruits.slice(0, 1), ...sweets.slice(0, 1)];
    add(recipe(items, `Masa a la sartén con ${additions.map((x) => x.toLowerCase()).join(" y ")}`, "Merienda", 20, "Fácil", "🥞", "yellow", [
      `Mezclá ${base} con ${additions.join(", ")} hasta obtener una preparación homogénea.`,
      "Dejá reposar unos minutos para hidratar la harina o avena.",
      "Cociná porciones pequeñas en sartén antiadherente a fuego medio-bajo, hasta que estén cocidas por dentro."
    ], withSeasonings([base, ...additions])));
  }

  // Simple single-ingredient options are offered only when no compatible combination exists.
  if (!out.length) {
    if (eggs.length) add(recipe(items, "Preparación simple de huevo", "Desayuno", 10, "Muy fácil", "🍳", "yellow", [
      `Cociná ${eggs[0]} completamente, hervido o revuelto en sartén antiadherente.`,
      "Serví sin agregar ingredientes ajenos a tu lista."
    ], withSeasonings([eggs[0]])));
    else if (fruits.length) add(recipe(items, `Fruta fresca de ${fruits.slice(0, 3).join(" y ")}`, "Merienda", 8, "Muy fácil", "🍎", "peach", [
      `Lavá y cortá ${fruits.slice(0, 3).join(", ")}.`,
      "Serví fresca, sin agregar endulzantes que no hayas ingresado."
    ], fruits.slice(0, 3)));
    else if (food.length) add(recipe(items, `Preparación sencilla de ${food.slice(0, 3).join(" y ")}`, "Cena", 15, "Fácil", "🍽️", "green", [
      `Revisá cuáles de estos ingredientes necesitan cocción: ${food.slice(0, 3).join(", ")}.`,
      "Preparalos por separado con una técnica adecuada para cada uno y servilos en un mismo plato. No mezcles ingredientes si la combinación no resulta apropiada."
    ], food.slice(0, 3)));
  }

  const priority = (r: GeneratedRecipe) => {
    const n = normalize(r.name);
    if (/salteado|tortilla|guiso|ensalada|pan con cobertura|masa a la sarten/.test(n)) return 90;
    if (/postre|fruta/.test(n)) return 80;
    return 50;
  };
  return out
    .filter((r) => r.ingredients.every((ingredient) => items.some((item) => normalize(item) === normalize(ingredient))))
    .sort((a, b) => priority(b) - priority(a) || a.time - b.time)
    .slice(0, 4)
    .map((r, i) => ({ ...r, id: -(i + 1) }));
}
