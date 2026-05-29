import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export async function OwnerOnly({
  children,
}: {
  children: React.ReactNode;
}): Promise<JSX.Element> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("users")
    .select("id,name,email,role")
    .eq("id", user.id)
    .single<Profile>();

  if (profile?.role !== "owner") redirect("/dashboard");

  return <>{children}</>;
}
