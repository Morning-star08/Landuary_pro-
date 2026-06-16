"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, Printer, Search, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { currency } from "@/lib/utils";
import type { Bill, Hotel, Profile } from "@/lib/types";
import { displayBillDate } from "@/lib/nepali-date";

export function BillsTable() {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [hotelId, setHotelId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const isOwner = profile?.role === "owner";

  async function load() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const profileResult = await supabase
      .from("users")
      .select("id,name,email,role")
      .eq("id", user.id)
      .single<Profile>();
    setProfile(profileResult.data ?? null);

    const hotelResult = await supabase
      .from("hotels")
      .select("id,name,address,contact,bill_number_series")
      .order("name");
    setHotels(hotelResult.data ?? []);

    async function fetchBills(includeBsDate: boolean) {
      let query = supabase
        .from("bills")
        .select(
          includeBsDate
            ? "id,hotel_id,bill_number,date,date_bs,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series),users(name,email)"
            : "id,hotel_id,bill_number,date,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series),users(name,email)",
        )
        .order("date", { ascending: false })
        .order("bill_number", { ascending: false });

      if (hotelId) query = query.eq("hotel_id", hotelId);
      if (from) query = query.gte("date", from);
      if (to) query = query.lte("date", to);

      return query;
    }

    let { data, error } = await fetchBills(true);
    if (error?.message.includes("date_bs")) {
      const fallback = await fetchBills(false);
      data = fallback.data;
      error = fallback.error;
    }
    if (error) {
      setMessage(error.message);
      return;
    }
    setBills((data as unknown as Bill[] | null) ?? []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function updatePaid(id: string, is_paid: boolean) {
    const { error } = await supabase.from("bills").update({ is_paid }).eq("id", id);
    if (error) {
      setMessage(error.message);
      return;
    }
    await load();
  }

  async function deleteBill(id: string) {
    if (!confirm("Delete this bill and all item rows?")) return;
    const { error } = await supabase.from("bills").delete().eq("id", id);
    if (error) {
      setMessage(error.message);
      return;
    }
    await load();
  }

  return (
    <div className="space-y-5">
      <section className="panel grid gap-3 p-4 md:grid-cols-[1fr_180px_180px_auto]">
        <select className="input" value={hotelId} onChange={(event) => setHotelId(event.target.value)}>
          <option value="">All hotels</option>
          {hotels.map((hotel) => (
            <option key={hotel.id} value={hotel.id}>
              {hotel.name}
            </option>
          ))}
        </select>
        <input className="input" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        <input className="input" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        <button type="button" className="btn-primary" onClick={load}>
          <Search className="h-4 w-4" />
          Filter
        </button>
      </section>

      {message ? <p className="text-sm text-rose-700">{message}</p> : null}

      <section className="panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px]">
            <thead className="table-head">
              <tr>
                <th className="px-4 py-3">Bill</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Hotel</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Entered by</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {bills.map((bill) => (
                <tr key={bill.id}>
                  <td className="px-4 py-3 font-bold text-slate-950">#{bill.bill_number}</td>
                  <td className="px-4 py-3 text-slate-600">{displayBillDate(bill.date, bill.date_bs)}</td>
                  <td className="px-4 py-3 text-slate-800">{bill.hotels?.name}</td>
                  <td className="px-4 py-3 font-semibold text-slate-950">{currency(bill.total_amount)}</td>
                  <td className="px-4 py-3">
                    {isOwner ? (
                      <select
                        className="input min-w-28"
                        value={bill.is_paid ? "paid" : "unpaid"}
                        onChange={(event) => updatePaid(bill.id, event.target.value === "paid")}
                      >
                        <option value="unpaid">Unpaid</option>
                        <option value="paid">Paid</option>
                      </select>
                    ) : (
                      <span className={bill.is_paid ? "text-emerald-700" : "text-amber-700"}>
                        {bill.is_paid ? "Paid" : "Unpaid"}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{bill.users?.name ?? "Staff"}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link className="btn-secondary" href={`/bills/${bill.id}`}>
                        <Eye className="h-4 w-4" />
                      </Link>
                      <Link className="btn-secondary" href={`/bills/${bill.id}`}>
                        <Printer className="h-4 w-4" />
                      </Link>
                      {isOwner ? (
                        <button className="btn-danger" type="button" onClick={() => deleteBill(bill.id)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
              {bills.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No bills found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
