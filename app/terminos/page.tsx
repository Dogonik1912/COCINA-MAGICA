import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Términos y Condiciones | Cocina Mágica",
  description: "Condiciones generales de uso de Cocina Mágica, su buscador de recetas y sus membresías.",
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <main style={{minHeight:"100vh",background:"#fffaf3",color:"#30271f",padding:"32px 18px 64px"}}>
      <article style={{maxWidth:860,margin:"0 auto",background:"#fff",padding:"clamp(22px,5vw,48px)",borderRadius:22,boxShadow:"0 12px 40px #55331b12",lineHeight:1.7}}>
        <Link href="/" style={{color:"#9b6036",textDecoration:"none"}}>← Volver a Cocina Mágica</Link>
        <p style={{marginTop:28,letterSpacing:2,fontSize:12,color:"#9b6036",fontWeight:800}}>INFORMACIÓN LEGAL</p>
        <h1 style={{fontSize:"clamp(30px,5vw,42px)",lineHeight:1.15}}>Términos y Condiciones</h1>
        <p><strong>Última actualización: 25 de diciembre de 2026.</strong></p>
        <p>Estos términos regulan el acceso y uso de Cocina Mágica, disponible en <a href="https://cocina-magica.vercel.app/">cocina-magica.vercel.app</a>. Al utilizar el sitio, aceptás estas condiciones y la <Link href="/privacidad">Política de Privacidad</Link>.</p>

        <h2>1. Servicio</h2>
        <p>Cocina Mágica ofrece herramientas para explorar recetas, consultar ideas a partir de ingredientes, descubrir preparaciones y acceder a funciones asociadas a una cuenta o membresía. Las funciones pueden cambiar, mejorar o dejar de estar disponibles por mantenimiento, seguridad o razones operativas.</p>

        <h2>2. Cuenta y uso responsable</h2>
        <p>Para determinadas funciones necesitás crear una cuenta con un correo electrónico válido y mantener la confidencialidad de tus credenciales. Sos responsable de la actividad realizada desde tu cuenta y de avisarnos si detectás un uso no autorizado. No uses el servicio para actividades ilícitas, interferir con su funcionamiento o intentar acceder a datos o áreas que no te correspondan.</p>

        <h2>3. Recetas e información nutricional</h2>
        <p>Las recetas, cantidades, tiempos, imágenes e información nutricional se ofrecen con fines informativos y de inspiración culinaria. Pueden contener estimaciones, variaciones o errores y no reemplazan el criterio profesional. Revisá ingredientes, alérgenos, conservación y condiciones de higiene; verificá que los alimentos estén en buen estado y que carnes, pescados, huevos y otros productos se cocinen de forma segura. Si tenés una condición médica, alergia o necesidad alimentaria específica, consultá a un profesional competente antes de seguir una recomendación.</p>
        <p>Las fotografías pueden proceder de Wikimedia Commons. Cuando corresponda, se muestra la atribución y la licencia informada por la fuente; consultá la página original para conocer las condiciones específicas de reutilización.</p>

        <h2>4. Acceso gratuito y membresías</h2>
        <p>Algunas funciones pueden tener límites gratuitos y otras pueden requerir una membresía. Los planes disponibles, su duración y el importe aplicable se muestran en la sección de membresías antes de iniciar una solicitud. La disponibilidad y las condiciones concretas son las que se informen en esa pantalla al momento de contratar.</p>
        <p>Actualmente, la solicitud de membresía se realiza mediante transferencia a través del alias de Mercado Pago indicado en la aplicación y el envío de un comprobante. El pago no se acredita automáticamente: la solicitud queda pendiente hasta que se verifique y apruebe. No se activa la membresía por el solo hecho de enviar un archivo. La aplicación no realiza débitos automáticos ni renueva automáticamente una membresía mediante este flujo manual.</p>
        <p>Los importes, promociones, duración, activación, cancelaciones y cualquier devolución se regirán por la información comunicada al momento de la solicitud y por los derechos irrenunciables que reconoce la legislación de defensa del consumidor aplicable. Ante un error o consulta sobre un pago, contactanos antes de repetir la transferencia.</p>
        <p>Las funciones Premium se ofrecen sin publicidad. No existe un sistema de puntos, créditos o recompensas por mirar, hacer clic o interactuar con anuncios.</p>

        <h2>5. Servicios externos</h2>
        <p>El sitio puede apoyarse en proveedores externos para alojamiento, autenticación, almacenamiento, consulta de productos, imágenes, analítica y otras funciones. La disponibilidad de esos servicios depende también de sus respectivos proveedores. El tratamiento de datos se explica en la <Link href="/privacidad">Política de Privacidad</Link>.</p>

        <h2>6. Propiedad intelectual y contenidos</h2>
        <p>La marca, diseño, textos y componentes propios de Cocina Mágica están protegidos por las normas aplicables. Las recetas e imágenes de terceros pueden estar sujetas a derechos o licencias independientes. No elimines atribuciones ni reutilices material de terceros sin respetar su licencia.</p>

        <h2>7. Disponibilidad y responsabilidad</h2>
        <p>Procuramos mantener el servicio disponible y la información actualizada, pero no garantizamos funcionamiento ininterrumpido ni ausencia de errores. En la medida permitida por la ley, no asumimos responsabilidad por decisiones tomadas exclusivamente a partir de recetas, cantidades o estimaciones publicadas, ni por interrupciones atribuibles a proveedores externos. Nada de estos términos limita derechos que la legislación de protección al consumidor no permita excluir.</p>

        <h2>8. Cambios y contacto</h2>
        <p>Podemos actualizar estos términos para reflejar cambios del servicio o de la normativa. La versión vigente estará publicada en esta página. Para consultas, reclamos o asistencia, escribinos desde la página de <Link href="/contacto">Contacto</Link>.</p>
        <nav aria-label="Información legal" style={{display:"flex",flexWrap:"wrap",gap:16,borderTop:"1px solid #eee0d1",marginTop:32,paddingTop:20,fontSize:14}}>
          <Link href="/privacidad">Privacidad</Link><Link href="/terminos">Términos y condiciones</Link><Link href="/contacto">Contacto</Link>
        </nav>
      </article>
    </main>
  );
}
