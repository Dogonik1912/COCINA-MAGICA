"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };


type DetectedIngredient = { name: string; score: number };
type VisionDetector = (input: string, options?: { threshold?: number }) => Promise<Array<{ label: string; score: number }>>;
// YOLOS-Tiny usa las 80 clases COCO; solo convertimos clases alimentarias
// en ingredientes. Los objetos ambiguos (bowl, bottle, cup) no se inventan como comida.
const visionIngredientMap: Record<string, string> = {
  apple: "manzana",
  banana: "banana",
  orange: "naranja",
  broccoli: "brócoli",
  carrot: "zanahoria",
  sandwich: "pan",
  "hot dog": "salchicha",
  pizza: "pizza",
  donut: "dona",
  cake: "torta"
};

type Recipe = {
  id: number; name: string; category: string; time: number; level: string;
  ingredients: string[]; amounts?: string[]; extras?: string[]; missing?: string[]; description: string; steps: string[]; prepTime?: number; cookTime?: number; servings?: number;
  emoji: string; color: string; photo?: string; photoCredit?: string; photoLicense?: string; origin?: string; originDetail?: string; discovery?: boolean; matched?: number; matchedIngredients?: string[]; mealSlots?: string[];
};


type Nutrition = { kcal:number; protein:number; carbs:number; fat:number; fiber:number };
const nutritionPer100g: Record<string, Nutrition> = {
  yogur:{kcal:61,protein:3.5,carbs:4.7,fat:3.3,fiber:0}, limón:{kcal:29,protein:1.1,carbs:9.3,fat:.3,fiber:2.8}, mostaza:{kcal:66,protein:4,carbs:6,fat:4,fiber:3},
  pimentón:{kcal:282,protein:14.1,carbs:53.9,fat:12.9,fiber:34.9}, "salsa de soja":{kcal:53,protein:8,carbs:4.9,fat:.6,fiber:.8}, granada:{kcal:83,protein:1.7,carbs:18.7,fat:1.2,fiber:4}, "melaza de granada":{kcal:250,protein:1,carbs:60,fat:0,fiber:1}, "crema agria":{kcal:193,protein:2.4,carbs:4.6,fat:19,fiber:0}, "crema":{kcal:340,protein:2.1,carbs:3.2,fat:36,fiber:0}, ají:{kcal:40,protein:2,carbs:9,fat:.2,fiber:2}, comino:{kcal:375,protein:17.8,carbs:44.2,fat:22.3,fiber:10.5},
  nueces:{kcal:654,protein:15.2,carbs:13.7,fat:65.2,fiber:6.7}, "fécula de maíz":{kcal:381,protein:.3,carbs:91.3,fat:.1,fiber:.9}, jengibre:{kcal:80,protein:1.8,carbs:17.8,fat:.8,fiber:2}, albahaca:{kcal:23,protein:3.2,carbs:2.7,fat:.6,fiber:1.6},
  aceitunas:{kcal:145,protein:1,carbs:3.8,fat:15.3,fiber:3.3}, "pasta de ají":{kcal:100,protein:2,carbs:18,fat:2,fiber:4}, "pasta de tomate":{kcal:82,protein:4.3,carbs:18.9,fat:.5,fiber:4.1},

  papa:{kcal:77,protein:2,carbs:17.5,fat:.1,fiber:2.2}, huevo:{kcal:143,protein:12.6,carbs:.7,fat:9.5,fiber:0},
  salchicha:{kcal:290,protein:12,carbs:2,fat:26,fiber:0}, cebolla:{kcal:40,protein:1.1,carbs:9.3,fat:.1,fiber:1.7},
  fideos:{kcal:157,protein:5.8,carbs:30.9,fat:.9,fiber:1.8}, tomate:{kcal:18,protein:.9,carbs:3.9,fat:.2,fiber:1.2},
  ajo:{kcal:149,protein:6.4,carbs:33,fat:.5,fiber:2.1}, aceite:{kcal:884,protein:0,carbs:0,fat:100,fiber:0},
  harina:{kcal:364,protein:10,carbs:76,fat:1,fiber:2.7}, leche:{kcal:61,protein:3.2,carbs:4.8,fat:3.3,fiber:0},
  zanahoria:{kcal:41,protein:.9,carbs:9.6,fat:.2,fiber:2.8}, queso:{kcal:350,protein:25,carbs:2,fat:27,fiber:0},
  lentejas:{kcal:116,protein:9,carbs:20,fat:.4,fiber:7.9}, pollo:{kcal:165,protein:31,carbs:0,fat:3.6,fiber:0},
  carne:{kcal:217,protein:26,carbs:0,fat:12,fiber:0}, arroz:{kcal:130,protein:2.7,carbs:28,fat:.3,fiber:.4},
  manteca:{kcal:717,protein:.9,carbs:.1,fat:81,fiber:0}, banana:{kcal:89,protein:1.1,carbs:22.8,fat:.3,fiber:2.6},
  azúcar:{kcal:387,protein:0,carbs:100,fat:0,fiber:0}, manzana:{kcal:52,protein:.3,carbs:13.8,fat:.2,fiber:2.4},
  pan:{kcal:265,protein:9,carbs:49,fat:3.2,fiber:2.7}, zapallo:{kcal:26,protein:1,carbs:6.5,fat:.1,fiber:.5},
  porotos:{kcal:127,protein:8.7,carbs:22.8,fat:.5,fiber:6.4}, "maíz blanco":{kcal:365,protein:9.4,carbs:74,fat:4.7,fiber:7.3},
  caldo:{kcal:5,protein:.3,carbs:.5,fat:.1,fiber:0}, hongos:{kcal:22,protein:3.1,carbs:3.3,fat:.3,fiber:1}
};
const unitGrams: Record<string, number> = { papa:150, huevo:50, cebolla:110, tomate:120, zanahoria:60, ajo:3, banana:120, manzana:180, limón:60, pollo:150, carne:150 };
function nutritionFor(recipe: Recipe) {
  const rows = recipe.ingredients.map((name, index) => {
    const key = name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    const foodKey = Object.keys(nutritionPer100g).find(k => k.normalize("NFD").replace(/[\u0300-\u036f]/g,"") === key);
    if (!foodKey) return null;
    const amount = recipe.amounts?.[index] || "";
    const gramsMatch = amount.match(/(\d+(?:[.,]\d+)?)\s*g\b/i);
    const mlMatch = amount.match(/(\d+(?:[.,]\d+)?)\s*ml\b/i);
    const unitMatch = amount.match(/^(\d+(?:[.,]\d+)?)\s*(?:unidades?|dientes?)$/i);
    const tbspMatch = amount.match(/(\d+(?:[.,]\d+)?)\s*cucharadas?/i);
    const tspMatch = amount.match(/(\d+(?:[.,]\d+)?)\s*cucharaditas?/i);
    const n = (v:string) => Number(v.replace(",","."));
    let grams = gramsMatch ? n(gramsMatch[1]) : mlMatch ? n(mlMatch[1]) : unitMatch ? n(unitMatch[1]) * (unitGrams[key] || 0) : tbspMatch ? n(tbspMatch[1]) * (key==="aceite" ? 13.5 : 15) : tspMatch ? n(tspMatch[1]) * 5 : 0;
    if (!grams || !Number.isFinite(grams)) return null;
    const factor = grams / 100, base = nutritionPer100g[foodKey];
    return { name, grams, kcal:base.kcal*factor, protein:base.protein*factor, carbs:base.carbs*factor, fat:base.fat*factor, fiber:base.fiber*factor };
  });
  const valid = rows.filter((row): row is NonNullable<typeof row> => row !== null);
  if (!valid.length) return null;
  const total = valid.reduce((a,r) => ({kcal:a.kcal+r.kcal,protein:a.protein+r.protein,carbs:a.carbs+r.carbs,fat:a.fat+r.fat,fiber:a.fiber+r.fiber}), {kcal:0,protein:0,carbs:0,fat:0,fiber:0});
  const servings = Math.max(1, recipe.servings || 1);
  return { rows:valid, total, perServing:{kcal:total.kcal/servings,protein:total.protein/servings,carbs:total.carbs/servings,fat:total.fat/servings,fiber:total.fiber/servings}, partial:valid.length !== recipe.ingredients.length || Boolean(recipe.missing?.length) };
}
function nfmt(value:number) { return Math.round(value).toString(); }

