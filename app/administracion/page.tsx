import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminDashboard from "./dashboard";

export const dynamic = "force-dynamic";

export default async function AdministrationPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || user.email?.toLowerCase() !== "elgallegodogonik@gmail.com" || !user.email_confirmed_at) {
    redirect("/cuenta");
  }
  return <AdminDashboard />;
}
