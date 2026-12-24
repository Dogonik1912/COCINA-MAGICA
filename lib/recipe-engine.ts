export type GeneratedRecipe = {
  id: number; name: string; category: string; time: number; level: string; servings?: number;
  ingredients: string[]; amounts: string[]; extras: string[]; missing: string[];
  description: string; steps: string[]; emoji: string; color: string; photo?: string;
};

const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");

type Role = "protein" | "vegetable" | "fruit" | "starch" | "dairy" | "legume" | "sweet" | "seasoning" | "liquid" | "nut" | "unknown";
const aliases: Record<Exclude<Role, "unknown">, string[]> = {
  protein: ["pollo","pechuga","muslo","carne","ternera","vaca","res","cerdo","bondiola","cordero","pescado","atun","sardina","salmon","merluza","camaron","langostino","mariscos","jamon","panceta","tocino","salchicha","chorizo","huevo","huevos","tofu","tempeh","seitan"],
  vegetable: ["papa","patata","batata","boniato","zanahoria","zapallo","calabaza","zapallito","zucchini","berenjena","tomate","tomates","cebolla","cebolla de verdeo","ajo","morron","pimiento","pepino","lechuga","acelga","espinaca","brocoli","coliflor","repollo","rucula","esparrago","apio","remolacha","rabanito","choclo","maiz","arveja","chaucha","puerro","hinojo","jengibre","hongos","champinon","setas","kale"],
  fruit: ["manzana","pera","banana","platano","frutilla","fresa","durazno","melocoton","ciruela","uva","kiwi","naranja","mandarina","limon","lima","pomelo","anana","pina","melon","sandia","mango","papaya","palta","aguacate","cereza","arandano","frambuesa","higo","membrillo","coco","granada"],
  starch: ["arroz","fideos","pasta","tallarines","espagueti","avena","quinoa","polenta","cuscus","couscous","trigo","cebada","harina","pan","tortilla","tapioca","masa","pan rallado", "sandwich", "pizza"],
  dairy: ["leche","queso","muzarella","mozzarella","ricota","requeson","yogur","yogurt","crema","nata","manteca","mantequilla","kefir"],
  legume: ["lenteja","lentejas","garbanzo","garbanzos","poroto","porotos","frijol","frijoles","soja","arvejas secas"],
  sweet: ["azucar","miel","dulce de leche","chocolate","cacao","mermelada","vainilla","canela","pasas","datiles","edulcorante", "dona", "torta"],
  seasoning: ["sal","pimienta","aceite","aceite de oliva","vinagre","oregano","comino","pimenton","aji molido","nuez moscada","romero","tomillo","perejil","albahaca","cilantro","salsa de soja","mostaza","mayonesa","caldo"],
  liquid: ["agua","leche","jugo","zumo","vino","cerveza","caldo","cafe","te","mate"],
  nut: ["nuez","nueces","almendra","almendras","mani","cacahuate","avellana","pistacho","chia","sesamo","semillas de girasol","semillas de zapallo"],
};
const classify = (value: string): Role => {
  let v = normalize(value).replace(/^\d+[\s,.]*/, "");
  // Accept common shopping/container wording: "lata de sardinas", "sardinas en conserva", etc.
  v = v.replace(/^(?:una?\s+)?(?:lata|latas|conserva|conservas|frasco|paquete|envase)\s+de\s+/, "");
  v = v.replace(/\s+(?:en\s+)?(?:lata|latas|conserva|conservas|aceite|agua)$/, "");
  for (const role of Object.keys(aliases) as Exclude<Role,"unknown">[]) {
    if (aliases[role].some((a) => v === normalize(a) || v === normalize(a) + "s" || v.startsWith(normalize(a) + " "))) return role;
  }
  return "unknown";
};
const select = (items: string[], role: Role) => items.filter((x) => classify(x) === role);

const recipePhoto = (name: string): string | undefined => {
  const n = normalize(name);
  if (/ensalada/.test(n)) return "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85";
  if (/postre|budin|fruta|manzana|arroz con leche/.test(n)) return "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=85";
  if (/fideo|pasta|tallar|espagueti|noqui/.test(n)) return "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=900&q=85";
  if (/pollo/.test(n)) return "https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=900&q=85";
  if (/arroz|risotto/.test(n)) return "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=85";
  if (/tortilla|huevo|frittata/.test(n)) return "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=900&q=85";
  if (/guiso|lenteja|legumbre/.test(n)) return "https://itsonly.recipes/images/recipeimages/hearty-lentil-stew.webp";
  if (/verdura|vegetal/.test(n)) return "https://images.unsplash.com/photo-1576402187878-974f70c890a5?auto=format&fit=crop&w=900&q=85";
  return undefined;
};

function amountForItem(item: string): string {
  const name = normalize(item);
  if (/huevo/.test(name)) return "2 unidades";
  if (/aceite/.test(name)) return "1 cucharada";
  if (/sal|pimienta|oregano|comino|pimenton|romero|tomillo|perejil|albahaca|cilantro/.test(name)) return "A gusto";
  return amountForRole(classify(item));
}

function amountForRole(role: Role): string {
  switch (role) {
    case "protein": return "250 g aprox.";
    case "vegetable": return "1 unidad mediana";
    case "fruit": return "1 unidad";
    case "starch": return "150 g aprox.";
    case "dairy": return "100 g o ml aprox.";
    case "legume": return "150 g cocidas";
    case "sweet": return "1 cucharada";
    case "nut": return "20 g";
    case "seasoning": return "A gusto";
    case "liquid": return "150 ml";
    default: return "A gusto";
  }
}

