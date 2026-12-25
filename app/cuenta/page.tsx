"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function AccountPage() {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
            <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input type={showPassword ? "text" : "password"} required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} style={{ width: "100%", padding: "13px 48px 13px 13px", border: "1px solid #dfd4c8", borderRadius: 10 }} />
              <button
                type="button"
                onClick={() => setShowPassword(value => !value)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                aria-pressed={showPassword}
                title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                style={{ position: "absolute", right: 8, display: "grid", placeItems: "center", width: 36, height: 36, border: 0, borderRadius: 8, background: "transparent", color: "#805b43", cursor: "pointer" }}
              >
                {showPassword ? (
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 002.8 2.8" /><path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.2-2.3 3.3" /><path d="M6.2 6.2C3.9 7.7 2.8 10 2.5 12c1 2.5 4.5 7 9.5 7 1.5 0 2.8-.4 4-1.1" />
                  </svg>
                ) : (
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </span>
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
