"use client";

import { useRef, useState } from "react";

type Product = { code?: string; product_name?: string; brands?: string; quantity?: string; categories?: string; ingredients_text?: string; image_url?: string };
type LookupResult = { product?: Product; products?: Product[]; found?: boolean; source?: string; message?: string };
type BarcodeDetectorLike = { detect: (image: ImageBitmap) => Promise<Array<{ rawValue: string }>> };
type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

const cookingTerms: Array<[string, string[]]> = [
  ["dulce de leche", ["dulce de leche"]],
  ["batata", ["batata", "boniato"]], ["mandioca", ["mandioca", "yuca"]],
  ["berenjena", ["berenjena"]], ["zapallito", ["zapallito"]], ["puerro", ["puerro"]],
  ["repollo", ["repollo", "col"]], ["coliflor", ["coliflor"]], ["pepino", ["pepino"]],
  ["rucula", ["rucula", "rúcula"]], ["remolacha", ["remolacha"]], ["apio", ["apio"]],
  ["chaucha", ["chaucha", "judia verde"]], ["hinojo", ["hinojo"]], ["perejil", ["perejil"]],
  ["cilantro", ["cilantro"]], ["albahaca", ["albahaca"]], ["oregano", ["oregano", "orégano"]],
  ["pimenton", ["pimenton", "pimentón"]], ["comino", ["comino"]],
  ["durazno", ["durazno", "melocoton"]], ["ciruela", ["ciruela"]], ["pomelo", ["pomelo"]],
  ["mandarina", ["mandarina"]], ["anana", ["anana", "piña"]], ["palta", ["palta", "aguacate"]],
  ["membrillo", ["membrillo", "dulce de membrillo"]], ["mani", ["mani", "maní", "cacahuate"]],
  ["almendra", ["almendra", "almendras"]], ["nuez", ["nuez", "nueces"]], ["chia", ["chia", "chía"]],
  ["quinoa", ["quinoa", "quinua"]], ["cebada", ["cebada"]], ["soja", ["soja", "soya"]],
  ["aceituna", ["aceituna", "aceitunas"]], ["sardina", ["sardina", "sardinas"]],
  ["caballa", ["caballa"]], ["langostino", ["langostino", "langostinos"]],
  ["calamar", ["calamar", "rabas"]], ["morcilla", ["morcilla"]], ["chorizo", ["chorizo"]],
  ["panceta", ["panceta", "tocino"]], ["matambre", ["matambre"]], ["asado", ["asado", "costilla"]],
  ["carne picada", ["carne picada", "picada vacuna"]], ["yerba mate", ["yerba mate"]], ["pan rallado", ["pan rallado", "rebozador"]],
  ["leche", ["leche", "milk"]], ["yogur", ["yogur", "yogurt"]], ["queso", ["queso", "mozzarella", "muzarella", "ricota"]],
  ["crema", ["crema de leche", "crema"]], ["manteca", ["manteca", "mantequilla"]],
  ["huevo", ["huevo", "huevos"]], ["pollo", ["pollo", "pechuga"]], ["carne", ["carne vacuna", "carne bovina", "carne picada", "res"]],
  ["cerdo", ["cerdo", "bondiola", "panceta"]], ["pescado", ["pescado", "merluza", "salmon"]], ["atun", ["atun", "atún"]],
  ["salchicha", ["salchicha", "salchichas", "vienissima", "viena"]], ["jamon", ["jamon", "jamón"]],
  ["tomate", ["tomate", "tomates"]], ["papa", ["papa", "papas", "patata"]], ["cebolla", ["cebolla"]],
  ["zanahoria", ["zanahoria"]], ["zapallo", ["zapallo", "calabaza"]], ["morron", ["morron", "morrón", "pimiento"]],
  ["lechuga", ["lechuga"]], ["espinaca", ["espinaca"]], ["acelga", ["acelga"]], ["brocoli", ["brocoli", "brócoli"]],
  ["choclo", ["choclo", "maiz", "maíz"]], ["arveja", ["arveja", "arvejas"]], ["porotos", ["poroto", "porotos", "frijoles"]],
  ["lentejas", ["lenteja", "lentejas"]], ["garbanzos", ["garbanzo", "garbanzos"]],
  ["arroz", ["arroz"]], ["fideos", ["fideos", "pasta", "tallarines", "spaghetti"]], ["harina", ["harina"]],
  ["pan", ["pan", "tostadas"]], ["avena", ["avena"]], ["polenta", ["polenta"]],
  ["banana", ["banana", "bananas", "platano"]], ["manzana", ["manzana"]], ["naranja", ["naranja"]],
  ["limon", ["limon", "limón"]], ["frutilla", ["frutilla", "fresa"]], ["pera", ["pera"]],
  ["azucar", ["azucar", "azúcar"]], ["miel", ["miel"]], ["chocolate", ["chocolate", "cacao"]],
  ["mermelada", ["mermelada"]], ["aceite", ["aceite"]], ["sal", ["sal"]]
];
const ingredientsFromProduct = (product: Product) => {
  const source = [product.product_name, product.categories, product.ingredients_text].filter(Boolean).join(" ").toLocaleLowerCase("es");
  const normalized = source.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "");
  const found = cookingTerms.filter(([, aliases]) => aliases.some((alias) => normalized.includes(alias.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "")))).map(([ingredient]) => ingredient);
  return [...new Set(found)];
};

