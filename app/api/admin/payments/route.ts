import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function adminClient() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.email?.toLowerCase() !== "elgallegodogonik@gmail.com" || !user.email_confirmed_at) {
    return { supabase: null, response: NextResponse.json({ error: "Acceso exclusivo de administración." }, { status: 403, headers: { "Cache-Control": "no-store" } }) };
  }
  return { supabase, response: null };
}

export async function GET() {
  const auth = await adminClient();
  if (!auth.supabase) return auth.response!;
  const { data, error } = await auth.supabase.rpc("admin_list_membership_payments");
  if (error) return NextResponse.json({ error: "No se pudieron cargar los pagos." }, { status: 503 });
  const payments = await Promise.all((data || []).map(async (payment: any) => {
    let receiptUrl: string | null = null;
    if (payment.receipt_object_path) {
      const { data: signed } = await auth.supabase!.storage.from("membership-receipts").createSignedUrl(payment.receipt_object_path, 600);
      receiptUrl = signed?.signedUrl || null;
    }
    return { ...payment, receipt_url: receiptUrl };
  }));
  const { data: campaign } = await auth.supabase.from("membership_promo_campaigns")
    .select("code,title,max_slots,reserved_slots,approved_slots,active,starts_at,ends_at")
    .eq("code","primeros-100").maybeSingle();
  return NextResponse.json({ payments, campaign }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const auth = await adminClient();
  if (!auth.supabase) return auth.response!;
  const body = await request.json().catch(() => ({}));
  if (typeof body.paymentId !== "string" || typeof body.approve !== "boolean") {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }
  const { data, error } = await auth.supabase.rpc("admin_review_membership_payment", {
    p_payment_id: body.paymentId,
    p_approve: body.approve,
    p_note: typeof body.note === "string" ? body.note.slice(0,500) : null
  });
  if (error) return NextResponse.json({ error: error.message === "payment_already_reviewed" ? "Este pago ya fue revisado." : "No se pudo procesar la revisión." }, { status: 409 });
  return NextResponse.json({ result: data });
}
