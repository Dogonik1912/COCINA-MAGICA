"use client";

export type GeneratedRecipe = {
  id: number;
  name: string;
  category: string;
  time: number;
  level: string;
  ingredients: string[];
  amounts: string[];
  extras: string[];
  missing: string[];
  description: string;
  steps: string[];
  emoji: string;
  color: string;
  photo?: string;
};

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const groups: Record<string, string[]> = {
  fruit: ["manzana","pera","banana","platano","platano","frutilla","fresa","durazno","melocoton","ciruela","uva","kiwi","naranja","mandarina","limon","lima","pomelo","anana","pina","melon","sandia","mango","papaya","palta","aguacate","cereza","arandano","frambuesa","higo","membrillo","coco","granada"],
  vegetable: ["papa","patata","batata","boniato","zanahoria","zapallo","calabaza","zapallito","zucchini","berenjena","tomate","cebolla","ajo","morrón","pimiento","pepino","lechuga","acelga","espinaca","brocoli","coliflor","repollo","kale","rucula","esparrago","apio","remolacha","rabanito","choclo","maiz","arveja","chaucha","puerro","hinojo","jengibre","hongos","champiñon","setas"],
  protein: ["pollo","carne","ternera","cerdo","vaca","cordero","pescado","atun","sardina","salmon","merluza","camaron","langostino","huevo","huevos","jamon","panceta","salchicha","chorizo","tofu","tempeh","seitan"],
  grain: ["arroz","fideos","pasta","tallarines","espagueti","avena","quinoa","quinoa","polenta","cuscus","couscous","trigo","cebada","lenteja","lentejas","garbanzo","garbanzos","poroto","porotos","frijol","frijoles","maiz","harina","pan","tortilla","tapioca"],
  dairy: ["leche","queso","muzarella","mozzarella","ricota","requeson","yogur","yogurt","crema","nata","manteca","mantequilla","kefir"],
  sweet: ["azucar","miel","dulce de leche","chocolate","cacao","mermelada","vainilla","canela","pasas","datiles"],
};

function find(items: string[], terms: string[]) {
  return items.filter((item) => {
    const value = norm(item);
    return terms.some((term) => { const candidate = norm(term); return value === candidate || value.startsWith(candidate + " ") || value.endsWith(" " + candidate) || value.includes(" " + candidate + " ") || value.startsWith(candidate + "s"); });
  });
}
function group(items: string[], name: string) { return find(items, groups[name] ?? []); }
function make(items: string[], name: string, category: string, time: number, level: string, used: string[], extras: string[], steps: string[], emoji: string, color: string, description?: string): GeneratedRecipe | null {
  const selected = [...new Set(used)];
  if (!selected.length) return null;
  return {
    id: 0, name, category, time, level, ingredients: selected, amounts: selected.map(() => "A gusto"),
    extras, missing: [], description: description ?? `Preparación basada en: ${selected.join(", ")}. Los demás ingredientes de tu lista no se mezclan si no corresponden a esta receta.`,
    steps, emoji, color,
  };
}

