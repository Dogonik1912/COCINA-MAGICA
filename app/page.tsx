"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

type Recipe = {
  id: number; name: string; category: string; time: number; level: string;
  ingredients: string[]; amounts?: string[]; extras?: string[]; description: string; steps: string[]; prepTime?: number; cookTime?: number; servings?: number;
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
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [active, setActive] = useState<Recipe | null>(null);
  const [step, setStep] = useState(0);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [photoName, setPhotoName] = useState("");
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installHelp, setInstallHelp] = useState(false);
  useEffect(() => { const capture = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent); }; window.addEventListener("beforeinstallprompt", capture); window.addEventListener("appinstalled", () => { setInstallPrompt(null); setInstallHelp(false); }); return () => window.removeEventListener("beforeinstallprompt", capture); }, []);
  const fileRef = useRef<HTMLInputElement>(null);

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

  const generatedRecipes = useMemo((): Recipe[] => {
    if (!items.length) return [];
    const words = items.map(normalize);
    const has = (...terms: string[]) => words.some((item) => terms.some((term) => item.includes(normalize(term))));
    const chosen = items.join(", ");
    const tapas = has("tapa de empanada", "tapas de empanada", "masa de empanada", "discos de empanada", "tapas");
    const ricotta = has("ricota", "ricotta");
    const cheese = has("queso", "muzarella", "mozzarella", "cremoso", "port salut");
    const tomato = has("tomate", "tomates", "tomate cherry");
    const egg = has("huevo", "huevos");
    const pasta = has("fideos", "pasta", "ravioles", "ñoquis");
    const rice = has("arroz");
    const potato = has("papa", "patata");
    const fruit = has("banana", "manzana", "pera", "durazno", "frutilla", "ciruela", "uva", "naranja");
    const sweet = fruit || has("azucar", "miel", "chocolate", "dulce", "membrillo");
    let pair: [Omit<Recipe, "id" | "ingredients" | "amounts" | "description">, Omit<Recipe, "id" | "ingredients" | "amounts" | "description">];

    if (tapas && (ricotta || cheese || tomato)) {
      pair = [
        { name: "Empanaditas cremosas de ricota, queso y tomate", category: "Cena", time: 30, level: "Fácil", extras: ["orégano o albahaca, si tenés"], steps: ["Cortá el tomate en cubitos pequeños y, si está muy jugoso, retirale parte de las semillas para que el relleno no humedezca las tapas.", "Mezclá la ricota con el queso desmenuzado o rallado. Incorporá el tomate y, si tenés, orégano, pimienta o albahaca.", "Probá el relleno y agregá sal solo si hace falta. Colocá una cucharada en cada tapa, sin llegar a los bordes.", "Humedecé el borde con un poquito de agua, cerrá las empanaditas y hacé el repulgue. No las rellenes de más.", "Acomodalas en una placa apenas aceitada y horneá a 200 °C durante 15 a 20 minutos, hasta que estén doradas. Dejá reposar unos minutos antes de servir."], emoji: "🥟", color: "peach" },
        { name: "Canastitas caprese de ricota", category: "Merienda", time: 35, level: "Intermedio", extras: ["albahaca u orégano, opcional"], steps: ["Precalentá el horno a 190 °C. Aceitá ligeramente moldes para muffins o una fuente pequeña.", "Acomodá cada tapa dentro de un molde formando una canastita, con los bordes sobresaliendo.", "Mezclá la ricota con parte del queso y colocá una porción en cada tapa.", "Agregá tomate en cubitos por encima y terminá con el resto del queso. Condimentá con orégano o albahaca si tenés.", "Horneá entre 18 y 22 minutos, hasta que la masa esté cocida y los bordes dorados. Esperá 5 minutos antes de desmoldar."], emoji: "🧺", color: "yellow" }
      ];
    } else if (tapas) {
      pair = [
        { name: "Empanaditas doradas con tu relleno", category: "Almuerzo", time: 30, level: "Fácil", extras: ["condimentos a elección"], steps: ["Picá o rallá los ingredientes del relleno para que entren bien en las tapas. Si alguno larga mucho líquido, escurrilo.", "Cociná previamente los ingredientes que necesiten cocción y dejá que el relleno se enfríe.", "Poné una cucharada de relleno en cada tapa, humedecé el borde y cerrá haciendo repulgue.", "Colocá las empanadas en una placa aceitada y horneá a 200 °C durante 15 a 20 minutos, hasta dorar."], emoji: "🥟", color: "peach" },
        { name: "Rollitos crocantes de tapas", category: "Merienda", time: 25, level: "Intermedio", extras: ["aceite para pincelar"], steps: ["Cortá las tapas en dos o dejalas enteras según el tamaño.", "Distribuí el relleno en una franja fina, dejando libres los bordes.", "Enrollá o doblá formando paquetitos y sellá los bordes con unas gotas de agua.", "Pincelá con aceite y horneá a 200 °C durante 12 a 18 minutos, girándolos si hace falta, hasta que estén crocantes."], emoji: "🌯", color: "yellow" }
      ];
    } else if (sweet && !has("carne", "pollo", "pescado", "ajo", "cebolla")) {
      pair = [
        { name: "Fruta tibia a la sartén", category: "Postres", time: 15, level: "Fácil", extras: ["canela o miel, opcional"], steps: ["Lavá, pelá si hace falta y cortá la fruta en trozos parejos.", "Ponela en una sartén a fuego bajo con una cucharada de agua.", "Cociná tapado unos minutos, revolviendo con cuidado, hasta que esté tierna pero conserve su forma.", "Si tenés canela o miel, agregá apenas al final y serví tibia."], emoji: "🍎", color: "peach" },
        { name: "Crumble casero de frutas", category: "Postres", time: 30, level: "Intermedio", extras: ["harina, avena, azúcar y manteca si tenés"], steps: ["Cortá la fruta y distribuíla en una fuente pequeña apta para horno.", "Si tenés harina o avena, mezclá 3 cucharadas con 1 cucharada de azúcar y 1 cucharada de manteca hasta formar migas.", "Repartí las migas sobre la fruta. Si no tenés esos extras, horneá la fruta sola con un poco de canela.", "Horneá a 180 °C durante 20 a 25 minutos, hasta que la fruta burbujee y la cubierta esté dorada."], emoji: "🥧", color: "yellow" }
      ];
    } else if (egg && cheese) {
      pair = [
        { name: "Tortilla rellena de queso", category: "Almuerzo", time: 15, level: "Fácil", extras: ["tomate o hierbas, si tenés"], steps: ["Batí los huevos hasta unir claras y yemas. Desmenuzá o rallá el queso.", "Volcá los huevos en una sartén antiadherente apenas aceitada, a fuego bajo.", "Cuando empiecen a cuajar, distribuí el queso en una mitad y doblá la tortilla.", "Cociná de ambos lados hasta que el huevo esté completamente cocido y el queso fundido."], emoji: "🍳", color: "yellow" },
        { name: "Muffins salados de huevo y queso", category: "Merienda", time: 25, level: "Intermedio", extras: ["verduras picadas, opcionales"], steps: ["Precalentá el horno a 180 °C y aceitá moldes pequeños.", "Batí los huevos y mezclalos con el queso. Sumá los demás ingredientes picados finos.", "Repartí la mezcla en los moldes sin llenarlos hasta el borde.", "Horneá de 15 a 18 minutos, hasta que el centro esté firme y el huevo completamente cocido."], emoji: "🧁", color: "peach" }
      ];
    } else if (pasta) {
      pair = [
        { name: "Pasta salteada con tus ingredientes", category: "Almuerzo", time: 20, level: "Fácil", extras: ["aceite y condimentos, si tenés"], steps: ["Cociná la pasta en agua hirviendo hasta que esté al dente y reservá media taza del agua.", "Cortá los demás ingredientes en trozos pequeños y cociná primero los que sean más firmes.", "Sumá la pasta y un chorrito del agua reservada. Mezclá para integrar.", "Terminá de cocinar hasta que todos los ingredientes estén en su punto y serví."], emoji: "🍝", color: "peach" },
        { name: "Gratinado de pasta", category: "Cena", time: 35, level: "Intermedio", extras: ["queso para gratinar, opcional"], steps: ["Cociná la pasta un minuto menos de lo indicado y escurrila.", "Mezclá con los ingredientes disponibles previamente cocidos o cortados pequeños.", "Pasá todo a una fuente para horno y agregá queso por encima si tenés.", "Horneá a 190 °C durante 15 a 20 minutos, hasta que esté caliente y gratinado."], emoji: "🧀", color: "yellow" }
      ];
    } else if (rice) {
      pair = [
        { name: "Arroz salteado a tu manera", category: "Almuerzo", time: 25, level: "Fácil", extras: ["aceite o salsa de soja, opcional"], steps: ["Cociná el arroz en agua hasta que esté tierno y escurrilo si sobra líquido.", "Picá los demás ingredientes pequeños y cociná primero los que requieran más tiempo.", "Agregá el arroz y mezclá a fuego medio para integrar los sabores.", "Cociná completamente cualquier huevo, carne o pescado que hayas agregado y serví."], emoji: "🍚", color: "peach" },
        { name: "Budín salado de arroz", category: "Cena", time: 35, level: "Intermedio", extras: ["huevo o queso para ligar, si tenés"], steps: ["Cociná el arroz hasta que esté tierno y dejalo entibiar.", "Mezclalo con los demás ingredientes picados y cocidos cuando corresponda.", "Si tenés huevo o queso, incorporalo para ayudar a unir la preparación.", "Colocá en una fuente aceitada y horneá a 180 °C durante 20 a 25 minutos, hasta que esté firme y caliente."], emoji: "🥘", color: "yellow" }
      ];
    } else if (potato) {
      pair = [
        { name: "Papas rellenas con tus ingredientes", category: "Almuerzo", time: 35, level: "Fácil", extras: ["aceite y condimentos, opcional"], steps: ["Lavá las papas y hervilas o cocinalas al horno hasta que estén tiernas.", "Abrilas a lo largo y ahuecá un poco el centro sin romper la cáscara.", "Mezclá la pulpa con los demás ingredientes; cociná previamente carnes, verduras duras o huevo.", "Rellená las papas y llevalas al horno 8 a 10 minutos para integrar y dorar."], emoji: "🥔", color: "peach" },
        { name: "Pastel gratinado de papas", category: "Cena", time: 40, level: "Intermedio", extras: ["queso para gratinar, opcional"], steps: ["Cociná las papas en rodajas finas hasta que estén apenas tiernas.", "Prepará los otros ingredientes en trozos pequeños y cociná previamente los que lo necesiten.", "Alterná capas de papa y relleno en una fuente aceitada.", "Terminá con queso si tenés y horneá a 190 °C durante 20 minutos, hasta que esté dorado y bien caliente."], emoji: "🥘", color: "yellow" }
      ];
    } else {
      pair = [
        { name: "Salteado personalizado de " + items.slice(0, 2).join(" y "), category: "Almuerzo", time: 20, level: "Fácil", extras: ["aceite y condimentos, si tenés"], steps: ["Lavá y cortá los ingredientes en trozos pequeños y de tamaño parecido.", "Calentá una sartén. Agregá primero los ingredientes más firmes y una cucharada de agua si no tenés aceite.", "Incorporá los ingredientes más tiernos al final y revolvé para que se cocinen parejo.", "Cociná completamente carnes, pescados y huevos. Ajustá la sal si tenés y serví."], emoji: "🍳", color: "green" },
        { name: "Tortilla o medallones de aprovechamiento", category: "Cena", time: 30, level: "Intermedio", extras: ["huevo o harina para ligar, solo si tenés"], steps: ["Picá o rallá los ingredientes para que puedan unirse. Cociná previamente los que no se puedan consumir crudos.", "Si tenés huevo o harina, agregá un poco para ligar; si no, formá una preparación tipo salteado compacto en la sartén.", "Cociná porciones pequeñas a fuego medio-bajo, presionando suavemente para darles forma.", "Dalas vuelta con cuidado y cociná hasta que estén doradas y completamente cocidas por dentro."], emoji: "🥘", color: "peach" }
      ];
    }

    const photoFor = (name: string, index: number) => {
      const n = normalize(name);
      // Cada propuesta recibe una fotografía culinaria propia, elegida por el plato.
      if (n.includes("empanad") || n.includes("rollitos")) return index === 0 ? recipePhotos[14] : recipePhotos[10];
      if (n.includes("canastita") || n.includes("tarta")) return recipePhotos[10];
      if (n.includes("fruta tibia") || n.includes("manzana")) return recipePhotos[22];
      if (n.includes("crumble") || n.includes("budin") || n.includes("muffin")) return n.includes("muffin") ? recipePhotos[4] : recipePhotos[20];
      if (n.includes("tortilla")) return recipePhotos[6];
      if (n.includes("papas rellenas")) return recipePhotos[2];
      if (n.includes("pastel gratinado") || n.includes("pastel de papa")) return recipePhotos[16];
      if (n.includes("pasta") || n.includes("fideo") || n.includes("tallar")) return index === 0 ? recipePhotos[9] : recipePhotos[13];
      if (n.includes("arroz")) return index === 0 ? recipePhotos[15] : recipePhotos[21];
      if (n.includes("salteado")) return index === 0 ? recipePhotos[5] : recipePhotos[8];
      if (n.includes("medallones")) return recipePhotos[1];
      return index === 0 ? recipePhotos[12] : recipePhotos[19];
    };
    return pair.map((recipe, index) => ({
      ...recipe, id: -(index + 1), photo: photoFor(recipe.name, index), ingredients: [...items], amounts: items.map(() => "A gusto"),
      description: `Preparación pensada a partir de tus ingredientes: ${chosen}. No es una receta genérica del catálogo.`
    }));
  }, [items]);

  const results = useMemo(() => {
    const catalog = recipes.map((r) => {
      const matched = r.ingredients.filter((i) => items.some((x) => normalize(x).includes(normalize(i)) || normalize(i).includes(normalize(x))));
      const missing = r.ingredients.filter((i) => !matched.includes(i));
      return { ...r, matched: matched.length, missing };
    }).filter((r) => items.length === 0 || r.matched > 0)
      .filter((r) => category === "Todas" || r.category === category)
      .filter((r) => level === "Todos" || r.level === level)
      .filter((r) => !onlyAvailable || items.length === 0 || r.missing.length === 0)
      .sort((a, b) => b.matched - a.matched || a.time - b.time);
    const personal = generatedRecipes.map((r) => ({ ...r, matched: items.length, missing: [] }));
    return [...personal, ...catalog];
  }, [items, category, level, onlyAvailable, generatedRecipes]);

  const toggleFavorite = (id: number) => setFavorites((old) => old.includes(id) ? old.filter((x) => x !== id) : [...old, id]);
  const startRecipe = (r: Recipe) => { setActive(r); setStep(0); };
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
          <button className="photo-button" onClick={() => fileRef.current?.click()}><span className="photo-icon">▧</span><span><b>Fotografiar ingredientes</b><small>Elegí una foto de tu galería</small></span><span className="photo-arrow">↗</span></button>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="visually-hidden" onChange={(e) => setPhotoName(e.target.files?.[0]?.name ?? "")}/>
          {photoName && <p className="photo-note">Foto seleccionada: <b>{photoName}</b>. El reconocimiento automático se habilitará en una próxima etapa; por ahora agregá los ingredientes manualmente.</p>}
          {items.length > 0 && <div className="ingredient-list"><div className="chips-title">TUS INGREDIENTES <span>{items.length}</span></div><div className="chips">{items.map((item) => <button key={item} className="chip" onClick={() => setItems((old) => old.filter((x) => x !== item))}>{item} <b>×</b></button>)}</div><button className="clear-button" onClick={() => setItems([])}>Limpiar lista</button></div>}
          <button className="search-button" onClick={() => document.getElementById("recipes")?.scrollIntoView({ behavior: "smooth" })}>✦ &nbsp; ¿QUÉ PUEDO COCINAR SIN COMPRAR NADA?</button>
        </div>
      </section>

      <section className="recipes-section" id="recipes">
        <div className="section-heading recipe-heading"><div><span className="eyebrow">SEGUNDO PASO</span><h2>Encontrá tu próxima receta</h2><p>{items.length ? `Ideas según tus ${items.length} ingredientes` : "Explorá ideas para inspirarte y empezá a sumar ingredientes."}</p></div><span className="recipe-count">{results.length} recetas</span></div>
        <div className="filters"><div className="categories">{["Todas", "Desayuno", "Almuerzo", "Merienda", "Cena", "Postres"].map((c) => <button key={c} onClick={() => setCategory(c)} className={category === c ? "category active" : "category"}>{c}</button>)}</div><label className="available-toggle"><input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)}/><span className="switch"></span>Solo con lo que tengo</label></div>
        <div className="level-filters" aria-label="Filtrar por dificultad">{["Todos", "Muy fácil", "Fácil", "Intermedio", "Avanzado"].map((v) => <button key={v} className={level === v ? "level-chip selected" : "level-chip"} onClick={() => setLevel(v)}>{v}</button>)}</div>
        <div className="recipe-grid">
          {results.map((r) => <article className="recipe-card" key={r.id}>
            <div className={`recipe-visual ${r.color}`}><img className="recipe-photo" src={r.photo ?? recipePhotos[r.id]} alt={r.name} loading="lazy" /><span className="time-tag">◷ {r.time} min</span><button className={favorites.includes(r.id) ? "favorite saved" : "favorite"} aria-label="Guardar favorito" onClick={() => toggleFavorite(r.id)}>{favorites.includes(r.id) ? "♥" : "♡"}</button></div>
            <div className="recipe-info"><span className="recipe-category">{r.id < 0 ? `RECETA PERSONALIZADA · ${r.category} · ${r.level}` : `${r.category} · ${r.level}`}</span><h3>{r.name}</h3><p>{r.description}</p><div className="match-row"><span>✓ {r.id < 0 ? `${items.length} ingredientes incluidos` : items.length ? `${r.matched} ingredientes` : "Ideal para probar"}</span>{r.id < 0 ? <small>Receta personalizada</small> : r.extras?.length ? <small>Opcional: {r.extras.join(", ")}</small> : <small>Sin extras</small>}</div><div className="card-actions"><button className="view-recipe" onClick={() => startRecipe(r)}>Ver receta <span>→</span></button><button className="share-button" aria-label="Compartir receta" onClick={() => share(r)}>↗</button></div></div>
          </article>)}
        </div>
        {results.length === 0 && <div className="empty-state"><span>🥕</span><h3>Todavía no encontramos coincidencias</h3><p>Probá agregar otro ingrediente o desactivá «Solo con lo que tengo» para ver recetas con algunos ingredientes extra.</p></div>}
      </section>

      {installHelp && <div className="install-help-backdrop" onClick={() => setInstallHelp(false)}><section className="install-help" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setInstallHelp(false)}>×</button><h3>Instalá Cocina Mágica</h3><p>Desde el menú de tu navegador elegí <b>“Instalar aplicación”</b> o <b>“Agregar a pantalla principal”</b>. Si todavía no aparece esa opción, probá nuevamente cuando la página termine de cargar.</p><button className="view-recipe" onClick={() => setInstallHelp(false)}>Entendido</button></section></div>}\n      <footer><a className="brand footer-brand" href="#"><span className="brand-mark">✳</span><span>COCINA <b>MÁGICA</b></span></a><p>Hecho para disfrutar más el momento de cocinar.</p><span>© 2026 COCINA MÁGICA</span></footer>

      {active && <div className="modal-backdrop" role="presentation" onClick={() => setActive(null)}><section className="recipe-modal" role="dialog" aria-modal="true" aria-label={active.name} onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setActive(null)}>×</button><div className={`modal-visual ${active.color}`}>{active.emoji}</div><span className="recipe-category">{active.category} · {active.level} · {active.time} min</span><h2>{active.name}</h2><p className="modal-description">{active.description}</p><div className="recipe-meta"><span>⏱ Preparación: {active.prepTime ?? active.time} min</span>{active.cookTime ? <span>🔥 Cocción: {active.cookTime} min</span> : null}{active.servings ? <span>🍽️ Porciones: {active.servings}</span> : null}</div><div className="modal-ingredients"><h3>Ingredientes y cantidades</h3><ul>{active.ingredients.map((i, idx) => <li key={i}>✓ <b>{active.amounts?.[idx] ?? "A gusto"}</b> {i}</li>)}</ul>{active.extras?.length ? <p className="optional-ingredients">Opcionales: {active.extras.join(", ")}</p> : null}</div><div className="steps-head"><h3>¡Vamos paso a paso!</h3><span>{step + 1} de {active.steps.length}</span></div><div className="step-progress"><i style={{ width: `${((step + 1) / active.steps.length) * 100}%` }} /></div><div className="current-step"><span>PASO {step + 1}</span><p>{active.steps[step]}</p></div><div className="modal-actions"><button className="secondary-button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Anterior</button>{step < active.steps.length - 1 ? <button className="view-recipe next-step" onClick={() => setStep((s) => s + 1)}>Siguiente paso →</button> : <button className="view-recipe next-step" onClick={() => setActive(null)}>¡A disfrutar! ✓</button>}</div><button className="modal-share" onClick={() => share(active)}>Compartir receta ↗</button></section></div>}
    </main>
  );
}