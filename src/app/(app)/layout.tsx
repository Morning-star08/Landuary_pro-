import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("id,name,email,role")
    .eq("id", user.id)
    .single<Profile>();

  if (!profile) {
    redirect("/login?message=Profile not found. Ask the owner to finish account setup.");
  }

  return <AppShell profile={profile}>{children}</AppShell>;
}