/** Local recipe composer: deterministic, transparent and independent from paid AI services. */
export function composeRecipes(input: string[]): GeneratedRecipe[] {
  const items = input.map((s) => s.trim()).filter(Boolean);
  if (!items.length) return [];
  const fruit = group(items, "fruit");
  const veg = group(items, "vegetable");
  const protein = group(items, "protein");
  const grain = group(items, "grain");
  const dairy = group(items, "dairy");
  const sweet = group(items, "sweet");
  const egg = find(items, ["huevo","huevos"]);
  const potato = find(items, ["papa","patata"]);
  const tomato = find(items, ["tomate"]);
  const onion = find(items, ["cebolla"]);
  const cheese = find(items, ["queso","muzarella","mozzarella","ricota"]);
  const rice = find(items, ["arroz"]);
  const tuna = find(items, ["atun"]);
  const pasta = find(items, ["fideos","pasta","tallarines","espagueti"]);
  const meat = find(items, ["pollo","carne","ternera","cerdo","vaca","cordero","pescado","atun","salmon","merluza","salchicha","chorizo","jamon"]);
  const candidates: GeneratedRecipe[] = [];
  const add = (r: GeneratedRecipe | null) => { if (r && !candidates.some((x) => x.name === r.name)) candidates.push(r); };

  // A specific recipe that uses every ingredient must outrank generic vegetable suggestions.
  if (tuna.length && rice.length && tomato.length && onion.length) {
    const recipe = make(items, "Arroz con atún, tomate y cebolla", "Almuerzo", 25, "Fácil",
      [...rice, ...tuna, ...tomato, ...onion],
      ["aceite, limón, sal y pimienta (opcionales)"],
      ["Cociná el arroz en agua hasta que esté tierno. Escurrilo y dejalo enfriar un poco.",
       "Picá el tomate y la cebolla en cubitos pequeños.",
       "Escurrí el atún y desmenuzalo con un tenedor.",
       "Mezclá el arroz con el atún, el tomate y la cebolla. Condimentá con aceite, limón, sal o pimienta si tenés.",
       "Serví tibio o frío. Refrigerá enseguida lo que no consumas."],
      "🍚", "green",
      "Una comida completa y sencilla que aprovecha los cuatro ingredientes que ingresaste, sin agregar ingredientes obligatorios.");
    if (recipe) return [{ ...recipe, id: -1 }];
  }

  // Prioritize this requested sweet-savoury pairing over generic fruit ideas.
  const melon = find(items, ["melon"]);
  const ham = find(items, ["jamon"]);
  if (melon.length) add(make(items, "Melón con jamón", "Entradas", 10, "Muy fácil", [...melon, ...ham], ham.length ? ["pimienta negra (opcional)"] : ["jamón serrano o cocido (opcional)", "pimienta negra (opcional)"], ["Enfriá bien el melón y cortalo en gajos.", "Si tenés jamón, acomodá las fetas alrededor o sobre el melón; si no, serví el melón solo como entrada fresca.", "Serví enseguida."], "🍈", "green"));

  if (fruit.length >= 2 && !melon.length) {
    add(make(items,"Ensalada fresca de frutas","Postres",15,"Muy fácil",fruit,["jugo de naranja, limón o miel (opcionales)"],["Lavá bien las frutas y pelá las que lo necesiten.","Retirá semillas y carozos; cortá todo en trozos parejos.","Mezclá con suavidad y enfriá antes de servir."],"🍓","peach"));
    add(make(items,"Brochetas de frutas","Merienda",15,"Muy fácil",fruit,["chocolate derretido o yogur (opcionales)"],["Lavá y cortá las frutas en cubos grandes.","Ensartá alternando colores y texturas en palitos aptos para alimentos.","Serví frías; si agregás chocolate, fundilo aparte y usalo como cobertura."],"🍡","yellow"));
  } else if (fruit.length === 1 && !melon.length) {
    const f = fruit[0];
    add(make(items,"Fruta asada o al horno","Postres",20,"Muy fácil",[f],["canela, miel o azúcar (opcionales)"],["Lavá la fruta; cortala en mitades o gajos y retirale semillas o carozo.","Ponela en una fuente apta para horno. Si está muy seca, agregá una cucharada de agua.","Horneá a 180 °C hasta que esté tierna. Serví tibia."],"🍎","peach"));
    add(make(items,"Compota simple de fruta","Postres",20,"Fácil",[f],["agua, canela o azúcar (opcionales)"],["Cortá la fruta en cubos pequeños.","Ponela en una olla a fuego bajo con un chorrito de agua y tapá.","Cociná, revolviendo, hasta que se desarme y quede tierna. Enfriá antes de servir."],"🍑","yellow"));
  }

  const wine = find(items, ["vino"]);
  const sugar = find(items, ["azucar","miel"]);
  if (egg.length && wine.length && sugar.length) {
    add(make(items, "Ponche de huevo y vino", "Bebidas", 20, "Intermedio", [...egg, ...wine, ...sugar], ["canela o vainilla (opcionales)"], ["Separá las yemas y batilas con el azúcar hasta integrar.", "Agregá el vino de a poco mientras batís.", "Cociná a baño María, batiendo constantemente, hasta que la mezcla alcance 71 °C; no consumas huevo crudo.", "Serví tibio o enfriá rápidamente y refrigerá."], "🥂", "yellow"));
  }
  const citrus = find(items, ["naranja","mandarina","limon","lima","pomelo"]);
  if (citrus.length) add(make(items, "Jugo natural exprimido", "Bebidas", 5, "Muy fácil", citrus, ["agua fría o hielo (opcionales)"], ["Lavá la fruta y cortala por la mitad.", "Exprimí y retirá las semillas.", "Serví recién hecho; agregá agua o hielo si preferís un sabor más suave."], "🍊", "yellow"));
  if (egg.length && cheese.length) {
    add(make(items,"Tortilla cremosa de huevo y queso","Cena",15,"Fácil",[...egg,...cheese],["tomate o hierbas (opcionales)"],["Batí los huevos y mezclalos con el queso desmenuzado o rallado.","Volcá en una sartén antiadherente a fuego bajo.","Cociná hasta que el centro esté completamente firme y el huevo bien cocido."],"🍳","yellow"));
    if (veg.length) add(make(items,"Frittata de verduras","Almuerzo",25,"Fácil",[...egg,...cheese,...veg],["hierbas o pimienta (opcionales)"],["Cortá las verduras en trozos pequeños y cocinalas primero hasta que estén tiernas.","Batí los huevos, incorporá el queso y las verduras.","Cociná tapado a fuego bajo hasta que el centro esté firme y el huevo completamente cocido."],"🥘","green"));
  } else if (egg.length) {
    add(make(items,"Huevos revueltos","Desayuno",8,"Muy fácil",egg,["sal, pimienta, aceite o manteca (opcionales)"],["Batí los huevos apenas.","Volcalos en una sartén antiadherente a fuego bajo.","Revolvé suavemente hasta que estén completamente cocidos y cremosos."],"🍳","yellow"));
    add(make(items,"Huevo duro con acompañamiento","Entradas",12,"Muy fácil",egg,["verduras frescas o pan (opcionales)"],["Colocá los huevos en agua y llevá a hervor.","Cociná unos 9 a 11 minutos desde que hierve suavemente.","Enfriá, pelá y serví cortados. Mantené refrigerados los sobrantes."],"🥚","peach"));
  }

  if (potato.length && egg.length) add(make(items,"Tortilla de papas","Almuerzo",35,"Intermedio",[...potato,...egg],["cebolla, aceite y sal (opcionales)"],["Pelá las papas y cortalas en láminas finas.","Cocinalas en sartén con un poco de aceite o hervilas hasta que estén tiernas.","Mezclá con los huevos batidos y cociná a fuego bajo hasta que el centro esté firme; dala vuelta con cuidado."],"🥔","yellow"));
  if (potato.length && !egg.length) {
    add(make(items,"Papas rústicas al horno","Cena",35,"Fácil",potato,["aceite, sal, pimentón o romero (opcionales)"],["Lavá bien las papas y cortalas en gajos parejos.","Distribuí en una placa; agregá aceite y condimentos si tenés.","Horneá a 210 °C, girándolas a mitad de cocción, hasta que estén tiernas y doradas."],"🥔","green"));
    add(make(items,"Puré de papas","Cena",25,"Fácil",potato,["leche o manteca (opcionales)"],["Pelá y cortá las papas en cubos.","Herví hasta que estén muy tiernas y escurrí.","Pisá hasta lograr un puré. Sumá leche o manteca si tenés."],"🥣","yellow"));
  }
  if (rice.length && dairy.some((x) => norm(x).includes("leche")) && sweet.length) {
    add(make(items,"Arroz con leche","Postres",40,"Fácil",[...rice,...find(items,["leche"]),...sweet],["canela o cáscara de limón (opcionales)"],["Colocá el arroz y la leche en una olla de fondo grueso.","Cociná a fuego bajo, revolviendo seguido, hasta que el arroz esté tierno.","Endulzá a gusto y serví tibio o frío."],"🍚","yellow"));
  }
  if (pasta.length && tomato.length) add(make(items,"Fideos con tomate","Almuerzo",25,"Fácil",[...pasta,...tomato,...onion],["ajo, aceite, sal y orégano (opcionales)"],["Cociná la pasta en agua hirviendo siguiendo el tiempo del paquete.","Picá el tomate y la cebolla; cocinalos en sartén hasta formar una salsa.","Mezclá la pasta con la salsa y serví."],"🍝","peach"));
  if (meat.length && veg.length) {
    add(make(items,"Salteado de proteína y verduras","Cena",25,"Fácil",[...meat,...veg],["aceite, ajo y condimentos (opcionales)"],["Cortá la proteína y las verduras en piezas pequeñas, separando las crudas de las cocidas.","Cociná primero la proteína en una sartén bien caliente hasta que esté completamente cocida y segura.","Agregá las verduras y salteá hasta que estén tiernas. Evitá la contaminación cruzada."],"🥘","green"));
  }
  if (grain.some((x) => norm(x).includes("lenteja") || norm(x).includes("garbanzo") || norm(x).includes("poroto"))) {
    const legumes = grain.filter((x) => /lentej|garban|porot|frijol/i.test(norm(x)));
    add(make(items,"Guiso sencillo de legumbres","Almuerzo",45,"Fácil",[...legumes,...veg],["cebolla, tomate, ajo y pimentón si no están en la lista (opcionales)"],["Si son legumbres secas, remojalas y cocinalas según el paquete; las enlatadas deben enjuagarse.","Cociná las verduras cortadas en una olla con un poco de agua.","Agregá las legumbres cocidas y calentá a hervor suave hasta integrar sabores."],"🍲","green"));
  }
  if (veg.length >= 2) {
    add(make(items,"Verduras asadas de estación","Cena",30,"Fácil",veg,["aceite, sal y hierbas (opcionales)"],["Lavá y cortá las verduras en tamaños similares.","Distribuí en una placa; agregá un poco de aceite si tenés.","Horneá a 200 °C hasta que estén tiernas y doradas, moviendo a mitad de cocción."],"🥕","green"));
    add(make(items,"Ensalada variada","Entradas",15,"Muy fácil",veg.filter((x) => !/papa|batata|boniato|berenjena/i.test(norm(x))),["limón, vinagre o aceite (opcionales)"],["Lavá cuidadosamente las verduras que vayas a consumir crudas.","Cortá o rallá en tamaños cómodos y mezclá.","Condimentá justo antes de servir. No uses crudas las verduras que requieren cocción."],"🥗","peach"));
  } else if (veg.length === 1) {
    const v = veg[0];
    add(make(items,"Verdura al horno","Guarnición",30,"Fácil",[v],["aceite y condimentos (opcionales)"],["Lavá la verdura y cortala según su tipo.","Cociná al horno a 200 °C hasta que esté tierna; ajustá el tiempo al tamaño y a la variedad.","Serví como guarnición o base para otra preparación."],"🥕","green"));
    add(make(items,"Crema o puré de verduras","Cena",25,"Fácil",[v],["agua o caldo y leche (opcionales)"],["Cortá la verdura en trozos pequeños.","Herví en poca agua hasta que esté bien tierna.","Procesá o pisá hasta lograr la textura deseada; ajustá la consistencia con líquido."],"🥣","yellow"));
  }
  if (grain.some((x) => /avena|harina|polenta|quinoa/i.test(norm(x))) && !candidates.length) {
    const base = grain[0];
    add(make(items,"Preparación básica de cereal","Desayuno",20,"Fácil",[base],["leche, agua, sal o endulzante según el cereal (opcionales)"],["Revisá las indicaciones del envase para la proporción de líquido y el tiempo específico.","Cociná a fuego bajo con agua o leche según el tipo de cereal, revolviendo.","Ajustá la textura y serví como base dulce o salada."],"🥣","yellow"));
  }
  if (dairy.length && !candidates.length) {
    const d = dairy[0];
    add(make(items,"Porción de lácteo con acompañamiento","Merienda",5,"Muy fácil",[d],["fruta, pan o miel (opcionales)"],["Serví el lácteo en una porción individual.","Acompañá con fruta o pan si tenés disponible.","Mantené refrigerado hasta el momento de consumir."],"🥛","peach"));
  }

  return candidates.slice(0, 6).map((r, i) => ({ ...r, id: -(i + 1) }));
}