const recipes: Recipe[] = [
  { id: 1, name: "Tortilla de papas", category: "Almuerzo", time: 25, level: "Fácil", ingredients: ["papa", "huevo", "sal"], extras: ["cebolla"], description: "Dorada por fuera, tierna por dentro. Un clásico que nunca falla.", steps: ["Pelá las papas y cortalas en láminas finas.", "Cocinalas en una sartén con un poco de aceite hasta que estén tiernas.", "Batí los huevos con sal y mezclalos con las papas.", "Volcá todo en la sartén y cociná a fuego bajo. Dala vuelta con ayuda de un plato y terminá la cocción."], emoji: "🍳", color: "peach" },
  { id: 2, name: "Papas con huevo", category: "Cena", time: 20, level: "Fácil", ingredients: ["papa", "huevo", "sal"], description: "Simple, rendidor y delicioso para cualquier momento.", steps: ["Cortá las papas en bastones o cubos.", "Freílas o cocinalas al horno hasta que estén doradas.", "Freí los huevos a tu gusto.", "Serví las papas con los huevos y agregá sal."], emoji: "🥔", color: "yellow" },
  { id: 3, name: "Revuelto de papa y salchicha", category: "Cena", time: 15, level: "Muy fácil", ingredients: ["papa", "huevo", "salchicha", "sal"], description: "Una comida rápida, rica y hecha con lo que ya tenés.", steps: ["Cortá la papa en cubitos pequeños y cocinala en una sartén.", "Agregá la salchicha en rodajas y dorala unos minutos.", "Batí los huevos con una pizca de sal.", "Sumá los huevos y revolvé suavemente hasta que estén cocidos."], emoji: "🥘", color: "green" },
  { id: 4, name: "Huevos revueltos", category: "Desayuno", time: 8, level: "Muy fácil", ingredients: ["huevo", "sal"], description: "Cremosos y listos en unos minutos.", steps: ["Batí los huevos con una pizca de sal.", "Calentá una sartén a fuego bajo con un poquito de aceite o manteca.", "Agregá los huevos y revolvé despacio hasta lograr la textura que te gusta."], emoji: "🍳", color: "yellow" },
  { id: 5, name: "Salchichas doradas con papas", category: "Almuerzo", time: 18, level: "Fácil", ingredients: ["papa", "salchicha", "sal"], extras: ["cebolla", "pimentón"], description: "Un plato sabroso y económico para compartir.", steps: ["Cortá las papas en cubos y cocinalas hasta que estén tiernas.", "Dorá las salchichas cortadas en rodajas.", "Mezclá todo en la sartén, condimentá y serví caliente."], emoji: "🍽️", color: "peach" },
  { id: 6, name: "Tortilla de huevo", category: "Merienda", time: 10, level: "Muy fácil", ingredients: ["huevo", "sal"], extras: ["queso"], description: "Una opción fácil para resolver una comida liviana.", steps: ["Batí los huevos con sal.", "Calentá una sartén antiadherente.", "Volcá la mezcla y cociná a fuego medio-bajo.", "Doblá la tortilla cuando esté firme y serví."], emoji: "🥚", color: "green" },
  { id: 7, name: "Puré de papas", category: "Cena", time: 25, level: "Fácil", ingredients: ["papa", "sal"], extras: ["leche", "manteca"], description: "Suave, calentito y perfecto como plato o acompañamiento.", steps: ["Pelá y cortá las papas en trozos.", "Hervilas en agua con sal hasta que estén bien tiernas.", "Escurrí y pisá las papas.", "Agregá un chorrito de leche o un poco de manteca si tenés. Mezclá y serví."], emoji: "🥣", color: "yellow" },
  { id: 8, name: "Ensalada tibia de papas y huevo", category: "Almuerzo", time: 22, level: "Fácil", ingredients: ["papa", "huevo", "sal"], extras: ["aceite", "vinagre"], description: "Fresca, nutritiva y muy fácil de preparar.", steps: ["Herví las papas en cubos hasta que estén tiernas.", "Herví los huevos durante 9 a 10 minutos.", "Cortá los huevos y mezclalos con las papas.", "Condimentá con aceite, vinagre y sal."], emoji: "🥗", color: "green" },

  { id: 9, name: "Fideos con salsa casera", category: "Almuerzo", time: 35, prepTime: 10, cookTime: 25, servings: 4, level: "Intermedio", ingredients: ["fideos", "tomate", "cebolla", "ajo", "aceite", "sal"], amounts: ["400 g", "4 unidades", "1 unidad", "2 dientes", "2 cucharadas", "a gusto"], extras: ["orégano", "queso rallado"], description: "Una salsa de tomate cocinada despacio, sabrosa y rendidora.", steps: ["Picá la cebolla y el ajo bien pequeños. Triturá o rallá los tomates.", "Rehogá la cebolla en aceite durante 5 minutos. Sumá el ajo y cociná 30 segundos.", "Agregá el tomate, sal y orégano. Cociná a fuego bajo entre 18 y 20 minutos, revolviendo.", "Herví los fideos en abundante agua con sal siguiendo el tiempo del paquete.", "Escurrí los fideos, mezclalos con la salsa y serví con queso si tenés."], emoji: "🍝", color: "peach" },
  { id: 10, name: "Tarta de verduras", category: "Cena", time: 55, prepTime: 20, cookTime: 35, servings: 6, level: "Intermedio", ingredients: ["harina", "huevo", "leche", "cebolla", "zanahoria", "queso", "sal"], amounts: ["250 g", "3 unidades", "100 ml", "1 unidad", "2 unidades", "100 g", "a gusto"], extras: ["acelga", "zapallito", "nuez moscada"], description: "Una tarta dorada con relleno cremoso y verduras de estación.", steps: ["Para la masa, mezclá harina, una pizca de sal, 3 cucharadas de aceite y agua de a poco hasta formar un bollo.", "Dejá descansar la masa 15 minutos y estirala para cubrir una tartera aceitada.", "Picá la cebolla y rallá la zanahoria. Rehogalas 8 minutos hasta que estén tiernas.", "Batí los huevos con la leche, incorporá las verduras y el queso. Condimentá.", "Volcá el relleno sobre la masa y horneá a 180 °C durante 30 a 35 minutos, hasta que esté firme y dorada."], emoji: "🥧", color: "yellow" },
  { id: 11, name: "Guiso de lentejas", category: "Almuerzo", time: 70, prepTime: 15, cookTime: 55, servings: 4, level: "Intermedio", ingredients: ["lentejas", "cebolla", "zanahoria", "tomate", "papa", "ajo", "sal"], amounts: ["300 g", "1 unidad", "1 unidad", "2 unidades", "1 unidad", "2 dientes", "a gusto"], extras: ["chorizo", "pimentón", "laurel"], description: "Un guiso abundante, nutritivo y perfecto para compartir.", steps: ["Enjuagá las lentejas. Si son secas y requieren remojo, seguí las indicaciones del paquete.", "Picá cebolla y ajo; cortá zanahoria y papa en cubos pequeños.", "Rehogá cebolla y ajo en una olla con aceite. Sumá zanahoria y tomate.", "Agregá las lentejas, papa y agua o caldo hasta cubrir por unos tres dedos. Condimentá.", "Cociná a hervor suave entre 35 y 45 minutos, agregando líquido si hace falta, hasta que las lentejas estén tiernas.", "Probá, ajustá la sal y dejá reposar 5 minutos antes de servir."], emoji: "🍲", color: "green" },
  { id: 12, name: "Pollo al horno con papas", category: "Cena", time: 75, prepTime: 15, cookTime: 60, servings: 4, level: "Intermedio", ingredients: ["pollo", "papa", "cebolla", "ajo", "aceite", "sal"], amounts: ["4 presas", "700 g", "1 unidad", "2 dientes", "3 cucharadas", "a gusto"], extras: ["limón", "pimentón", "romero"], description: "Pollo jugoso con papas doradas y aromáticas.", steps: ["Calentá el horno a 200 °C. Secá las presas de pollo con papel de cocina.", "Cortá las papas en gajos y la cebolla en plumas. Colocalas en una fuente.", "Mezclá aceite, ajo picado, sal y pimentón. Untá el pollo y las papas.", "Distribuí el pollo sobre las verduras y agregá medio vaso de agua al fondo.", "Horneá 50 a 60 minutos, dando vuelta las papas a mitad de cocción, hasta que el pollo esté bien cocido y dorado.", "Dejá reposar 5 minutos y serví."], emoji: "🍗", color: "peach" },
  { id: 13, name: "Ñoquis de papa caseros", category: "Almuerzo", time: 65, prepTime: 35, cookTime: 30, servings: 4, level: "Avanzado", ingredients: ["papa", "harina", "huevo", "sal"], amounts: ["1 kg", "250–300 g", "1 unidad", "a gusto"], extras: ["nuez moscada", "queso rallado", "salsa de tomate"], description: "Ñoquis suaves hechos desde cero, con técnica simple y buen punto de masa.", steps: ["Herví las papas con cáscara hasta que estén tiernas. Pelalas en caliente con cuidado y hacé un puré bien seco.", "Extendé el puré para que pierda vapor. Condimentá con sal y, si querés, nuez moscada.", "Sumá el huevo y la harina de a poco. Uní sin amasar demasiado: la masa debe quedar tierna y apenas pegajosa.", "Dividí en porciones, formá cilindros sobre la mesada enharinada y cortá piezas de 2 cm.", "Pasá cada ñoqui por un tenedor o tabla para marcarlo, sin aplastarlo.", "Cociná en tandas en agua hirviendo con sal. Retiralos con espumadera cuando suban a la superficie y serví con salsa."], emoji: "🥔", color: "yellow" },
  { id: 14, name: "Empanadas salteñas de carne", category: "Almuerzo", time: 110, prepTime: 45, cookTime: 25, servings: 12, level: "Avanzado", ingredients: ["carne", "cebolla", "papa", "huevo", "pimentón", "comino", "sal"], amounts: ["500 g", "500 g", "150 g", "2 unidades", "1 cucharadita", "1/2 cucharadita", "a gusto"], extras: ["ají molido", "cebolla de verdeo", "tapas para empanadas"], description: "Un clásico del norte argentino: relleno jugoso, papa en cubitos y condimentos.", steps: ["Cortá la carne a cuchillo en cubitos pequeños. Picá la cebolla y la parte blanca de la cebolla de verdeo.", "Rehogá la cebolla en grasa o aceite hasta que esté transparente. Agregá pimentón, comino y ají molido fuera del fuego.", "Incorporá la carne, mezclá y cociná apenas hasta que cambie de color. Retirá y enfriá el relleno.", "Herví la papa en cubitos pequeños hasta que esté tierna pero firme. Sumala al relleno frío junto con verdeo y huevo duro picado.", "Enfriá el relleno en heladera para que tome consistencia. Rellená las tapas sin excederte y hacé un repulgue firme.", "Horneá a temperatura alta (220 °C) hasta que estén doradas. Dejá reposar unos minutos antes de servir."], emoji: "🥟", color: "peach" },
  { id: 15, name: "Risotto cremoso de hongos", category: "Cena", time: 45, prepTime: 10, cookTime: 35, servings: 4, level: "Avanzado", ingredients: ["arroz", "cebolla", "ajo", "caldo", "queso", "manteca", "aceite"], amounts: ["320 g", "1 unidad", "1 diente", "1 litro aprox.", "60 g", "30 g", "1 cucharada"], extras: ["hongos", "vino blanco", "perejil"], description: "Arroz cremoso con cocción gradual y acabado brillante.", steps: ["Mantené el caldo caliente en una olla aparte. Picá cebolla y ajo; fileteá los hongos si tenés.", "Rehogá cebolla en aceite y una pequeña parte de manteca hasta que quede transparente. Sumá ajo y hongos.", "Agregá el arroz y nacaralo 1 a 2 minutos, revolviendo para cubrir cada grano.", "Incorporá un cucharón de caldo caliente y revolvé. Cuando se absorba casi por completo, agregá otro.", "Continuá de 16 a 18 minutos, sumando caldo de a poco y revolviendo, hasta que el arroz esté al dente y cremoso.", "Apagá el fuego. Incorporá manteca fría y queso rallado; mezclá enérgicamente. Reposá 2 minutos y serví."], emoji: "🍚", color: "yellow" },
  { id: 16, name: "Pastel de papas", category: "Cena", time: 65, prepTime: 25, cookTime: 40, servings: 6, level: "Intermedio", ingredients: ["papa", "carne", "cebolla", "huevo", "leche", "manteca", "sal"], amounts: ["1 kg", "500 g", "2 unidades", "2 unidades", "100 ml", "30 g", "a gusto"], extras: ["aceitunas", "pasas de uva", "pimentón"], description: "Relleno sabroso de carne cubierto con puré suave y gratinado.", steps: ["Herví las papas peladas en trozos hasta que estén tiernas. Hacé un puré con leche, manteca y sal.", "Picá la cebolla y rehogala. Agregá la carne y cociná hasta que pierda el color rosado.", "Condimentá con sal y pimentón. Incorporá huevo duro picado y aceitunas si tenés.", "Distribuí el relleno en una fuente para horno y cubrí con el puré. Marcá la superficie con un tenedor.", "Horneá a 200 °C durante 20 a 25 minutos, hasta que la superficie esté dorada. Dejá reposar 5 minutos."], emoji: "🥘", color: "green" },
  { id: 17, name: "Tallarines caseros", category: "Almuerzo", time: 80, prepTime: 45, cookTime: 5, servings: 4, level: "Avanzado", ingredients: ["harina", "huevo", "sal", "aceite"], amounts: ["400 g", "4 unidades", "1 pizca", "1 cucharadita"], extras: ["agua", "salsa a elección"], description: "Pasta fresca de pocos ingredientes, amasada y estirada en casa.", steps: ["Formá una corona con la harina y colocá los huevos, sal y aceite en el centro.", "Integrá desde el centro hacia afuera hasta formar una masa. Si está seca, agregá unas gotas de agua.", "Amasá 8 a 10 minutos hasta que quede lisa. Envolvé y dejá descansar 30 minutos.", "Dividí la masa, estirá bien fina con palo o máquina y espolvoreá apenas con harina.", "Enrollá sin apretar y cortá tiras del ancho deseado. Desenrollá y dejá orear unos minutos.", "Cociná en abundante agua hirviendo con sal entre 2 y 4 minutos. Escurrí y mezclá con la salsa."], emoji: "🍝", color: "peach" },
  { id: 18, name: "Locro criollo", category: "Almuerzo", time: 210, prepTime: 30, cookTime: 180, servings: 8, level: "Avanzado", ingredients: ["maíz blanco", "porotos", "zapallo", "cebolla", "pimentón", "sal"], amounts: ["500 g", "200 g", "700 g", "2 unidades", "a gusto", "a gusto"], extras: ["falda", "panceta", "chorizo colorado", "cebolla de verdeo"], description: "Un plato regional argentino de cocción lenta, espeso y reconfortante.", steps: ["Remojá el maíz y los porotos por separado durante 8 a 12 horas. Escurrí.", "Colocá maíz en una olla grande con abundante agua y cociná a hervor suave. Sumá carnes si las usás.", "A la hora, agregá porotos y zapallo en cubos. Mantené una cocción suave y revolvé cada tanto.", "Incorporá cebolla picada y continuá cocinando de 2 a 3 horas, hasta que el maíz esté tierno y el zapallo se deshaga.", "Prepará una salsa con aceite o grasa, cebolla de verdeo y pimentón, sin quemarlo.", "Ajustá la sal, serví bien caliente y terminá cada plato con la salsa colorada."], emoji: "🍲", color: "green" },
  { id: 19, name: "Milanesas napolitanas", category: "Cena", time: 50, prepTime: 20, cookTime: 30, servings: 4, level: "Intermedio", ingredients: ["carne", "huevo", "pan", "tomate", "queso", "sal"], amounts: ["4 bifes", "2 unidades", "200 g de pan rallado", "200 g", "150 g", "a gusto"], extras: ["orégano", "jamón", "ajo"], description: "Milanesas crocantes cubiertas con tomate y queso gratinado.", steps: ["Aplastá suavemente los bifes para emparejar el grosor. Condimentá con sal.", "Batí los huevos. Pasá cada bife por huevo y luego por pan rallado, presionando para adherir.", "Cociná las milanesas al horno con una fina capa de aceite, a 200 °C, unos 12 a 15 minutos por lado, o freílas hasta que estén cocidas.", "Cubrí cada milanesa con tomate triturado condimentado y queso.", "Llevá nuevamente al horno hasta que el queso se derrita y gratine. Serví enseguida."], emoji: "🍽️", color: "yellow" },
  { id: 20, name: "Budín de banana", category: "Postres", time: 60, prepTime: 15, cookTime: 45, servings: 8, level: "Intermedio", ingredients: ["banana", "harina", "huevo", "azúcar", "aceite", "leche"], amounts: ["3 maduras", "220 g", "2 unidades", "120 g", "80 ml", "60 ml"], extras: ["canela", "nueces", "esencia de vainilla"], description: "Un budín húmedo para aprovechar bananas maduras.", steps: ["Calentá el horno a 180 °C y aceitá un molde de budín.", "Pisá las bananas hasta hacer un puré. Mezclá con huevos, azúcar y aceite.", "Agregá leche y, si tenés, vainilla y canela.", "Incorporá la harina tamizada con movimientos envolventes, sin batir de más.", "Volcá en el molde y horneá 40 a 45 minutos. Pinchá el centro: debe salir sin masa cruda.", "Dejá enfriar 10 minutos antes de desmoldar y cortar."], emoji: "🍌", color: "yellow" },

  { id: 21, name: "Arroz con leche", category: "Postres", time: 40, prepTime: 5, cookTime: 35, servings: 4, level: "Fácil", ingredients: ["arroz", "leche", "azúcar"], amounts: ["100 g", "1 litro", "70 g"], extras: ["canela", "cáscara de limón", "esencia de vainilla"], description: "Un postre casero, económico y cremoso de toda la vida.", steps: ["Enjuagá el arroz brevemente y colocalo en una olla con la leche y el azúcar.", "Cociná a fuego bajo, revolviendo seguido para que no se pegue.", "Después de unos 25 a 35 minutos, cuando el arroz esté tierno y la preparación cremosa, apagá el fuego.", "Aromatizá con vainilla o cáscara de limón si tenés. Retirá la cáscara.", "Serví tibio o llevá a la heladera para disfrutarlo frío. Espolvoreá canela al servir."], emoji: "🍚", color: "yellow" },
  { id: 22, name: "Manzanas al horno", category: "Postres", time: 30, prepTime: 5, cookTime: 25, servings: 4, level: "Muy fácil", ingredients: ["manzana", "azúcar"], amounts: ["4 unidades", "4 cucharaditas"], extras: ["canela", "miel", "nueces"], description: "Un postre simple y calentito para aprovechar fruta que tengas en casa.", steps: ["Calentá el horno a 180 °C y lavá las manzanas.", "Retirá el centro y las semillas sin atravesar completamente la base.", "Colocá una cucharadita de azúcar en el hueco de cada manzana y agregá canela si tenés.", "Acomodalas en una fuente con un chorrito de agua en el fondo.", "Horneá entre 20 y 25 minutos, hasta que estén tiernas pero mantengan su forma. Serví tibias."], emoji: "🍎", color: "peach" },
];


