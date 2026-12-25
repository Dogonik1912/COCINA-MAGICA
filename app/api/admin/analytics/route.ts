import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.email?.toLowerCase() !== "elgallegodogonik@gmail.com" || !user.email_confirmed_at) {
    return NextResponse.json({ error: "Acceso exclusivo de administración." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const { data, error } = await supabase.rpc("admin_dashboard_metrics");
  if (error) return NextResponse.json({ error: "No se pudieron cargar las estadísticas." }, { status: 503 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
