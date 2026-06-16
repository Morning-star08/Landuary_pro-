import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BillEditor } from "@/components/bill-editor";
import { PrintButton } from "@/components/print-button";
import { displayClothName, sortBillItemsByHotelOrder, sortClothTypes } from "@/lib/cloth-order";
import { createClient } from "@/lib/supabase/server";
import { business, currency } from "@/lib/utils";
import type { Bill, ClothType, HotelRate, Profile } from "@/lib/types";
import { displayBillDate } from "@/lib/nepali-date";

export const dynamic = "force-dynamic";

export default async function BillPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const profileResult = supabase.from("users").select("id,name,email,role").eq("id", user.id).single<Profile>();
  const clothTypesResult = supabase.from("cloth_types").select("id,name").returns<ClothType[]>();
  const billWithBsResult = supabase
    .from("bills")
    .select(
      "id,hotel_id,bill_number,date,date_bs,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series),users(name,email),bill_items(id,bill_id,cloth_type_id,quantity,rate_at_time,amount,cloth_types(id,name))",
    )
    .eq("id", params.id)
    .single<Bill>();

  const [{ data: profile }, billResult, { data: clothTypes }] = await Promise.all([
    profileResult,
    billWithBsResult,
    clothTypesResult,
  ]);

  const { data: bill } = billResult.error?.message.includes("date_bs")
    ? await supabase
        .from("bills")
        .select(
          "id,hotel_id,bill_number,date,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series),users(name,email),bill_items(id,bill_id,cloth_type_id,quantity,rate_at_time,amount,cloth_types(id,name))",
        )
        .eq("id", params.id)
        .single<Bill>()
    : billResult;

  if (!bill) notFound();

  let hotelRates: HotelRate[] = [];
  const ratesResultWithSort = await supabase
    .from("hotel_rates")
    .select("id,hotel_id,cloth_type_id,rate,is_active,sort_order")
    .eq("hotel_id", bill.hotel_id);
  const ratesResult = ratesResultWithSort.error?.message.includes("sort_order")
    ? await supabase
        .from("hotel_rates")
        .select("id,hotel_id,cloth_type_id,rate,is_active")
        .eq("hotel_id", bill.hotel_id)
    : ratesResultWithSort;

  if (!ratesResult.error) {
    hotelRates = (ratesResult.data as HotelRate[] | null) ?? [];
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 no-print">
        <Link href="/bills" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <PrintButton label="Print invoice" />
      </div>

      {profile?.role === "owner" ? <BillEditor bill={bill} clothTypes={sortClothTypes(clothTypes ?? [])} /> : null}

      <article className="print-page panel bg-white p-6 text-slate-950 sm:p-8">
        <header className="flex flex-col gap-4 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-700">
              {business.name}
            </p>
            <h1 className="mt-2 text-3xl font-black">Laundry Invoice</h1>
            <p className="mt-2 max-w-xl text-sm text-slate-600">
              {business.address}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-sm text-slate-500">Bill Number</p>
            <p className="text-3xl font-black">#{bill.bill_number}</p>
            <p className="mt-2 text-sm text-slate-600">{displayBillDate(bill.date, bill.date_bs)}</p>
            <p className={bill.is_paid ? "mt-2 font-bold text-emerald-700" : "mt-2 font-bold text-amber-700"}>
              {bill.is_paid ? "PAID" : "UNPAID"}
            </p>
          </div>
        </header>

        <section className="grid gap-4 py-5 sm:grid-cols-2">
          <div>
            <p className="label">Hotel</p>
            <h2 className="mt-1 text-xl font-bold">{bill.hotels?.name}</h2>
            <p className="mt-1 text-sm text-slate-600">{bill.hotels?.address}</p>
            <p className="text-sm text-slate-600">{bill.hotels?.contact}</p>
          </div>
          <div className="sm:text-right">
            <p className="label">Prepared by</p>
            <p className="mt-1 font-semibold">{bill.users?.name ?? "Staff"}</p>
            <p className="text-sm text-slate-600">{bill.users?.email}</p>
          </div>
        </section>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse">
            <thead>
              <tr className="bg-slate-900 text-left text-xs uppercase tracking-wide text-white">
                <th className="px-4 py-3">Cloth type</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3 text-right">Rate</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sortBillItemsByHotelOrder(bill.bill_items ?? [], hotelRates).map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-semibold">{displayClothName(item.cloth_types?.name)}</td>
                  <td className="px-4 py-3 text-right">{item.quantity}</td>
                  <td className="px-4 py-3 text-right">{currency(item.rate_at_time)}</td>
                  <td className="px-4 py-3 text-right font-semibold">{currency(item.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="px-4 py-4 text-right text-lg font-bold">
                  Total
                </td>
                <td className="px-4 py-4 text-right text-2xl font-black">
                  {currency(bill.total_amount)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </article>
    </div>
  );
}