const discoveryRecipes: Recipe[] = [
  { id: -101, name: "Pollo fesenjan", category: "Cena", time: 75, prepTime: 20, cookTime: 55, servings: 4, level: "Avanzado", ingredients: ["pollo", "cebolla", "nueces", "melaza de granada", "canela"], amounts: ["800 g", "2 unidades", "150 g", "120 g", "1/2 cucharadita"], description: "Estofado persa de pollo con nueces y granada: combina sabores profundos, dulces y ácidos.", steps: ["Picá las cebollas y cocinalas lentamente hasta que estén muy tiernas.", "Dorar el pollo en una olla y reservarlo.", "Procesá las nueces y tostalas suavemente en la misma olla.", "Agregá pulpa o melaza de granada, canela y agua; cociná a fuego bajo hasta espesar.", "Volvé a incorporar el pollo y cociná hasta que esté completamente hecho y la salsa se vuelva oscura y cremosa."], emoji: "🍗", color: "peach", origin: "Irán (Persia)", originDetail: "Tradición culinaria persa, especialmente asociada al norte de Irán y a la cocina festiva." , discovery: true },
  { id: -102, name: "Pollo paprikash", category: "Cena", time: 60, prepTime: 15, cookTime: 45, servings: 4, level: "Intermedio", ingredients: ["pollo", "cebolla", "pimentón", "crema agria", "aceite", "sal"], amounts: ["800 g", "2 unidades", "2 cucharadas", "180 ml", "1 cucharada", "a gusto"], description: "Pollo húngaro guisado con abundante pimentón y una terminación cremosa.", steps: ["Picá la cebolla y rehogala hasta que quede transparente.", "Retirá un instante del fuego y mezclá el pimentón para que no se queme.", "Agregá el pollo y giralo para cubrirlo con la mezcla.", "Incorporá un poco de agua, tapá y cociná suavemente hasta que el pollo esté completamente cocido.", "Sumá la crema al final, calentá sin hervir fuerte y serví."], emoji: "🍲", color: "yellow", origin: "Hungría", originDetail: "Plato emblemático de la cocina húngara; el pimentón es su condimento característico.", discovery: true },
  { id: -103, name: "Pollo yassa", category: "Almuerzo", time: 70, prepTime: 20, cookTime: 50, servings: 4, level: "Intermedio", ingredients: ["pollo", "cebolla", "limón", "mostaza", "aceite", "arroz"], amounts: ["800 g", "4 unidades", "2 unidades", "2 cucharadas", "2 cucharadas", "300 g"], description: "Pollo marinado con mucha cebolla, limón y mostaza, típico de Senegal y muy aromático.", steps: ["Cortá las cebollas en pluma y mezclalas con jugo de limón y mostaza.", "Agregá el pollo, mezclá y dejá marinar en heladera.", "Retirá el pollo y doralo en una olla o sartén amplia.", "Cociná la cebolla de la marinada hasta que esté tierna; devolvé el pollo y agregá la marinada.", "Cociná hasta que el pollo esté completamente hecho y serví con arroz cocido."], emoji: "🍋", color: "green", origin: "Senegal, África occidental", originDetail: "El yassa es una preparación senegalesa muy conocida, con variantes también en países vecinos.", photoCredit: "Kinesira / Wikimedia Commons", photoLicense: "CC BY-SA 4.0", discovery: true },
  { id: -104, name: "Pollo tandoori", category: "Cena", time: 55, prepTime: 15, cookTime: 40, servings: 4, level: "Intermedio", ingredients: ["pollo", "yogur", "limón", "masala tandoori", "jengibre", "ajo"], amounts: ["800 g", "200 g", "1 unidad", "2 cucharadas", "1 cucharadita", "2 dientes"], description: "Pollo marinado en yogur y especias, de color intenso y cocción tradicional en horno tandoor.", steps: ["Mezclá yogur, jugo de limón, pimentón, jengibre y ajo.", "Hacé cortes superficiales en el pollo y cubrilo con la marinada.", "Dejá reposar en heladera al menos 30 minutos.", "Acomodá en una fuente y horneá a temperatura alta, girando una vez, hasta que esté completamente cocido.", "Dejá reposar brevemente y serví."], emoji: "🍗", color: "peach", origin: "India, región del Punjab", originDetail: "Preparación del Punjab difundida internacionalmente; su nombre alude al horno de barro tandoor.", discovery: true },
  { id: -105, name: "Pollo al limón estilo chino-estadounidense", category: "Cena", time: 35, prepTime: 15, cookTime: 20, servings: 4, level: "Intermedio", ingredients: ["pollo", "limón", "salsa de soja", "azúcar", "fécula de maíz", "huevo"], amounts: ["600 g", "2 unidades", "2 cucharadas", "2 cucharadas", "2 cucharadas", "1 unidad"], description: "Una versión popular de restaurante chino-estadounidense, con salsa cítrica brillante.", steps: ["Cortá el pollo en bocados y pasalo por huevo y fécula.", "Cociná el pollo en sartén con poco aceite hasta que esté dorado y completamente hecho.", "En otra sartén calentá jugo de limón, salsa de soja, azúcar y un poco de agua.", "Agregá fécula disuelta en agua y revolvé hasta espesar.", "Mezclá el pollo con la salsa justo antes de servir."], emoji: "🍋", color: "yellow", origin: "Cocina chino-estadounidense", originDetail: "Adaptación de restaurantes chino-estadounidenses, distinta de las versiones regionales tradicionales de China.", discovery: true },
  { id: -106, name: "Gai pad krapow (pollo con albahaca)", category: "Almuerzo", time: 25, prepTime: 10, cookTime: 15, servings: 2, level: "Fácil", ingredients: ["pollo", "ajo", "ají", "albahaca", "salsa de soja", "arroz"], amounts: ["300 g", "2 dientes", "1 unidad", "1 taza", "1 cucharada", "160 g"], description: "Salteado tailandés intenso y aromático con albahaca, ajo y chile, servido con arroz.", steps: ["Picá el pollo en trozos pequeños y prepará ajo y ají.", "Salteá ajo y ají brevemente en una sartén caliente.", "Agregá el pollo y cociná, revolviendo, hasta que esté completamente hecho.", "Incorporá salsa de soja y albahaca al final para conservar su aroma.", "Serví con arroz cocido."], emoji: "🌶️", color: "green", origin: "Tailandia", originDetail: "El pad krapow es un salteado muy popular de la cocina callejera tailandesa.", discovery: true },
  { id: -107, name: "Tajín marroquí de pollo con aceitunas y limón", category: "Cena", time: 80, prepTime: 20, cookTime: 60, servings: 4, level: "Intermedio", ingredients: ["pollo", "cebolla", "aceitunas", "limón confitado", "jengibre", "comino"], amounts: ["800 g", "2 unidades", "100 g", "1 unidad", "1 cucharadita", "1 cucharadita"], description: "Guiso marroquí de pollo con aceitunas, cítricos y especias cálidas.", steps: ["Rehogá cebolla con jengibre y comino.", "Agregá el pollo y doralo suavemente.", "Incorporá un poco de agua y cociná tapado a fuego bajo.", "Sumá aceitunas y limón hacia el final.", "Cociná hasta que el pollo esté completamente hecho y la salsa concentrada."], emoji: "🫒", color: "peach", origin: "Marruecos, norte de África", originDetail: "El tajín toma su nombre del recipiente de cocción de barro con tapa cónica y tiene numerosas variantes regionales.", discovery: true },
  { id: -108, name: "Doro wat (estofado etíope de pollo)", category: "Cena", time: 100, prepTime: 20, cookTime: 80, servings: 4, level: "Avanzado", ingredients: ["pollo", "cebolla", "ajo", "jengibre", "berbere", "huevo"], amounts: ["800 g", "4 unidades", "3 dientes", "1 cucharada", "2 cucharadas", "4 unidades"], description: "Estofado etíope de cocción lenta, tradicionalmente condimentado con berbere y servido con injera.", steps: ["Cociná la cebolla picada lentamente hasta que pierda humedad y se ablande mucho.", "Agregá ajo, jengibre y la mezcla de especias berbere; cociná brevemente.", "Incorporá el pollo y un poco de agua; mantené un hervor suave.", "Cociná hasta que el pollo esté completamente hecho y la salsa espesa.", "Agregá huevos duros al final y serví tradicionalmente con injera, si está disponible."], emoji: "🍛", color: "yellow", origin: "Etiopía, África oriental", originDetail: "El doro wat es un guiso festivo etíope; su sazón característica es el berbere, aquí señalado como condimento tradicional faltante.", discovery: true }
,
  { id: -109, name: "Moussaka", category: "Cena", time: 90, prepTime: 27, cookTime: 63, servings: 4, level: "Intermedio", ingredients: ["berenjena","carne picada","tomate","cebolla","leche","harina"], amounts: ["3 unidades","500 g","400 g","1 unidad","500 ml","40 g"], description: "Capas de berenjena y carne especiada cubiertas con bechamel.", steps: ["Cortá las berenjenas en láminas y cocinalas al horno o a la plancha.","Rehogá cebolla y carne; agregá tomate y cociná hasta espesar.","Prepará una bechamel con manteca, harina y leche.","Armá capas de berenjena, salsa de carne y bechamel.","Horneá hasta dorar y dejá reposar antes de cortar."], emoji: "🍆", color: "peach", origin: "Grecia y Mediterráneo oriental", originDetail: "La versión griega moderna se popularizó con bechamel; existen variantes balcánicas y levantinas.", discovery: true },
  { id: -110, name: "Menemen", category: "Cena", time: 20, prepTime: 6, cookTime: 14, servings: 4, level: "Intermedio", ingredients: ["huevo","tomate","pimiento","cebolla","aceite"], amounts: ["4 unidades","2 unidades","1 unidad","1/2 unidad","1 cucharada"], description: "Huevos cocinados suavemente con tomate y pimiento.", steps: ["Rehogá cebolla y pimiento en aceite.","Agregá tomate picado y cociná hasta que pierda líquido.","Incorporá los huevos y revolvé suavemente.","Retirá cuando estén cremosos y serví con pan."], emoji: "🍳", color: "yellow", origin: "Turquía", originDetail: "Desayuno turco de huevos con tomate y pimiento, asociado a la región de Esmirna.", discovery: true },
  { id: -111, name: "Mujaddara", category: "Cena", time: 45, prepTime: 14, cookTime: 31, servings: 4, level: "Intermedio", ingredients: ["lentejas","arroz","cebolla","comino","aceite"], amounts: ["250 g","180 g","3 unidades","1 cucharadita","3 cucharadas"], description: "Lentejas y arroz coronados con cebolla bien dorada.", steps: ["Herví las lentejas hasta que estén casi tiernas.","Dora lentamente la cebolla en tiras hasta caramelizarla.","Agregá arroz y comino a las lentejas con agua suficiente.","Cociná tapado hasta que arroz y lentejas estén tiernos.","Serví con la cebolla dorada por encima."], emoji: "🥣", color: "green", origin: "Levante: Líbano, Siria, Palestina y Jordania", originDetail: "Preparación tradicional levantina de lentejas y arroz con cebolla dorada.", discovery: true },
  { id: -112, name: "Bibimbap", category: "Cena", time: 45, prepTime: 14, cookTime: 31, servings: 4, level: "Intermedio", ingredients: ["arroz","huevo","zanahoria","espinaca","carne","salsa de soja"], amounts: ["300 g","2 unidades","1 unidad","150 g","200 g","2 cucharadas"], description: "Arroz con vegetales preparados por separado, carne y huevo.", steps: ["Cociná el arroz y mantenelo caliente.","Cortá zanahoria y vegetales en tiras y saltealos por separado.","Cociná la carne con salsa de soja y ajo.","Freí los huevos dejando la yema a gusto.","Serví sobre el arroz; mezclá al momento de comer con gochujang si tenés."], emoji: "🍚", color: "yellow", origin: "Corea del Sur", originDetail: "Bol coreano de arroz mezclado, con variantes regionales como la de Jeonju.", discovery: true },
  { id: -113, name: "Pollo teriyaki", category: "Cena", time: 30, prepTime: 9, cookTime: 21, servings: 4, level: "Intermedio", ingredients: ["pollo","salsa de soja","azúcar","jengibre","ajo","arroz"], amounts: ["600 g","4 cucharadas","2 cucharadas","1 cucharadita","1 diente","250 g"], description: "Pollo glaseado con salsa brillante de soja, azúcar y aromáticos.", steps: ["Mezclá salsa de soja, azúcar, jengibre y ajo.","Dorá el pollo en una sartén.","Agregá la salsa y cociná girando las piezas.","Reducí hasta lograr un glaseado y comprobá que el pollo esté completamente cocido.","Serví con arroz."], emoji: "🍗", color: "peach", origin: "Japón", originDetail: "Teriyaki es una técnica japonesa de cocción y glaseado; el pollo es una versión popular.", discovery: true },
  { id: -114, name: "Phở bò", category: "Cena", time: 120, prepTime: 36, cookTime: 84, servings: 4, level: "Intermedio", ingredients: ["carne","fideos de arroz","cebolla","jengibre","anís estrellado","canela"], amounts: ["500 g","300 g","2 unidades","60 g","3 unidades","1 rama"], description: "Caldo aromático con carne y fideos de arroz.", steps: ["Tostá brevemente cebolla, jengibre y especias.","Cociná la carne y los aromáticos en abundante agua a fuego bajo.","Colá y ajustá el caldo.","Cociná los fideos según el envase.","Serví con carne en láminas y caldo muy caliente."], emoji: "🍜", color: "green", origin: "Vietnam, especialmente norte del país", originDetail: "Sopa de caldo especiado y fideos de arroz, con estilos regionales del norte y sur.", discovery: true },
  { id: -115, name: "Nasi goreng", category: "Cena", time: 25, prepTime: 8, cookTime: 17, servings: 4, level: "Intermedio", ingredients: ["arroz","huevo","ajo","cebolla","salsa de soja","pollo"], amounts: ["400 g cocido","2 unidades","2 dientes","1 unidad","2 cucharadas","150 g"], description: "Arroz salteado indonesio, ideal para aprovechar arroz ya cocido.", steps: ["Usá arroz cocido y frío para que quede suelto.","Salteá cebolla y ajo; agregá pollo y cociná por completo.","Incorporá arroz y salsa; salteá a fuego alto.","Cociná los huevos en la misma sartén.","Mezclá y serví; la kecap manis es el condimento dulce tradicional."], emoji: "🍳", color: "yellow", origin: "Indonesia", originDetail: "Arroz salteado cotidiano indonesio, con muchas versiones locales.", discovery: true },
  { id: -116, name: "Adobo filipino de pollo", category: "Cena", time: 60, prepTime: 18, cookTime: 42, servings: 4, level: "Intermedio", ingredients: ["pollo","vinagre","salsa de soja","ajo","laurel","pimienta"], amounts: ["800 g","100 ml","80 ml","5 dientes","2 hojas","1 cucharadita"], description: "Pollo cocido lentamente en vinagre, soja, ajo y especias.", steps: ["Mezclá pollo, vinagre, soja, ajo, laurel y pimienta.","Mariná en heladera si tenés tiempo.","Cociná suavemente hasta que el pollo esté tierno y hecho.","Reducí la salsa y dorá ligeramente el pollo si lo preferís.","Serví con arroz."], emoji: "🍗", color: "peach", origin: "Filipinas", originDetail: "Técnica doméstica filipina con variantes familiares de vinagre, soja y especias.", discovery: true },
  { id: -117, name: "Chana masala", category: "Cena", time: 35, prepTime: 11, cookTime: 24, servings: 4, level: "Intermedio", ingredients: ["garbanzos","tomate","cebolla","ajo","jengibre","garam masala"], amounts: ["400 g cocidos","300 g","1 unidad","2 dientes","1 cucharadita","2 cucharaditas"], description: "Garbanzos en salsa especiada de tomate, cebolla y aromáticos.", steps: ["Rehogá cebolla, ajo y jengibre.","Agregá tomate y cociná hasta formar una salsa espesa.","Incorporá garam masala y otras especias disponibles.","Sumá garbanzos cocidos y un poco de agua; cociná 15 minutos.","Ajustá sal y serví con arroz o pan."], emoji: "🥘", color: "yellow", origin: "India, norte del subcontinente", originDetail: "Garbanzos especiados muy extendidos en el norte de India y la diáspora surasiática.", discovery: true },
  { id: -118, name: "Dal de lentejas rojas", category: "Cena", time: 35, prepTime: 11, cookTime: 24, servings: 4, level: "Intermedio", ingredients: ["lentejas rojas","cebolla","tomate","ajo","jengibre","cúrcuma"], amounts: ["250 g","1 unidad","2 unidades","2 dientes","1 cucharadita","1 cucharadita"], description: "Guiso suave de lentejas rojas con especias.", steps: ["Enjuagá las lentejas rojas.","Cocinalas con agua y cúrcuma hasta que se desarmen.","Rehogá cebolla, ajo, jengibre y tomate aparte.","Mezclá el sofrito con las lentejas y ajustá la consistencia.","Serví con arroz y limón."], emoji: "🥣", color: "green", origin: "Sur de Asia: India, Bangladesh y Nepal", originDetail: "Dal es una familia de preparaciones de legumbres presente en muchas cocinas surasiáticas.", discovery: true },
  { id: -119, name: "Enchiladas rojas", category: "Cena", time: 45, prepTime: 14, cookTime: 31, servings: 4, level: "Intermedio", ingredients: ["tortillas de maíz","pollo","tomate","cebolla","ajo","ají seco"], amounts: ["8 unidades","400 g","3 unidades","1 unidad","2 dientes","2 unidades"], description: "Tortillas rellenas y bañadas en salsa roja de chiles.", steps: ["Cociná el pollo y desmenuzalo.","Hidratá los chiles y licualos con tomate, ajo y agua.","Cociná la salsa hasta que pierda el sabor crudo.","Rellená las tortillas con pollo y enrollá.","Cubrí con salsa y calentá antes de servir."], emoji: "🌮", color: "peach", origin: "México", originDetail: "Familia de preparaciones mexicanas con tortillas y salsas de chile.", discovery: true },
  { id: -120, name: "Lomo saltado", category: "Cena", time: 30, prepTime: 9, cookTime: 21, servings: 4, level: "Intermedio", ingredients: ["carne","cebolla","tomate","papas","salsa de soja","arroz"], amounts: ["500 g","2 unidades","2 unidades","500 g","2 cucharadas","250 g"], description: "Salteado peruano de carne, cebolla y tomate con papas y arroz.", steps: ["Cortá carne, cebolla y tomate en piezas grandes; prepará papas fritas.","Sellá la carne por tandas en sartén muy caliente.","Agregá cebolla y tomate y salteá brevemente.","Incorporá salsa de soja y un toque de vinagre.","Mezclá con papas y serví con arroz."], emoji: "🥩", color: "yellow", origin: "Perú, tradición criolla y chino-peruana", originDetail: "Encuentro de técnicas de salteado chifa con ingredientes peruanos.", discovery: true },
  { id: -121, name: "Moqueca de pescado", category: "Cena", time: 45, prepTime: 14, cookTime: 31, servings: 4, level: "Intermedio", ingredients: ["pescado","tomate","cebolla","pimiento","leche de coco","limón"], amounts: ["700 g","3 unidades","2 unidades","1 unidad","400 ml","1 unidad"], description: "Guiso brasileño de pescado con vegetales y leche de coco.", steps: ["Condimentá el pescado con sal y limón.","Colocá capas de cebolla, tomate y pimiento en una olla.","Distribuí el pescado y agregá leche de coco.","Cociná tapado a fuego bajo hasta que el pescado esté cocido.","Terminá con cilantro y serví con arroz."], emoji: "🐟", color: "green", origin: "Brasil: Bahía y Espírito Santo", originDetail: "La moqueca baiana suele llevar leche de coco y dendê; la capixaba tiene otro perfil.", discovery: true },
  { id: -122, name: "Jerk chicken", category: "Cena", time: 70, prepTime: 21, cookTime: 49, servings: 4, level: "Intermedio", ingredients: ["pollo","cebolla","ajo","jengibre","ají picante","tomillo","limón"], amounts: ["800 g","1 unidad","3 dientes","1 cucharada","1 unidad","1 cucharadita","1 unidad"], description: "Pollo jamaicano marinado con especias, hierbas y picante.", steps: ["Procesá cebolla, ajo, jengibre, ají, tomillo y limón.","Cubrí el pollo y dejá reposar en heladera.","Cociná al horno o parrilla, girando para dorar parejo.","Comprobá que el interior esté completamente cocido.","Serví con arroz y porotos."], emoji: "🔥", color: "peach", origin: "Jamaica, Caribe", originDetail: "Tradición afrojamaiquina de marinado especiado y cocción a la parrilla o ahumada.", discovery: true },
  { id: -123, name: "Ropa vieja cubana", category: "Cena", time: 150, prepTime: 45, cookTime: 105, servings: 4, level: "Intermedio", ingredients: ["carne","tomate","cebolla","pimiento","ajo","comino"], amounts: ["800 g","400 g","2 unidades","1 unidad","3 dientes","1 cucharadita"], description: "Carne vacuna desmechada en salsa de tomate y pimientos.", steps: ["Herví la carne hasta que se pueda desmechar; reservá el caldo.","Deshilachá la carne en hebras.","Rehogá cebolla, pimiento y ajo; agregá tomate y comino.","Sumá carne y caldo y cociná para integrar sabores.","Serví con arroz y porotos negros."], emoji: "🍲", color: "yellow", origin: "Cuba, Caribe", originDetail: "Plato criollo cuyo nombre alude al aspecto de la carne deshilachada.", discovery: true },
  { id: -124, name: "Jollof rice", category: "Cena", time: 55, prepTime: 17, cookTime: 38, servings: 4, level: "Intermedio", ingredients: ["arroz","tomate","cebolla","pimiento","ajo","caldo"], amounts: ["300 g","400 g","2 unidades","1 unidad","2 dientes","600 ml"], description: "Arroz cocido en salsa roja especiada.", steps: ["Procesá tomate, pimiento, cebolla y ajo.","Cociná la mezcla en aceite hasta concentrarla.","Agregá especias y arroz, mezclando para cubrir los granos.","Incorporá caldo caliente, tapá y cociná a fuego bajo.","Dejá reposar y soltá los granos con tenedor."], emoji: "🍚", color: "peach", origin: "África occidental: Ghana, Nigeria y países vecinos", originDetail: "Arroz en salsa roja especiada, con versiones nacionales muy queridas.", discovery: true },
  { id: -125, name: "Bobotie", category: "Cena", time: 70, prepTime: 21, cookTime: 49, servings: 4, level: "Intermedio", ingredients: ["carne picada","cebolla","pan","leche","huevo","curry"], amounts: ["500 g","1 unidad","2 rebanadas","200 ml","2 unidades","2 cucharaditas"], description: "Pastel de carne especiada con cobertura de huevo y leche.", steps: ["Remojá el pan en parte de la leche.","Rehogá cebolla y dorá la carne; agregá curry y pan escurrido.","Pasá la mezcla a una fuente.","Batí huevos con el resto de la leche y volcá por encima.","Horneá hasta que la cobertura esté firme y dorada."], emoji: "🥧", color: "yellow", origin: "Sudáfrica, cocina del Cabo", originDetail: "Pastel sudafricano con influencias malayas del Cabo y especias aromáticas.", discovery: true },
  { id: -126, name: "Ratatouille", category: "Cena", time: 55, prepTime: 17, cookTime: 38, servings: 4, level: "Intermedio", ingredients: ["berenjena","zucchini","tomate","pimiento","cebolla","ajo"], amounts: ["1 unidad","2 unidades","3 unidades","1 unidad","1 unidad","2 dientes"], description: "Guiso provenzal de vegetales cocidos lentamente.", steps: ["Cortá los vegetales en cubos o rodajas.","Rehogá cebolla y pimiento; agregá ajo.","Sumá berenjena y zucchini y cociná unos minutos.","Incorporá tomate y hierbas provenzales.","Cociná a fuego bajo hasta que estén tiernos."], emoji: "🍅", color: "green", origin: "Provenza, Francia", originDetail: "Preparación campesina provenzal de vegetales de verano y aceite de oliva.", discovery: true },
  { id: -127, name: "Caponata siciliana", category: "Cena", time: 45, prepTime: 14, cookTime: 31, servings: 4, level: "Intermedio", ingredients: ["berenjena","tomate","cebolla","apio","aceitunas","vinagre"], amounts: ["2 unidades","300 g","1 unidad","2 ramas","80 g","2 cucharadas"], description: "Berenjena agridulce con tomate, apio y aceitunas.", steps: ["Cortá y dorá la berenjena en aceite.","Rehogá cebolla y apio; agregá tomate.","Incorporá aceitunas y alcaparras si tenés.","Volvé a sumar la berenjena y añadí vinagre y una pizca de azúcar.","Cociná unos minutos y dejá enfriar."], emoji: "🍆", color: "peach", origin: "Sicilia, Italia", originDetail: "Preparación siciliana agridulce de berenjena, tomate, apio y aceitunas.", discovery: true },
  { id: -128, name: "Pierogi de papa y queso", category: "Cena", time: 75, prepTime: 23, cookTime: 52, servings: 4, level: "Intermedio", ingredients: ["harina","papa","queso","huevo","cebolla","manteca"], amounts: ["300 g","400 g","150 g","1 unidad","1 unidad","30 g"], description: "Pastas rellenas de papa y queso, hervidas y doradas.", steps: ["Herví las papas y hacé un puré; mezclá con queso.","Prepará masa con harina, huevo, agua y sal; dejá descansar.","Estirá, cortá discos, rellená y cerrá bien.","Herví hasta que floten y cociná un poco más.","Serví con cebolla dorada y manteca."], emoji: "🥟", color: "yellow", origin: "Polonia y Europa central/oriental", originDetail: "Pasta rellena polaca de tradición cotidiana y festiva.", discovery: true },
  { id: -129, name: "Käsespätzle", category: "Cena", time: 35, prepTime: 11, cookTime: 24, servings: 4, level: "Intermedio", ingredients: ["harina","huevo","leche","queso","cebolla","manteca"], amounts: ["300 g","3 unidades","120 ml","180 g","2 unidades","30 g"], description: "Pasta alemana corta con queso fundido y cebolla dorada.", steps: ["Mezclá harina, huevos, leche y sal hasta obtener masa espesa.","Pasá la masa por un colador de spätzle sobre agua hirviendo.","Retirá cuando floten y escurrí.","Intercalá la pasta caliente con queso rallado.","Terminá con cebolla dorada en manteca."], emoji: "🧀", color: "yellow", origin: "Sur de Alemania y regiones alpinas", originDetail: "Pasta tradicional del sur germánico mezclada con queso fundido y cebolla.", discovery: true },
  { id: -130, name: "Bacalhau à Brás", category: "Cena", time: 35, prepTime: 11, cookTime: 24, servings: 4, level: "Intermedio", ingredients: ["bacalao","papa","huevo","cebolla","aceitunas","aceite"], amounts: ["400 g","500 g","4 unidades","1 unidad","50 g","3 cucharadas"], description: "Bacalao desmenuzado con papas finas, cebolla y huevo.", steps: ["Desalá el bacalao si es salado; cocinalo y desmenuzalo.","Cortá las papas finas y cocinalas hasta dorar.","Rehogá cebolla y agregá el bacalao.","Sumá las papas y huevos batidos; revolvé hasta cremosos.","Terminá con aceitunas y perejil."], emoji: "🐟", color: "green", origin: "Lisboa, Portugal", originDetail: "Receta lisboeta dentro de la amplia tradición portuguesa de platos de bacalao.", discovery: true },
  { id: -131, name: "Khachapuri adjaruli", category: "Cena", time: 60, prepTime: 18, cookTime: 42, servings: 4, level: "Intermedio", ingredients: ["harina","levadura","queso","huevo","leche","manteca"], amounts: ["300 g","7 g","250 g","2 unidades","150 ml","30 g"], description: "Pan en forma de barca relleno de queso, huevo y manteca.", steps: ["Prepará una masa con harina, levadura y leche tibia; dejá levar.","Mezclá los quesos para el relleno.","Formá barcas alargadas y rellená el centro.","Horneá hasta dorar y fundir el queso.","Agregá huevo y manteca al centro y horneá brevemente."], emoji: "🧀", color: "peach", origin: "Adjaria, Georgia, región del Cáucaso", originDetail: "Pan georgiano en forma de barca, asociado a la costa del mar Negro.", discovery: true },
  { id: -132, name: "Dolma de hojas de parra", category: "Cena", time: 70, prepTime: 21, cookTime: 49, servings: 4, level: "Intermedio", ingredients: ["hojas de parra","arroz","cebolla","tomate","limón","aceite"], amounts: ["25 unidades","180 g","1 unidad","2 unidades","1 unidad","3 cucharadas"], description: "Hojas de parra rellenas de arroz y hierbas.", steps: ["Lavá las hojas y blanquealas si son frescas.","Rehogá cebolla y mezclá con arroz, tomate, hierbas y limón.","Colocá pequeñas porciones y enrollá.","Acomodá en una olla, cubrí parcialmente con agua y un plato.","Cociná tapado a fuego bajo hasta que el arroz esté tierno."], emoji: "🍃", color: "green", origin: "Anatolia, Cáucaso y Mediterráneo oriental", originDetail: "Familia de vegetales rellenos compartida por cocinas turcas, armenias, griegas y levantinas.", discovery: true },
  { id: -133, name: "Cuscús marroquí de siete verduras", category: "Cena", time: 65, prepTime: 20, cookTime: 45, servings: 4, level: "Intermedio", ingredients: ["cuscús","zanahoria","zucchini","garbanzos","tomate","cebolla"], amounts: ["300 g","2 unidades","1 unidad","200 g cocidos","2 unidades","1 unidad"], description: "Sémola acompañada de verduras y garbanzos en caldo especiado.", steps: ["Rehogá cebolla y tomate con comino, jengibre y cúrcuma.","Agregá zanahoria y caldo; cociná unos minutos.","Incorporá zucchini y garbanzos hasta que estén tiernos.","Hidratá el cuscús y soltalo con tenedor.","Serví con verduras y parte del caldo."], emoji: "🥕", color: "yellow", origin: "Marruecos, norte de África", originDetail: "El cuscús es central en la cultura amazigh del Magreb y tiene variantes regionales.", discovery: true },
  { id: -134, name: "Harira", category: "Cena", time: 65, prepTime: 20, cookTime: 45, servings: 4, level: "Intermedio", ingredients: ["lentejas","garbanzos","tomate","cebolla","apio","harina"], amounts: ["150 g","200 g cocidos","400 g","1 unidad","2 ramas","2 cucharadas"], description: "Sopa marroquí de tomate, legumbres, hierbas y especias.", steps: ["Rehogá cebolla y apio picados.","Agregá tomate, lentejas, especias y caldo.","Cociná hasta que las lentejas estén casi tiernas.","Sumá garbanzos y harina disuelta en agua para dar cuerpo.","Terminá con cilantro o limón."], emoji: "🥣", color: "peach", origin: "Marruecos, norte de África", originDetail: "Sopa muy conocida durante Ramadán, aunque se consume todo el año.", discovery: true },
  { id: -135, name: "Ful medames", category: "Cena", time: 25, prepTime: 8, cookTime: 17, servings: 4, level: "Intermedio", ingredients: ["habas","ajo","limón","comino","aceite","tomate"], amounts: ["400 g cocidas","2 dientes","1 unidad","1 cucharadita","2 cucharadas","1 unidad"], description: "Habas cocidas y aliñadas con limón, ajo, comino y aceite.", steps: ["Calentá las habas cocidas con un poco de líquido.","Pisá una parte para lograr textura cremosa.","Agregá ajo, comino, limón y aceite.","Serví con tomate picado, sal y pan."], emoji: "🫘", color: "green", origin: "Egipto y valle del Nilo", originDetail: "Desayuno tradicional egipcio de habas, con raíces antiguas y variantes regionales.", discovery: true },
  { id: -136, name: "Gomen de hojas verdes", category: "Cena", time: 30, prepTime: 9, cookTime: 21, servings: 4, level: "Intermedio", ingredients: ["acelga","cebolla","ajo","jengibre","aceite","limón"], amounts: ["500 g","1 unidad","2 dientes","1 cucharadita","2 cucharadas","1/2 unidad"], description: "Hojas verdes salteadas lentamente con aromáticos.", steps: ["Lavá y cortá las hojas verdes.","Rehogá cebolla, ajo y jengibre.","Agregá las hojas en tandas y cociná hasta ablandar.","Mantené cocción suave para concentrar sabores.","Terminá con limón."], emoji: "🥬", color: "green", origin: "Etiopía, África oriental", originDetail: "Preparación etíope de hojas verdes, habitual como parte de comidas compartidas.", discovery: true },
  { id: -137, name: "Egusi soup", category: "Cena", time: 55, prepTime: 17, cookTime: 38, servings: 4, level: "Intermedio", ingredients: ["semillas de melón molidas","espinaca","tomate","cebolla","caldo","carne"], amounts: ["180 g","250 g","2 unidades","1 unidad","500 ml","300 g"], description: "Sopa espesa de semillas de egusi con hojas verdes y carne.", steps: ["Rehogá cebolla y tomate.","Agregá carne previamente cocida y parte del caldo.","Mezclá egusi molido con agua y sumalo.","Cociná a fuego bajo hasta espesar y cocinar las semillas.","Incorporá hojas verdes al final."], emoji: "🥬", color: "yellow", origin: "Nigeria y África occidental", originDetail: "Sopa espesa de semillas de egusi, hojas verdes y carne.", discovery: true },
  { id: -138, name: "Poutine", category: "Cena", time: 40, prepTime: 12, cookTime: 28, servings: 4, level: "Intermedio", ingredients: ["papas","queso en granos","caldo","harina","manteca"], amounts: ["500 g","180 g","400 ml","2 cucharadas","2 cucharadas"], description: "Papas fritas con queso en granos y salsa gravy caliente.", steps: ["Cortá y freí las papas hasta dorar.","Prepará gravy espesando manteca y harina y agregando caldo.","Colocá las papas recién hechas en una fuente.","Distribuí el queso en granos.","Volcá la salsa muy caliente y serví."], emoji: "🍟", color: "yellow", origin: "Quebec, Canadá", originDetail: "Clásico de comida popular quebequense nacido a mediados del siglo XX.", discovery: true },
  { id: -139, name: "Jambalaya", category: "Cena", time: 55, prepTime: 17, cookTime: 38, servings: 4, level: "Intermedio", ingredients: ["arroz","pollo","salchicha","tomate","apio","pimiento"], amounts: ["300 g","300 g","200 g","300 g","2 ramas","1 unidad"], description: "Arroz especiado con pollo, embutido y vegetales.", steps: ["Dora pollo y salchicha en una olla.","Agregá cebolla, apio y pimiento.","Incorporá tomate y condimentos cajún o pimentón.","Sumá arroz y caldo, tapá y cociná a fuego bajo.","Dejá reposar y soltá los granos."], emoji: "🍲", color: "peach", origin: "Luisiana, Estados Unidos", originDetail: "Arroz de una olla que refleja influencias criollas y cajún.", discovery: true },
  { id: -140, name: "Tom kha gai", category: "Cena", time: 35, prepTime: 11, cookTime: 24, servings: 4, level: "Intermedio", ingredients: ["pollo","leche de coco","champiñones","limón","jengibre","caldo"], amounts: ["350 g","400 ml","200 g","1 unidad","30 g","500 ml"], description: "Sopa tailandesa cremosa, ácida y aromática con pollo y coco.", steps: ["Calentá caldo con galangal o jengibre y hierbas.","Agregá pollo en láminas y cociná suavemente.","Incorporá champiñones y leche de coco.","Condimentá con limón y salsa de pescado si tenés.","Serví caliente y equilibrá acidez y cremosidad."], emoji: "🥥", color: "green", origin: "Tailandia", originDetail: "Sopa de coco y galangal; el galangal es el aromático tradicional, distinto del jengibre.", discovery: true },
  { id: -141, name: "Sopa miso con tofu", category: "Cena", time: 15, prepTime: 5, cookTime: 10, servings: 4, level: "Intermedio", ingredients: ["miso","tofu","alga wakame","cebolla de verdeo","agua"], amounts: ["2 cucharadas","150 g","5 g","1 unidad","500 ml"], description: "Caldo ligero con pasta fermentada de soja, tofu y algas.", steps: ["Hidratá el wakame en agua.","Calentá agua sin dejar que hierva fuerte.","Disolvé el miso en un cucharón de caldo y devolvelo a la olla.","Agregá tofu y wakame; calentá suavemente sin hervir.","Terminá con cebolla de verdeo."], emoji: "🍲", color: "green", origin: "Japón", originDetail: "Sopa habitual en comidas japonesas; caldos e ingredientes varían por región.", discovery: true },
  { id: -142, name: "Shakshuka", category: "Cena", time: 30, prepTime: 9, cookTime: 21, servings: 4, level: "Intermedio", ingredients: ["huevo","tomate","pimiento","cebolla","ajo","comino"], amounts: ["4 unidades","400 g","1 unidad","1 unidad","2 dientes","1 cucharadita"], description: "Huevos cocidos en salsa especiada de tomate y pimiento.", steps: ["Rehogá cebolla y pimiento.","Agregá ajo, comino y tomate; cociná hasta espesar.","Hacé huecos en la salsa y colocá los huevos.","Tapá y cociná hasta que las claras estén firmes.","Serví con pan."], emoji: "🍳", color: "peach", origin: "Magreb y Mediterráneo oriental", originDetail: "Preparación de huevos en salsa de tomate, asociada a cocinas norteafricanas y levantinas.", discovery: true },
  { id: -143, name: "Ceviche peruano", category: "Cena", time: 25, prepTime: 8, cookTime: 17, servings: 4, level: "Intermedio", ingredients: ["pescado blanco","limón","cebolla morada","ají","cilantro","batata"], amounts: ["600 g","12 unidades","1 unidad","1 unidad","1 manojo","2 unidades"], description: "Pescado fresco marinado brevemente en cítricos con cebolla y ají.", steps: ["Mantené el pescado refrigerado y usá producto apto para consumo en crudo y previamente congelado según normas sanitarias.","Cortá pescado en cubos y cebolla en pluma.","Mezclá justo antes de servir con limón, sal y ají.","Agregá cilantro y mezclá brevemente.","Serví con batata; el cítrico no elimina todos los riesgos microbiológicos."], emoji: "🐟", color: "green", origin: "Perú, costa del Pacífico", originDetail: "Preparación emblemática que requiere pescado seguro para consumo crudo.", discovery: true },
  { id: -144, name: "Sancocho caribeño", category: "Cena", time: 100, prepTime: 30, cookTime: 70, servings: 4, level: "Intermedio", ingredients: ["pollo","mandioca","batata","choclo","zapallo","cebolla"], amounts: ["500 g","300 g","300 g","2 unidades","300 g","1 unidad"], description: "Cocido abundante de pollo, raíces y vegetales.", steps: ["Colocá el pollo en una olla con agua, cebolla y sal.","Agregá primero mandioca y choclo.","Incorporá batata y zapallo en trozos.","Cociná hasta que el pollo esté completamente hecho y las raíces tiernas.","Ajustá el caldo y serví caliente."], emoji: "🍲", color: "yellow", origin: "Caribe hispano: República Dominicana, Colombia y Puerto Rico", originDetail: "Cocido de carnes, raíces y vegetales con numerosas versiones nacionales y familiares.", discovery: true }
];


