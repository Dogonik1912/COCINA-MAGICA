"use client";

import { useEffect, useMemo, useState } from "react";
import { franc } from "franc-min";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Collection = { slug:string; name:string; culture:string; recipe_count:number; source_years:string[]; region:string };
type Recipe = { id:string; slug:string; title:string; sourceLanguage?:string; collection:string; collectionName:string; culture:string; region:string; author:string; sourceTitle:string; sourceUrl:string; sourceYear:string; license:string; body:string; ingredients:string[]; steps:string[]; historical:boolean };
type RecipeTranslation = { title:string; ingredients:string[]; steps:string[] };
type Photo = { url:string; credit:string; license:string };
const regions = ["Todas","Asia","Europa","Mediterráneo","América Latina","América del Norte","Caribe","Oceanía","Medio Oriente y Asia","Cocinas de diáspora","Cocinas del mundo"];
const countries:Record<string,string> = {argentina:"Argentina",brazil:"Brasil",chile:"Chile",mexico:"México",guatemala:"Guatemala",spain:"España",italy:"Italia",france:"Francia",portugal:"Portugal",germany:"Alemania",austria:"Austria",poland:"Polonia",czechia:"Chequia",denmark:"Dinamarca",finland:"Finlandia",sweden:"Suecia",norway:"Noruega",netherlands:"Países Bajos",hungary:"Hungría",australia:"Australia",canada:"Canadá",china:"China",philippines:"Filipinas",india:"India",japan:"Japón",turkey:"Turquía","jewish-diaspora":"Diáspora judía","west-indies":"Indias Occidentales","us-louisiana":"Luisiana","united-kingdom":"Reino Unido","american-historical":"Estados Unidos"};
const fmt=(n:number)=>new Intl.NumberFormat("es-AR").format(n);

