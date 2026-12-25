"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Plan = { id:string; code:string; name:string; description:string|null; duration_days:number; amount_ars:number; regular_amount_ars:number|null; promo_label:string|null; promo_campaign_id:string|null };
type Payment = { id:string; amount_ars:number; status:string; submitted_at:string; reference_code:string|null };
const money = (value:number) => new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(value);

export default function MembershipPage() {
  const [plans,setPlans] = useState<Plan[]>([]);
  const [selected,setSelected] = useState("");
  const [file,setFile] = useState<File|null>(null);
  const [reference,setReference] = useState("");
  const [payments,setPayments] = useState<Payment[]>([]);
  const [userEmail,setUserEmail] = useState("");
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [aliasCopied,setAliasCopied] = useState(false);

  useEffect(() => {
    let active=true;
    const supabase=createClient();
    Promise.all([
      supabase.auth.getUser(),
      supabase.from("membership_plans").select("id,code,name,description,duration_days,amount_ars,regular_amount_ars,promo_label,promo_campaign_id").eq("enabled",true).order("sort_order"),
      supabase.from("membership_payment_submissions").select("id,amount_ars,status,submitted_at,reference_code").order("submitted_at",{ascending:false}).limit(10)
    ]).then(([auth,planResult,paymentResult])=>{
      if(!active)return;
      setUserEmail(auth.data.user?.email || "");
      setPlans((planResult.data||[]) as Plan[]);
      setPayments((paymentResult.data||[]) as Payment[]);
      if(planResult.data?.length)setSelected((planResult.data[0] as Plan).code);
      setLoading(false);
      if(!auth.data.user)setMessage("Para contratar, primero creá tu cuenta gratuita o ingresá.");
      if(planResult.error)setMessage("No pudimos cargar los planes. Intentá nuevamente.");
    }).catch(()=>{if(active){setLoading(false);setMessage("No pudimos cargar la información.");}});
    return ()=>{active=false;};
  },[]);

  async function copyAlias(){
    try { await navigator.clipboard.writeText("lukas.carpi"); setAliasCopied(true); }
    catch { setMessage("Copiá manualmente el alias lukas.carpi de Mercado Pago."); }
  }

  async function submit(event:FormEvent){
    event.preventDefault(); setMessage("");
    if(!userEmail){setMessage("Iniciá sesión para continuar.");return;}
    if(!file){setMessage("Adjuntá el comprobante de transferencia.");return;}
    if(file.size>5*1024*1024){setMessage("El comprobante debe pesar hasta 5 MB.");return;}
    if(!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type)){setMessage("Usá una imagen JPG, PNG, WebP o un PDF.");return;}
    setBusy(true);
    const supabase=createClient();
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){setBusy(false);setMessage("Tu sesión venció. Volvé a ingresar.");return;}
    const ext=file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g,"") || "jpg";
    const path=user.id+"/"+crypto.randomUUID()+"."+ext;
    const uploaded=await supabase.storage.from("membership-receipts").upload(path,file,{contentType:file.type,upsert:false});
    if(uploaded.error){setBusy(false);setMessage("No pudimos subir el comprobante. Revisá tu conexión e intentá otra vez.");return;}
    const result=await supabase.rpc("submit_membership_payment",{
      p_plan_code:selected,p_receipt_path:path,p_reference_code:reference.trim()||null
    });
    setBusy(false);
    if(result.error){
      setMessage(result.error.message==="promotion_sold_out"?"La promoción de los primeros 100 usuarios ya se completó. Elegí el plan mensual o consultá otra opción.":result.error.message==="payment_already_reviewed"?"Ya existe una solicitud en curso. Revisá el estado de tu pago.":"No pudimos registrar la solicitud. Si el comprobante se cargó, contactá con soporte antes de volver a enviarlo.");
      return;
    }
    setMessage("¡Comprobante recibido! Tu solicitud quedó pendiente de verificación. La membresía se activará cuando se confirme el pago.");
    const refreshed=await supabase.from("membership_payment_submissions").select("id,amount_ars,status,submitted_at,reference_code").order("submitted_at",{ascending:false}).limit(10);
    setPayments((refreshed.data||[]) as Payment[]);
    setFile(null);setReference("");
  }

  return <main style={{minHeight:"100vh",background:"#fffaf3",color:"#30271f",padding:"26px 16px 60px"}}>
    <section style={{maxWidth:900,margin:"0 auto"}}>
      <Link href="/" style={{color:"#9b6036",textDecoration:"none"}}>← Volver a Cocina Mágica</Link>
      <header style={{textAlign:"center",padding:"30px 0 20px"}}>
        <img src="/images/cocina-magica-header.webp" alt="Cocina Mágica" style={{width:"100%",maxWidth:680,borderRadius:20,objectFit:"cover"}}/>
        <h1 style={{fontSize:32,margin:"22px 0 8px"}}>Elegí tu membresía</h1>
        <p style={{color:"#75685d",maxWidth:620,margin:"0 auto",lineHeight:1.6}}>Accedé al recetario completo y al buscador que transforma los ingredientes que tenés en casa en ideas para cocinar.</p>
      </header>
      {loading?<p>Cargando planes…</p>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:14}}>
        {plans.map(plan=><button type="button" key={plan.code} onClick={()=>setSelected(plan.code)} style={{textAlign:"left",padding:18,borderRadius:16,border:selected===plan.code?"2px solid #a65f32":"1px solid #e6d8c9",background:selected===plan.code?"#fff1df":"white",color:"#30271f",cursor:"pointer"}}>
          {plan.promo_campaign_id&&<span style={{display:"inline-block",fontSize:11,fontWeight:800,color:"#9b5428",marginBottom:8}}>PROMO PRIMEROS 100</span>}
          <strong style={{display:"block",fontSize:19}}>{plan.name}</strong>
          <strong style={{display:"block",fontSize:27,margin:"8px 0"}}>{money(Number(plan.amount_ars))}</strong>
          {plan.regular_amount_ars&&Number(plan.regular_amount_ars)>Number(plan.amount_ars)&&<span style={{display:"block",fontSize:13,color:"#86796e",textDecoration:"line-through"}}>Precio regular {money(Number(plan.regular_amount_ars))}</span>}
          {plan.promo_label&&<span style={{display:"block",fontSize:13,color:"#9b5428",fontWeight:700,marginTop:6}}>{plan.promo_label}</span>}
          <span style={{display:"block",fontSize:13,color:"#75685d",marginTop:8}}>{plan.description}</span>
        </button>)}
      </div>}
      <section style={{marginTop:24,padding:22,borderRadius:18,background:"white",border:"1px solid #eee0d1"}}>
        <h2 style={{fontSize:21,marginTop:0}}>Cómo pagar por Mercado Pago</h2>
        <p style={{color:"#75685d",lineHeight:1.5}}>Transferí el importe del plan elegido al siguiente alias. Después adjuntá el comprobante para que podamos verificarlo.</p>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap",padding:14,borderRadius:12,background:"#fff7ed"}}>
          <div><small style={{color:"#75685d"}}>ALIAS MERCADO PAGO</small><strong style={{display:"block",fontSize:23,letterSpacing:1}}>lukas.carpi</strong></div>
          <button type="button" onClick={copyAlias} style={{padding:"11px 16px",border:0,borderRadius:9,background:"#a65f32",color:"white",fontWeight:700}}>{aliasCopied?"Copiado":"Copiar alias"}</button>
        </div>
        <p style={{fontSize:13,color:"#75685d",marginBottom:0}}>El pago no se acredita automáticamente. La membresía se activa después de la revisión del comprobante.</p>
      </section>
      <section style={{marginTop:18,padding:22,borderRadius:18,background:"white",border:"1px solid #eee0d1"}}>
        <h2 style={{fontSize:21,marginTop:0}}>Enviar comprobante</h2>
        {userEmail?<p style={{color:"#75685d"}}>Solicitud asociada a: <strong>{userEmail}</strong></p>:<p>Ingresá a tu cuenta para enviar el comprobante. <Link href="/cuenta">Crear cuenta o ingresar</Link></p>}
        <form onSubmit={submit} style={{display:"grid",gap:13}}>
          <label style={{display:"grid",gap:6}}>Plan seleccionado
            <select value={selected} onChange={e=>setSelected(e.target.value)} required style={{padding:12,border:"1px solid #dfd4c8",borderRadius:9}}>
              {plans.map(p=><option key={p.code} value={p.code}>{p.name} · {money(Number(p.amount_ars))}</option>)}
            </select>
          </label>
          <label style={{display:"grid",gap:6}}>Comprobante (JPG, PNG, WebP o PDF; máximo 5 MB)
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setFile(e.target.files?.[0]||null)} required/>
          </label>
          <label style={{display:"grid",gap:6}}>Código o referencia de transferencia (opcional)
            <input value={reference} onChange={e=>setReference(e.target.value)} maxLength={120} placeholder="Número de operación" style={{padding:12,border:"1px solid #dfd4c8",borderRadius:9}}/>
          </label>
          <button type="submit" disabled={busy||!userEmail||!plans.length} style={{padding:14,border:0,borderRadius:10,background:"#a65f32",color:"white",fontWeight:800,opacity:busy||!userEmail?0.55:1}}>{busy?"Enviando comprobante…":"Enviar comprobante de pago"}</button>
        </form>
        {message&&<p role="status" style={{marginTop:14,color:"#80512f",lineHeight:1.5}}>{message}</p>}
      </section>
      {payments.length>0&&<section style={{marginTop:18,padding:22,borderRadius:18,background:"white",border:"1px solid #eee0d1"}}>
        <h2 style={{fontSize:20,marginTop:0}}>Mis solicitudes</h2>
        {payments.map(p=><div key={p.id} style={{display:"flex",justifyContent:"space-between",gap:12,padding:"10px 0",borderBottom:"1px solid #eee0d1"}}>
          <span>{money(Number(p.amount_ars))} · {new Date(p.submitted_at).toLocaleDateString("es-AR")}</span>
          <strong>{p.status==="pending"?"Pendiente":p.status==="approved"?"Aprobado":p.status==="expired"?"Reserva vencida":"Rechazado"}</strong>
        </div>)}
      </section>}
      <nav aria-label="Información legal" style={{display:"flex",flexWrap:"wrap",gap:16,marginTop:28,paddingTop:18,borderTop:"1px solid #eee0d1",fontSize:13}}>
        <Link href="/privacidad">Política de privacidad</Link><Link href="/terminos">Términos y condiciones</Link><Link href="/contacto">Contacto</Link>
      </nav>
    </section>
  </main>;
}