const recipePhotos: Record<number, string> = {
  1: "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=85", // Tortilla de papas
  2: "https://www.bodyip-nutrition.de/cdn/shop/articles/Bratkartoffeln_in_der_Pfanne_mit_Ei_8ef630f9-f722-4385-9cef-f46ec899f0e1.jpg?v=1745268396&width=900", // Papas con huevo
  3: "https://tastygusto.com/assets/images/1740042974344-doip2i19.webp", // Revuelto de papa y salchicha
  4: "https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=900&q=85", // Huevos revueltos
  5: "https://images.unsplash.com/photo-1518013431117-eb1465fa5752?auto=format&fit=crop&w=900&q=85", // Salchichas doradas con papas
  6: "https://www.migasconamor.com/images/dishes/750/GUCNNKSV.jpg", // Tortilla de huevo
  7: "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=900&q=85", // Puré de papas
  8: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85", // Ensalada tibia de papas y huevo
  9: "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=900&q=85", // Fideos con salsa casera
  10: "https://images.unsplash.com/photo-1576402187878-974f70c890a5?auto=format&fit=crop&w=900&q=85", // Tarta de verduras
  11: "https://itsonly.recipes/images/recipeimages/hearty-lentil-stew.webp", // Guiso de lentejas
  12: "https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=900&q=85", // Pollo al horno con papas
  13: "https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=900&q=85", // Ñoquis de papa caseros
  14: "https://images.unsplash.com/photo-1604467715878-83e57e8bc129?auto=format&fit=crop&w=900&q=85", // Empanadas salteñas de carne
  15: "https://www.sandravalvassori.com/wp-content/uploads/2024/02/Risotto-Mushroom-2-352-1152x1536.jpg", // Risotto cremoso de hongos
  16: "https://falstaff.b-cdn.net/storage/2025/06/Gross-shutterstock_1712006878.jpeg?aspect_ratio=4%3A3&crop_gravity=middle&width=900", // Pastel de papas
  17: "https://static.wixstatic.com/media/95b729_6a252bf790284c69b37a92215a07f940~mv2.jpg", // Tallarines caseros
  18: "https://www.cronica.com.ar/files/image/681/681653/69502d0755de2_992_558%21.jpg?d=1778427736&s=76e26f271713204b820a20ef80344df8", // Locro criollo
  19: "https://www.infobae.com/resizer/v2/EU5YKJMHXZBYXMABIVM5IL5THI.jpg?auth=64fa42ce2fc90df861b29bc9b00cdf1b940b3ca00688084bfa98525d450cf3b4&height=900&quality=85&smart=true&width=1200", // Milanesas napolitanas
  20: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=85", // Budín de banana
  21: "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=900&q=85", // Arroz con leche
  22: "https://www.terre-de-bougies.com/cdn/shop/files/pomme-au-four.jpg?v=1785761106&width=900", // Manzanas al horno
};




