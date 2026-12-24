"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { composeRecipes } from "../lib/recipe-engine";
import ProductRecognition from "../components/product-recognition";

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

const substitutions: Array<{ match: string; options: string[] }> = [
  { match: "leche", options: ["bebida vegetal sin azúcar", "leche sin lactosa"] },
  { match: "manteca", options: ["margarina", "aceite neutro (usar menos cantidad)"] },
  { match: "crema", options: ["yogur natural", "leche espesada, según la preparación"] },
  { match: "huevo", options: ["gel de lino o chía para algunas masas", "puré de banana en budines dulces"] },
  { match: "carne", options: ["lentejas cocidas", "soja texturizada hidratada"] },
  { match: "pollo", options: ["tofu firme", "garbanzos cocidos"] },
  { match: "arroz", options: ["quinoa", "trigo burgol"] },
  { match: "pan rallado", options: ["avena fina", "polenta fina"] },
  { match: "azucar", options: ["miel (ajustar los líquidos)", "azúcar mascabo"] },
  { match: "queso", options: ["ricota", "tofu firme condimentado"] }
];
function substitutesFor(ingredient: string): string[] {
  const key = normalize(ingredient);
  return substitutions.find((entry) => key.includes(entry.match) || entry.match.includes(key))?.options ?? [];
}

function scaleAmount(amount: string, factor: number): string {
  const match = amount.match(/^(\s*)(\d+(?:[.,]\d+)?)(.*)$/);
  if (!match || !Number.isFinite(factor) || factor <= 0) return amount;
  const scaled = Number(match[2].replace(",", ".")) * factor;
  const value = Number.isInteger(scaled) ? String(scaled) : String(Number(scaled.toFixed(2)));
  return `${match[1]}${value}${match[3]}`;
}

type Recipe = {
  id: number; name: string; category: string; time: number; level: string;
  ingredients: string[]; amounts?: string[]; extras?: string[]; missing?: string[]; description: string; steps: string[]; prepTime?: number; cookTime?: number; servings?: number;
  emoji: string; color: string; photo?: string;
};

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

const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const suggestions = ["papa", "huevo", "arroz", "fideos", "tomate", "cebolla", "queso", "pollo", "salchicha", "zanahoria", "leche", "harina", "pan", "aceite", "sal"];

