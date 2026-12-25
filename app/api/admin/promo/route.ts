import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.email?.toLowerCase() !== "elgallegodogonik@gmail.com" || !user.email_confirmed_at) {
    return NextResponse.json({ error: "Acceso exclusivo de administración." }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  if (typeof body.active !== "boolean") return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
  const { data, error } = await supabase.rpc("admin_set_launch_promo", { p_active: body.active });
  if (error) return NextResponse.json({ error: "No se pudo actualizar la promoción." }, { status: 409 });
  return NextResponse.json({ campaign: data });
}
