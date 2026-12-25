"use client";

import { useEffect,useState } from "react";
import Link from "next/link";

type Payment={payment_id:string;user_id:string;user_email:string;plan_name:string;plan_code:string;amount_ars:number;status:string;submitted_at:string;reference_code:string|null;receipt_url:string|null};
type Campaign={title:string;max_slots:number;reserved_slots:number;approved_slots:number;active:boolean};
const money=(v:number)=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(v);

export default function AdminPage(){
 const [payments,setPayments]=useState<Payment[]>([]);
 const [campaign,setCampaign]=useState<Campaign|null>(null);
 const [busy,setBusy]=useState("");
 const [message,setMessage]=useState("Cargando administración…");
 async function load(){
  const r=await fetch("/api/admin/payments",{cache:"no-store"});
  const data=await r.json();
  if(!r.ok){setMessage(data.error||"No autorizado. Ingresá con el correo administrador confirmado.");return;}
  setPayments(data.payments||[]);setCampaign(data.campaign||null);setMessage("");
 }
 useEffect(()=>{load().catch(()=>setMessage("No pudimos cargar la administración."));},[]);
 async function review(paymentId:string,approve:boolean){
  const note=window.prompt(approve?"Nota interna (opcional):":"Motivo del rechazo (opcional):")||"";
  setBusy(paymentId);setMessage("");
  const r=await fetch("/api/admin/payments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({paymentId,approve,note})});
  const data=await r.json();setBusy("");
  if(!r.ok){setMessage(data.error||"No se pudo revisar el pago.");return;}
  setMessage(approve?"Pago aprobado y membresía activada.":"Pago rechazado; se liberó el cupo promocional si correspondía.");
  await load();
 }
 async function togglePromo(){
  if(!campaign)return;
  setBusy("promo");
  const r=await fetch("/api/admin/promo",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({active:!campaign.active})});
  const data=await r.json();setBusy("");
  if(!r.ok){setMessage(data.error||"No se pudo cambiar la promoción.");return;}
  await load();
 }
 const pending=payments.filter(p=>p.status==="pending");
 return <main style={{minHeight:"100vh",background:"#fffaf3",color:"#30271f",padding:"28px 16px 60px"}}>
  <section style={{maxWidth:1000,margin:"0 auto"}}>
   <Link href="/" style={{color:"#9b6036",textDecoration:"none"}}>← Cocina Mágica</Link>
   <h1 style={{fontSize:30,marginBottom:4}}>Administración privada</h1>
   <p style={{color:"#75685d"}}>Pagos, comprobantes y promoción de lanzamiento. Acceso exclusivo para el correo administrador verificado.</p>
   {message&&<p role="status" style={{padding:12,background:"#fff1df",borderRadius:10}}>{message}</p>}
   {campaign&&<section style={{padding:18,background:"white",border:"1px solid #eee0d1",borderRadius:16,margin:"18px 0"}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:14,flexWrap:"wrap",alignItems:"center"}}>
     <div><h2 style={{margin:"0 0 8px",fontSize:20}}>{campaign.title}</h2><strong>{campaign.approved_slots+campaign.reserved_slots} / {campaign.max_slots} cupos ocupados</strong><p style={{margin:"5px 0",color:"#75685d"}}>{campaign.approved_slots} aprobados · {campaign.reserved_slots} reservados pendientes</p></div>
     <button onClick={togglePromo} disabled={busy==="promo"} style={{padding:"11px 16px",border:0,borderRadius:9,background:campaign.active?"#a65f32":"#426b4c",color:"white",fontWeight:700}}>{campaign.active?"Pausar promoción":"Activar promoción"}</button>
    </div>
   </section>}
   <h2 style={{fontSize:22}}>Solicitudes de pago ({pending.length} pendientes)</h2>
   {payments.length===0?<p>No hay solicitudes registradas.</p>:<div style={{display:"grid",gap:14}}>
    {payments.map(p=><article key={p.payment_id} style={{padding:18,borderRadius:15,background:"white",border:"1px solid #eee0d1"}}>
     <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
      <div><strong>{p.user_email}</strong><div style={{color:"#75685d",fontSize:14,marginTop:5}}>{p.plan_name} · {new Date(p.submitted_at).toLocaleString("es-AR")}</div><div style={{fontSize:20,fontWeight:800,marginTop:8}}>{money(Number(p.amount_ars))}</div>{p.reference_code&&<div style={{fontSize:13,color:"#75685d"}}>Referencia: {p.reference_code}</div>}</div>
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
