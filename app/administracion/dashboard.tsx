"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Payment={payment_id:string;user_id:string;user_email:string;plan_name:string;plan_code:string;amount_ars:number;status:string;submitted_at:string;reference_code:string|null;receipt_url:string|null};
type Campaign={title:string;max_slots:number;reserved_slots:number;approved_slots:number;active:boolean};
type PlanMetric={plan_code:string;plan_name:string;active_subscribers:number;total_entitlements:number};
type Subscriber={user_id:string;email:string;plan_name:string|null;plan_code:string|null;starts_at:string;expires_at:string;status:string};
type Metrics={generated_at:string;total_users:number;new_users_today:number;visitors_today:number;visitors_7d:number;visitors_30d:number;plans:PlanMetric[];expiring_soon:number;subscribers:Subscriber[]};
type PhotoCollection={slug:string;name:string;recipe_count:number};
const money=(v:number)=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(v);
const date=(v:string)=>new Date(v).toLocaleDateString("es-AR",{day:"2-digit",month:"short",year:"numeric"});
const card:React.CSSProperties={padding:18,background:"white",border:"1px solid #eee0d1",borderRadius:15};
const muted:React.CSSProperties={color:"#75685d",fontSize:14};

export default function AdminPage(){
 const [payments,setPayments]=useState<Payment[]>([]);
 const [campaign,setCampaign]=useState<Campaign|null>(null);
 const [metrics,setMetrics]=useState<Metrics|null>(null);
 const [busy,setBusy]=useState("");
 const [message,setMessage]=useState("Cargando administración…");
 const [filter,setFilter]=useState("");
 const [photoCollections,setPhotoCollections]=useState<PhotoCollection[]>([]);
 const [photoBusy,setPhotoBusy]=useState(false);
 const [photoMessage,setPhotoMessage]=useState("");
 const [photoProgress,setPhotoProgress]=useState("");
 async function load(){
  setMessage("Actualizando datos…");
  const [p,m]=await Promise.all([fetch("/api/admin/payments",{cache:"no-store"}),fetch("/api/admin/analytics",{cache:"no-store"})]);
  const pd=await p.json();const md=await m.json();
  if(!p.ok){setMessage(pd.error||"No autorizado. Ingresá con el correo administrador confirmado.");return;}
  if(!m.ok){setMessage(md.error||"No se pudieron cargar las estadísticas.");return;}
  setPayments(pd.payments||[]);setCampaign(pd.campaign||null);setMetrics(md);setMessage("");
 }
 useEffect(()=>{load().catch(()=>setMessage("No pudimos cargar la administración."));fetch("/api/international-recipes").then(r=>r.json()).then(data=>{const rows=(data.collections||[]) as PhotoCollection[];setPhotoCollections(rows);}).catch(()=>setPhotoMessage("No se pudo cargar el índice de colecciones."));},[]);
 async function review(paymentId:string,approve:boolean){
  const note=window.prompt(approve?"Nota interna (opcional):":"Motivo del rechazo (opcional):")||"";
  setBusy(paymentId);setMessage("");
  const r=await fetch("/api/admin/payments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({paymentId,approve,note})});
  const data=await r.json();setBusy("");
  if(!r.ok){setMessage(data.error||"No se pudo revisar el pago.");return;}
  setMessage(approve?"Pago aprobado y membresía activada.":"Pago rechazado; se liberó el cupo promocional si correspondía.");
  await load();
 }
 async function prepareRecipePhotos(){
  if(!photoCollections.length||photoBusy)return;
  const batchCount=photoCollections.reduce((sum,item)=>sum+Math.ceil(item.recipe_count/18),0);
  setPhotoBusy(true);setPhotoMessage("");setPhotoProgress("Iniciando preparación automática…");
  let completed=0,stored=0,notFound=0,skipped=0,failed=0,processed=0;
  try{
   for(const collection of photoCollections){
    const pages=Math.ceil(collection.recipe_count/18);
    for(let page=1;page<=pages;page++){
     setPhotoProgress(`Colección ${collection.name} · página ${page}/${pages} · lote ${completed+1} de ${batchCount}`);
     try{
      const response=await fetch("/api/admin/recipe-photos",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({collection:collection.slug,page})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"No se pudo preparar este lote.");
      stored+=Number(data.stored||0);notFound+=Number(data.notFound||0);skipped+=Number(data.skipped||0);processed+=Number(data.processed||0);
      if(Array.isArray(data.errors))failed+=data.errors.length;
     }catch(error){
      failed++;
      setPhotoMessage(`Hubo un problema en ${collection.name}, página ${page}: ${error instanceof Error?error.message:"error de conexión"}. El proceso continúa con el siguiente lote; podés volver a ejecutarlo para reintentar lo pendiente.`);
     }
     completed++;
     setPhotoProgress(`Avance: ${completed} de ${batchCount} lotes · ${stored} fotos guardadas`);
    }
   }
   setPhotoMessage(`Preparación automática finalizada. ${stored} fotografías guardadas · ${notFound} recetas sin fotografía con licencia verificable · ${skipped} ya estaban preparadas · ${failed} incidencias. Si hubo incidencias, podés ejecutar nuevamente para reintentar los lotes que quedaron pendientes.`);
  }finally{
   setPhotoBusy(false);
   setPhotoProgress("");
  }
 }
 const selectedPhotoCollection=photoCollections.find(item=>item.slug===photoCollection);
 const photoTotalPages=Math.max(1,Math.ceil((selectedPhotoCollection?.recipe_count||0)/18));
 async function togglePromo(){
  if(!campaign)return;
  setBusy("promo");
  const r=await fetch("/api/admin/promo",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({active:!campaign.active})});
  const data=await r.json();setBusy("");
  if(!r.ok){setMessage(data.error||"No se pudo cambiar la promoción.");return;}
  await load();
 }
 const pending=payments.filter(p=>p.status==="pending");
 const subscribers=useMemo(()=>metrics?.subscribers.filter(s=>(s.email+" "+(s.plan_name||"")).toLowerCase().includes(filter.toLowerCase()))||[],[metrics,filter]);
 const activeSubscribers=metrics?.plans.reduce((n,p)=>n+p.active_subscribers,0)||0;
 return <main style={{minHeight:"100vh",background:"#fffaf3",color:"#30271f",padding:"24px 14px 60px"}}>
  <section style={{maxWidth:1100,margin:"0 auto"}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
    <Link href="/" style={{color:"#9b6036",textDecoration:"none"}}>← Cocina Mágica</Link>
    <button onClick={()=>load()} disabled={!!busy} style={{padding:"9px 13px",border:"1px solid #d9c5b1",borderRadius:9,background:"white",color:"#65452e",fontWeight:700}}>↻ Actualizar datos</button>
   </div>
   <h1 style={{fontSize:30,marginBottom:4}}>Administración privada</h1>
   <p style={muted}>Estadísticas de uso, usuarios, membresías, vencimientos y pagos. Acceso exclusivo para el correo administrador verificado.</p>
   {message&&<p role="status" style={{padding:12,background:"#fff1df",borderRadius:10}}>{message}</p>}
   {metrics&&<>
    <h2 style={{fontSize:22,margin:"24px 0 12px"}}>Actividad de Cocina Mágica</h2>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12}}>
     {[
      ["Visitas únicas hoy",metrics.visitors_today],
      ["Visitantes últimos 7 días",metrics.visitors_7d],
      ["Visitantes últimos 30 días",metrics.visitors_30d],
      ["Cuentas registradas",metrics.total_users],
      ["Nuevos registros hoy",metrics.new_users_today],
      ["Membresías vigentes",activeSubscribers]
     ].map(([label,value])=><article key={String(label)} style={card}><div style={muted}>{label}</div><div style={{fontSize:30,fontWeight:850,marginTop:5}}>{Number(value).toLocaleString("es-AR")}</div></article>)}
    </div>
    <p style={{...muted,marginTop:8}}>Los visitantes se cuentan por sesión y día, sin guardar nombres, correos ni direcciones IP. El registro de visitas comienza desde la publicación de esta función; no reconstruye visitas anteriores.</p>
    <h2 style={{fontSize:22,margin:"26px 0 12px"}}>Suscriptores por plan</h2>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12}}>
     {metrics.plans.map(p=><article key={p.plan_code} style={card}><div style={muted}>{p.plan_name}</div><div style={{fontSize:28,fontWeight:850,marginTop:4}}>{p.active_subscribers}</div><div style={muted}>vigentes · {p.total_entitlements} membresías emitidas</div></article>)}
     <article style={card}><div style={muted}>Vencen en los próximos 7 días</div><div style={{fontSize:28,fontWeight:850,marginTop:4}}>{metrics.expiring_soon}</div><div style={muted}>Membresías activas próximas a vencer</div></article>
    </div>
    <h2 style={{fontSize:22,margin:"26px 0 12px"}}>Listado de suscriptores y vencimientos</h2>
    <input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Buscar por correo o plan…" style={{width:"100%",boxSizing:"border-box",padding:12,border:"1px solid #ddcbbb",borderRadius:10,marginBottom:12,fontSize:15}}/>
    {subscribers.length===0?<p>No hay membresías para mostrar.</p>:<div style={{display:"grid",gap:10}}>
     {subscribers.map(s=><article key={s.user_id} style={{...card,display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",alignItems:"center"}}>
      <div><strong>{s.email}</strong><div style={muted}>{s.plan_name||"Plan no disponible"} · Inicio: {date(s.starts_at)}</div></div>
      <div style={{textAlign:"right"}}><strong>Vence: {date(s.expires_at)}</strong><div style={{...muted,color:s.status==="active"&&new Date(s.expires_at)>new Date()?"#426b4c":"#a13f32"}}>{s.status==="active"&&new Date(s.expires_at)>new Date()?"Vigente":"Vencida / revocada"}</div></div>
     </article>)}
    </div>}
   </>}
   {campaign&&<section style={{...card,margin:"26px 0 18px"}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:14,flexWrap:"wrap",alignItems:"center"}}>
     <div><h2 style={{margin:"0 0 8px",fontSize:20}}>{campaign.title}</h2><strong>{campaign.approved_slots+campaign.reserved_slots} / {campaign.max_slots} cupos ocupados</strong><p style={{margin:"5px 0",...muted}}>{campaign.approved_slots} aprobados · {campaign.reserved_slots} reservados pendientes</p></div>
     <button onClick={togglePromo} disabled={busy==="promo"} style={{padding:"11px 16px",border:0,borderRadius:9,background:campaign.active?"#a65f32":"#426b4c",color:"white",fontWeight:700}}>{campaign.active?"Pausar promoción":"Activar promoción"}</button>
    </div>
   </section>}
   <section style={{...card,margin:"26px 0 18px"}}>
    <h2 style={{margin:"0 0 8px",fontSize:21}}>Biblioteca de fotografías del recetario</h2>
    <p style={muted}>Preparación automática de toda la biblioteca. Cocina Mágica recorre las colecciones y los lotes, busca fotografías con licencia verificable, las descarga y las guarda con sus créditos y fuentes. No tenés que elegir recetas, páginas ni colecciones.</p>
    <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}>
     <div style={{flex:"1 1 220px"}}><strong style={{fontSize:24}}>{photoCollections.reduce((sum,item)=>sum+item.recipe_count,0).toLocaleString("es-AR")}</strong><div style={muted}>recetas incluidas en {photoCollections.length} colecciones</div></div>
     <button onClick={prepareRecipePhotos} disabled={photoBusy||!photoCollections.length} style={{padding:"13px 18px",border:0,borderRadius:10,background:photoBusy?"#a99a8b":"#7d4b2c",color:"white",fontWeight:800,cursor:photoBusy?"wait":"pointer"}}>{photoBusy?"Preparando toda la biblioteca…":"Preparar todas las fotografías automáticamente"}</button>
    </div>
    {photoBusy&&<p role="status" style={{padding:11,background:"#fff1df",borderRadius:9,marginBottom:0}}>{photoProgress} · No cierres esta página mientras se ejecuta el proceso.</p>}
    {photoMessage&&<p role="status" style={{padding:11,background:"#fff1df",borderRadius:9,marginBottom:0}}>{photoMessage}</p>}
   </section>
   <h2 style={{fontSize:22}}>Solicitudes de pago ({pending.length} pendientes)</h2>
   {payments.length===0?<p>No hay solicitudes registradas.</p>:<div style={{display:"grid",gap:14}}>
    {payments.map(p=><article key={p.payment_id} style={card}>
     <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
      <div><strong>{p.user_email}</strong><div style={{...muted,marginTop:5}}>{p.plan_name} · {new Date(p.submitted_at).toLocaleString("es-AR")}</div><div style={{fontSize:20,fontWeight:800,marginTop:8}}>{money(Number(p.amount_ars))}</div>{p.reference_code&&<div style={{fontSize:13,...muted}}>Referencia: {p.reference_code}</div>}</div>
      <strong>{p.status==="pending"?"Pendiente":p.status==="approved"?"Aprobado":p.status==="expired"?"Reserva vencida":"Rechazado"}</strong>
     </div>
     {p.receipt_url&&<p><a href={p.receipt_url} target="_blank" rel="noreferrer" style={{color:"#9b6036",fontWeight:700}}>Ver comprobante (enlace temporal)</a></p>}
     {p.status==="pending"&&<div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:12}}>
      <button disabled={!!busy} onClick={()=>review(p.payment_id,true)} style={{padding:"10px 14px",border:0,borderRadius:9,background:"#426b4c",color:"white",fontWeight:700}}>Verificar y activar membresía</button>
      <button disabled={!!busy} onClick={()=>review(p.payment_id,false)} style={{padding:"10px 14px",border:"1px solid #b85a4a",borderRadius:9,background:"white",color:"#a13f32",fontWeight:700}}>Rechazar pago</button>
     </div>}
    </article>)}
   </div>}
  </section>
 </main>;
}
