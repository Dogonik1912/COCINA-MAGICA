"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function AccountPage() {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const supabase = createClient();
    const result = mode === "signup"
      ? await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } })
      : await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (result.error) {
      setMessage(result.error.message);
      return;
    }
    if (mode === "signup" && !result.data.session) {
      setMessage("Te enviamos un correo para confirmar tu cuenta. Confirmalo y después ingresá.");
      return;
    }
    window.location.href = "/";
  }

  return (
    <main style={{ minHeight: "100vh", padding: "32px 18px", background: "#fffaf3", color: "#30271f" }}>
      <section style={{ maxWidth: 460, margin: "7vh auto", padding: 28, borderRadius: 22, background: "white", boxShadow: "0 12px 40px #55331b18" }}>
        <Link href="/" style={{ color: "#9b6036", textDecoration: "none" }}>← Volver a Cocina Mágica</Link>
        <p style={{ marginTop: 28, letterSpacing: 2, fontSize: 12, color: "#9b6036", fontWeight: 700 }}>TU CUENTA</p>
        <h1 style={{ fontSize: 30, margin: "8px 0" }}>{mode === "signup" ? "Crear mi cuenta" : "Ingresar"}</h1>
        <p style={{ color: "#75685d", lineHeight: 1.5 }}>Registrate gratis para recibir tus 5 pruebas del buscador de ingredientes.</p>
        <form onSubmit={submit} style={{ display: "grid", gap: 14, marginTop: 24 }}>
          <label style={{ display: "grid", gap: 6 }}>Correo electrónico
            <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} style={{ padding: 13, border: "1px solid #dfd4c8", borderRadius: 10 }} />
          </label>
          <label style={{ display: "grid", gap: 6 }}>Contraseña
            <input type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} style={{ padding: 13, border: "1px solid #dfd4c8", borderRadius: 10 }} />
          </label>
          <button disabled={busy} type="submit" style={{ padding: 14, border: 0, borderRadius: 10, color: "white", background: "#a65f32", fontWeight: 700 }}>{busy ? "Procesando..." : mode === "signup" ? "Crear cuenta gratuita" : "Ingresar"}</button>
        </form>
        {message && <p role="status" style={{ marginTop: 16, color: "#80512f" }}>{message}</p>}
        <p style={{marginTop:18,fontSize:14}}><Link href="/membresia" style={{color:"#92572f"}}>Ver planes y membresías</Link></p>
        <button onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setMessage(""); }} style={{ marginTop: 18, border: 0, background: "transparent", color: "#92572f", textDecoration: "underline" }}>
          {mode === "signup" ? "Ya tengo una cuenta" : "Quiero crear una cuenta"}
        </button>
        <nav aria-label="Información legal" style={{display:"flex",flexWrap:"wrap",gap:14,marginTop:28,paddingTop:18,borderTop:"1px solid #eee0d1",fontSize:13}}>
          <Link href="/privacidad">Privacidad</Link><Link href="/terminos">Términos y condiciones</Link><Link href="/contacto">Contacto</Link>
        </nav>
      </section>
    </main>
  );
}
