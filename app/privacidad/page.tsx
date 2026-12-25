import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Política de Privacidad | Cocina Mágica",
  description: "Información sobre los datos personales, servicios externos y tecnologías utilizadas por Cocina Mágica.",
  robots: { index: true, follow: true },
};

const email = "cocinamagicapromoapp@gmail.com";

export default function PrivacyPage() {
  return (
    <main style={{minHeight:"100vh",background:"#fffaf3",color:"#30271f",padding:"32px 18px 64px"}}>
      <article style={{maxWidth:860,margin:"0 auto",background:"#fff",padding:"clamp(22px,5vw,48px)",borderRadius:22,boxShadow:"0 12px 40px #55331b12",lineHeight:1.7}}>
        <Link href="/" style={{color:"#9b6036",textDecoration:"none"}}>← Volver a Cocina Mágica</Link>
        <p style={{marginTop:28,letterSpacing:2,fontSize:12,color:"#9b6036",fontWeight:800}}>INFORMACIÓN LEGAL</p>
        <h1 style={{fontSize:"clamp(30px,5vw,42px)",lineHeight:1.15}}>Política de Privacidad</h1>
        <p><strong>Última actualización: 25 de diciembre de 2026.</strong></p>
        <p>Esta política explica cómo se tratan los datos personales cuando visitás o utilizás Cocina Mágica, disponible en <a href="https://cocina-magica.vercel.app/">cocina-magica.vercel.app</a>.</p>

        <h2>1. Responsable y contacto</h2>
        <p>Responsable del sitio: <strong>Salvador Lucas Brito</strong>.</p>
        <p>Domicilio informado: Ruta Nacional 35, km 3300, San Salvador de Jujuy, CP 4600, provincia de Jujuy, Argentina.</p>
        <p>Para consultas, solicitudes o ejercicio de derechos relacionados con tus datos: <a href={`mailto:${email}`}>{email}</a>.</p>

        <h2>2. Qué información tratamos</h2>
        <ul>
          <li><strong>Cuenta:</strong> dirección de correo electrónico y datos técnicos necesarios para crear, autenticar y mantener tu sesión. La contraseña es gestionada por el proveedor de autenticación y no se muestra al responsable del sitio.</li>
          <li><strong>Uso del buscador:</strong> ingredientes que ingresás, solicitudes de recetas y datos necesarios para controlar el acceso gratuito o la membresía.</li>
          <li><strong>Visitas:</strong> un identificador aleatorio de visitante y la ruta de la aplicación consultada, enviados al servicio de registro de actividad.</li>
          <li><strong>Membresías y pagos:</strong> plan solicitado, estado de la solicitud, fecha, referencia de transferencia si la ingresás y comprobante que adjuntás. El comprobante puede contener datos personales o financieros; evitá enviar información que no sea necesaria para verificar el pago.</li>
          <li><strong>Productos:</strong> texto de búsqueda o código de barras que ingresás para consultar el catálogo de productos.</li>
          <li><strong>Datos técnicos:</strong> información que los proveedores de alojamiento, seguridad, autenticación y tecnologías publicitarias puedan procesar para prestar sus servicios, como dirección IP, navegador, dispositivo y registros técnicos.</li>
        </ul>

        <h2>3. Para qué usamos la información</h2>
        <ul>
          <li>Crear y proteger tu cuenta, autenticarte y permitirte acceder a las funciones.</li>
          <li>Procesar ingredientes para proponer recetas y mostrar información culinaria.</li>
          <li>Administrar los límites de uso gratuito, planes y solicitudes de membresía.</li>
          <li>Verificar comprobantes de transferencia y atender consultas de soporte.</li>
          <li>Comprender el uso general del sitio, diagnosticar errores y mejorar su funcionamiento.</li>
          <li>Prevenir abusos, proteger la seguridad y cumplir obligaciones legales.</li>
        </ul>

        <h2>4. Servicios de terceros</h2>
        <p>Cocina Mágica utiliza proveedores externos para operar. Según la función que uses, la información necesaria puede ser procesada por:</p>
        <ul>
          <li><strong>Supabase:</strong> autenticación, base de datos y almacenamiento de archivos, incluidos comprobantes de pago.</li>
          <li><strong>Vercel:</strong> alojamiento, entrega de la aplicación y, si se habilita la función correspondiente, AI Gateway.</li>
          <li><strong>Wikimedia Commons:</strong> búsquedas de imágenes relacionadas con recetas y consulta de metadatos de autoría y licencia.</li>
          <li><strong>Open Food Facts:</strong> consultas de productos mediante texto o código de barras.</li>
          <li><strong>Google:</strong> el código de Google AdSense está incorporado en el sitio como parte de su preparación. Si se habilitan anuncios, Google y sus partners pueden utilizar cookies o tecnologías similares, identificadores, dirección IP e información del navegador o dispositivo para prestar, limitar, medir y, cuando corresponda, personalizar anuncios. La configuración de anuncios puede administrarse en <a href="https://adssettings.google.com/">Configuración de anuncios de Google</a>. También podés consultar <a href="https://www.aboutads.info/choices/">YourAdChoices</a>.</li>
        </ul>
        <p>El motor principal de recetas funciona localmente en el servidor. La generación mediante IA externa está desactivada por defecto. Si el responsable la habilita en el futuro, los ingredientes de la consulta podrán enviarse a través de Vercel AI Gateway al proveedor/modelo configurado para producir la respuesta. No ingreses datos personales sensibles en el campo de ingredientes.</p>
        <p>Los proveedores externos pueden procesar información desde servidores ubicados en otros países, de acuerdo con sus propias políticas y condiciones. Sus servicios y políticas pueden cambiar.</p>

        <h2>5. Cookies y tecnologías similares</h2>
        <p>La aplicación y sus proveedores pueden utilizar almacenamiento del navegador, cookies o tecnologías similares para mantener sesiones, recordar preferencias, proteger el servicio, medir su funcionamiento y prestar funciones de terceros. El código de AdSense se encuentra cargado, aunque esto no significa que Cocina Mágica tenga anuncios activos o que Google haya aprobado el sitio. Si se habilita publicidad, las cookies y tecnologías publicitarias se utilizarán conforme a las opciones disponibles y a las políticas de Google.</p>
        <p>Podés administrar cookies desde la configuración de tu navegador. Bloquearlas puede afectar el inicio de sesión o algunas funciones.</p>

        <h2>6. Conservación y seguridad</h2>
        <p>Conservamos la información durante el tiempo necesario para prestar el servicio, mantener tu cuenta, administrar solicitudes, resolver reclamos y cumplir obligaciones legales. Los comprobantes y registros se conservan con acceso restringido según las necesidades de verificación y administración. Aplicamos medidas técnicas y organizativas razonables, aunque ningún sistema conectado a Internet puede garantizar seguridad absoluta.</p>

        <h2>7. Tus derechos</h2>
        <p>Podés solicitar acceso, actualización, rectificación o supresión de tus datos, y realizar consultas sobre su tratamiento, escribiendo a <a href={`mailto:${email}`}>{email}</a>. La solicitud puede requerir verificar tu identidad para evitar que otra persona acceda a tu información. Se aplican la Ley 25.326 de Protección de los Datos Personales y las normas vigentes en Argentina. La Agencia de Acceso a la Información Pública es el organismo de control en la materia.</p>

        <h2>8. Menores de edad</h2>
        <p>La creación de cuentas y el envío de comprobantes deben realizarse por personas con capacidad legal para hacerlo o con la intervención de sus representantes cuando corresponda. No solicitamos deliberadamente datos personales de menores para fines distintos de la prestación de las funciones solicitadas.</p>

        <h2>9. Cambios</h2>
        <p>Podemos actualizar esta política cuando cambien las funciones, proveedores o requisitos legales. Publicaremos la versión vigente en esta página e indicaremos la fecha de actualización.</p>
        <p>Si tenés dudas, escribinos a <a href={`mailto:${email}`}>{email}</a>.</p>
        <LegalNav />
      </article>
    </main>
  );
}

function LegalNav() {
  return <nav aria-label="Información legal" style={{display:"flex",flexWrap:"wrap",gap:16,borderTop:"1px solid #eee0d1",marginTop:32,paddingTop:20,fontSize:14}}>
    <Link href="/privacidad">Privacidad</Link><Link href="/terminos">Términos y condiciones</Link><Link href="/contacto">Contacto</Link>
  </nav>;
}