const discoveryRecipePhotos: Record<number, string> = {
  [-101]: "https://static.wixstatic.com/media/cd5b3a_dd065594c72f453a95bf4c0febf19d8c~mv2.png/v1/fill/w_980%2Ch_653%2Cal_c%2Cq_90%2Cusm_0.66_1.00_0.01%2Cenc_avif%2Cquality_auto/cd5b3a_dd065594c72f453a95bf4c0febf19d8c~mv2.png",
  [-102]: "https://itsonly.recipes/images/recipeimages/traditional-chicken-paprikash.webp",
  [-103]: "https://upload.wikimedia.org/wikipedia/commons/c/cb/Poulet_Yassa.JPG",
  [-104]: "https://cdn.shopify.com/s/files/1/1785/5627/t/60/assets/serving_presentation_chicken_tandoori_recipe-1687298773715_1000x.jpg?v=1687298774",
  [-105]: "https://www.recipetineats.com/tachyon/2025/08/Crispy-Chinese-Lemon-Chicken_5.jpg",
  [-106]: "https://i.etsystatic.com/68120378/r/il/ef0f09/8608181351/il_1588xN.8608181351_ql5w.jpg",
  [-107]: "https://snapcalorie-webflow-website.s3.us-east-2.amazonaws.com/media/recipe_pics_v2/medium/chicken_tagine_with_lemon.jpg",
  [-108]: "https://s3-eu-west-1.amazonaws.com/images-ca-1-0-1-eu/recipe_photos/original/238585/doro_wat_recette_ethiopienne.jpeg",
  [-109]: "https://cdn.cookout.gr/sites/default/files/styles/article/public/2025-06/mousakas.jpg?itok=AcnEfPLr",
  [-110]: "https://img-s2.onedio.com/id-67ee672e1c3c8e231439b1d1/rev-0/w-1200/h-799/f-jpg/s-53ae6ea933b1986dc559a96b0cc880de86ea2dcd.jpg",
  [-111]: "https://chefalarab.com/_next/image?q=75&url=%2Fuploads%2Fmujaddara-lentils-rice.webp&w=1080",
  [-112]: "https://itsonly.recipes/images/recipeimages/bibimbap.webp",
  [-113]: "https://stat.ameba.jp/user_images/20230922/12/satomiwa-cuisine/57/b7/j/o3000198715341256159.jpg",
  [-114]: "https://cook-room.com/_next/image?q=75&url=https%3A%2F%2Fcook-room.com%2Fuploads%2Frecipe%2Fbig%2F1770929135476_recipe-1770929135199.jpeg&w=3840",
  [-115]: "https://www.westonaprice.org/wp-content/uploads/fried-rice2.jpg",
  [-116]: "https://itsonly.recipes/images/recipeimages/traditional-filipino-chicken-adobo.webp",
  [-117]: "https://cdn.shopify.com/s/files/1/0767/0828/2686/files/image-chana-masala_480x480.jpg?v=1776677319",
  [-118]: "https://cupofyum.com/uploads/images/000/155/177/155177-north-indian-arhar-dal-tadka-toor-dal-8cd636c51eaebacd7d7099a55fa6be2d.jpg",
  [-119]: "https://img0.didiglobal.com/static/soda_public/img_f86bd18cab40b20d5b5e9b24d1b5a083.jpg",
  [-120]: "https://topinkatravel.com/wp-content/uploads/2025/06/lomo-saltado-peruano-718x1024.webp",
  [-121]: "https://cdn.apartmenttherapy.info/image/upload/f_auto%2Cq_auto%3Aeco%2Cc_fill%2Cg_center%2Cw_730%2Ch_913/k%2FPhoto%2FRecipes%2F2023-09-moqueca-brazilian-fish-stew%2Fmoqueca-brazilian-fish-stew-067",
  [-122]: "https://savouryflavor.com/assets/images/1757712850089-vi3b77if.webp",
  [-123]: "https://www.lemonblossoms.com/wp-content/uploads/2020/09/Cuban-Ropa-Vieja-S2.jpg",
  [-124]: "https://food.fnr.sndimg.com/content/dam/images/food/fullset/2022/08/01/jollof-rice-on-blue-and-white-plate.jpg.rend.hgtvcom.1280.960.suffix/1659375750019.jpeg",
  [-125]: "https://www.tasteatlas.com/images/recipes/afe6a4fe5a4d484aa564e38910e03e8a.jpg?mw=910",
  [-126]: "https://assets.unileversolutions.com/recipes-v3/246807-default.jpg",
  [-127]: "https://tuduu-prd-assets-fde-ghdcd5e6baagctam.z01.azurefd.net/recipesimages/recipe-4475.jpg?v=8DE5DDBCA8D8A17",
  [-128]: "https://pierogipierogi.id/wp-content/uploads/2021/11/Pierogi3644.jpeg",
  [-129]: "https://www.daskochrezept.de/sites/daskochrezept.de/files/styles/1_1/public/2021-06/allgaeuer_kaesespaetzle_1.jpg?h=a1e1a043&itok=CxL_01Or",
  [-130]: "https://static.wixstatic.com/media/bec19b_95ec3681926e4773956e7a415c1cd969~mv2.webp/v1/fill/w_3654%2Ch_2436%2Cal_c/bec19b_95ec3681926e4773956e7a415c1cd969~mv2.webp",
  [-131]: "https://snapcalorie-webflow-website.s3.us-east-2.amazonaws.com/media/food_pics_v2/medium/megrelian_khachapuri.jpg",
  [-132]: "https://visitkaratay.com/uploads/pages/yaprak-sarmasi-2025-04-26-024859.webp",
  [-133]: "https://www.hola.com/horizon/original_aspect_ratio/54bb4b1f13d9-cuscus-adobe-a.jpg?im=Resize%3D%28360%29%2Ctype%3Ddownsize",
  [-134]: "https://marokosklep.com/gfx/1759933769.7044.webp",
  [-135]: "https://www.youregypttours.com/images/ful-medames.jpg",
  [-136]: "https://afrotools.com/assets/img/kitchen/gomen-et.webp",
  [-137]: "https://nutriscan.app/calories-nutrition/images/egusi-soup-fe0df.webp",
  [-138]: "https://i.marqueur.com/habsetlnh/i/photo/641379.webp",
  [-139]: "https://mrcuisto.com/assets/images/1750936570521-3ck1z8ts.jpg",
  [-140]: "https://kgwkoken.nl/content/images/2026/03/Tom-Kha-Gai-with-fresh-ingredients.png",
  [-141]: "https://asset.oceans-nadia.com/upload/save_image/ee/eea63c2a185b547a03876fb645df7f94.jpg?h=500&impolicy=cropwm&w=500",
  [-142]: "https://www.egginfo.co.uk/sites/default/files/styles/amp_1200x1200_1_1/public/2019/03/shakshukaCustom%20Name_0.jpg?itok=HD0xzfG3",
  [-143]: "https://www.umami.recipes/api/image/recipes/bGpki61uAkMcimcvr1u6/images/x7Wf3jlSQzk6f0ZKicRs2P?q=75&w=2048",
  [-144]: "https://s3.us-east-2.amazonaws.com/pfimg1/013/b2/6f/b26f341ec7833d0ea0faeaae0f75f785_1280m.jpg",
};