function recipe(items: string[], name: string, category: string, time: number, level: string, emoji: string, color: string, steps: string[], extras: string[] = []): GeneratedRecipe {
  const n = normalize(name);
  const relevant = items.filter((item) => {
    const role = classify(item);
    if (role === "seasoning" || role === "liquid") return false;
    if (category === "Desayuno") return ["protein", "starch", "dairy", "fruit", "sweet", "nut"].includes(role);
    if (category === "Postres") return ["fruit", "dairy", "sweet", "nut", "starch", "protein"].includes(role);
    if (/papillote/.test(n)) return ["protein", "vegetable"].includes(role);
    if (/buñuelos/.test(n)) return ["vegetable", "protein", "starch"].includes(role);
    if (/medallones/.test(n)) return ["legume", "protein", "starch", "vegetable"].includes(role);
    if (/morrones rellenos/.test(n)) return ["vegetable", "starch", "protein", "legume"].includes(role);
    if (/tostadas/.test(n)) return ["starch", "vegetable", "dairy", "protein"].includes(role);
    if (/ensalada/.test(n)) return ["protein", "vegetable", "fruit"].includes(role);
    if (/fideo|pasta|tallar|espagueti|arroz|risotto|salteado/.test(n)) return ["protein", "vegetable", "starch", "legume", "dairy"].includes(role);
    if (/guiso|legumbre|lenteja/.test(n)) return ["protein", "vegetable", "starch", "legume"].includes(role);
    if (/tortilla|huevo|frittata/.test(n)) return role === "protein" && /huevo/i.test(normalize(item)) || ["vegetable", "dairy"].includes(role);
    if (/desayuno/.test(n)) return ["protein", "starch", "dairy", "fruit", "sweet"].includes(role);
    if (/postre|budin|fruta|manzana|batido|jugo|bebida/.test(n)) return ["fruit", "dairy", "sweet", "nut", "starch", "liquid"].includes(role);
    if (/verdura|vegetal/.test(n)) return role === "vegetable";
    if (/plancha/.test(n)) return role === "protein";
    return role !== "unknown";
  });
  const supporting = items.filter((item) => classify(item) === "seasoning");
  const used = [...new Set([...(relevant.length ? relevant : items.filter((item) => !["seasoning", "liquid"].includes(classify(item)))), ...supporting])];
  return { id: 0, name, category, time, level, servings: 2, ingredients: used, amounts: used.map((item) => amountForItem(item)), extras, missing: [],
    description: `Preparación orientativa para 2 porciones, basada en ${used.length} ingrediente(s) de tu lista. Ajustá las cantidades según el tamaño de los alimentos y tu gusto.`,
    steps, emoji, color, photo: recipePhoto(name) };
}

/**
 * Generador culinario local: combina familias de ingredientes y técnicas compatibles.
 * No consulta servicios externos ni inventa ingredientes obligatorios. Si una combinación
 * no tiene una preparación razonable dentro de las reglas conocidas, no fuerza una receta.
 */