export default function Home() {
  const [entry, setEntry] = useState("");
  const [items, setItems] = useState<string[]>([]);
  const [category, setCategory] = useState("Todas");
  const [level, setLevel] = useState("Todos");
  const [maxTime, setMaxTime] = useState("Todos");
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [active, setActive] = useState<Recipe | null>(null);
  const [step, setStep] = useState(0);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [favoritesReady, setFavoritesReady] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [shoppingList, setShoppingList] = useState<string[]>([]);
  const [shoppingReady, setShoppingReady] = useState(false);
  const [history, setHistory] = useState<Recipe[]>([]);
  const [historyReady, setHistoryReady] = useState(false);
  const [selectedServings, setSelectedServings] = useState(2);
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
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("cocina-magica:favorites") || "[]");
      if (Array.isArray(saved)) setFavorites(saved.filter((value): value is number => Number.isInteger(value)));
    } catch { /* Ignore damaged local preferences. */ }
    try {
      const saved = JSON.parse(localStorage.getItem("cocina-magica:shopping-list") || "[]");
      if (Array.isArray(saved)) setShoppingList(saved.filter((value): value is string => typeof value === "string"));
    } catch { /* Ignore damaged local preferences. */ }
    try {
      const saved = JSON.parse(localStorage.getItem("cocina-magica:history") || "[]");
      if (Array.isArray(saved)) setHistory(saved.slice(0, 10));
    } catch { /* Ignore damaged local preferences. */ }
    setFavoritesReady(true);
    setShoppingReady(true);
    setHistoryReady(true);
    return () => { if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current); };
  }, []);
  useEffect(() => {
    if (favoritesReady) localStorage.setItem("cocina-magica:favorites", JSON.stringify(favorites));
  }, [favorites, favoritesReady]);
  useEffect(() => {
    if (shoppingReady) localStorage.setItem("cocina-magica:shopping-list", JSON.stringify(shoppingList));
  }, [shoppingList, shoppingReady]);
  useEffect(() => {
    if (historyReady) localStorage.setItem("cocina-magica:history", JSON.stringify(history));
  }, [history, historyReady]);
  useEffect(() => {
    if (!active) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setActive(null); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [active]);

  const addIngredient = (value: string) => {
    const incoming = value.split(/[,;\n]+/).map((part) => part.trim().replace(/^[•-]+|[,;]+$/g, "").trim()).filter(Boolean);
    if (incoming.length) setItems((old) => {
      const next = [...old];
      for (const clean of incoming) {
        if (!next.some((x) => normalize(x) === normalize(clean))) next.push(clean);
      }
      return next;
    });
    setEntry("");
  };

  const generatedRecipes = useMemo((): Recipe[] => composeRecipes(items), [items]);



  const results = useMemo(() => {
    const catalog = recipes.map((r) => {
      const matched = r.ingredients.filter((i) => items.some((x) => normalize(x).includes(normalize(i)) || normalize(i).includes(normalize(x))));
      const missing = r.ingredients.filter((i) => !matched.includes(i));
      return { ...r, matched: matched.length, missing };
    }).filter((r) => items.length === 0 || r.matched > 0)
      .filter((r) => category === "Todas" || r.category === category)
      .filter((r) => level === "Todos" || r.level === level || (level === "Alta" && r.level === "Avanzado"))
      .filter((r) => maxTime === "Todos" || r.time <= Number(maxTime))
      .filter((r) => !onlyAvailable || items.length === 0 || r.missing.length === 0)
      .filter((r) => !showFavorites || favorites.includes(r.id))
      .sort((a, b) => b.matched - a.matched || a.time - b.time);
    const personal = generatedRecipes
      .filter((r) => category === "Todas" || r.category === category)
      .filter((r) => level === "Todos" || r.level === level)
      .filter((r) => maxTime === "Todos" || r.time <= Number(maxTime))
      .filter((r) => !showFavorites || favorites.includes(r.id))
      .map((r) => ({ ...r, matched: r.ingredients.length, missing: [] }));
    // With entered ingredients, show only recipes composed from that exact basket.
    // The fixed inspiration catalog is shown only before the user starts entering ingredients.
    return items.length ? personal : catalog;
  }, [items, category, level, maxTime, onlyAvailable, generatedRecipes, showFavorites, favorites]);

  const toggleFavorite = (id: number) => setFavorites((old) => old.includes(id) ? old.filter((x) => x !== id) : [...old, id]);
  const startRecipe = (r: Recipe) => {
    setActive(r);
    setStep(0);
    setSelectedServings(r.servings ?? 2);
    setHistory((old) => [r, ...old.filter((saved) => saved.id !== r.id)].slice(0, 10));
  };
  const addRecipeToShoppingList = (r: Recipe) => {
    const additions = [...r.ingredients, ...(r.extras ?? [])];
    setShoppingList((old) => [...old, ...additions.filter((item) => !old.some((saved) => normalize(saved) === normalize(item)))]);
  };
  const share = (r: Recipe) => {
    const portions = active?.id === r.id ? selectedServings : (r.servings ?? 2);
    const text = [`🍽️ ${r.name}`, `Tiempo: ${r.time} minutos · Porciones: ${portions}`, "", "Ingredientes:",
      ...r.ingredients.map((item, index) => `• ${scaleAmount(r.amounts?.[index] ?? "A gusto", portions / (r.servings ?? 2))} ${item}`),
      ...(r.extras?.length ? [`Opcionales: ${r.extras.join(", ")}`] : []), "", "Preparación:",
      ...r.steps.map((instruction, index) => `${index + 1}. ${instruction}`), "", "Compartido desde Cocina Mágica."].join("\\n");
    const url = `${window.location.origin}/#recipes`;
    if (navigator.share) navigator.share({ title: r.name, text, url }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\\n${url}`)}`, "_blank");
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
    const url = window.location.origin;
    const text = "Descubrí qué cocinar con lo que tenés en casa en Cocina Mágica.";
    if (navigator.share) {
      try { await navigator.share({ title: "Cocina Mágica", text, url }); } catch {}
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`, "_blank");
    }
  };

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Cocina Mágica inicio"><span className="brand-mark">✳</span><span>COCINA <b>MÁGICA</b></span></a>
        <div className="header-actions"><button className="install-app" onClick={installApp}>⇩ Descargar app</button><button className="share-app" onClick={shareApp}>↗ Compartir app</button></div>
      </header>

      <section className="hero">
        <img className="hero-photo" src="/images/cocina-magica-header.webp" alt="Cocina Mágica: ingredientes y platos caseros" />
        <div className="hero-copy">
          <span className="eyebrow"><i /> TU COCINA, TU MAGIA</span>
          <h1>¿Qué cocinamos<br/><em>hoy?</em></h1>
          <p>Contanos qué tenés en casa y te damos ideas ricas para aprovecharlo.</p>
          <div className="hero-tags"><strong>✦ Sin complicarte</strong><strong>✦ Sin gastar de más</strong></div>
        </div>
        
      </section>

      <section className="workspace">
        <div className="section-heading"><div><span className="eyebrow">PRIMER PASO</span><h2>¿Qué tenés en tu cocina?</h2><p>Agregá tus ingredientes y encontramos la receta ideal.</p></div><span className="step-pill">01 / 02</span></div>
        <div className="input-card">
          <label className="field-label" htmlFor="ingredient">ESCRIBIR INGREDIENTES</label>
          <div className="entry-row"><input id="ingredient" value={entry} onChange={(e) => setEntry(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addIngredient(entry); }} placeholder="Ej.: papa, huevo, tomate..." /><button className="add-button" onClick={() => addIngredient(entry)}>+ Agregar</button></div>
          <div className="suggestion-row"><span>Ideas:</span>{suggestions.slice(0, 8).map((s) => <button key={s} className="suggestion" onClick={() => addIngredient(s)}>{s}</button>)}</div>
          <div className="divider-label"><span></span>O TAMBIÉN<span></span></div>
          <button className="photo-button" aria-label="Fotografiar ingredientes de la heladera" onClick={() => fileRef.current?.click()}><span className="photo-icon">▧</span><span><b>Fotografiar ingredientes</b><small>Elegí una foto de tu galería</small></span><span className="photo-arrow">↗</span></button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="visually-hidden" onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setPhotoName(file.name);
            setDetectedItems([]);
            setVisionStatus("loading");
            setVisionMessage("Preparando el reconocimiento en este dispositivo. La primera carga puede tardar porque descarga el modelo abierto.");
            if (!file.type.startsWith("image/")) {
              setVisionStatus("error");
              setVisionMessage("Elegí un archivo de imagen válido.");
              return;
            }
            if (file.size > 15 * 1024 * 1024) {
              setVisionStatus("error");
              setVisionMessage("La foto supera los 15 MB. Elegí una imagen más liviana.");
              return;
            }
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
            const previewUrl = URL.createObjectURL(file);
            previewUrlRef.current = previewUrl;
            setPhotoPreview(previewUrl);
            try {
              if (!detectorRef.current) {
                const { pipeline, env } = await import("@huggingface/transformers");
                env.allowLocalModels = false;
                env.useBrowserCache = true;
                const createDetector = pipeline as unknown as (task: "object-detection", model: string, options?: Record<string, unknown>) => Promise<VisionDetector>;
                try {
                  detectorRef.current = await createDetector("object-detection", "Xenova/yolos-tiny", { device: "webgpu", dtype: "q8" });
                } catch {
                  detectorRef.current = await createDetector("object-detection", "Xenova/yolos-tiny", { dtype: "q8" });
                }
              }
              const detections = await detectorRef.current(previewUrl, { threshold: 0.28 });
              const mapped = new Map<string, number>();
              for (const detection of detections) {
                const ingredient = visionIngredientMap[detection.label.toLowerCase()];
                if (ingredient && detection.score >= 0.28) mapped.set(ingredient, Math.max(mapped.get(ingredient) ?? 0, detection.score));
              }
              const found = [...mapped.entries()].map(([name, score]) => ({ name, score })).sort((a, b) => b.score - a.score);
              setDetectedItems(found);
              if (found.length) {
                setItems((old) => [...old, ...found.map((x) => x.name).filter((name) => !old.some((x) => normalize(x) === normalize(name)))]);
                setVisionStatus("ready");
                setVisionMessage("Reconocimiento orientativo terminado. El modelo visual actual detecta solo algunas clases de alimentos visibles; no identifica de forma fiable carnes, lácteos, huevos ni el contenido de envases. Confirmá cada alimento y completá los que falten.");
              } else {
                setVisionStatus("ready");
                setVisionMessage("No se reconocieron alimentos compatibles con el catálogo visual. Probá otra foto con buena luz y los alimentos separados, o agregalos manualmente.");
              }
            } catch (error) {
              console.error("Error de reconocimiento visual", error);
              setVisionStatus("error");
              setVisionMessage("No se pudo cargar el modelo de reconocimiento. Podés seguir usando el ingreso manual; revisá la conexión e intentá otra vez.");
            }
          }}/>
          {photoPreview && <img className="fridge-preview" src={photoPreview} alt="Foto del interior de la nevera" />}
          {photoName && <p className="photo-note">Foto analizada: <b>{photoName}</b></p>}
          {visionStatus === "loading" && <p className="vision-status">◌ {visionMessage}</p>}
          {visionStatus !== "loading" && visionMessage && <p className={`vision-status ${visionStatus}`}>{visionMessage}</p>}
          {detectedItems.length > 0 && <div className="detected-list"><b>ALIMENTOS RECONOCIDOS</b><div className="detected-chips">{detectedItems.map((item) => <button type="button" key={item.name} onClick={() => { setDetectedItems((old) => old.filter((candidate) => candidate.name !== item.name)); setItems((old) => old.filter((value) => normalize(value) !== normalize(item.name))); }} aria-label={`Quitar ${item.name} de los alimentos reconocidos`}>{item.name} · {Math.round(item.score * 100)}% ×</button>)}</div><small>La confianza es orientativa. Confirmá que cada alimento esté realmente en la nevera.</small></div>}
          <ProductRecognition onAdd={addIngredient} />
          {items.length > 0 && <div className="ingredient-list"><div className="chips-title">TUS INGREDIENTES <span>{items.length}</span></div><div className="chips">{items.map((item) => <button key={item} className="chip" onClick={() => setItems((old) => old.filter((x) => x !== item))}>{item} <b>×</b></button>)}</div><button className="clear-button" onClick={() => setItems([])}>Limpiar lista</button></div>}
          <button className="search-button" onClick={() => document.getElementById("recipes")?.scrollIntoView({ behavior: "smooth" })}>✦ &nbsp; ¿QUÉ PUEDO COCINAR SIN COMPRAR NADA?</button>
        </div>
      </section>

      <section className="recipes-section" id="recipes">
        <div className="section-heading recipe-heading"><div><span className="eyebrow">SEGUNDO PASO</span><h2>Encontrá tu próxima receta</h2><p>{items.length ? `Ideas según tus ${items.length} ingredientes` : "Explorá ideas para inspirarte y empezá a sumar ingredientes."}</p></div><span className="recipe-count">{results.length} recetas</span></div>
        <div className="filters"><div className="categories">{["Todas", "Desayuno", "Almuerzo", "Merienda", "Cena", "Postres", "Entradas", "Bebidas"].map((c) => <button key={c} onClick={() => setCategory(c)} className={category === c ? "category active" : "category"}>{c}</button>)}</div><label className="available-toggle"><input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)}/><span className="switch"></span>Solo con lo que tengo</label></div>
        <div className="level-filters" aria-label="Filtrar por dificultad">{["Todos", "Muy fácil", "Fácil", "Intermedio", "Alta"].map((v) => <button key={v} className={level === v ? "level-chip selected" : "level-chip"} onClick={() => setLevel(v)}>{v}</button>)}<button className={showFavorites ? "level-chip selected" : "level-chip"} onClick={() => setShowFavorites((value) => !value)} aria-pressed={showFavorites}>♥ Favoritos ({favorites.length})</button></div>
        <div className="time-filters" aria-label="Filtrar por tiempo máximo"><span>Tiempo máximo:</span>{["Todos", "15", "30", "45", "60"].map((value) => <button type="button" key={value} className={maxTime === value ? "level-chip selected" : "level-chip"} onClick={() => setMaxTime(value)}>{value === "Todos" ? "Cualquiera" : `${value} min`}</button>)}</div>
        <div className="recipe-grid">
          {results.map((r) => <article className="recipe-card" key={r.id}>
            <div className={`recipe-visual ${r.color}`}>{(r.photo ?? recipePhotos[r.id]) ? <img className="recipe-photo" src={r.photo ?? recipePhotos[r.id]} alt={r.name} loading="lazy" /> : <span className="recipe-photo-fallback" aria-hidden="true">{r.emoji}</span>}<span className="time-tag">◷ {r.time} min</span><button className={favorites.includes(r.id) ? "favorite saved" : "favorite"} aria-label="Guardar favorito" onClick={() => toggleFavorite(r.id)}>{favorites.includes(r.id) ? "♥" : "♡"}</button></div>
            <div className="recipe-info"><span className="recipe-category">{r.id < 0 ? `RECETA PERSONALIZADA · ${r.category} · ${r.level}` : `${r.category} · ${r.level}`}</span><h3>{r.name}</h3><p>{r.description}</p><div className="match-row"><span>✓ {r.id < 0 ? `${r.ingredients.length} ingredientes utilizados` : items.length ? `${r.matched} ingredientes` : "Ideal para probar"}</span>{r.id < 0 ? <small>{r.extras?.length ? `Opcionales: ${r.extras.join(", ")}` : "Con tus ingredientes"}</small> : r.extras?.length ? <small>Opcional: {r.extras.join(", ")}</small> : <small>Sin extras</small>}</div><div className="card-actions"><button className="view-recipe" onClick={() => startRecipe(r)}>Ver receta <span>→</span></button><button className="share-button" aria-label="Compartir receta" onClick={() => share(r)}>↗</button></div></div>
          </article>)}
        </div>
        {results.length === 0 && <div className="empty-state"><span>🥕</span><h3>Todavía no encontramos coincidencias</h3><p>Todavía no hay una combinación culinaria coherente para todos esos ingredientes. Probá revisar la lista o sumar un ingrediente que los una.</p></div>}
      </section>

      {history.length > 0 && <section className="history-section" aria-label="Historial de recetas"><div className="section-heading"><div><span className="eyebrow">TU ACTIVIDAD</span><h2>Recetas recientes</h2><p>Volvé a abrir las últimas diez recetas que consultaste.</p></div><button className="clear-button" onClick={() => setHistory([])}>Borrar historial</button></div><div className="history-list">{history.map((recipe) => <button type="button" key={recipe.id} onClick={() => startRecipe(recipe)}>{recipe.emoji} {recipe.name}<span>{recipe.time} min</span></button>)}</div></section>}

      {shoppingList.length > 0 && <section className="shopping-section" aria-label="Lista de compras"><div className="section-heading"><div><span className="eyebrow">TU LISTA</span><h2>Lista de compras</h2><p>{shoppingList.length} ingrediente(s) guardado(s) en este dispositivo</p></div><button className="clear-button" onClick={() => setShoppingList([])}>Vaciar lista</button></div><ul>{shoppingList.map((item) => <li key={item}><span>{item}</span><button type="button" aria-label={`Quitar ${item}`} onClick={() => setShoppingList((old) => old.filter((value) => value !== item))}>×</button></li>)}</ul></section>}

      {installHelp && <div className="install-help-backdrop" onClick={() => setInstallHelp(false)}><section className="install-help" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setInstallHelp(false)}>×</button><h3>Instalá Cocina Mágica</h3><p>Desde el menú de tu navegador elegí <b>“Instalar aplicación”</b> o <b>“Agregar a pantalla principal”</b>. Si todavía no aparece esa opción, probá nuevamente cuando la página termine de cargar.</p><button className="view-recipe" onClick={() => setInstallHelp(false)}>Entendido</button></section></div>}\n      <footer><a className="brand footer-brand" href="#"><span className="brand-mark">✳</span><span>COCINA <b>MÁGICA</b></span></a><p>Hecho para disfrutar más el momento de cocinar.</p><span>© 2026 COCINA MÁGICA</span></footer>

      {active && <div className="modal-backdrop" role="presentation" onClick={() => setActive(null)}><section className="recipe-modal" role="dialog" aria-modal="true" aria-label={active.name} onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setActive(null)}>×</button><div className={`modal-visual ${active.color}`}>{active.emoji}</div><span className="recipe-category">{active.category} · {active.level} · {active.time} min</span><h2>{active.name}</h2><p className="modal-description">{active.description}</p><div className="recipe-meta"><span>⏱ Preparación: {active.prepTime ?? active.time} min</span>{active.cookTime ? <span>🔥 Cocción: {active.cookTime} min</span> : null}<span>🍽️ Porciones: {selectedServings}</span></div><div className="serving-controls"><span>Ajustar porciones</span><button type="button" onClick={() => setSelectedServings((value) => Math.max(1, value - 1))} disabled={selectedServings <= 1} aria-label="Reducir porciones">−</button><b>{selectedServings}</b><button type="button" onClick={() => setSelectedServings((value) => Math.min(20, value + 1))} disabled={selectedServings >= 20} aria-label="Aumentar porciones">+</button></div><div className="modal-ingredients"><h3>Ingredientes y cantidades</h3><ul>{active.ingredients.map((i, idx) => <li key={i}>✓ <b>{scaleAmount(active.amounts?.[idx] ?? "A gusto", selectedServings / (active.servings ?? 2))}</b> {i}{substitutesFor(i).length > 0 ? <small className="substitution-note">Alternativas posibles: {substitutesFor(i).join(", ")}. Pueden cambiar la textura o el sabor según la receta.</small> : null}</li>)}</ul><button type="button" className="secondary-button" onClick={() => addRecipeToShoppingList(active)}>Agregar ingredientes a la lista de compras</button>{active.extras?.length ? <p className="optional-ingredients">Opcionales: {active.extras.join(", ")}</p> : null}{active.missing?.length ? <p className="optional-ingredients">Faltantes necesarios: {active.missing.join(", ")}</p> : null}</div><div className="food-safety"><h3>Seguridad alimentaria</h3><p>Separá siempre los alimentos crudos de los cocidos y usá utensilios limpios. Cociná completamente carnes, pollo, pescado y huevos; como referencia general, ANMAT recomienda que el centro de los alimentos alcance 70 °C. Recalentá las comidas hasta 74 °C y no dejes alimentos cocidos más de 2 horas a temperatura ambiente.</p><a href="https://www.argentina.gob.ar/sites/default/files/anmat_manual_ma_2025.pdf" target="_blank" rel="noreferrer">Consultar la guía de manipulación segura de ANMAT ↗</a></div><div className="steps-head"><h3>¡Vamos paso a paso!</h3><span>{step + 1} de {active.steps.length}</span></div><div className="step-progress"><i style={{ width: `${((step + 1) / active.steps.length) * 100}%` }} /></div><div className="current-step"><span>PASO {step + 1}</span><p>{active.steps[step]}</p></div><div className="modal-actions"><button className="secondary-button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Anterior</button>{step < active.steps.length - 1 ? <button className="view-recipe next-step" onClick={() => setStep((s) => s + 1)}>Siguiente paso →</button> : <button className="view-recipe next-step" onClick={() => setActive(null)}>¡A disfrutar! ✓</button>}</div><button className="modal-share" onClick={() => share(active)}>Compartir receta ↗</button></section></div>}
    </main>
  );
}