function recipePhotoFor(recipe: Recipe): string {
  // Toda receta debe tener una foto específica. Si no hay una asignada,
  // se solicita una coincidencia verificada; nunca se usa una imagen genérica.
  return recipe.photo ?? discoveryRecipePhotos[recipe.id] ?? recipePhotos[recipe.id]
    ?? `/api/recipe-image?name=${encodeURIComponent(recipe.name)}`;
}

function mealSlotsFor(recipe: Recipe): string[] {
  if (recipe.mealSlots?.length) return recipe.mealSlots;
  const category = normalize(recipe.category || "");
  const name = normalize(recipe.name || "");
  if (/desayuno|breakfast/.test(category) || /pancake|waffle|porridge|granola|muesli|omelette|omelet|tostada|panqueque|cereal|french toast/.test(name)) return ["Desayuno"];
  if (/postre|dessert/.test(category) || /cake|cookie|biscuit|dessert|pudding|tart|brownie|budin|galleta|bizcocho|pastel|donut|doughnut|ice cream|flan|cheesecake|merengue/.test(name)) return ["Postres"];
  if (/merienda/.test(category) || /pastry|muffin|scone|jam|marmalade/.test(name)) return ["Merienda", "Postres"];
  return ["Almuerzo", "Cena"];
}

const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const suggestions = ["papa", "huevo", "arroz", "fideos", "tomate", "cebolla", "queso", "pollo", "salchicha", "zanahoria", "leche", "harina", "pan", "aceite", "sal"];