export default function RecetarioPage(){
 const router=useRouter();
 const [collections,setCollections]=useState<Collection[]>([]);
 const [region,setRegion]=useState("Todas");
 const [collection,setCollection]=useState("");
 const [searchInput,setSearchInput]=useState("");
 const [query,setQuery]=useState("");
 const [recipes,setRecipes]=useState<Recipe[]>([]);
 const [page,setPage]=useState(1);
 const [pages,setPages]=useState(1);
 const [total,setTotal]=useState(0);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const [selected,setSelected]=useState<Recipe|null>(null);
 const [photo,setPhoto]=useState<Photo|null>(null);
 const [photoById,setPhotoById]=useState<Record<string,Photo>>({});
 const [user,setUser]=useState<string|null>(null);
 const [favoriteIds,setFavoriteIds]=useState<string[]>([]);
 const [favorites,setFavorites]=useState<Recipe[]>([]);
 const [showFavorites,setShowFavorites]=useState(false);
 const [saving,setSaving]=useState("");
 const [notice,setNotice]=useState("");
 const [translation,setTranslation]=useState<RecipeTranslation|null>(null);
 const [translationLoading,setTranslationLoading]=useState(false);
 const [translationError,setTranslationError]=useState("");
 const [showTranslated,setShowTranslated]=useState(false);

 useEffect(()=>{
  let active=true;
  fetch("/api/international-recipes").then(r=>r.json()).then(data=>{if(active&&data.collections)setCollections(data.collections);else if(active)setError(data.error||"No se pudo cargar el índice.");}).catch(()=>active&&setError("No se pudo conectar con el recetario."));
  const supabase=createClient();
  supabase.auth.getUser().then(async (result: { data: { user: { id: string } | null } })=>{
   const data=result.data;
   if(!active||!data.user)return;
   setUser(data.user.id);
   const {data:rows}=await supabase.from("user_favorites").select("recipe_id,recipe_data").eq("user_id",data.user.id);
   if(!active||!rows)return;
   const favoriteRows = rows as Array<{ recipe_id: string | number; recipe_data: Recipe | null }>;
   setFavoriteIds(favoriteRows.map((row: { recipe_id: string | number })=>String(row.recipe_id)));
   setFavorites(favoriteRows.map((row: { recipe_data: Recipe | null })=>row.recipe_data).filter((row): row is Recipe=>Boolean(row&&typeof row.title==="string")));
  });
  return()=>{active=false;};
 },[]);

 const filteredCollections=useMemo(()=>collections.filter(item=>region==="Todas"||item.region===region),[collections,region]);
 const totalRecipes=collections.reduce((sum,item)=>sum+item.recipe_count,0);
 const regionTotals=useMemo(()=>collections.reduce<Record<string,number>>((acc,item)=>{acc[item.region]=(acc[item.region]||0)+item.recipe_count;return acc;},{}),[collections]);
 const current=collections.find(item=>item.slug===collection);

 useEffect(()=>{
  if(!collection||showFavorites)return;
  let active=true;setLoading(true);setError("");
  const params=new URLSearchParams({collection:collection,page:String(page)});
  if(query)params.set("q",query);
  fetch("/api/international-recipes?"+params.toString()).then(async r=>({ok:r.ok,data:await r.json()})).then(({ok,data})=>{
   if(!active)return;if(!ok)throw new Error(data.error||"No se pudo cargar la colección.");
   setRecipes(data.recipes||[]);setTotal(data.total||0);setPages(data.pages||1);
  }).catch(err=>active&&setError(err instanceof Error?err.message:"Error de conexión.")).finally(()=>active&&setLoading(false));
  return()=>{active=false;};
 },[collection,page,query,showFavorites]);

 useEffect(()=>{
  setPhoto(selected ? photoById[selected.id] || null : null);
 },[selected,photoById]);

 useEffect(()=>{
  setTranslation(null);setTranslationError("");setShowTranslated(false);
 },[selected?.id]);

 async function toggleFavorite(recipe:Recipe){
  if(!user){router.push("/cuenta");return;}
  const supabase=createClient();setSaving(recipe.id);setNotice("");
  if(favoriteIds.includes(recipe.id)){
   const {error}=await supabase.from("user_favorites").delete().eq("user_id",user).eq("recipe_id",recipe.id);
   if(error)setNotice("No pudimos quitar la receta. Intentá nuevamente.");
   else{setFavoriteIds(old=>old.filter(id=>id!==recipe.id));setFavorites(old=>old.filter(item=>item.id!==recipe.id));setNotice("Receta quitada de tus favoritas.");}
  }else{
   const {error}=await supabase.from("user_favorites").insert({user_id:user,recipe_id:recipe.id,recipe_name:recipe.title,recipe_data:recipe});
   if(error)setNotice("No pudimos guardar la receta. Intentá nuevamente.");
   else{setFavoriteIds(old=>[...old,recipe.id]);setFavorites(old=>[recipe,...old]);setNotice("Receta guardada en Mis recetas favoritas.");}
  }
  setSaving("");
 }

 function openCollection(slug:string){setCollection(slug);setShowFavorites(false);setPage(1);setQuery("");setSearchInput("");setSelected(null);}
 const cards=showFavorites?favorites:recipes;
 const selectedLanguage = selected ? (selected.sourceLanguage || franc([selected.title,selected.body].join("\n"),{minLength:30})) : "und";
 const visibleTitle = selected && showTranslated && translation ? translation.title : selected?.title || "";
 const visibleIngredients = selected && showTranslated && translation ? translation.ingredients : selected?.ingredients || [];
 const visibleSteps = selected && showTranslated && translation ? translation.steps : selected?.steps || [];

 async function translateSelectedRecipe(){
  if(!selected)return;setTranslationLoading(true);setTranslationError("");
  try{
   const response=await fetch("/api/recipes/translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:selected.id,title:selected.title,body:selected.body,ingredients:selected.ingredients,steps:selected.steps})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"No se pudo traducir la receta.");
   setTranslation(data.translation as RecipeTranslation);setShowTranslated(true);
  }catch(error){setTranslationError(error instanceof Error?error.message:"No se pudo traducir la receta.");}
  finally{setTranslationLoading(false);}
 }

 useEffect(()=>{
  if(!cards.length)return;
  let active=true;
  const supabase=createClient();
  const ids=cards.map(recipe=>recipe.id);
  supabase.from("recipe_photo_catalog").select("recipe_id,photo_url,credit,license").in("recipe_id",ids).then(({data,error}: {data: Array<{recipe_id:string;photo_url:string|null;credit:string|null;license:string|null}> | null; error: unknown})=>{
   if(!active||error||!data)return;
   setPhotoById(old=>{
    const next={...old};
    for(const row of data as Array<{recipe_id:string;photo_url:string|null;credit:string|null;license:string|null}>){
     if(row.photo_url)next[row.recipe_id]={url:row.photo_url,credit:row.credit||"Wikimedia Commons",license:row.license||"Licencia en la fuente"};
    }
    return next;
   });
  });
  return()=>{active=false;};
 },[cards]);

 return <main style={{minHeight:"100vh",background:"#fffaf3",color:"#38291f"}}>
  <header className="topbar"><a className="brand" href="/"><span className="brand-mark">✳</span><span>COCINA <b>MÁGICA</b></span></a><div className="header-actions"><a className="install-app" href="/" style={{textDecoration:"none"}}>Inicio</a><a className="install-app" href="/cuenta" style={{textDecoration:"none"}}>Mi cuenta</a></div></header>
  <section style={{maxWidth:1180,margin:"0 auto",padding:"34px 20px 70px"}}>
   <div style={{background:"linear-gradient(120deg,#4b2d1c,#8d5732)",color:"#fff7ed",borderRadius:24,padding:"clamp(24px,5vw,48px)",marginBottom:24}}>
    <div style={{fontSize:12,letterSpacing:2,fontWeight:800,opacity:.8}}>BIBLIOTECA GASTRONÓMICA UNIVERSAL</div>
    <h1 style={{fontSize:"clamp(32px,6vw,54px)",lineHeight:1.05,margin:"12px 0"}}>Libro de recetas</h1>
    <p style={{fontSize:17,maxWidth:720,lineHeight:1.6,margin:0}}>Viajá por las cocinas del mundo. Explorá miles de preparaciones históricas, conocé sus fuentes y guardá tus descubrimientos.</p>
    <div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:22}}>
     <div style={{background:"rgba(255,255,255,.13)",borderRadius:14,padding:"12px 16px"}}><b style={{fontSize:24}}>{fmt(totalRecipes||54843)}</b><div style={{fontSize:12}}>recetas en el archivo</div></div>
     <div style={{background:"rgba(255,255,255,.13)",borderRadius:14,padding:"12px 16px"}}><b style={{fontSize:24}}>{collections.length||31}</b><div style={{fontSize:12}}>colecciones culturales</div></div>
    </div>
   </div>
   <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
    <div><h2 style={{fontSize:25,margin:"0 0 4px"}}>Explorar por región</h2><p style={{margin:0,color:"#806b5c"}}>Elegí una región y después una cocina nacional.</p></div>
    <button onClick={()=>{setShowFavorites(true);setCollection("");setSelected(null);}} style={{border:"1px solid #d8b99b",borderRadius:999,padding:"11px 17px",background:showFavorites?"#7d4b2c":"#fff",color:showFavorites?"white":"#70472d",fontWeight:800,cursor:"pointer"}}>♡ Mis recetas favoritas ({favoriteIds.length})</button>
   </div>
   <div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:12,marginBottom:16}}>
    {regions.map(item=><button key={item} onClick={()=>{setRegion(item);setCollection("");setShowFavorites(false);}} style={{whiteSpace:"nowrap",border:"1px solid #dfc9b4",borderRadius:999,padding:"9px 14px",background:region===item?"#7d4b2c":"#fff",color:region===item?"#fff":"#69462f",fontWeight:700,cursor:"pointer"}}>{item}{item!=="Todas"&&regionTotals[item]?" · "+fmt(regionTotals[item]):""}</button>)}
   </div>
   {showFavorites?<div style={{background:"#fff",border:"1px solid #ead8c6",borderRadius:18,padding:20,marginBottom:20}}><h2 style={{marginTop:0}}>Mis recetas favoritas</h2>{!user&&<p>Iniciá sesión para ver tus recetas guardadas. <a href="/cuenta">Ingresar</a></p>}{user&&favorites.length===0&&<p>Todavía no guardaste recetas. Explorá una cocina y tocá el corazón.</p>}</div>:!collection?<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,245px),1fr))",gap:14}}>
    {filteredCollections.map(item=><button key={item.slug} onClick={()=>openCollection(item.slug)} style={{textAlign:"left",border:"1px solid #ead8c6",borderRadius:18,padding:18,background:"#fff",cursor:"pointer"}}>
     <div style={{fontSize:12,fontWeight:800,color:"#a16a40",letterSpacing:1}}>{item.region}</div><h3 style={{fontSize:19,margin:"8px 0 6px",color:"#4c3020"}}>{countries[item.culture]||item.name}</h3><p style={{margin:"0 0 12px",fontSize:13,color:"#806b5c"}}>{item.name}</p><div style={{fontWeight:800,color:"#89532f"}}>{fmt(item.recipe_count)} recetas históricas →</div>
    </button>)}
   </div>:<div>
    <button onClick={()=>{setCollection("");setQuery("");setSearchInput("");setPage(1);}} style={{border:0,background:"transparent",color:"#8b5734",fontWeight:800,cursor:"pointer",padding:"8px 0 16px"}}>← Todas las cocinas</button>
    <div style={{background:"#fff",border:"1px solid #ead8c6",borderRadius:18,padding:18,marginBottom:18}}>
     <div style={{fontSize:12,fontWeight:800,color:"#a16a40"}}>{current?.region}</div><h2 style={{margin:"6px 0"}}>{countries[current?.culture||""]||current?.name}</h2><p style={{margin:0,color:"#806b5c"}}>{current?.name} · {fmt(current?.recipe_count||0)} registros históricos</p>
     <form onSubmit={e=>{e.preventDefault();setPage(1);setQuery(searchInput.trim());}} style={{display:"flex",gap:8,marginTop:16,flexWrap:"wrap"}}>
      <input value={searchInput} onChange={e=>setSearchInput(e.target.value)} placeholder="Buscar por nombre o ingrediente…" style={{flex:"1 1 220px",minWidth:0,border:"1px solid #dfc9b4",borderRadius:12,padding:"12px 14px",fontSize:15}}/>
      <button type="submit" style={{border:0,borderRadius:12,padding:"12px 18px",background:"#7d4b2c",color:"white",fontWeight:800,cursor:"pointer"}}>Buscar</button>
     </form>
    </div>
   </div>}
   {(collection||showFavorites)&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,260px),1fr))",gap:14,marginTop:18}}>
    {loading&&<p>Cargando recetas…</p>}
    {cards.map(recipe=><article key={recipe.id} style={{background:"#fff",border:"1px solid #ead8c6",borderRadius:18,overflow:"hidden",display:"flex",flexDirection:"column"}}>
     <button onClick={()=>setSelected(recipe)} style={{border:0,padding:0,textAlign:"center",background:"#f2e4d5",cursor:"pointer",minHeight:170,display:"grid",placeItems:"center",color:"#8b6548",overflow:"hidden"}}>{photoById[recipe.id]?.url?<img src={photoById[recipe.id].url} alt={recipe.title} loading="lazy" style={{width:"100%",height:170,objectFit:"cover"}}/>:<span style={{fontSize:13,padding:16}}>{"Fotografía pendiente de preparación"}</span>}</button>{photoById[recipe.id]&&<small style={{padding:"0 14px",color:"#806b5c"}}>Foto: {photoById[recipe.id].credit} · {photoById[recipe.id].license}</small>}
     <div style={{padding:16,display:"flex",flexDirection:"column",gap:8,flex:1}}>
      <div style={{fontSize:11,fontWeight:800,color:"#a16a40"}}>{countries[recipe.culture]||recipe.collectionName} · {recipe.sourceYear||"Histórica"}</div><h3 style={{margin:0,fontSize:18,lineHeight:1.25}}>{recipe.title}</h3><p style={{fontSize:12,color:"#806b5c",margin:0}}>{recipe.ingredients.length?recipe.ingredients.length+" ingredientes registrados":"Transcripción original"}</p>
      <div style={{display:"flex",gap:8,marginTop:"auto",paddingTop:8}}><button onClick={()=>setSelected(recipe)} style={{flex:1,border:0,borderRadius:10,padding:10,background:"#f6eadc",color:"#70472d",fontWeight:800,cursor:"pointer"}}>Ver receta</button><button aria-label="Guardar favorita" disabled={saving===recipe.id} onClick={()=>toggleFavorite(recipe)} style={{border:"1px solid #e2cbb6",borderRadius:10,padding:"8px 13px",background:favoriteIds.includes(recipe.id)?"#fff0e8":"#fff",color:"#9b573a",fontSize:20,cursor:"pointer"}}>{favoriteIds.includes(recipe.id)?"♥":"♡"}</button></div>
     </div>
    </article>)}
   </div>}
   {collection&&!showFavorites&&!loading&&recipes.length===0&&!error&&<p style={{padding:20,background:"#fff",borderRadius:14}}>No encontramos recetas con esa búsqueda.</p>}
   {error&&<p role="alert" style={{padding:14,background:"#fff0e9",borderRadius:12,color:"#9b3928"}}>{error}</p>}
   {collection&&!showFavorites&&pages>1&&<div style={{display:"flex",justifyContent:"center",alignItems:"center",gap:14,marginTop:22}}><button disabled={page<=1||loading} onClick={()=>setPage(p=>p-1)} style={{padding:"10px 16px",borderRadius:10,border:"1px solid #dfc9b4",background:"#fff"}}>Anterior</button><span>Página {page} de {pages} · {fmt(total)} resultados</span><button disabled={page>=pages||loading} onClick={()=>setPage(p=>p+1)} style={{padding:"10px 16px",borderRadius:10,border:"1px solid #dfc9b4",background:"#fff"}}>Siguiente</button></div>}
   {notice&&<p role="status" style={{marginTop:16,color:"#795037",fontWeight:700}}>{notice}</p>}
   <p style={{fontSize:12,color:"#8c796a",marginTop:26,lineHeight:1.6}}>Archivo histórico con autoría, obra, año, procedencia y licencia declarada. Las transcripciones pueden estar en su idioma original y conservar medidas antiguas o incompletas. No se inventan cantidades ni valores nutricionales.</p>
  </section>
  {selected&&<div role="dialog" aria-modal="true" aria-label={selected.title} onClick={()=>setSelected(null)} style={{position:"fixed",inset:0,zIndex:100,background:"rgba(31,20,13,.62)",display:"flex",alignItems:"center",justifyContent:"center",padding:14}}>
   <section onClick={e=>e.stopPropagation()} style={{background:"#fffaf3",borderRadius:20,width:"min(760px,100%)",maxHeight:"92vh",overflowY:"auto",padding:"clamp(18px,4vw,30px)"}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"start"}}><div><div style={{fontSize:12,fontWeight:800,color:"#a16a40"}}>{countries[selected.culture]||selected.collectionName} · {selected.sourceYear}</div><h2 style={{fontSize:27,margin:"6px 0 0"}}>{visibleTitle}</h2></div><button onClick={()=>setSelected(null)} aria-label="Cerrar receta" style={{border:0,background:"#f0e2d4",borderRadius:99,width:38,height:38,fontSize:22,cursor:"pointer"}}>×</button></div>
    {selectedLanguage!=="spa"&&<div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginTop:16}}>{translation?<><button onClick={()=>setShowTranslated(false)} style={{border:"1px solid #d8b99b",borderRadius:10,padding:"9px 13px",background:!showTranslated?"#7d4b2c":"#fff",color:!showTranslated?"#fff":"#70472d",fontWeight:800,cursor:"pointer"}}>Ver original</button><button onClick={()=>setShowTranslated(true)} style={{border:"1px solid #d8b99b",borderRadius:10,padding:"9px 13px",background:showTranslated?"#7d4b2c":"#fff",color:showTranslated?"#fff":"#70472d",fontWeight:800,cursor:"pointer"}}>Ver castellano</button></>:<button disabled={translationLoading} onClick={translateSelectedRecipe} style={{border:0,borderRadius:10,padding:"10px 15px",background:"#7d4b2c",color:"#fff",fontWeight:800,cursor:translationLoading?"wait":"pointer",opacity:translationLoading?0.7:1}}>{translationLoading?"Traduciendo…":"Traducir al castellano"}</button>}{translationError&&<p role="alert" style={{width:"100%",margin:"4px 0",fontSize:13,color:"#9b3928"}}>{translationError}</p>}</div>}
    {photo?<figure style={{margin:"18px 0"}}><img src={photo.url} alt={selected.title} style={{width:"100%",maxHeight:300,objectFit:"cover",borderRadius:14}}/><figcaption style={{fontSize:11,color:"#806b5c",marginTop:6}}>Foto: {photo.credit} · Licencia: {photo.license}</figcaption></figure>:<div style={{marginTop:18,padding:18,borderRadius:14,background:"#f1e5d8",textAlign:"center",color:"#806b5c"}}>{"Esta receta todavía no tiene una fotografía preparada."}</div>}
    <div style={{background:"#fff1df",borderRadius:12,padding:13,fontSize:13,lineHeight:1.55,color:"#70472d",margin:"16px 0"}}>Transcripción histórica. Puede conservar expresiones y medidas de época. Revisá cantidades y técnicas antes de cocinar. No se calculan nutrientes si faltan cantidades verificables.</div>
    <h3>Ingredientes según la fuente</h3>{visibleIngredients.length?<ul style={{paddingLeft:22,lineHeight:1.8}}>{visibleIngredients.map((item,i)=><li key={i}>{item}</li>)}</ul>:<p>No se identificó automáticamente una sección de ingredientes.</p>}
    <h3>Preparación según la fuente</h3>{visibleSteps.length?<ol style={{paddingLeft:22,lineHeight:1.8}}>{visibleSteps.map((item,i)=><li key={i} style={{marginBottom:8}}>{item}</li>)}</ol>:<p>Consultá la transcripción original.</p>}
    <h3>Información nutricional</h3><p>No disponible: no se estiman calorías ni nutrientes sin cantidades y unidades suficientes.</p>
    <div style={{borderTop:"1px solid #ead8c6",paddingTop:14,marginTop:18,fontSize:12,lineHeight:1.7,color:"#806b5c"}}><b>Procedencia y licencia</b><br/>Obra: {selected.sourceTitle}<br/>Autor: {selected.author}<br/>Año: {selected.sourceYear||"No indicado"}<br/>Licencia declarada: {selected.license}<br/>{selected.sourceUrl&&<a href={selected.sourceUrl} target="_blank" rel="noreferrer" style={{color:"#9b6036",fontWeight:800}}>Consultar fuente original ↗</a>}</div>
    <button disabled={saving===selected.id} onClick={()=>toggleFavorite(selected)} style={{width:"100%",marginTop:18,border:0,borderRadius:12,padding:14,background:"#7d4b2c",color:"#fff",fontWeight:800,cursor:"pointer"}}>{favoriteIds.includes(selected.id)?"♥ Guardada · Quitar":"♡ Guardar en Mis recetas favoritas"}</button>
   </section>
  </div>}
 </main>;
}
