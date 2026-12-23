"use client";

import { useMemo, useRef, useState } from "react";

type Recipe = {
  id: number; name: string; category: string; time: number; level: string;
  ingredients: string[]; extras?: string[]; description: string; steps: string[];
  emoji: string; color: string;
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
];

const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const suggestions = ["papa", "huevo", "arroz", "fideos", "tomate", "cebolla", "queso", "pollo", "salchicha", "zanahoria", "leche", "harina", "pan", "aceite", "sal"];

export default function Home() {
  const [entry, setEntry] = useState("");
  const [items, setItems] = useState<string[]>([]);
  const [category, setCategory] = useState("Todas");
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [active, setActive] = useState<Recipe | null>(null);
  const [step, setStep] = useState(0);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [photoName, setPhotoName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const addIngredient = (value: string) => {
    const clean = value.trim().replace(/[,;]+$/, "");
    if (!clean) return;
    if (!items.some((x) => normalize(x) === normalize(clean))) setItems((old) => [...old, clean]);
    setEntry("");
  };
  const results = useMemo(() => recipes.map((r) => {
    const matched = r.ingredients.filter((i) => items.some((x) => normalize(x).includes(normalize(i)) || normalize(i).includes(normalize(x))));
    const missing = r.ingredients.filter((i) => !matched.includes(i));
    return { ...r, matched: matched.length, missing };
  }).filter((r) => items.length === 0 || r.matched > 0)
    .filter((r) => category === "Todas" || r.category === category)
    .filter((r) => !onlyAvailable || items.length === 0 || r.missing.length === 0)
    .sort((a, b) => b.matched - a.matched || a.time - b.time), [items, category, onlyAvailable]);

  const toggleFavorite = (id: number) => setFavorites((old) => old.includes(id) ? old.filter((x) => x !== id) : [...old, id]);
  const startRecipe = (r: Recipe) => { setActive(r); setStep(0); };
  const share = (r: Recipe) => {
    const text = `¡Mirá lo que puedo cocinar! ${r.name} — ${r.time} minutos. Encontrala en Cocina Mágica.`;
    if (navigator.share) navigator.share({ title: r.name, text }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Cocina Mágica inicio"><span className="brand-mark">✳</span><span>COCINA <b>MÁGICA</b></span></a>
        <span className="top-note">Ideas ricas, con lo que tenés <span>♡</span></span>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><i /> TU COCINA, TU MAGIA</span>
          <h1>¿Qué cocinamos<br/><em>hoy?</em></h1>
          <p>Contanos qué tenés en casa y te damos ideas ricas para aprovecharlo.</p>
          <div className="hero-tags"><span>✦ Sin complicarte</span><span>✦ Sin gastar de más</span></div>
        </div>
        <div className="hero-art" aria-hidden="true"><div className="sun"></div><div className="plate"><div className="food">🥗</div></div><span className="art-spark spark-one">✳</span><span className="art-spark spark-two">✦</span><span className="art-leaf">⌁</span></div>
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
        <div className="filters"><div className="categories">{["Todas", "Desayuno", "Almuerzo", "Merienda", "Cena"].map((c) => <button key={c} onClick={() => setCategory(c)} className={category === c ? "category active" : "category"}>{c}</button>)}</div><label className="available-toggle"><input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)}/><span className="switch"></span>Solo con lo que tengo</label></div>
        <div className="recipe-grid">
          {results.map((r) => <article className="recipe-card" key={r.id}>
            <div className={`recipe-visual ${r.color}`}><span className="recipe-emoji">{r.emoji}</span><span className="time-tag">◷ {r.time} min</span><button className={favorites.includes(r.id) ? "favorite saved" : "favorite"} aria-label="Guardar favorito" onClick={() => toggleFavorite(r.id)}>{favorites.includes(r.id) ? "♥" : "♡"}</button></div>
            <div className="recipe-info"><span className="recipe-category">{r.category} · {r.level}</span><h3>{r.name}</h3><p>{r.description}</p><div className="match-row"><span>✓ {items.length ? `${r.matched} ingredientes` : "Ideal para probar"}</span>{r.extras?.length ? <small>Opcional: {r.extras.join(", ")}</small> : <small>Sin extras</small>}</div><div className="card-actions"><button className="view-recipe" onClick={() => startRecipe(r)}>Ver receta <span>→</span></button><button className="share-button" aria-label="Compartir receta" onClick={() => share(r)}>↗</button></div></div>
          </article>)}
        </div>
        {results.length === 0 && <div className="empty-state"><span>🥕</span><h3>Todavía no encontramos coincidencias</h3><p>Probá agregar otro ingrediente o desactivá «Solo con lo que tengo» para ver recetas con algunos ingredientes extra.</p></div>}
      </section>

      <footer><a className="brand footer-brand" href="#"><span className="brand-mark">✳</span><span>COCINA <b>MÁGICA</b></span></a><p>Hecho para disfrutar más el momento de cocinar.</p><span>© 2026 COCINA MÁGICA</span></footer>

      {active && <div className="modal-backdrop" role="presentation" onClick={() => setActive(null)}><section className="recipe-modal" role="dialog" aria-modal="true" aria-label={active.name} onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setActive(null)}>×</button><div className={`modal-visual ${active.color}`}>{active.emoji}</div><span className="recipe-category">{active.category} · {active.level} · {active.time} min</span><h2>{active.name}</h2><p className="modal-description">{active.description}</p><div className="modal-ingredients"><h3>Ingredientes</h3><ul>{active.ingredients.map((i) => <li key={i}>✓ {i}</li>)}</ul></div><div className="steps-head"><h3>¡Vamos paso a paso!</h3><span>{step + 1} de {active.steps.length}</span></div><div className="step-progress"><i style={{ width: `${((step + 1) / active.steps.length) * 100}%` }} /></div><div className="current-step"><span>PASO {step + 1}</span><p>{active.steps[step]}</p></div><div className="modal-actions"><button className="secondary-button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Anterior</button>{step < active.steps.length - 1 ? <button className="view-recipe next-step" onClick={() => setStep((s) => s + 1)}>Siguiente paso →</button> : <button className="view-recipe next-step" onClick={() => setActive(null)}>¡A disfrutar! ✓</button>}</div><button className="modal-share" onClick={() => share(active)}>Compartir receta ↗</button></section></div>}
    </main>
  );
}