import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ authenticated: false, error: "Iniciá sesión para consultar tus pruebas gratuitas." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const { data, error } = await supabase.rpc("claim_recipe_trial", { p_consume: false, p_request_id: null });
  if (error || !data?.[0]) {
    return NextResponse.json({ error: "No pudimos consultar tu acceso en este momento." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const access = data[0];
  return NextResponse.json({
    authenticated: true,
    premium: access.is_premium,
    allowed: access.allowed,
    used: access.used_count,
    remaining: access.remaining
  }, { headers: { "Cache-Control": "no-store" } });
}
