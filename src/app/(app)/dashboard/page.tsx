import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, ClipboardList, ReceiptText, WalletCards } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { currency } from "@/lib/utils";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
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

  if (profile?.role === "staff") {
    const { count: myBills } = await supabase
      .from("bills")
      .select("id", { count: "exact", head: true })
      .eq("created_by", user.id);

    return (
      <>
        <PageHeader
          title="Staff dashboard"
          description="Create hotel laundry bills and review your recent entries."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href="/entry" className="panel p-5 transition hover:border-teal-400">
            <ClipboardList className="mb-4 h-7 w-7 text-teal-700" />
            <h2 className="text-lg font-bold text-slate-950">New bill</h2>
            <p className="mt-1 text-sm text-slate-600">
              Mobile-friendly entry with auto-suggested bill numbers and hotel rates.
            </p>
          </Link>
          <Link href="/bills" className="panel p-5 transition hover:border-teal-400">
            <ReceiptText className="mb-4 h-7 w-7 text-teal-700" />
            <h2 className="text-lg font-bold text-slate-950">{myBills ?? 0} bills entered</h2>
            <p className="mt-1 text-sm text-slate-600">Open your saved bills and print invoices.</p>
          </Link>
        </div>
      </>
    );
  }

  const [{ count: hotelCount }, { data: unpaidBills }, { data: monthBills }] = await Promise.all([
    supabase.from("hotels").select("id", { count: "exact", head: true }),
    supabase.from("bills").select("total_amount").eq("is_paid", false),
    supabase
      .from("bills")
      .select("total_amount")
      .gte("date", new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)),
  ]);

  const unpaidTotal = (unpaidBills ?? []).reduce((sum, bill) => sum + Number(bill.total_amount), 0);
  const monthTotal = (monthBills ?? []).reduce((sum, bill) => sum + Number(bill.total_amount), 0);

  return (
    <>
      <PageHeader title="Owner dashboard" description="Operations, billing, hotels, rates, and reports." />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="panel p-5">
          <Building2 className="mb-4 h-7 w-7 text-teal-700" />
          <p className="label">Hotel clients</p>
          <p className="mt-2 text-3xl font-bold text-slate-950">{hotelCount ?? 0}</p>
        </div>
        <div className="panel p-5">
          <WalletCards className="mb-4 h-7 w-7 text-amber-600" />
          <p className="label">Unpaid total</p>
          <p className="mt-2 text-3xl font-bold text-slate-950">{currency(unpaidTotal)}</p>
        </div>
        <div className="panel p-5">
          <ReceiptText className="mb-4 h-7 w-7 text-indigo-700" />
          <p className="label">This month</p>
          <p className="mt-2 text-3xl font-bold text-slate-950">{currency(monthTotal)}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-4">
        {[
          ["New Bill", "/entry"],
          ["Bills", "/bills"],
          ["Reports", "/reports"],
          ["Hotels", "/hotels"],
          ["Rates", "/rates"],
        ].map(([label, href]) => (
          <Link key={href} href={href} className="btn-secondary justify-start">
            {label}
          </Link>
        ))}
      </div>
    </>
  );
}