export default function Home() {
  const [entry, setEntry] = useState("");
  const [items, setItems] = useState<string[]>([]);
  const [ingredientClarification, setIngredientClarification] = useState<{ raw: string; options: string[] } | null>(null);
  const [category, setCategory] = useState("Todas");
  const [level, setLevel] = useState("Todos");
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [active, setActive] = useState<Recipe | null>(null);
  const [targetServings, setTargetServings] = useState(2);
  const [step, setStep] = useState(0);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [photoName, setPhotoName] = useState("");
  const [photoPreview, setPhotoPreview] = useState("");
  const [visionStatus, setVisionStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [visionMessage, setVisionMessage] = useState("");
  const [detectedItems, setDetectedItems] = useState<DetectedIngredient[]>([]);
  const detectorRef = useRef<VisionDetector | null>(null);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installHelp, setInstallHelp] = useState(false);
  useEffect(() => { const capture = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); }; window.addEventListener("beforeinstallprompt", capture); window.addEventListener("appinstalled", () => { setInstallPrompt(null); setInstallHelp(false); }); return () => window.removeEventListener("beforeinstallprompt", capture); }, []);
  const fileRef = useRef<HTMLInputElement>(null);

  const addIngredient = (value: string) => {
    // Admite listas con separadores y frases naturales escritas solo con espacios.
    const terms = [
      "queso mozzarella", "mozzarella", "muzarella", "queso rallado", "queso crema", "queso cheddar", "queso azul",
      "tomate cherry", "tomate triturado", "tomate perita", "cebolla de verdeo", "cebolla morada",
      "leche condensada", "leche en polvo", "crema de leche", "pan rallado", "harina integral",
      "harina leudante", "harina de maiz", "maiz dulce", "pure de tomate", "salsa de tomate",
      "aceite de oliva", "aceite", "manteca", "margarina", "queso", "huevo", "huevos",
      "harina", "tomate", "jamon", "jamón", "papa", "papas", "batata", "cebolla",
      "ajo", "morrón", "pimiento", "zanahoria", "remolacha", "zapallo", "zapallito",
      "berenjena", "acelga", "espinaca", "lechuga", "repollo", "brócoli", "coliflor",
      "arroz", "fideos", "pasta", "ñoquis", "polenta", "avena", "maiz", "choclo",
      "sardina", "sardinas", "atun", "atún", "pescado", "merluza", "pollo", "carne",
      "carne picada", "cerdo", "jamon cocido", "jamón cocido", "panceta", "salchicha",
      "salchichas", "chorizo", "leche", "yogur", "ricota", "crema", "miel", "azucar",
      "azúcar", "sal", "pimienta", "oregano", "orégano", "albahaca", "perejil",
      "limon", "limón", "naranja", "manzana", "banana", "pera", "frutilla", "durazno",
      "porotos", "lentejas", "garbanzos", "arvejas", "hongo", "hongos", "champiñones",
      "pan", "tostadas", "tapa de empanada", "tapas de empanadas", "masa"
    ];
    const clean = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const raw = value.replace(/[•]/g, ",").replace(/\b(?:una?|unos|unas|medio|media|½|1|2|3)\s+(?:lata|latas|paquete|paquetes|sobre|sobres|frasco|frascos|botella|botellas|caja|cajas|taza|tazas|vaso|vasos)\s+de\s+/gi, "")
      .replace(/\b(?:lata|latas|paquete|paquetes|sobre|sobres|frasco|frascos|botella|botellas|caja|cajas|taza|tazas|vaso|vasos)\s+de\s+/gi, "")
      .replace(/\s+y\s+/gi, ",");
    const incoming: string[] = [];
    const distance = (a: string, b: string) => {
      const row = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i++) {
        let diagonal = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j++) {
          const above = row[j];
          row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
          diagonal = above;
        }
      }
      return row[b.length];
    };
    const normalizedTerms = [...new Map(terms.map((term) => [clean(term), term])).values()];
    for (const segment of raw.split(/[,;\n]+/).map((part) => part.trim()).filter(Boolean)) {
      const words = segment.split(/\s+/);
      let cursor = 0;
      let parsed: string[] = [];
      let uncertain: { raw: string; options: string[] } | null = null;
      while (cursor < words.length) {
        let found = "";
        let foundLength = 0;
        for (const term of normalizedTerms) {
          const termWords = term.split(/\s+/);
          const candidate = words.slice(cursor, cursor + termWords.length).join(" ");
          if (termWords.length > foundLength && clean(candidate) === clean(term)) {
            found = term;
            foundLength = termWords.length;
          }
        }
        if (found) { parsed.push(found); cursor += foundLength; continue; }

        // Tolerancia a errores: comparar cada palabra con el vocabulario culinario.
        const word = clean(words[cursor]).replace(/[^a-zñ]/g, "");
        const candidates = normalizedTerms
          .filter((term) => !term.includes(" "))
          .map((term) => ({ term, score: distance(word, clean(term)) }))
          .filter((item) => item.score > 0 && item.score <= (word.length >= 6 ? 2 : word.length >= 4 ? 1 : 0))
          .sort((a, b) => a.score - b.score);
        const best = candidates[0]?.score;
        const closest = candidates.filter((item) => item.score === best);
        if (closest.length === 1) {
          parsed.push(closest[0].term);
          cursor += 1;
          continue;
        }
        if (closest.length > 1) {
          uncertain = { raw: words[cursor], options: closest.slice(0, 4).map((item) => item.term) };
          break;
        }
        // Palabra no reconocida: conservarla como ingrediente personalizado, sin inventar una corrección.
        parsed.push(words[cursor]);
        cursor += 1;
      }
      if (parsed.length) incoming.push(...parsed);
      if (uncertain) {
        const uniqueParsed = [...new Set(parsed)];
        if (uniqueParsed.length) setItems((old) => [...old, ...uniqueParsed.filter((item) => !old.some((x) => normalize(x) === normalize(item)))]);
        setIngredientClarification(uncertain);
        setEntry(segment);
        return;
      }
    }
    const unique = [...new Map(incoming.filter(Boolean).map((part) => {
      const normalized = clean(part);
      const canonical = normalized === "jamon" ? "jamón" : normalized === "atun" ? "atún" : normalized === "azucar" ? "azúcar" : part;
      return [clean(canonical), canonical] as const;
    })).values()];
    if (unique.length) setItems((old) => {
      const next = [...old];
      for (const item of unique) if (!next.some((x) => normalize(x) === normalize(item))) next.push(item);
      return next;
    });
    setEntry("");
  };

  const [generatedRecipes, setGeneratedRecipes] = useState<Recipe[]>([]);
  const [internationalRecipes, setInternationalRecipes] = useState<Recipe[]>([]);
  const [failedPhotoIds, setFailedPhotoIds] = useState<number[]>([]);
  const [generationRequest, setGenerationRequest] = useState(0);
  const [generationStatus, setGenerationStatus] = useState<"idle" | "loading" | "error">("idle");
  const [generationMessage, setGenerationMessage] = useState("");
  const [trialAccess, setTrialAccess] = useState<{ authenticated: boolean; premium: boolean; remaining: number; used: number } | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then((result: { data: { user: { email?: string | null } | null } }) => {
      setIsAdminUser(result.data.user?.email?.toLowerCase() === "elgallegodogonik@gmail.com");
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setIsAdminUser(session?.user?.email?.toLowerCase() === "elgallegodogonik@gmail.com");
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    try {
      let visitorId = window.sessionStorage.getItem("cm_analytics_visitor");
      if (!visitorId) {
        visitorId = window.crypto.randomUUID();
        window.sessionStorage.setItem("cm_analytics_visitor", visitorId);
      }
      fetch("/api/analytics/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId, path: window.location.pathname }),
        keepalive: true
      }).catch(() => {});
    } catch {
      // Analytics must never interrupt the recipe experience.
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/recipe-access", { cache: "no-store" })
      .then(async (response) => ({ response, payload: await response.json() }))
      .then(({ response, payload }) => {
        if (!active) return;
        if (response.ok) setTrialAccess({ authenticated: true, premium: Boolean(payload.premium), remaining: Number(payload.remaining), used: Number(payload.used) });
        else setTrialAccess({ authenticated: false, premium: false, remaining: 5, used: 0 });
      })
      .catch(() => { if (active) setTrialAccess(null); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!items.length) {
      setGeneratedRecipes([]);
      setGenerationStatus("idle");
      setGenerationMessage("");
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setGeneratedRecipes([]);
    setInternationalRecipes([]);
    setFailedPhotoIds([]);
    setGenerationStatus("loading");
    setGenerationMessage("Estamos buscando preparaciones posibles con los ingredientes que ingresaste...");
    const timer = window.setTimeout(async () => {
      // El recetario histórico se consulta en paralelo con el motor propio: así la búsqueda
      // también encuentra platos reales de otras culturas usando los ingredientes disponibles.
      fetch("/api/international-recipes?ingredients=" + encodeURIComponent(items.join(",")), { signal: controller.signal })
        .then((response) => response.ok ? response.json() : null)
        .then((payload) => {
          if (cancelled || !payload?.recipes) return;
          const archive = payload.recipes.map((recipe: {
            name: string; category: string; time: number; level: string; servings: number;
            ingredients: string[]; amounts: string[]; extras?: string[]; missing?: string[];
            matched?: number; matchedIngredients?: string[]; description: string; steps: string[];
            emoji?: string; photo?: string; photoCredit?: string; photoLicense?: string;
            origin?: string; originDetail?: string; mealSlots?: string[];
          }, index: number): Recipe => ({
            id: -(10000 + index), name: recipe.name, category: recipe.category, time: recipe.time,
            level: recipe.level, servings: recipe.servings, ingredients: recipe.ingredients,
            amounts: recipe.amounts, extras: recipe.extras || [], missing: recipe.missing || [],
            matched: recipe.matched || 0, matchedIngredients: recipe.matchedIngredients || [],
            description: recipe.description, steps: recipe.steps, emoji: recipe.emoji || "🌍",
            photo: recipe.photo, photoCredit: recipe.photoCredit, photoLicense: recipe.photoLicense,
            origin: recipe.origin, originDetail: recipe.originDetail, mealSlots: recipe.mealSlots, discovery: true, color: "peach"
          }));
          setInternationalRecipes(archive);
        })
        .catch(() => undefined);
      try {
        const response = await fetch("/api/recipes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ingredients: items, requestId: crypto.randomUUID() }),
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok) {
          if (response.status === 401) setTrialAccess({ authenticated: false, premium: false, remaining: 5, used: 0 });
          if (response.status === 402 && payload.code === "TRIAL_EXHAUSTED") setTrialAccess({ authenticated: true, premium: false, remaining: 0, used: 5 });
          throw new Error(payload.error || "No se pudieron generar las recetas.");
        }
        fetch("/api/recipe-access", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(access => {
          if (access) setTrialAccess({ authenticated: true, premium: Boolean(access.premium), remaining: Number(access.remaining), used: Number(access.used) });
        }).catch(() => undefined);
        const generated = (payload.recipes || []).map((recipe: {
          name: string; category: string; time: number; level: string; servings: number;
          ingredients: string[]; amounts: string[]; optionalIngredients?: string[];
          description: string; steps: string[]; emoji?: string; photo?: string; photoCredit?: string; photoLicense?: string;
        }, index: number) => ({
          id: -(index + 1),
          name: recipe.name,
          category: recipe.category,
          time: recipe.time,
          level: recipe.level,
          servings: recipe.servings,
          ingredients: recipe.ingredients,
          amounts: recipe.amounts,
          extras: recipe.optionalIngredients || [],
          missing: [],
          description: recipe.description,
          steps: recipe.steps,
          emoji: recipe.emoji || "🍽️",
          photo: recipe.photo,
          photoCredit: recipe.photoCredit,
          photoLicense: recipe.photoLicense,
          color: ["peach", "green", "yellow"][index % 3],
        }));
        if (!cancelled) {
          setGeneratedRecipes(generated);
          setGenerationStatus("idle");
          setGenerationMessage(generated.length ? (payload.source === "ingredient-engine" ? "Preparaciones encontradas por el motor culinario según tus ingredientes. Los agregados indicados son opcionales." : "Propuestas creadas a partir de tus ingredientes. Los agregados indicados son opcionales.") : (payload.message || "No encontramos una propuesta válida para esta lista."));
        }
      } catch (error) {
        if (!cancelled && !controller.signal.aborted) {
          setGeneratedRecipes([]);
          setGenerationStatus("error");
          setGenerationMessage(error instanceof Error ? error.message : "No se pudieron generar las recetas.");
        }
      }
    }, 250);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [generationRequest]);



  const results = useMemo(() => {
    const catalog = recipes.map((r) => {
      const matched = r.ingredients.filter((i) => items.some((x) => normalize(x).includes(normalize(i)) || normalize(i).includes(normalize(x))));
      const missing = r.ingredients.filter((i) => !matched.includes(i));
      return { ...r, matched: matched.length, missing };
    }).filter((r) => items.length === 0 || r.matched > 0)
      .filter((r) => category === "Todas" || mealSlotsFor(r).includes(category))
      .filter((r) => level === "Todos" || r.level === level || (level === "Alta" && r.level === "Avanzado"))
      .filter((r) => !onlyAvailable || items.length === 0 || r.missing.length === 0)
      .sort((a, b) => b.matched - a.matched || a.time - b.time);
    const personal = [...generatedRecipes, ...internationalRecipes]
      .filter((r) => category === "Todas" || mealSlotsFor(r).includes(category))
      .filter((r) => level === "Todos" || r.level === level || (level === "Alta" && r.level === "Avanzado"))
      .map((r) => ({ ...r, matched: r.matched ?? r.ingredients.length, missing: r.missing ?? [] }))
      .filter((r) => !onlyAvailable || !r.missing?.length);
    // With entered ingredients, show only recipes composed from that exact basket.
    // The fixed inspiration catalog is shown only before the user starts entering ingredients.
    return items.length ? personal : catalog;

  }, [items, category, level, onlyAvailable, generatedRecipes, internationalRecipes]);

  const discoveryResults = useMemo(() => {
    const ranked = discoveryRecipes.map((r) => {
      const matched = r.ingredients.filter((ingredient) => items.some((item) => {
        const itemKey = normalize(item), ingredientKey = normalize(ingredient);
        const exactOnly = /melaza de granada|crema agria|masala tandoori|limon confitado|berbere|fecula de maiz/.test(ingredientKey);
        return exactOnly ? itemKey === ingredientKey : itemKey === ingredientKey || itemKey.includes(ingredientKey) || ingredientKey.includes(itemKey);
      }));
      const missing = r.ingredients.filter((ingredient) => !matched.includes(ingredient));
      return { ...r, matched: matched.length, matchedIngredients: matched, missing };
    });
    const withMatches = ranked.filter((r) => r.matched > 0).sort((a,b) => b.matched - a.matched);
    // La sección de descubrimiento nunca desaparece: si no hay coincidencias,
    // ofrece inspiración y deja todos los ingredientes imprescindibles como faltantes.
    const pool = withMatches.length ? withMatches : ranked;
    const chosen: typeof pool = pool;
    const archiveDiscovery = internationalRecipes.filter((recipe) => !results.some((item) => item.id === recipe.id)).map((recipe) => ({
      ...recipe,
      matched: recipe.matched ?? 0,
      matchedIngredients: recipe.matchedIngredients ?? [],
      missing: recipe.missing ?? []
    }));
    const merged = [...archiveDiscovery, ...chosen];
    return merged.filter((recipe, index) => merged.findIndex((item) => item.id === recipe.id) === index);
  }, [items, internationalRecipes, results]);

  // Las fotos se asocian a la receta por su nombre; no se descarta una receta válida si falla la carga de imagen.
  const visibleRecipeCollections = useMemo(() => {
    return { results, discovery: discoveryResults };
  }, [results, discoveryResults, failedPhotoIds]);
  const visibleResults = visibleRecipeCollections.results;
  const visibleDiscoveryResults = visibleRecipeCollections.discovery;

  const toggleFavorite = (id: number) => setFavorites((old) => old.includes(id) ? old.filter((x) => x !== id) : [...old, id]);
  
function scaledAmount(amount: string, factor: number) {
  if (!amount || /a gusto|cantidad necesaria/i.test(amount) || factor === 1) return amount || "A gusto";
  const format = (n:number) => {
    const rounded = Math.round(n * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(".",",");
  };
  const range = amount.match(/^(\s*)(\d+(?:[.,]\d+)?)\s*[–-]\s*(\d+(?:[.,]\d+)?)(.*)$/);
  if (range) return `${format(Number(range[2].replace(",","."))*factor)}–${format(Number(range[3].replace(",","."))*factor)}${range[4]}`;
  const fraction = amount.match(/^(\s*)(\d+)\/(\d+)(.*)$/);
  if (fraction) return `${format((Number(fraction[2])/Number(fraction[3]))*factor)}${fraction[4]}`;
  const simple = amount.match(/^(\s*)(\d+(?:[.,]\d+)?)(.*)$/);
  if (simple) return `${format(Number(simple[2].replace(",","."))*factor)}${simple[3]}`;
  return amount;
}

const startRecipe = (r: Recipe) => { setActive(r); setTargetServings(Math.max(1, r.servings || 2)); setStep(0); };
  const share = (r: Recipe) => {
    const text = `¡Mirá lo que puedo cocinar! ${r.name} — ${r.time} minutos. Encontrala en Cocina Mágica.`;
    if (navigator.share) navigator.share({ title: r.name, text }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  const installApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstallPrompt(null);
      return;
    }
    setInstallHelp(true);
  };

  const shareApp = async () => {
    const url = "https://cocina-magica.vercel.app/";
    const text = "Cocina Mágica: explorá 54.843 recetas históricas de cocinas del mundo y descubrí innumerables combinaciones con los ingredientes que ya tenés en casa. ¡Encontrá qué cocinar cada día!";
    if (navigator.share) {
      try { await navigator.share({ title: "Cocina Mágica App", text, url }); } catch {}
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`, "_blank");
    }
  };

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Cocina Mágica inicio"><span className="brand-mark">✳</span><span>COCINA <b>MÁGICA</b></span></a>
        <div className="header-actions">{isAdminUser && <a className="install-app" href="/administracion" aria-label="Abrir panel de administración" style={{textDecoration:"none",display:"inline-flex",alignItems:"center"}}>Administración</a>}<a className="install-app" href="/membresia" style={{textDecoration:"none",display:"inline-flex",alignItems:"center"}}>Membresías</a><button className="install-app" onClick={installApp}>⇩ Descargar app</button><button className="share-app" onClick={shareApp}>↗ Compartir app</button></div>
      </header>

      <section className="hero">
        <img className="hero-photo" src="/images/cocina-magica-header.webp" alt="Cocina Mágica: ingredientes y platos caseros" />
        <div className="hero-copy">
          <span className="eyebrow"><i /> TU COCINA, TU MAGIA</span>
          <h1>¿Qué cocinamos<br/><em>hoy?</em></h1>
          <p>Explorá 54.843 recetas históricas de cocinas del mundo y descubrí innumerables combinaciones posibles con los ingredientes que tenés en casa.</p>
          <div className="hero-tags"><strong>✦ Sin complicarte</strong><strong>✦ Sin gastar de más</strong></div>
        </div>
        
      </section>

      <a className="recipe-book-cta" href="/recetario" aria-label="Abrir el Libro de recetas">📖 &nbsp; LIBRO DE RECETAS <span aria-hidden="true">→</span></a>

      <section className="workspace">
        <div className="section-heading"><div><span className="eyebrow">PRIMER PASO</span><h2>¿Qué tenés en tu cocina?</h2><p>Agregá tus ingredientes y encontramos la receta ideal.</p></div><span className="step-pill">01 / 02</span></div>
        <div className="input-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
            <span style={{ fontSize: 13, color: "#765d4a", fontWeight: 700 }}>
              {trialAccess?.authenticated
                ? trialAccess.premium ? "MEMBRESÍA PREMIUM · BUSCADOR ILIMITADO" : `PRUEBAS GRATUITAS · ${trialAccess.remaining} DE 5 DISPONIBLES`
                : "CREÁ TU CUENTA GRATIS Y RECIBÍ 5 PRUEBAS"}
            </span>
            <a href="/cuenta" style={{ color: "#9b6036", fontWeight: 700, fontSize: 13, textDecoration: "underline" }}>
              {trialAccess?.authenticated ? "Mi cuenta" : "Ingresar / registrarme"}
            </a>
          </div>
          {trialAccess?.authenticated && !trialAccess.premium && trialAccess.remaining === 0 && (
            <p role="status" style={{ padding: 12, borderRadius: 10, background: "#fff1df", color: "#75451f", fontSize: 14 }}>
              Ya utilizaste tus 5 pruebas gratuitas. El buscador está listo para continuar con una membresía. Tu cuenta y tu progreso quedan guardados. <a href="/membresia" style={{color:"#9b6036",fontWeight:800}}>Ver membresías</a>.
            </p>
          )}
          <label className="field-label" htmlFor="ingredient">ESCRIBIR INGREDIENTES</label>
          <div className="entry-row"><input id="ingredient" value={entry} onChange={(e) => setEntry(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addIngredient(entry); }} placeholder="Ej.: papa, huevo, tomate..." /><button className="add-button" onClick={() => addIngredient(entry)}>+ Agregar</button></div>
          {ingredientClarification && <div className="detected-list" role="status">
            <b>¿QUÉ INGREDIENTE QUISISTE ESCRIBIR?</b>
            <p>No estoy seguro de “{ingredientClarification.raw}”. Elegí una opción o corregilo manualmente.</p>
            <div className="detected-chips">{ingredientClarification.options.map((option) => <button key={option} className="suggestion" onClick={() => { setIngredientClarification(null); setEntry(""); addIngredient(option); }}>{option}</button>)}</div>
            <button className="clear-button" onClick={() => setIngredientClarification(null)}>No es ninguno</button>
          </div>}
          <div className="suggestion-row"><span>Ideas:</span>{suggestions.slice(0, 8).map((s) => <button key={s} className="suggestion" onClick={() => addIngredient(s)}>{s}</button>)}</div>
          {items.length > 0 && <div className="ingredient-list"><div className="chips-title">TUS INGREDIENTES <span>{items.length}</span></div><div className="chips">{items.map((item) => <button key={item} className="chip" onClick={() => setItems((old) => old.filter((x) => x !== item))}>{item} <b>×</b></button>)}</div><button className="clear-button" onClick={() => setItems([])}>Limpiar lista</button></div>}
          <button className="search-button" disabled={generationStatus === "loading"} onClick={() => { if (entry.trim()) addIngredient(entry); if (items.length || entry.trim()) setGenerationRequest((value) => value + 1); window.setTimeout(() => document.getElementById("recipes")?.scrollIntoView({ behavior: "smooth" }), 80); }}>✦ &nbsp; {generationStatus === "loading" ? "BUSCANDO PREPARACIONES..." : "¿QUÉ PUEDO COCINAR SIN COMPRAR NADA?"}</button>
        </div>
      </section>

      <section className="recipes-section" id="recipes">
        <div className="section-heading recipe-heading"><div><span className="eyebrow">SEGUNDO PASO</span><h2>Encontrá tu próxima receta</h2><p>{items.length ? `Ideas del motor inteligente y del recetario mundial según tus ${items.length} ingredientes` : "Explorá ideas para inspirarte y empezá a sumar ingredientes."}</p>{generationMessage && <p className={generationStatus === "error" ? "vision-status error" : "vision-status"}>{generationMessage}</p>}</div><span className="recipe-count">{visibleResults.length} recetas</span></div>
        <div className="filters"><div className="categories">{["Todas", "Desayuno", "Almuerzo", "Merienda", "Cena", "Postres", "Entradas", "Bebidas"].map((c) => <button key={c} onClick={() => setCategory(c)} className={category === c ? "category active" : "category"}>{c}</button>)}</div><label className="available-toggle"><input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)}/><span className="switch"></span>Solo con lo que tengo</label></div>
        <div className="level-filters" aria-label="Filtrar por dificultad">{["Todos", "Muy fácil", "Fácil", "Intermedio", "Alta"].map((v) => <button key={v} className={level === v ? "level-chip selected" : "level-chip"} onClick={() => setLevel(v)}>{v}</button>)}</div>
        <div className="recipe-grid">
          {results.map((r) => <article className="recipe-card" key={r.id}>
                        <div className="recipe-visual">{failedPhotoIds.includes(r.id) ? <div className="photo-pending" role="img" aria-label={`Fotografía no disponible para ${r.name}`}><span aria-hidden="true">🍽️</span><b>FOTOGRAFÍA NO DISPONIBLE</b></div> : <img className="recipe-photo" src={recipePhotoFor(r)} alt={r.name} loading="lazy" onError={(event) => { const image = event.currentTarget; if (image.dataset.photoRetry !== "1") { image.dataset.photoRetry = "1"; image.src = `/api/recipe-image?name=${encodeURIComponent(r.name)}`; } else { setFailedPhotoIds((old) => old.includes(r.id) ? old : [...old, r.id]); } }} />}</div>{r.photoCredit ? <small className="photo-credit">Foto: {r.photoCredit} · {r.photoLicense}</small> : null}
                        <div className="recipe-info"><span className="recipe-category">{r.origin ? `RECETA INTERNACIONAL · ${r.origin}` : r.id < 0 ? `RECETA PERSONALIZADA · ${r.category} · ${r.level}` : `${r.category} · ${r.level}`}</span><h3>{r.name}</h3><p>{r.description}</p><div className="match-row"><span>✓ {r.id < 0 ? `${r.ingredients.length} ingredientes utilizados` : items.length ? `${r.matched} ingredientes` : "Ideal para probar"}</span>{r.id < 0 ? <small>{r.extras?.length ? `Opcionales: ${r.extras.join(", ")}` : "Con tus ingredientes"}</small> : r.extras?.length ? <small>Opcional: {r.extras.join(", ")}</small> : <small>Sin extras</small>}</div><div className="card-actions"><button className="view-recipe" onClick={() => startRecipe(r)}>Ver receta <span>→</span></button><button className="share-button" aria-label="Compartir receta" onClick={() => share(r)}>↗</button></div></div>
          </article>)}
        </div>
        {visibleResults.length === 0 && generationStatus !== "loading" && <div className="empty-state"><span>🥕</span><h3>Todavía no encontramos coincidencias</h3><p>Todavía no hay una combinación culinaria coherente para todos esos ingredientes. Probá revisar la lista o sumar un ingrediente que los una.</p></div>}
        <section className="discovery-section" aria-labelledby="discovery-title">
          <div className="discovery-heading"><div><span className="eyebrow">UN VIAJE POR EL MUNDO</span><h2 id="discovery-title">¡Anímate a descubrir!</h2><p>En cada búsqueda sumamos ideas de otras culturas. Te mostramos qué tenés y qué ingredientes imprescindibles faltan, sin ocultarlos.</p></div><span className="discovery-stamp">🌍</span></div>
          <div className="discovery-grid">
            {visibleDiscoveryResults.map((r) => <article className="recipe-card discovery-card" key={r.id}>
                            <div className="discovery-visual">{failedPhotoIds.includes(r.id) ? <div className="photo-pending" role="img" aria-label={`Fotografía no disponible para ${r.name}`}><span aria-hidden="true">🍽️</span><b>FOTOGRAFÍA NO DISPONIBLE</b></div> : <img className="recipe-photo" src={recipePhotoFor(r)} alt={r.name} loading="lazy" onError={(event) => { const image = event.currentTarget; if (image.dataset.photoRetry !== "1") { image.dataset.photoRetry = "1"; image.src = `/api/recipe-image?name=${encodeURIComponent(r.name)}`; } else { setFailedPhotoIds((old) => old.includes(r.id) ? old : [...old, r.id]); } }} />}{r.photoCredit ? <small className="photo-credit">Foto: {r.photoCredit} · {r.photoLicense}</small> : null}</div>
                            <div className="recipe-info"><span className="recipe-category">ORIGEN · {r.origin}</span><h3>{r.name}</h3><p>{r.originDetail}</p><div className="discovery-match"><b>{r.matched || 0} ingredientes disponibles</b><span>Tenés: {r.matchedIngredients?.join(", ") || "todavía ninguno de esta receta"}</span><span>{r.missing?.length ? `Imprescindibles que faltan: ${r.missing.join(", ")}` : "¡Podés prepararla con lo que tenés!"}</span></div><div className="card-actions"><button className="view-recipe" onClick={() => startRecipe(r)}>Descubrir receta <span>→</span></button></div></div>
            </article>)}
          </div>
        </section>
      </section>

      {installHelp && <div className="install-help-backdrop" onClick={() => setInstallHelp(false)}><section className="install-help" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setInstallHelp(false)}>×</button><h3>Instalá Cocina Mágica</h3><p>Desde el menú de tu navegador elegí <b>“Instalar aplicación”</b> o <b>“Agregar a pantalla principal”</b>. Si todavía no aparece esa opción, probá nuevamente cuando la página termine de cargar.</p><button className="view-recipe" onClick={() => setInstallHelp(false)}>Entendido</button></section></div>}\n      <footer><a className="brand footer-brand" href="#"><span className="brand-mark">✳</span><span>COCINA <b>MÁGICA</b></span></a><p>Hecho para disfrutar más el momento de cocinar.</p><nav aria-label="Información legal" style={{display:"flex",justifyContent:"center",flexWrap:"wrap",gap:18,margin:"14px 0",fontSize:14}}><a href="/privacidad">Política de privacidad</a><a href="/terminos">Términos y condiciones</a><a href="/contacto">Contacto</a></nav><span>© 2026 COCINA MÁGICA</span></footer>

      {active && <div className="modal-backdrop" role="presentation" onClick={() => setActive(null)}><section className="recipe-modal" role="dialog" aria-modal="true" aria-label={active.name} onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setActive(null)}>×</button>{failedPhotoIds.includes(active.id) ? <div className="photo-pending modal-photo-pending" role="img" aria-label={`Fotografía no disponible para ${active.name}`}><span aria-hidden="true">🍽️</span><b>FOTOGRAFÍA NO DISPONIBLE</b></div> : <img className="modal-recipe-photo" src={recipePhotoFor(active)} alt={active.name} onError={(event) => { const image = event.currentTarget; if (image.dataset.photoRetry !== "1") { image.dataset.photoRetry = "1"; image.src = `/api/recipe-image?name=${encodeURIComponent(active.name)}`; } else { setFailedPhotoIds((old) => old.includes(active.id) ? old : [...old, active.id]); } }} />}{active.photoCredit ? <small className="photo-credit">Foto: {active.photoCredit} · {active.photoLicense}</small> : null}<span className="recipe-category">{active.category} · {active.level} · {active.time} min</span><h2>{active.name}</h2><p className="modal-description">{active.description}</p>{active.origin ? <div className="recipe-origin"><b>Origen gastronómico: {active.origin}</b><span>{active.originDetail}</span></div> : null}<div className="recipe-meta"><span>⏱ Preparación: {active.prepTime ?? active.time} min</span>{active.cookTime ? <span>🔥 Cocción: {active.cookTime} min</span> : null}</div><div className="servings-control"><label htmlFor="target-servings">COMENSALES</label><div><button type="button" aria-label="Quitar comensal" onClick={() => setTargetServings((v) => Math.max(1,v-1))}>−</button><input id="target-servings" type="number" min="1" max="100" value={targetServings} onChange={(e) => setTargetServings(Math.max(1,Math.min(100,Number(e.target.value)||1)))}/><button type="button" aria-label="Agregar comensal" onClick={() => setTargetServings((v) => Math.min(100,v+1))}>+</button></div></div><div className="modal-ingredients"><h3>Ingredientes · {targetServings} comensales</h3>{active.discovery ? <p className="optional-ingredients">Disponibles en tu cocina: {active.matchedIngredients?.join(", ") || "ninguno todavía"}</p> : null}<ul>{active.ingredients.map((i, idx) => { const base = active.servings || 2; const original = active.amounts?.[idx] ?? ""; const amount = original ? scaledAmount(original,targetServings/base) : "A definir"; return <li key={i}>✓ <b>{amount}</b> {i}</li>; })}</ul>{active.extras?.length ? <p className="optional-ingredients">Opcionales: {active.extras.join(", ")}</p> : null}{active.missing?.length ? <p className="optional-ingredients">Faltantes necesarios: {active.missing.join(", ")}</p> : null}</div>{(() => { const nutrition = nutritionFor({...active, amounts: active.amounts?.map((amount) => scaledAmount(amount,targetServings/(active.servings || 2))), servings: targetServings}); return nutrition ? <details className="nutrition-panel"><summary>Nutrición · {nfmt(nutrition.total.kcal)} kcal total · {nfmt(nutrition.perServing.kcal)} kcal/porción{nutrition.partial ? " · parcial" : ""}</summary><div className="nutrition-content"><div className="nutrition-ingredients">{nutrition.rows.map((item) => <span key={item.name}>{item.name} <b>{nfmt(item.kcal)} kcal</b></span>)}</div><div className="nutrition-totals"><b>Energía total</b><span>{nfmt(nutrition.total.kcal)} kcal · {nfmt(nutrition.total.kcal * 4.184)} kJ</span><b>Por porción</b><span>{nfmt(nutrition.perServing.kcal)} kcal · {nfmt(nutrition.perServing.kcal * 4.184)} kJ</span><span>{nfmt(nutrition.perServing.protein)} g proteínas</span><span>{nfmt(nutrition.perServing.carbs)} g carbohidratos</span><span>{nfmt(nutrition.perServing.fat)} g grasas</span><span>{nfmt(nutrition.perServing.fiber)} g fibra</span></div></div></details> : <div className="nutrition-unavailable">Nutrición: cantidades insuficientes</div>; })()}<div className="steps-head"><h3>¡Vamos paso a paso!</h3><span>{step + 1} de {active.steps.length}</span></div><div className="step-progress"><i style={{ width: `${((step + 1) / active.steps.length) * 100}%` }} /></div><div className="current-step"><span>PASO {step + 1}</span><p>{active.steps[step]}</p></div><div className="modal-actions"><button className="secondary-button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Anterior</button>{step < active.steps.length - 1 ? <button className="view-recipe next-step" onClick={() => setStep((s) => s + 1)}>Siguiente paso →</button> : <button className="view-recipe next-step" onClick={() => setActive(null)}>¡A disfrutar! ✓</button>}</div><button className="modal-share" onClick={() => share(active)}>Compartir receta ↗</button></section></div>}
    </main>
  );
}