export default function ProductRecognition({ onAdd }: { onAdd: (value: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Escaneá el código de barras o fotografiá la etiqueta del producto.");
  const [barcode, setBarcode] = useState("");
  const [ocrText, setOcrText] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<string[]>([]);

  const lookup = async (params: { barcode?: string; q?: string }) => {
    const query = new URLSearchParams();
    if (params.barcode) query.set("barcode", params.barcode);
    if (params.q) query.set("q", params.q);
    const response = await fetch(`/api/products?${query.toString()}`, { cache: "no-store" });
    const data = await response.json() as LookupResult;
    if (!response.ok) throw new Error(data.message || "No se pudo consultar el catálogo.");
    const found = data.product ? [data.product] : (data.products || []);
    setProducts(found);
    setSelected([]);
    if (!found.length) setMessage("No encontramos ese producto en el catálogo. Revisá el texto reconocido o agregá el alimento manualmente.");
    else setMessage("Encontramos posibles coincidencias. Confirmá el nombre y la presentación antes de agregarlo.");
  };

  const scanBarcode = async (file: File) => {
    const Detector = (globalThis as typeof globalThis & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
    if (!Detector) return "";
    const bitmap = await createImageBitmap(file);
    try {
      const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "itf"] });
      const codes = await detector.detect(bitmap);
      return codes[0]?.rawValue || "";
    } finally {
      bitmap.close();
    }
  };

  const analyzePhoto = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setMessage("Elegí una imagen válida.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setMessage("La imagen supera los 15 MB. Elegí una foto más liviana.");
      return;
    }
    setBusy(true);
    setProducts([]);
    setOcrText("");
    setMessage("Analizando la etiqueta en este dispositivo…");
    try {
      const code = await scanBarcode(file).catch(() => "");
      if (code) {
        setBarcode(code);
        await lookup({ barcode: code });
        return;
      }
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("spa");
      let text = "";
      try {
        const result = await worker.recognize(file);
        text = result.data.text.replace(/\s+/g, " ").trim();
      } finally {
        await worker.terminate();
      }
      setOcrText(text);
      if (text.length < 4) {
        setMessage("No pudimos leer suficiente texto. Probá una foto frontal, enfocada y con buena luz, o ingresá el código de barras.");
        return;
      }
      const useful = text.split(/[|•·,;]+/).map((part) => part.trim()).filter((part) => part.length >= 3).slice(0, 8).join(" ");
      await lookup({ q: useful || text.slice(0, 100) });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo analizar la foto. Podés ingresar el código o el nombre.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const addSelected = () => {
    const chosen = products.filter((p) => selected.includes(p.code || p.product_name || ""));
    for (const product of chosen) {
      const name = [product.product_name, product.brands, product.quantity].filter(Boolean).join(" ");
      const ingredients = ingredientsFromProduct(product);
      if (ingredients.length) ingredients.forEach(onAdd);
      else if (name) onAdd(name);
    }
    if (chosen.length) {
      setMessage(`Se agregaron ${chosen.length} producto(s) a tu lista de ingredientes.`);
      setSelected([]);
    }
  };

  return (
    <section className="product-recognition">
      <div className="product-recognition-heading"><b>PRODUCTOS ENVASADOS Y MARCAS</b><small>Almacén, lácteos, bebidas, congelados, conservas, snacks y más.</small></div>
      <div className="product-actions">
        <button type="button" className="photo-button" onClick={() => fileRef.current?.click()} disabled={busy}>
          <span className="photo-icon">▦</span><span><b>{busy ? "Analizando producto…" : "Fotografiar código o etiqueta"}</b><small>Lee el código de barras o el texto del envase</small></span><span className="photo-arrow">↗</span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="visually-hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void analyzePhoto(file); }} />
      </div>
      <div className="barcode-row">
        <input aria-label="Código de barras" inputMode="numeric" value={barcode} onChange={(event) => setBarcode(event.target.value.replace(/\D/g, "").slice(0, 14))} placeholder="O escribí el código de barras" />
        <button type="button" className="add-button" disabled={busy || barcode.length < 8} onClick={async () => { setBusy(true); try { await lookup({ barcode }); } catch (error) { setMessage(error instanceof Error ? error.message : "Error de consulta."); } finally { setBusy(false); } }}>Buscar</button>
      </div>
      <p className="product-status" aria-live="polite">{message}</p>
      {ocrText && <details className="ocr-details"><summary>Texto leído de la etiqueta</summary><p>{ocrText}</p><button type="button" onClick={() => void lookup({ q: ocrText.slice(0, 100) })}>Buscar nuevamente con todo el texto</button></details>}
      {products.length > 0 && <div className="product-results">
        {products.map((product, index) => {
          const key = product.code || product.product_name || String(index);
          const name = [product.product_name, product.brands, product.quantity].filter(Boolean).join(" · ");
          return <label className="product-result" key={key}>
            <input type="checkbox" checked={selected.includes(key)} onChange={(event) => setSelected((old) => event.target.checked ? [...old, key] : old.filter((item) => item !== key))} />
            {product.image_url && <img src={product.image_url} alt="" loading="lazy" />}
            <span><b>{name || "Producto sin nombre"}</b>{product.categories && <small>{product.categories}</small>}{product.ingredients_text && <small>Ingredientes: {product.ingredients_text.slice(0, 180)}</small>}</span>
          </label>;
        })}
        <button type="button" className="search-button" disabled={!selected.length} onClick={addSelected}>Agregar productos seleccionados</button>
      </div>}
      <small className="product-disclaimer">Consulta gratuita a Open Food Facts. El catálogo colaborativo puede no contener todos los productos argentinos; si no aparece, podés corregirlo o cargarlo manualmente. La foto se procesa localmente: solo se consulta el código de barras o el texto OCR reconocido. Confirmá siempre que el producto y sus ingredientes sean correctos.</small>
    </section>
  );
}
