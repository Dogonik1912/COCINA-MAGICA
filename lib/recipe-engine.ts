export type GeneratedRecipe = {
  id: number; name: string; category: string; time: number; level: string;
  ingredients: string[]; amounts: string[]; extras: string[]; missing: string[];
  description: string; steps: string[]; emoji: string; color: string;
  servings?: number; prepTime?: number; cookTime?: number; photo?: string;
};

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
type Role = "protein" | "vegetable" | "fruit" | "starch" | "dairy" | "legume" | "sweet" | "seasoning" | "liquid" | "nut" | "unknown";
const aliases: Record<Exclude<Role, "unknown">, string[]> = {
  protein: ["pollo","pechuga","muslo","carne","ternera","vaca","res","cerdo","bondiola","cordero","pescado","atun","sardina","salmon","merluza","camaron","langostino","mariscos","jamon","panceta","tocino","salchicha","chorizo","huevo","huevos","tofu","tempeh","seitan"],
  vegetable: ["papa","patata","batata","boniato","zanahoria","zapallo","calabaza","zapallito","zucchini","berenjena","tomate","tomates","cebolla","cebolla de verdeo","ajo","morron","pimiento","pepino","lechuga","acelga","espinaca","brocoli","coliflor","repollo","rucula","esparrago","apio","remolacha","rabanito","choclo","maiz","arveja","chaucha","puerro","hinojo","jengibre","hongos","champinon","setas","kale","mandioca","yuca"],
  fruit: ["manzana","pera","banana","platano","frutilla","fresa","durazno","melocoton","ciruela","uva","kiwi","naranja","mandarina","limon","lima","pomelo","anana","pina","melon","sandia","mango","papaya","palta","aguacate","cereza","arandano","frambuesa","higo","membrillo","coco","granada"],
  starch: ["arroz","fideos","pasta","tallarines","espagueti","avena","quinoa","polenta","cuscus","couscous","trigo","cebada","harina","pan","tostada","tortilla","tapioca","masa","pan rallado","pizza","galletitas","galleta"],
  dairy: ["leche","queso","muzarella","mozzarella","ricota","requeson","yogur","yogurt","crema","nata","manteca","mantequilla","kefir"],
  legume: ["lenteja","lentejas","garbanzo","garbanzos","poroto","porotos","frijol","frijoles","soja","arvejas secas"],
  sweet: ["azucar","miel","dulce de leche","chocolate","cacao","mermelada","vainilla","canela","pasas","datiles","edulcorante"],
  seasoning: ["sal","pimienta","aceite","aceite de oliva","vinagre","oregano","comino","pimenton","aji molido","nuez moscada","romero","tomillo","perejil","albahaca","cilantro","salsa de soja","mostaza","mayonesa","ketchup","caldo"],
  liquid: ["agua","jugo","zumo","vino","cerveza","cafe","te","mate"],
  nut: ["nuez","nueces","almendra","almendras","mani","cacahuate","avellana","pistacho","chia","sesamo","semillas de girasol","semillas de zapallo"]
};
const classify = (value: string): Role => {
  let v = norm(value).replace(/^\d+[\s,.]*/, "").replace(/^(?:una?\s+)?(?:lata|latas|conserva|conservas|frasco|paquete|envase)\s+de\s+/, "").replace(/\s+(?:en\s+)?(?:lata|latas|conserva|conservas|aceite|agua)$/, "");
  for (const role of Object.keys(aliases) as Exclude<Role,"unknown">[]) {
    if (aliases[role].some((a) => v === norm(a) || v === norm(a) + "s" || v.startsWith(norm(a) + " "))) return role;
  }
  return "unknown";
};
const pick = (a: string[], r: Role) => a.filter((x) => classify(x) === r);
const match = (s: string, re: RegExp) => re.test(norm(s));
const egg = (s: string) => match(s, /\bhuevos?\b/);
const bread = (s: string) => match(s, /\bpan\b|tostada|rebanada|galleta/);
const rice = (s: string) => match(s, /\barroz\b/);
const pasta = (s: string) => match(s, /fideo|pasta|tallar|espagueti/);
const basic = (s: string) => /^(sal|pimienta|aceite|aceite de oliva|vinagre|oregano|comino|pimenton|aji molido|romero|tomillo|perejil|albahaca|cilantro|agua|caldo)$/i.test(norm(s));