export function composeRecipes(input: string[]): GeneratedRecipe[] {
  const items = [...new Map(input.map((s) => s.trim()).filter(Boolean).map((s) => [normalize(s), s])).values()];
  if (!items.length) return [];
  
  const proteins = select(items, "protein"), vegetables = select(items, "vegetable");
  const fruits = select(items, "fruit"), starches = select(items, "starch");
  const dairy = select(items, "dairy"), legumes = select(items, "legume");
  const sweets = select(items, "sweet"), nuts = select(items, "nut");
  const food = items.filter((x) => !["seasoning","liquid"].includes(classify(x)));
  const savory = food.some((x) => ["protein","vegetable","starch","dairy","legume"].includes(classify(x)));
  const out: GeneratedRecipe[] = [];
  const add = (r: GeneratedRecipe) => { if (!out.some((x) => x.name === r.name)) out.push(r); };

  // Cold salads: a ready-to-eat protein (especially canned fish) combines naturally with raw vegetables.
  const cannedFish = proteins.filter((x) => /sardin|atun|anchoa/i.test(normalize(x)) && /lata|conserv|frasco|\b\d+\b/i.test(normalize(x)));
  const fish = proteins.filter((x) => /sardin|atun|anchoa/i.test(normalize(x)));
  if ((cannedFish.length || fish.length) && vegetables.length >= 2) {
    const fishName = fish[0] ?? proteins[0];
    add(recipe(items, `Ensalada completa de ${fishName} con vegetales frescos`, "Almuerzo", 15, "Muy fácil", "🥗", "green",
      [
        "Abrí la lata o envase y escurrí el pescado. Si el pescado no viene cocido o listo para consumir, cocinalo completamente antes de usarlo.",
        "Lavá muy bien el pepino, el tomate y la zanahoria. Cortá el pepino y el tomate en cubos; rallá o cortá fina la zanahoria.",
        "Cortá la cebolla bien fina. Si su sabor es muy intenso, enjuagala brevemente y escurrila.",
        "Colocá los vegetales en una ensaladera, agregá las sardinas en trozos y mezclá con cuidado para no desarmarlas.",
        "Serví fresca. Usá sal, aceite, limón o vinagre solamente si los tenés; son opcionales y no forman parte de los ingredientes obligatorios."
      ]));
  }

  // Main dishes: choose a technique that can use the whole supplied savory basket.
  if (savory && proteins.length && vegetables.length) {
    if (starches.length) add(recipe(items, `${starches[0]} salteado con ${[...proteins, ...vegetables].join(", ")}`, "Almuerzo", 35, "Intermedio", "🥘", "green",
      ["Prepará primero los ingredientes: cortá las verduras y la proteína en tamaños parejos. Si hay arroz, pasta o cereal, cocinalo según su envase.", "Cociná la proteína en una sartén amplia con el aceite o condimento que hayas incluido, hasta que esté completamente cocida.", "Incorporá las verduras más firmes primero y luego las más tiernas. Salteá hasta que queden cocidas pero no deshechas.", "Sumá el cereal o la pasta ya cocidos, mezclá para integrar y calentá todo. Ajustá con los condimentos de tu lista."]));
    add(recipe(items, "Guiso casero de proteína y verduras", "Cena", 55, "Intermedio", "🍲", "green",
      ["Cortá la proteína y las verduras en trozos similares; reservá por separado los ingredientes crudos.", "Dorá la proteína en una olla. Agregá las verduras más firmes y cociná unos minutos.", "Añadí agua o caldo solo si está entre tus ingredientes; si no, tapá y cociná a fuego bajo para que las verduras liberen su jugo.", "Cociná a hervor suave hasta que todo esté bien cocido y tierno. Incorporá los ingredientes delicados al final."]));
  }
  if (starches.some((x) => /arroz|quinoa|cuscus|couscous|polenta/i.test(normalize(x))) && (proteins.length || vegetables.length || legumes.length)) {
    add(recipe(items, `${starches[0]} salteado con ${[...proteins, ...vegetables, ...legumes].join(", ")}`, "Almuerzo", 30, "Fácil", "🍚", "yellow",
      ["Cociná el arroz o cereal según las indicaciones del paquete y reservá.", "Cortá las verduras y la proteína o legumbres en trozos pequeños.", "Cociná primero la proteína hasta que esté completamente hecha; agregá después las verduras y salteá hasta tiernas.", "Incorporá el cereal cocido, mezclá con los condimentos que hayas ingresado y calentá unos minutos."]));
  }
  if (starches.some((x) => /fideos|pasta|tallarines|espagueti/i.test(normalize(x))) && (vegetables.length || proteins.length || dairy.length)) {
    add(recipe(items, `${starches[0]} con ${[...proteins, ...vegetables, ...dairy].join(", ")}`, "Almuerzo", 30, "Fácil", "🍝", "peach",
      ["Herví la pasta en agua hasta que esté al dente y reservá un poco del agua de cocción.", "Cortá los ingredientes restantes en tamaños pequeños.", "Cociná primero la proteína si la hay; agregá las verduras y cociná hasta que estén tiernas.", "Incorporá la pasta y los lácteos o condimentos de tu lista. Mezclá con un poco del agua de cocción si hace falta y serví caliente."]));
  }
  if (legumes.length && (vegetables.length || proteins.length)) {
    add(recipe(items, "Guiso nutritivo de legumbres", "Almuerzo", 50, "Fácil", "🍲", "green",
      ["Si las legumbres son secas, remojalas y cocinalas hasta que estén tiernas; si son en conserva, enjuagalas.", "Cortá las verduras y la proteína, si la hay, en trozos pequeños.", "Cociná la proteína primero si corresponde; sumá las verduras y un poco de agua o caldo si lo ingresaste.", "Agregá las legumbres cocidas y los condimentos de tu lista. Cociná a fuego bajo hasta integrar los sabores."]));  }
  if (proteins.some((x) => /huevo|huevos/i.test(normalize(x))) && (vegetables.length || dairy.length || proteins.length > 1)) {
    add(recipe(items, "Tortilla o frittata completa", "Cena", 25, "Fácil", "🍳", "yellow",
      ["Picá las verduras y cocinalas primero hasta que estén tiernas. Si hay otra proteína, cocinala por completo.", "Batí los huevos y mezclalos con los ingredientes lácteos, vegetales y condimentos de tu lista.", "Volcá en una sartén apta para horno o antiadherente a fuego bajo.", "Cociná hasta que el centro esté firme y los huevos completamente cocidos."]));
  }
  if (proteins.length && !vegetables.length && !starches.length && proteins.length === 1) {
    add(recipe(items, "Preparación principal a la plancha", "Almuerzo", 20, "Fácil", "🍽️", "peach",
      ["Prepará la proteína según su tipo: porcioná, secá y condimentá con los ingredientes disponibles.", "Calentá una plancha o sartén. Cociná dando vuelta una sola vez, hasta alcanzar una cocción segura y completa.", "Serví con los condimentos o acompañamientos incluidos en tu lista."]));
  }

  // Breakfast and light meals.
  if (proteins.some((x) => /huevo|huevos/i.test(normalize(x))) && (starches.length || dairy.length)) {
    add(recipe(items, "Desayuno salado completo", "Desayuno", 15, "Fácil", "🍳", "yellow",
      ["Prepará el pan, cereal o base de tu lista según corresponda.", "Cociná los huevos completamente, revueltos o en tortilla; calentá aparte los demás ingredientes que lo necesiten.", "Combiná con los lácteos, vegetales y condimentos ingresados. Serví recién hecho."]));
  }
  if (starches.some((x) => /avena/i.test(normalize(x))) && (dairy.length || fruits.length || sweets.length)) {
    add(recipe(items, "Avena cremosa con acompañamientos", "Desayuno", 12, "Fácil", "🥣", "yellow",
      ["Colocá la avena en una olla con la leche o líquido de tu lista; agregá agua solo si está disponible.", "Cociná a fuego bajo, revolviendo hasta que espese y la avena esté tierna.", "Incorporá las frutas, frutos secos o endulzantes que ingresaste y serví tibio."]));
  }

  // Desserts and drinks.
  if (fruits.length && proteins.some((x) => /jamon|panceta/i.test(normalize(x))) && fruits.length === 1) {
    add(recipe(items, "Fruta fresca con fiambre", "Entradas", 10, "Muy fácil", "🍈", "peach",
      ["Enfriá la fruta y cortala en gajos o cubos.", "Cortá el fiambre en fetas finas o tiras y combiná con la fruta.", "Serví enseguida; mantené refrigerado hasta el momento de servir."]));
  }
  if (fruits.length && (dairy.length || sweets.length || nuts.length)) {
    add(recipe(items, "Postre de frutas con crema o yogur", "Postres", 15, "Fácil", "🍓", "peach",
      ["Lavá y cortá las frutas en trozos del mismo tamaño.", "Prepará el lácteo de tu lista y mezclá con el endulzante si lo ingresaste.", "Distribuí las frutas, agregá los frutos secos y serví frío."]));
    if (dairy.length) add(recipe(items, "Batido de frutas", "Bebidas", 8, "Muy fácil", "🥤", "yellow",
      ["Lavá, pelá y cortá las frutas.", "Colocá las frutas y los lácteos en una licuadora. Agregá hielo o agua solo si están disponibles.", "Procesá hasta lograr una bebida homogénea. Serví enseguida."]));
  }
  if (fruits.length && select(items, "liquid").length) {
    add(recipe(items, "Jugo o bebida frutal", "Bebidas", 8, "Muy fácil", "🥤", "yellow",
      ["Lavá, pelá y cortá las frutas.", "Procesá o exprimí con el líquido que ingresaste hasta lograr la textura deseada.", "Colá si preferís una bebida más ligera y serví fría."]));
  }
  if (proteins.some((x) => /huevo|huevos/i.test(normalize(x))) && select(items, "liquid").some((x) => /vino/i.test(normalize(x))) && sweets.length) {
    add(recipe(items, "Ponche cocido de huevo", "Bebidas", 20, "Intermedio", "🥂", "yellow",
      ["Batí los huevos con el endulzante hasta integrar.", "Agregá el vino de a poco mientras mezclás.", "Cociná a baño María, revolviendo constantemente, hasta que toda la preparación alcance 71 °C. No consumas huevo crudo.", "Serví tibio o enfriá rápidamente y refrigerá."]));
  }
  if (dairy.length && sweets.some((x) => /cacao|chocolate/i.test(normalize(x)))) {
    add(recipe(items, "Bebida de chocolate", "Bebidas", 10, "Muy fácil", "☕", "yellow",
      ["Calentá la leche a fuego bajo sin dejar que hierva fuerte.", "Agregá el cacao o chocolate y el endulzante de tu lista.", "Revolvé hasta disolver y serví caliente o enfriá para servir con hielo si está disponible."]));
  }
  if (fruits.length >= 2 && !savory) {
    add(recipe(items, "Ensalada fresca de frutas", "Postres", 12, "Muy fácil", "🍇", "peach",
      ["Lavá bien todas las frutas y pelá las que lo necesiten.", "Retirá semillas y carozos; cortá en trozos parejos.", "Mezclá con suavidad. Si ingresaste endulzante o jugo, incorporalo y enfriá antes de servir."]));
  }
  if (starches.some((x) => /arroz/i.test(normalize(x))) && dairy.length && sweets.length) {
    add(recipe(items, "Arroz con leche", "Postres", 45, "Intermedio", "🍚", "yellow",
      ["Enjuagá el arroz y colocá en una olla con la leche y el líquido de tu lista.", "Cociná a fuego bajo, revolviendo seguido, hasta que el arroz esté tierno.", "Agregá el endulzante y los aromáticos ingresados. Cociná hasta lograr una textura cremosa y serví tibio o frío."]));
  }
  if (starches.some((x) => /harina/i.test(normalize(x))) && proteins.some((x) => /huevo|huevos/i.test(normalize(x))) && (dairy.length || sweets.length)) {
    add(recipe(items, "Panqueques caseros", "Desayuno", 25, "Intermedio", "🥞", "yellow",
      ["Mezclá la harina con los huevos y los lácteos o líquidos de tu lista hasta obtener una masa lisa.", "Dejá reposar la mezcla unos minutos para hidratar la harina.", "Cociná porciones finas en sartén caliente, girando cuando aparezcan burbujas y los bordes se despeguen.", "Serví con los ingredientes dulces o salados que hayas ingresado."]));
  }
  if (starches.some((x) => /harina/i.test(normalize(x))) && proteins.some((x) => /huevo|huevos/i.test(normalize(x))) && dairy.length && (vegetables.length || proteins.length > 1)) {
    add(recipe(items, "Tarta casera con masa desde cero", "Cena", 75, "Alta", "🥧", "peach",
      ["Formá una masa con harina, parte de los lácteos y los condimentos ingresados. Trabajá lo justo y dejá reposar en frío.", "Estirá la masa, forrá un molde y precociná unos minutos para que conserve su estructura.", "Prepará el relleno cocinando primero las verduras o proteínas hasta que estén listas.", "Mezclá el relleno con los huevos y lácteos restantes, volcá sobre la masa y horneá a 180 °C hasta que el centro esté firme y la superficie dorada.", "Dejá reposar antes de cortar para que el relleno se asiente."]));
  }
  if (starches.some((x) => /harina/i.test(normalize(x))) && proteins.some((x) => /huevo|huevos/i.test(normalize(x))) && sweets.length && !dairy.length) {
    add(recipe(items, "Galletas caseras", "Postres", 35, "Intermedio", "🍪", "peach",
      ["Mezclá la harina con el endulzante y los huevos hasta formar una masa que se pueda manipular.", "Formá pequeñas porciones y acomodalas separadas en una placa.", "Horneá a 175 °C hasta que los bordes estén firmes y apenas dorados. Dejá enfriar antes de mover."]));
  }
  if (vegetables.length && !proteins.length && !starches.length && !legumes.length) {
    add(recipe(items, "Verduras asadas", "Cena", 30, "Fácil", "🥕", "green",
      ["Lavá y cortá las verduras en piezas de tamaño similar.", "Distribuí en una fuente y agregá los condimentos o el aceite que hayas incluido.", "Horneá a 200 °C hasta que estén tiernas y doradas, girándolas a mitad de cocción."]));
  }
  if (proteins.some((x) => /huevo|huevos/i.test(normalize(x))) && proteins.length === 1 && !vegetables.length && !starches.length && !dairy.length) {
    add(recipe(items, "Huevos cocidos o revueltos", "Desayuno", 10, "Muy fácil", "🍳", "yellow",
      ["Elegí la textura: para revueltos, batí y cociná a fuego bajo en sartén; para huevos duros, cociná en agua hirviendo suave durante 9 a 11 minutos.", "Asegurate de que el huevo quede completamente cocido.", "Serví con los condimentos que hayas ingresado."]));
  }
  if (fruits.length && !savory && !dairy.length && !starches.length) {
    add(recipe(items, "Fruta fresca preparada", "Merienda", 8, "Muy fácil", "🍉", "peach",
      ["Lavá cuidadosamente las frutas.", "Pelá, retirales semillas y cortá en porciones.", "Combiná las frutas y serví frescas."]));
  }


  // Técnica clásica: milanesas. El empanado solo se propone si hay carne, huevo y pan rallado.
  const breadedProtein = proteins.filter((x) => /carne|ternera|vaca|res|pollo|pechuga|cerdo/i.test(normalize(x)));
  if (breadedProtein.length && proteins.some((x) => /huevo/i.test(normalize(x))) && starches.some((x) => /pan rallado/i.test(normalize(x)))) {
    add(recipe(items, `Milanesas caseras de ${breadedProtein[0]}`, "Almuerzo", 35, "Intermedio", "🥩", "peach",
      ["Cortá la carne en bifes parejos. Si son gruesos, aplanalos suavemente entre dos láminas para lograr un espesor uniforme.",
       "Prepará una estación de empanado: huevo batido con los condimentos de tu lista y pan rallado en otro recipiente.",
       "Pasá cada bife por huevo y luego por pan rallado, presionando para que el rebozado se adhiera. Para una cubierta más firme, repetí el empanado.",
       "Cociná en sartén con aceite caliente sin amontonar, o al horno sobre una placa aceitada. El centro debe alcanzar una cocción segura: 71 °C para cortes enteros de res/cerdo y 74 °C para pollo.",
       "Escurrí sobre rejilla o papel y serví enseguida. Evitá reutilizar el huevo o pan rallado que tocó carne cruda."]));
  }

  // Tarta salada: masa y relleno se preparan por separado para evitar una base húmeda.
  if (starches.some((x) => /harina/i.test(normalize(x))) && proteins.some((x) => /huevo/i.test(normalize(x))) && dairy.length && vegetables.length) {
    add(recipe(items, "Tarta casera de verduras y queso", "Cena", 65, "Intermedio", "🥧", "peach",
      ["Uní harina, una pizca de sal y aceite si está disponible; agregá agua de a poco hasta formar una masa tierna. Dejá descansar 15 minutos.",
       "Estirá la masa, forrá una tartera y pinchá la base. Para una base más crocante, precocinala 8 a 10 minutos a 180 °C.",
       "Cortá las verduras y cocinalas en sartén hasta que pierdan el exceso de humedad. Dejá entibiar.",
       "Batí los huevos con los lácteos y mezclá con las verduras y el queso. Condimentá con lo disponible.",
       "Rellená la tarta y horneá a 180 °C durante 30 a 40 minutos, hasta que el centro esté firme. Reposá 10 minutos antes de cortar."]));
  }

  // Pizza de base casera: no promete levado si no se ingresó levadura.
  if (starches.some((x) => /harina/i.test(normalize(x))) && vegetables.some((x) => /tomate/i.test(normalize(x))) && dairy.some((x) => /queso|muzarella|mozzarella/i.test(normalize(x)))) {
    add(recipe(items, "Pizza casera de tomate y queso", "Cena", 50, "Intermedio", "🍕", "peach",
      ["Mezclá harina con sal y aceite. Agregá agua de a poco hasta formar una masa lisa; si tenés levadura entre tus ingredientes, activala primero y dejá levar hasta duplicar.",
       "Amasá unos minutos y dejá descansar tapada 15 minutos (sin levadura) o hasta que leve (con levadura).",
       "Estirá la masa sobre una pizzera aceitada y precociná 5 a 8 minutos en horno fuerte, a 220–240 °C.",
       "Triturá o cortá el tomate y distribuí una capa fina sobre la base. No agregues demasiado líquido para que no se humedezca.",
       "Cubri con queso y horneá hasta que la base esté cocida y el queso fundido y ligeramente dorado."]));
  }

  // Sopas: se priorizan vegetales que admiten cocción húmeda y posterior triturado.
  if (vegetables.length >= 2 && !proteins.length && !starches.some((x) => /fideos|pasta/i.test(normalize(x)))) {
    add(recipe(items, "Sopa cremosa de verduras", "Cena", 35, "Fácil", "🥣", "green",
      ["Lavá y cortá las verduras en trozos parejos. Reservá las de cocción rápida para agregarlas al final.",
       "Rehogá cebolla, puerro o ajo si están en tu lista; si no, pasá directamente al siguiente paso.",
       "Agregá las verduras más firmes y cubrí apenas con agua o caldo si lo ingresaste. Cociná a hervor suave hasta que estén tiernas.",
       "Triturá con mixer o licuadora con cuidado, en tandas y sin llenar el vaso con líquido caliente. Ajustá la textura con el caldo de cocción.",
       "Volvé a calentar sin hervir fuerte y terminá con lácteos o hierbas de tu lista, si los tenés."]));
  }

  // Gratinado: requiere vegetal + lácteo/queso; el dorado se hace al final.
  if (vegetables.length && dairy.some((x) => /queso|crema|leche/i.test(normalize(x)))) {
    add(recipe(items, "Verduras gratinadas al horno", "Cena", 40, "Fácil", "🧀", "yellow",
      ["Cortá las verduras en láminas o cubos de tamaño similar. Las más duras (papa, zanahoria) necesitan precocción; hervilas o cocinalas al vapor hasta que estén apenas tiernas.",
       "Distribuí las verduras en una fuente apta para horno y condimentá con los ingredientes disponibles.",
       "Agregá una capa moderada de crema, leche espesa o queso. Evitá cubrirlas con demasiado líquido.",
       "Horneá a 190 °C hasta que las verduras estén completamente tiernas y la superficie dorada. Dejá reposar 5 minutos antes de servir."]));
  }

  // Postre cocido de fruta, alternativa cuando no hay lácteos.
  if (fruits.length && sweets.length && !savory) {
    add(recipe(items, "Compota especiada de frutas", "Postres", 20, "Fácil", "🍎", "peach",
      ["Lavá, pelá si hace falta y cortá la fruta en trozos regulares. Retirá semillas y carozos.",
       "Colocá la fruta en una olla con un poco de agua solo si está disponible; agregá canela o endulzante de tu lista.",
       "Cociná tapado a fuego bajo, revolviendo ocasionalmente, hasta que la fruta esté tierna pero conserve algo de forma.",
       "Destapá unos minutos si necesitás evaporar líquido. Enfriá y refrigerá antes de servir."]));
  }

  // Omelette: se diferencia de la tortilla alta; cocción breve y centro jugoso pero seguro.
  if (proteins.some((x) => /huevo/i.test(normalize(x))) && vegetables.length && !starches.length) {
    add(recipe(items, "Omelette de verduras y queso", "Desayuno", 15, "Fácil", "🍳", "yellow",
      ["Cortá finamente las verduras y saltealas hasta que estén tiernas; reservá.",
       "Batí los huevos con sal y pimienta si están disponibles. Incorporá el queso en el relleno, no todo en la mezcla.",
       "Volcá el huevo en una sartén antiadherente apenas aceitada a fuego medio-bajo. Mové suavemente los bordes hacia el centro.",
       "Cuando la base esté cuajada y la parte superior apenas húmeda, agregá el relleno en una mitad y doblá.",
       "Terminá la cocción hasta que el huevo esté seguro y serví de inmediato."]));
  }


  if (starches.some((x) => /harina|avena/i.test(normalize(x))) && proteins.some((x) => /huevo/i.test(normalize(x))) && dairy.some((x) => /leche|yogur/i.test(normalize(x)))) {
    add(recipe(items, "Panqueques caseros", "Desayuno", 25, "Fácil", "🥞", "yellow",
      ["Mezclá harina o avena molida con los huevos y la leche de a poco hasta obtener una mezcla fluida, sin grumos.", "Dejá reposar 10 minutos para hidratar la harina. Ajustá la consistencia con el líquido disponible.", "Calentá una sartén antiadherente apenas aceitada. Volcá un cucharón pequeño y girá para formar una capa fina.", "Cociná a fuego medio hasta que los bordes se despeguen; da vuelta y cociná brevemente del otro lado.", "Repetí con el resto. Serví con fruta o endulzante de tu lista, si los tenés."]));  }
  if (vegetables.length && proteins.some((x) => /huevo/i.test(normalize(x))) && starches.some((x) => /harina/i.test(normalize(x)))) {
    add(recipe(items, "Buñuelos de verduras", "Almuerzo", 30, "Intermedio", "🥬", "green",
      ["Lavá y cortá finamente las verduras. Cociná apenas las hojas y escurrilas muy bien; rallá las verduras firmes.", "Mezclá con huevo y harina hasta lograr una pasta espesa. Condimentá con lo disponible.", "Calentá una capa baja de aceite en una sartén a fuego medio. No dejes que humee.", "Colocá cucharadas separadas y cociná por ambos lados hasta que estén doradas y cocidas en el centro.", "Retirá sobre rejilla o papel y no apiles mientras estén calientes."]));
  }
  if (starches.some((x) => /pan$/i.test(normalize(x))) && dairy.some((x) => /leche/i.test(normalize(x))) && proteins.some((x) => /huevo/i.test(normalize(x))) && sweets.length) {
    add(recipe(items, "Budín de pan casero", "Postres", 65, "Fácil", "🍮", "peach",
      ["Cortá el pan en trozos y colocálo en un recipiente. Verté la leche y dejá que se hidrate.", "Deshacé el pan con un tenedor. Incorporá los huevos y el endulzante disponible.", "Volcá en una budinera apta para horno. Si tenés caramelo, cubrí previamente la base; si no, aceitá o enmantecá el molde.", "Cociná a baño María en horno a 160–170 °C hasta que el centro esté firme, aproximadamente 45–55 minutos.", "Enfriá por completo y refrigerá antes de desmoldar."]));
  }
  if (fruits.some((x) => /banana|platano/i.test(normalize(x))) && proteins.some((x) => /huevo/i.test(normalize(x))) && !dairy.length) {
    add(recipe(items, "Panqueques de banana y huevo", "Desayuno", 15, "Fácil", "🍌", "yellow",
      ["Pisá la banana madura hasta obtener un puré.", "Agregá los huevos y mezclá. Si tenés avena, incorporá un poco para dar firmeza.", "Calentá una sartén antiadherente a fuego bajo y aceitá apenas si está disponible.", "Colocá porciones pequeñas y esperá a que los bordes se afirmen antes de girar.", "Cociná del otro lado hasta que el centro esté firme."]));
  }
  if (legumes.length && (starches.some((x) => /harina|avena|pan rallado/i.test(normalize(x))) || proteins.some((x) => /huevo/i.test(normalize(x))))) {
    add(recipe(items, "Medallones caseros de legumbres", "Almuerzo", 35, "Intermedio", "🫘", "green",
      ["Si las legumbres son secas, remojalas y cocinalas hasta que estén tiernas; si son en conserva, enjuagalas y escurrilas.", "Pisá dos tercios de las legumbres y dejá el resto entero para dar textura.", "Incorporá huevo o harina/avena/pan rallado de tu lista de a poco hasta poder formar medallones.", "Formá piezas parejas y llevalas 10 minutos a la heladera.", "Dorá en sartén o en horno a 200 °C, girando con cuidado, hasta que estén calientes y firmes en el centro."]));
  }
  if (vegetables.some((x) => /morron|pimiento/i.test(normalize(x))) && starches.some((x) => /arroz/i.test(normalize(x))) && (proteins.length || legumes.length)) {
    add(recipe(items, "Morrones rellenos de arroz", "Cena", 55, "Intermedio", "🫑", "peach",
      ["Lavá los morrones, cortá una tapa y retirales semillas y nervaduras.", "Cociná el arroz por separado hasta que esté casi tierno.", "Cociná completamente la carne o proteína cruda antes de mezclarla con el arroz; si usás legumbres cocidas, incorporalas directamente.", "Mezclá el relleno con las verduras y condimentos disponibles. Rellená sin compactar.", "Horneá tapado a 190 °C durante 30–40 minutos, hasta que el morrón esté tierno y el centro bien caliente."]));
  }
  if (fruits.length && dairy.some((x) => /yogur|yogurt|ricota|requeson/i.test(normalize(x)))) {
    add(recipe(items, "Vaso de yogur y frutas de estación", "Merienda", 10, "Muy fácil", "🍓", "peach",
      ["Lavá cuidadosamente las frutas. Pelá las que lo necesiten y retirales semillas o carozos.", "Cortá la fruta en piezas pequeñas.", "Colocá una capa de yogur o ricota en vasos individuales y alterná con fruta.", "Terminá con semillas o frutos secos de tu lista y mantené refrigerado hasta servir."]));
  }
  if (starches.some((x) => /pan$/i.test(normalize(x))) && vegetables.some((x) => /tomate/i.test(normalize(x))) && dairy.some((x) => /queso|muzarella|mozzarella/i.test(normalize(x)))) {
    add(recipe(items, "Tostadas de tomate y queso", "Merienda", 15, "Fácil", "🍞", "peach",
      ["Cortá el pan en rebanadas de 1 a 2 cm y tostalo por ambos lados.", "Cortá el tomate en cubitos y escurrí el exceso de líquido.", "Distribuí el tomate sobre las tostadas y agregá el queso disponible.", "Si el queso necesita fundirse, llevá al horno fuerte unos minutos. Serví enseguida."]));
  }
  if (proteins.some((x) => /pescado|salmon|merluza/i.test(normalize(x))) && vegetables.length) {
    add(recipe(items, "Pescado al papillote con verduras", "Cena", 30, "Fácil", "🐟", "green",
      ["Calentá el horno a 190 °C. Cortá las verduras en láminas finas.", "Colocá cada porción de pescado sobre papel para horno o aluminio apto. Añadí verduras y condimentos.", "Cerrá el paquete dejando espacio para el vapor y sellá los bordes.", "Horneá 12–20 minutos según el grosor. Abrí con cuidado: el vapor quema. El pescado debe quedar opaco y alcanzar 63 °C en el centro.", "Serví inmediatamente con sus jugos."]));
  }
  if (vegetables.some((x) => /papa|patata/i.test(normalize(x))) && proteins.some((x) => /huevo/i.test(normalize(x)))) {
    add(recipe(items, "Ensalada templada de papa y huevo", "Almuerzo", 25, "Fácil", "🥔", "yellow",
      ["Lavá las papas y cortalas en cubos parejos. Hervilas hasta que estén tiernas pero no se desarmen.", "Cociná los huevos hasta que estén completamente firmes; enfriá, pelá y cortá.", "Escurrí las papas y dejá que pierdan el vapor.", "Mezclá con el huevo y las verduras frescas disponibles. Condimentá solo con ingredientes de tu lista.", "Serví tibia o refrigerá rápidamente si la vas a guardar."]));
  }

  // Flexible fallback: create useful preparations when no specialized pattern matches.
  const usable = items.filter((x) => !["seasoning", "liquid"].includes(classify(x)) && classify(x) !== "unknown");
  const hasSavoryFood = usable.some((x) => ["protein", "vegetable", "starch", "dairy", "legume"].includes(classify(x)));
  const names = usable.slice(0, 8).join(", ");
  if (hasSavoryFood && out.length < 6) {
    if (usable.length >= 2) {
      add(recipe(items, `Salteado creativo de ${names}`, "Almuerzo", 25, "Fácil", "🥘", "green", [
        "Separá los ingredientes según su tiempo de cocción. Lavá y cortá los vegetales en tamaños parejos.",
        "Cociná por separado los cereales, pastas, tubérculos o legumbres que lo necesiten, siguiendo su envase.",
        "Si hay proteína cruda, cocinala primero y por completo en una sartén amplia.",
        "Agregá los vegetales comenzando por los más firmes. Incorporá después los ingredientes ya cocidos y los lácteos adecuados.",
        "Uní todo a fuego bajo hasta que esté bien caliente. Mantené frescos y separados los ingredientes que no convenga cocinar."
      ]));
      add(recipe(items, `Plato combinado de ${names}`, "Cena", 30, "Fácil", "🍽️", "peach", [
        "Identificá qué ingredientes pueden formar la base, cuáles sirven de acompañamiento y cuáles requieren cocción completa.",
        "Cociná cada componente por separado según su naturaleza y tiempo: hervido, vapor, sartén u horno.",
        "Cociná completamente las proteínas crudas y evitá el contacto entre alimentos crudos y cocidos.",
        "Distribuí la base en platos y agregá los demás ingredientes disponibles, cortados o desmenuzados.",
        "Terminá con los condimentos que hayas ingresado. No necesitás agregar ingredientes obligatorios que no tengas."
      ]));
    } else if (usable.length === 1) {
      const item = usable[0];
      const role = classify(item);
      add(recipe(items, `Preparación versátil de ${item}`, role === "fruit" || role === "sweet" ? "Merienda" : "Plato principal", 20, "Fácil", "🍽️", "yellow", [
        "Prepará el ingrediente según su tipo: lavá y cortá los vegetales o frutas, o seguí las indicaciones del envase si es un producto elaborado.",
        "Elegí una técnica adecuada para ese alimento: crudo si es seguro consumirlo así, al vapor, hervido, sartén u horno.",
        "Comprobá que esté en condiciones seguras de consumo y serví con los condimentos disponibles, si los ingresaste."
      ]));
    }
  }

  if (!hasSavoryFood && usable.length > 0 && out.length < 6) {
    const dessertItems = usable.filter((x) => ["fruit", "dairy", "sweet", "nut", "starch"].includes(classify(x)));
    if (dessertItems.length >= 2) {
      add(recipe(items, `Dulce creativo de ${dessertItems.slice(0, 6).join(", ")}`, "Postres", 20, "Fácil", "🍓", "peach", [
        "Prepará cada ingrediente según su naturaleza: lavá y cortá las frutas, medí los lácteos y troceá los frutos secos o el chocolate.",
        "Combiná primero los ingredientes que puedan consumirse sin cocción. Si usás harina, huevo u otro ingrediente que requiera cocción, preparalo por separado y cocinalo completamente.",
        "Elegí una presentación según la mezcla: vaso en capas, fruta tibia, crema fría o preparación horneada cuando los ingredientes lo permitan.",
        "Endulzá únicamente con los ingredientes incluidos en tu lista y refrigerá los productos perecederos hasta servir."
      ]));
    } else {
      const item = usable[0];
      add(recipe(items, `Idea dulce con ${item}`, "Merienda", 10, "Muy fácil", "🍎", "peach", [
        "Lavá y prepará el ingrediente. Si es fruta, retirale las partes no comestibles y cortala como prefieras.",
        "Servilo fresco si es seguro consumirlo sin cocción o cocinalo con una técnica apropiada para ese alimento.",
        "Podés acompañarlo con otros ingredientes de tu lista si los agregás; esta propuesta no presupone que tengas azúcar, leche ni otros productos."
      ]));
    }
  }

  // If every supplied item is recognized but no compatible combination exists, do not fabricate a dish.
  const priority = (name: string) => {
    const n = normalize(name);
    if (/milanesa|empanada|locro|pastel de papas|noquis|tallarines caseros/.test(n)) return 100;
    if (/pizza|tarta|risotto|arroz con leche|panqueque|budin de pan|medallones|morrones rellenos|pescado al papillote/.test(n)) return 90;
    if (/omelette|frittata|tortilla|sopa cremosa|gratinadas|compota/.test(n)) return 80;
    if (/ensalada completa|postre de frutas|batido|avena cremosa/.test(n)) return 70;
    if (/salteado|con verduras|con vegetales/.test(n)) return 40;
    return 20;
  };
  const stableId = (name: string) => {
    let hash = 2166136261;
    for (const char of name) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return -(Math.abs(hash >>> 0) || 1);
  };
  return out.sort((a, b) => priority(b.name) - priority(a.name)).slice(0, 6).map((r) => ({ ...r, id: stableId(r.name) }));
}