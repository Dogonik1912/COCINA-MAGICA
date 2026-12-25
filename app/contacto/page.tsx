import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Contacto | Cocina Mágica",
  description: "Contactá al equipo de Cocina Mágica para consultas, soporte y privacidad.",
  robots: { index: true, follow: true },
};

const email = "cocinamagicapromoapp@gmail.com";

export default function ContactPage() {
  return (
    <main style={{minHeight:"100vh",background:"#fffaf3",color:"#30271f",padding:"32px 18px 64px"}}>
      <section style={{maxWidth:720,margin:"7vh auto",background:"#fff",padding:"clamp(24px,5vw,44px)",borderRadius:22,boxShadow:"0 12px 40px #55331b12",lineHeight:1.7}}>
        <Link href="/" style={{color:"#9b6036",textDecoration:"none"}}>← Volver a Cocina Mágica</Link>
        <p style={{marginTop:28,letterSpacing:2,fontSize:12,color:"#9b6036",fontWeight:800}}>ESTAMOS PARA AYUDARTE</p>
        <h1 style={{fontSize:"clamp(32px,5vw,44px)",lineHeight:1.15}}>Contacto</h1>
        <p>¿Tenés una consulta sobre recetas, tu cuenta, una membresía o el funcionamiento de Cocina Mágica? Escribinos y contanos cómo podemos ayudarte.</p>
        <div style={{padding:20,borderRadius:16,background:"#fff7ed",margin:"24px 0"}}>
          <span style={{display:"block",fontSize:12,fontWeight:800,letterSpacing:1,color:"#9b6036"}}>CORREO DE CONTACTO</span>
          <a href={`mailto:${email}`} style={{fontSize:"clamp(18px,4vw,23px)",fontWeight:800,color:"#75451f",overflowWrap:"anywhere"}}>{email}</a>
        </div>
        <p><strong>Responsable:</strong> Salvador Lucas Brito.</p>
        <p><strong>Domicilio:</strong> Ruta Nacional 35, km 3300, San Salvador de Jujuy, CP 4600, provincia de Jujuy, Argentina.</p>
        <p>Para consultas sobre el uso y tratamiento de datos personales, escribí al mismo correo indicando “Privacidad” en el asunto.</p>
        <nav aria-label="Información legal" style={{display:"flex",flexWrap:"wrap",gap:16,borderTop:"1px solid #eee0d1",marginTop:32,paddingTop:20,fontSize:14}}>
          <Link href="/privacidad">Privacidad</Link><Link href="/terminos">Términos y condiciones</Link><Link href="/contacto">Contacto</Link>
        </nav>
      </section>
    </main>
  );
}