function build(items: string[], name: string, category: string, time: number, emoji: string, color: string, steps: string[], used: string[], extras: string[] = [], description?: string): GeneratedRecipe {
  const ingredients = [...new Set(used)].filter((x) => items.some((i) => norm(i) === norm(x)));
  const optional = [...new Set(extras)].filter((x) => !items.some((i) => norm(i) === norm(x)));
  return {
    id: 0, name, category, time, level: time <= 15 ? "Muy fácil" : "Fácil",
    ingredients, amounts: ingredients.map((x) => basic(x) ? "A gusto" : "Cantidad necesaria"),
    extras: optional, missing: [],
    description: description ?? ("Preparación basada en tus ingredientes: " + ingredients.join(", ") + ". " + (optional.length ? "Agregados opcionales: " + optional.join(", ") + "." : "No requiere compras adicionales.")),
    steps, emoji, color, servings: 1
  };
}

export function composeRecipes(input: string[]): GeneratedRecipe[] {
  const items = [...new Map(input.map((s) => s.trim()).filter(Boolean).map((s) => [norm(s), s])).values()];
  if (!items.length) return [];
  const proteins = pick(items, "protein"), eggs = proteins.filter(egg), meats = proteins.filter((x) => !egg(x));
  const veg = pick(items, "vegetable"), fruit = pick(items, "fruit"), starch = pick(items, "starch");
  const dairy = pick(items, "dairy"), legumes = pick(items, "legume"), sweets = pick(items, "sweet");
  const season = items.filter((x) => classify(x) === "seasoning"), nuts = pick(items, "nut");
  const sauces = items.filter((x) => match(x, /mayonesa|mostaza|ketchup|salsa|aderezo/));
  const out: GeneratedRecipe[] = [], names = new Set<string>();
  const add = (r: GeneratedRecipe) => { const k = norm(r.name); if (r.ingredients.length && !names.has(k)) { names.add(k); out.push(r); } };
  const withSeason = (a: string[]) => [...a, ...season.filter((x) => a.includes(x))];
  const optionalGarlic = items.some((x) => match(x, /ajo/)) ? [] : ["ajo (opcional)"];

  // Combinaciones culinarias claras: priorizar formatos que aprovechan el conjunto completo.
  const flour = starch.find((x) => match(x, /harina/));
  const tomato = veg.find((x) => match(x, /tomate/));
  const potato = veg.find((x) => match(x, /papa|patata/));
  const onion = veg.find((x) => match(x, /cebolla/));
  const beet = veg.find((x) => match(x, /remolacha/));
  const cheese = dairy.find((x) => match(x, /queso|mozzarella|muzarella/));
  const ham = meats.find((x) => match(x, /jamon/));
  const sardines = meats.find((x) => match(x, /sardina/));
  const riceItem = starch.find((x) => rice(x));

  if (flour && eggs[0] && tomato && cheese && ham) {
    const core = [flour, eggs[0], tomato, cheese, ham];
    add(build(items, "Pizza casera de jamón y queso", "Almuerzo", 35, "🍕", "peach",
      ["Uní la harina con el huevo hasta formar una masa; si está seca, agregá unas gotas de agua (opcional).", "Estirá fina la masa y precociná la base en horno fuerte durante 7–9 minutos.", "Distribuí tomate picado o triturado, jamón y queso.", "Volvé al horno hasta que la masa esté cocida y el queso fundido."], core, ["agua (solo si hace falta para unir la masa)", "orégano (opcional)"],
      "Pizza de base fina sin levadura, preparada con los ingredientes ingresados."));
    add(build(items, "Calzones rellenos de jamón, queso y tomate", "Cena", 40, "🥟", "yellow",
      ["Uní harina y huevo; agregá unas gotas de agua solo si la masa lo necesita.", "Dividí y estirá discos finos.", "Picá el tomate y mezclalo con jamón y queso.", "Rellená una mitad de cada disco, cerrá como empanada grande y sellá bien.", "Horneá a 200 °C hasta que la masa esté completamente cocida y dorada."], core, ["agua (solo si hace falta para unir la masa)"]));
    add(build(items, "Tarta casera de jamón, queso y tomate", "Cena", 40, "🥧", "peach",
      ["Formá una masa uniendo harina con parte del huevo; agregá gotas de agua solo si hace falta.", "Estirá y forrá una fuente pequeña.", "Distribuí tomate, jamón y queso sobre la masa.", "Batí el resto del huevo, volcá sobre el relleno y horneá a 190 °C hasta que la masa esté cocida y el centro firme."], core, ["agua (solo si hace falta para unir la masa)"]));
    add(build(items, "Empanadas caseras de jamón, queso y tomate", "Almuerzo", 45, "🥟", "yellow",
      ["Uní harina y huevo hasta formar una masa; ajustá con gotas de agua si hace falta.", "Dejá descansar 10 minutos y estirá discos pequeños.", "Picá el tomate y escurrí el exceso de líquido; mezclá con jamón y queso.", "Rellená, cerrá y sellá los bordes.", "Horneá a 200 °C hasta que la masa esté cocida y dorada."], core, ["agua (solo si hace falta para unir la masa)"]));
    add(build(items, "Panqueques salados rellenos", "Merienda", 25, "🥞", "peach",
      ["Batí el huevo con harina y agregá agua de a poco hasta lograr una mezcla fluida.", "Cociná capas finas en sartén antiadherente.", "Rellená con tomate picado, jamón y queso.", "Doblá y calentá hasta que el queso se funda."], core, ["agua para aligerar la mezcla"]));
  }

  if (riceItem && sardines && beet && eggs[0] && onion) {
    const core = [riceItem, sardines, beet, eggs[0], onion];
    add(build(items, "Ensalada completa de arroz, sardinas y remolacha", "Almuerzo", 25, "🥗", "green",
      ["Cociná el arroz en agua hasta que esté tierno y dejalo enfriar o entibiar.", "Cociná el huevo hasta que esté duro y cortalo en cuartos.", "Cortá la remolacha cocida y la cebolla en trozos pequeños.", "Escurrí las sardinas y separalas en trozos grandes.", "Mezclá el arroz con la remolacha y la cebolla; acomodá encima sardinas y huevo."], core, ["agua para cocinar el arroz", "limón o vinagre (opcional)"]));
    add(build(items, "Pastel de arroz con sardinas y huevo", "Cena", 35, "🍚", "yellow",
      ["Cociná el arroz en agua hasta que esté tierno y escurrilo bien.", "Picá la cebolla y la remolacha cocida; desmenuzá las sardinas.", "Mezclá el arroz con sardinas, cebolla y huevo batido.", "Pasá a una fuente y distribuí la remolacha por encima.", "Horneá a 190 °C hasta que el huevo esté completamente cuajado y el pastel se sostenga al cortar."], core, ["agua para cocinar el arroz"]));
  }
  if (riceItem && sardines && eggs[0] && onion) {
    const core = [riceItem, sardines, eggs[0], onion];
    add(build(items, "Croquetas al horno de arroz y sardinas", "Cena", 35, "🧆", "yellow",
      ["Cociná el arroz y dejalo enfriar para que quede compacto.", "Desmenuzá las sardinas y picá fina la cebolla.", "Mezclá arroz, sardinas, cebolla y huevo hasta obtener una pasta moldeable.", "Formá croquetas pequeñas y acomodalas en una placa antiadherente.", "Horneá a 200 °C hasta que estén firmes, doradas y bien calientes en el centro."], core, ["agua para cocinar el arroz", "una cucharada de harina o pan rallado (opcional, solo si hace falta unir)"]));
  }
  if (potato && eggs[0] && onion && beet) {
    const core = [potato, eggs[0], onion, beet];
    add(build(items, "Tortilla de papa y cebolla con remolacha", "Almuerzo", 35, "🍳", "yellow",
      ["Cociná las papas en agua hasta que estén tiernas pero no se desarmen; escurrilas.", "Ablandá la cebolla en sartén antiadherente o cocinala brevemente en agua.", "Batí el huevo, incorporá papa y cebolla y volcá en sartén antiadherente.", "Cociná a fuego bajo hasta que esté firme; dala vuelta y terminá la cocción.", "Serví con remolacha cocida cortada en cubos o rodajas."], core, ["agua para cocinar las papas"]));
  }
  if (potato && eggs[0] && onion && sardines) {
    const core = [potato, eggs[0], onion, sardines];
    add(build(items, "Pastel de papas y sardinas", "Cena", 40, "🥘", "peach",
      ["Cociná las papas en agua hasta que estén tiernas y cortalas en rodajas.", "Picá la cebolla y ablandala; mezclá con las sardinas escurridas.", "Batí el huevo y mezclá una parte con el relleno.", "En una fuente, alterná capas de papa y relleno; terminá con el resto del huevo.", "Horneá a 190 °C hasta que el huevo esté cuajado y el pastel firme."], core, ["agua para cocinar las papas"]));
  }
  if (potato && beet && eggs[0] && sardines) {
    const core = [potato, beet, eggs[0], sardines];
    add(build(items, "Ensalada de papas, remolacha, huevo y sardinas", "Almuerzo", 25, "🥗", "green",
      ["Herví las papas hasta que estén tiernas y dejalas enfriar.", "Cociná el huevo hasta que esté duro y cortalo.", "Cortá la remolacha cocida y las papas en cubos.", "Escurrí las sardinas y separalas en trozos.", "Uní todo con cuidado y serví fría o tibia."], core, ["agua para cocinar las papas", "limón o vinagre (opcional)"]));
  }

  // Cada alimento puede generar alternativas de técnica por separado.
  for (const e of eggs.slice(0, 1)) {
    add(build(items, "Huevos revueltos", "Desayuno", 7, "🍳", "yellow", ["Batí " + e + " apenas para unir clara y yema.", "Cociná a fuego bajo en sartén antiadherente, revolviendo suavemente hasta que cuaje.", "Retirá antes de que se seque."], withSeason([e]), dairy.length ? [] : ["un chorrito de leche (opcional)"]));
    add(build(items, "Huevo duro", "Desayuno", 12, "🥚", "yellow", ["Cociná " + e + " en agua hirviendo suave durante 9–11 minutos.", "Enfriá, pelá y serví."], [e]));
    add(build(items, "Huevo pasado por agua", "Desayuno", 6, "🥚", "yellow", ["Cociná " + e + " en agua hirviendo suave durante 5–6 minutos.", "Enfriá brevemente y serví en su cáscara."], [e]));
    add(build(items, "Huevo poché", "Desayuno", 8, "🍳", "peach", ["Llevá agua a hervor muy suave.", "Deslizá " + e + " abierto en una taza dentro del agua.", "Cociná 3–4 minutos y retiralo con espumadera."], [e], ["un chorrito de vinagre (opcional)"]));
    add(build(items, "Huevo frito", "Desayuno", 5, "🍳", "yellow", ["Calentá una sartén antiadherente; usá aceite solo si está en tu lista.", "Cociná " + e + " hasta que la clara esté completamente cuajada."], withSeason([e])));
    add(build(items, "Sopa liviana de huevo", "Cena", 15, "🍲", "green", ["Calentá agua en una olla; usá caldo si lo tenés ingresado.", "Batí " + e + " y volcá en hilo sobre el líquido caliente mientras revolvés.", "Cociná hasta que el huevo esté completamente cuajado y serví."], withSeason([e]), [...optionalGarlic, ...(starch.length ? [] : ["arroz o fideos (opcional, si tenés)"] )], "Una sopa básica hecha con el huevo disponible. Ajo, arroz o fideos son ideas opcionales, no requisitos."));
    if (veg.length || dairy.length || meats.length) {
      const addIns = [...veg.slice(0, 2), ...dairy.slice(0, 1), ...meats.slice(0, 1)];
      add(build(items, "Tortilla abierta con " + addIns.join(" y "), "Almuerzo", 18, "🍳", "yellow", [...addIns.map((x) => "Cortá " + x + " pequeño y cociná previamente lo que lo necesite."), "Batí " + e + ", incorporá lo preparado y cociná a fuego bajo hasta que el centro esté firme."], withSeason([e, ...addIns])));
    }
  }

  for (const f of fruit.slice(0, 2)) {
    add(build(items, f[0].toUpperCase() + f.slice(1) + " fresca", "Merienda", 3, "🍎", "peach", ["Lavá " + f + ", retirale las partes no comestibles y cortá como prefieras.", "Serví fresca."], [f]));
    add(build(items, f[0].toUpperCase() + f.slice(1) + " al horno", "Postres", 25, "🍏", "peach", ["Lavá " + f + ", cortá en mitades o gajos y retirale semillas o carozo.", "Horneá a temperatura media hasta que esté tierna y ligeramente dorada.", "Serví tibia o fría."], [f], sweets.length ? [] : ["canela o azúcar (opcional)"]));
    add(build(items, "Compota de " + f.toLowerCase(), "Postres", 20, "🍎", "peach", ["Cortá " + f + " en cubitos.", "Cociná tapada a fuego bajo con un fondo de agua, revolviendo hasta que se ablande.", "Pisá para una textura rústica o dejá trocitos; enfriá."], [f], sweets.length ? [] : ["azúcar o miel (opcional)"]));
  }

  for (const v of veg.slice(0, 3)) {
    add(build(items, v[0].toUpperCase() + v.slice(1) + " al horno", "Cena", 30, "🥕", "green", ["Lavá y cortá " + v + " en piezas parejas.", "Horneá a temperatura media-alta hasta que esté tierno y dorado.", "Condimentá solo con lo disponible."], withSeason([v])));
    add(build(items, v[0].toUpperCase() + v.slice(1) + " al vapor", "Cena", 15, "🥦", "green", ["Cortá " + v + " en piezas similares.", "Cociná al vapor hasta que esté tierno pero conserve su forma.", "Serví con los condimentos disponibles o tal cual."], withSeason([v])));
    add(build(items, "Puré o crema de " + v.toLowerCase(), "Cena", 25, "🥣", "green", ["Cociná " + v + " en agua hasta que esté muy tierno.", "Escurrí reservando líquido y pisá o procesá hasta lograr textura de puré o crema.", "Ajustá la consistencia con el líquido de cocción."], withSeason([v]), dairy.length ? [] : ["leche o crema (opcional)"]));
  }

  for (const l of legumes.slice(0, 2)) {
    add(build(items, "Ensalada de " + l.toLowerCase(), "Almuerzo", 10, "🥗", "green", ["Si " + l + " está seco, remojá y cociná hasta que esté tierno; si ya está cocido, enjuagá y escurrí.", "Dejá entibiar y combiná con vegetales disponibles.", "Condimentá y serví."], withSeason([l, ...veg.slice(0, 2)])));
    add(build(items, "Puré rústico de " + l.toLowerCase(), "Cena", 20, "🥣", "green", ["Cociná " + l + " hasta que esté muy tierno.", "Pisá o procesá con un poco de líquido de cocción.", "Condimentá con lo disponible."], withSeason([l])));
    add(build(items, "Sopa cremosa de " + l.toLowerCase(), "Cena", 30, "🍲", "green", ["Cociná " + l + " hasta que esté tierno.", "Agregá agua de cocción y procesá una parte para espesar.", "Calentá y serví."], withSeason([l]), [...optionalGarlic, ...(veg.length ? [] : ["zanahoria o zapallo (opcional)"])]));
  }

  for (const b of starch) {
    if (rice(b)) add(build(items, "Arroz blanco simple", "Almuerzo", 20, "🍚", "yellow", ["Enjuagá " + b + " si hace falta.", "Cociná en agua hasta que esté tierno y el líquido se absorba.", "Dejá reposar tapado y soltá los granos."], withSeason([b])));
    if (pasta(b)) add(build(items, "Fideos simples con condimentos", "Almuerzo", 15, "🍝", "peach", ["Herví " + b + " en agua hasta que esté al dente y escurrí.", "Mezclá con los condimentos ingresados o serví tal cual."], withSeason([b]), ["ajo o hierbas (opcional)"]));
    if ((rice(b) || pasta(b)) && (veg.length || meats.length || eggs.length || legumes.length || dairy.length)) {
      const extras = [...veg.slice(0, 2), ...meats.slice(0, 1), ...eggs.slice(0, 1), ...legumes.slice(0, 1), ...dairy.slice(0, 1)];
      add(build(items, b + " salteado con " + extras.join(" y "), "Almuerzo", 25, "🍲", "yellow", ["Cociná " + b + " y escurrí.", ...extras.map((x) => "Prepará " + x + " y cociná por completo lo que lo requiera."), "Uní y calentá todo hasta que esté bien caliente."], withSeason([b, ...extras])));
    }
  }

  const salad = [...veg.slice(0, 3), ...fruit.slice(0, 1), ...legumes.slice(0, 1)];
  if (salad.length >= 2) add(build(items, "Ensalada fresca de " + salad.join(" y "), "Almuerzo", 12, "🥗", "green", salad.map((x) => "Lavá y cortá " + x + ".").concat(["Combiná y condimentá con lo que tengas.", "Serví fresca."]), withSeason(salad)));
  const spread = [...dairy.slice(0, 1), ...legumes.slice(0, 1), ...veg.filter((x) => match(x, /palta|aguacate|berenjena/)).slice(0, 1), ...sauces.slice(0, 1)];
  if (spread.length) add(build(items, "Dip o untable de " + spread.join(" y "), "Merienda", 12, "🥣", "peach", ["Cociná previamente lo que lo requiera.", "Pisá o procesá " + spread.join(" y ") + " hasta lograr una pasta.", "Ajustá textura con un poquito de agua o líquido de cocción."], withSeason(spread), bread(starch[0] ?? "") ? [] : ["pan o tostadas para acompañar (opcional)"]));
  if (starch.some(bread)) {
    const base = starch.find(bread)!;
    const filling = [...veg.slice(0, 2), ...dairy.slice(0, 1), ...meats.slice(0, 1), ...eggs.slice(0, 1), ...sauces.slice(0, 1)];
    if (filling.length) {
      add(build(items, "Sándwich o tostado de " + filling.join(" y "), "Merienda", 12, "🥪", "peach", ["Prepará el relleno con " + filling.join(", ") + "; cociná completamente lo que lo necesite.", "Rellená " + base + ".", "Serví frío o tostá hasta dorar."], withSeason([base, ...filling])));
      add(build(items, "Canapés de " + filling.slice(0, 2).join(" y "), "Entradas", 15, "🍞", "peach", ["Cortá " + base + " en piezas pequeñas y tostá ligeramente.", "Prepará " + filling.slice(0, 2).join(" y ") + " en una textura fácil de untar o colocar encima.", "Armá porciones pequeñas y serví."], withSeason([base, ...filling.slice(0, 2)])));
    }
  }
  if (veg.length && (eggs.length || dairy.length || legumes.length || starch.some((x) => match(x, /harina|avena|pan rallado/)))) {
    const base = [...veg.slice(0, 2), ...eggs.slice(0, 1), ...dairy.slice(0, 1), ...legumes.slice(0, 1)];
    add(build(items, "Croquetas de " + base.join(" y "), "Cena", 30, "🧆", "yellow", ["Cociná los vegetales hasta que estén tiernos y escurrilos bien.", "Pisá o picá fino y mezclá con los otros ingredientes hasta formar una pasta moldeable.", "Formá croquetas y cociná al horno o en sartén antiadherente; asegurá la cocción completa."], withSeason(base), starch.some((x) => match(x, /harina|pan rallado/)) ? [] : ["una cucharada de harina o pan rallado (opcional, solo si hace falta unir)"]));
  }
  if (meats.length && veg.length) {
    const pair = [meats[0], ...veg.slice(0, 2)];
    add(build(items, "Salteado de " + pair.join(" y "), "Almuerzo", 25, "🥘", "green", ["Cortá " + pair.join(" y ") + " en piezas parejas.", "Cociná " + meats[0] + " completamente antes de incorporar vegetales.", "Agregá las verduras según su dureza y salteá hasta que estén tiernas."], withSeason(pair)));
    add(build(items, meats[0] + " al horno con vegetales", "Cena", 35, "🍗", "green", ["Colocá " + meats[0] + " y " + veg.slice(0, 2).join(" y ") + " en una fuente.", "Horneá hasta que todo esté cocido; la proteína debe alcanzar una cocción segura.", "Dejá reposar y serví."], withSeason(pair)));
  }

  if (fruit.length && (dairy.length || sweets.length || nuts.length)) {
    const d = [...fruit.slice(0, 2), ...dairy.slice(0, 1), ...sweets.slice(0, 1), ...nuts.slice(0, 1)];
    add(build(items, "Postre de " + d.join(" y "), "Postres", 10, "🍨", "peach", ["Lavá y cortá " + fruit.slice(0, 2).join(" y ") + ".", ...d.filter((x) => !fruit.includes(x)).map((x) => "Prepará " + x + " para acompañar o mezclar."), "Combiná en porciones individuales y serví."], withSeason(d)));
  }

  // Menú: plato, guarnición y postre pueden ser preparaciones independientes.
  if (fruit.length && (eggs.length || meats.length || legumes.length || starch.length)) {
    const main = (eggs[0] ?? meats[0] ?? legumes[0] ?? starch[0])!;
    const side = veg[0] ?? starch.find((x) => x !== main);
    const dessert = fruit[0];
    const used = [main, ...(side ? [side] : []), dessert];
    add(build(items, "Menú completo: principal, acompañamiento y postre", "Almuerzo", 30, "🍽️", "peach",
      ["Prepará " + main + " con una técnica adecuada: hervido, a la plancha, revuelto o cocido según el alimento.", ...(side ? ["Serví " + side + " como acompañamiento, preparado por separado."] : []), "Terminá con " + dessert + " fresca o cocida como compota."],
      withSeason(used), [], "Una comida completa sin forzar una mezcla: " + main + " como principal" + (side ? ", " + side + " como acompañamiento" : "") + " y " + dessert + " como postre. Todo sale de tu lista."));
  }

  // Si solo hay pocos ingredientes, proponer sus usos individuales en lugar de inventar una receta imposible.
  if (!out.length) for (const x of items.filter((v) => !basic(v)).slice(0, 5)) {
    add(build(items, "Preparación sencilla de " + x, "Cena", 15, "🍽️", "green", ["Elegí la técnica adecuada para este alimento: servir crudo si es apto, hervir, cocinar al vapor, saltear o llevar al horno según corresponda.", "Condimentá solo con lo que figura en tu lista."], withSeason([x])));
  }

  // Selección equilibrada: alterna ingredientes, categorías y técnicas para que
  // un ingrediente con muchas variantes no oculte las ideas posibles con los demás.
  const pool = out.filter((r) => r.ingredients.length > 0 && r.ingredients.every((x) => items.some((i) => norm(i) === norm(x))));
  const chosen: GeneratedRecipe[] = [];
  const ingredientUse = new Map<string, number>();
  const categoryUse = new Map<string, number>();
  const techniqueUse = new Set<string>();
  while (pool.length && chosen.length < 8) {
    let bestIndex = 0;
    let bestScore = -1;
    pool.forEach((r, index) => {
      const ingredientScore = r.ingredients.reduce((sum, x) => sum + 1 / (1 + (ingredientUse.get(norm(x)) ?? 0)), 0);
      const categoryScore = 1 / (1 + (categoryUse.get(r.category) ?? 0));
      const technique = norm(r.name).split(" ")[0];
      const noveltyScore = techniqueUse.has(technique) ? 0 : 0.8;
      const score = ingredientScore + categoryScore + noveltyScore;
      if (score > bestScore) { bestScore = score; bestIndex = index; }
    });
    const [next] = pool.splice(bestIndex, 1);
    chosen.push(next);
    next.ingredients.forEach((x) => ingredientUse.set(norm(x), (ingredientUse.get(norm(x)) ?? 0) + 1));
    categoryUse.set(next.category, (categoryUse.get(next.category) ?? 0) + 1);
    techniqueUse.add(norm(next.name).split(" ")[0]);
  }
  return chosen.map((r, i) => ({ ...r, id: -(i + 1) }));
}
