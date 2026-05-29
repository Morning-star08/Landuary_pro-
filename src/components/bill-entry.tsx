"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Eye, Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Bill, ClothType, Hotel, HotelRate } from "@/lib/types";
import { currency, isoToday } from "@/lib/utils";
import { displayClothName, sortClothTypes } from "@/lib/cloth-order";

export function BillEntry() {
  const supabase = createClient();
  const router = useRouter();
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [clothTypes, setClothTypes] = useState<ClothType[]>([]);
  const [rates, setRates] = useState<HotelRate[]>([]);
  const [todayBills, setTodayBills] = useState<Bill[]>([]);
  const [hotelId, setHotelId] = useState("");
  const [date, setDate] = useState(isoToday());
  const [billNumber, setBillNumber] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const rateMap = useMemo(() => {
    const map = new Map<string, number>();
    rates.forEach((rate) => map.set(`${rate.hotel_id}:${rate.cloth_type_id}`, Number(rate.rate)));
    return map;
  }, [rates]);

  const activeClothTypes = useMemo(() => {
    const activeIds = new Set(
      rates
        .filter((rate) => rate.hotel_id === hotelId && rate.is_active)
        .map((rate) => rate.cloth_type_id),
    );

    return clothTypes.filter((cloth) => activeIds.has(cloth.id));
  }, [clothTypes, hotelId, rates]);

  const total = activeClothTypes.reduce((sum, cloth) => {
    const quantity = Number(quantities[cloth.id] || 0);
    const rate = rateMap.get(`${hotelId}:${cloth.id}`) ?? 0;
    return sum + quantity * rate;
  }, 0);

  async function loadBaseData() {
    const [hotelResult, clothResult, rateResult] = await Promise.all([
      supabase.from("hotels").select("id,name,address,contact,bill_number_series").order("name"),
      supabase.from("cloth_types").select("id,name"),
      supabase.from("hotel_rates").select("id,hotel_id,cloth_type_id,rate,is_active"),
    ]);

    if (hotelResult.error || clothResult.error || rateResult.error) {
      setMessage(hotelResult.error?.message ?? clothResult.error?.message ?? rateResult.error?.message ?? "");
      return;
    }

    const sortedClothTypes = sortClothTypes(clothResult.data ?? []);
    setHotels(hotelResult.data ?? []);
    setClothTypes(sortedClothTypes);
    setRates((rateResult.data as HotelRate[] | null) ?? []);
    setHotelId((current) => current || hotelResult.data?.[0]?.id || "");
  }

  async function loadTodayBills(targetDate = date) {
    const { data, error } = await supabase
      .from("bills")
      .select("id,hotel_id,bill_number,date,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series)")
      .eq("date", targetDate)
      .order("bill_number", { ascending: false });

    if (error) {
      setMessage(error.message);
      return;
    }

    setTodayBills((data as unknown as Bill[] | null) ?? []);
  }

  async function suggestBillNumber(nextHotelId: string) {
    if (!nextHotelId) return;
    const { data, error } = await supabase.rpc("next_bill_number", {
      target_hotel_id: nextHotelId,
    });
    if (!error && data) {
      setBillNumber(String(data));
    }
  }

  useEffect(() => {
    loadBaseData();
    loadTodayBills();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    suggestBillNumber(hotelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId]);

  useEffect(() => {
    loadTodayBills(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  function updateQuantity(clothTypeId: string, value: string) {
    setQuantities((current) => ({
      ...current,
      [clothTypeId]: value,
    }));
  }

  async function saveBill() {
    setMessage("");
    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const itemRows = activeClothTypes
      .map((cloth) => {
        const quantity = Number(quantities[cloth.id] || 0);
        const rate = rateMap.get(`${hotelId}:${cloth.id}`) ?? 0;

        return {
          cloth_type_id: cloth.id,
          quantity,
          rate_at_time: rate,
        };
      })
      .filter((item) => item.quantity > 0);

    if (!hotelId || !billNumber || itemRows.length === 0) {
      setSaving(false);
      setMessage("Choose a hotel, confirm the bill number, and enter at least one quantity.");
      return;
    }

    const { data: bill, error: billError } = await supabase
      .from("bills")
      .insert({
        hotel_id: hotelId,
        bill_number: Number(billNumber),
        date,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (billError || !bill) {
      setSaving(false);
      setMessage(billError?.message ?? "Could not create bill.");
      return;
    }

    const { error: itemError } = await supabase.from("bill_items").insert(
      itemRows.map((item) => ({
        bill_id: bill.id,
        ...item,
      })),
    );

    setSaving(false);

    if (itemError) {
      setMessage(itemError.message);
      return;
    }

    setQuantities({});
    await loadTodayBills(date);
    router.push(`/bills/${bill.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <section className="panel grid gap-4 p-5 sm:grid-cols-3">
        <div>
          <label className="label">Hotel</label>
          <select className="input mt-1" value={hotelId} onChange={(event) => setHotelId(event.target.value)}>
            {hotels.map((hotel) => (
              <option key={hotel.id} value={hotel.id}>
                {hotel.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Date</label>
          <input className="input mt-1" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
        <div>
          <label className="label">Bill number</label>
          <input
            className="input mt-1"
            type="number"
            min={1}
            value={billNumber}
            onChange={(event) => setBillNumber(event.target.value)}
          />
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="border-b border-slate-200 p-4">
          <h2 className="font-bold text-slate-950">Enter quantities</h2>
          <p className="text-sm text-slate-600">Leave items blank if they are not included in this bill.</p>
        </div>

        <div className="divide-y divide-slate-100">
          {activeClothTypes.map((cloth) => {
            const quantity = Number(quantities[cloth.id] || 0);
            const rate = rateMap.get(`${hotelId}:${cloth.id}`) ?? 0;
            const amount = quantity * rate;

            return (
              <div
                key={cloth.id}
                className="grid grid-cols-[1fr_96px] gap-3 p-4 sm:grid-cols-[1fr_120px_140px_160px] sm:items-center"
              >
                <div>
                  <p className="font-semibold text-slate-950">{displayClothName(cloth.name)}</p>
                  <p className="text-xs text-slate-500 sm:hidden">
                    {currency(rate)} each · {currency(amount)}
                  </p>
                </div>
                <input
                  className="input"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder="0"
                  value={quantities[cloth.id] ?? ""}
                  onChange={(event) => updateQuantity(cloth.id, event.target.value)}
                />
                <p className="hidden text-sm font-semibold text-slate-700 sm:block">{currency(rate)}</p>
                <p className="hidden text-right text-base font-bold text-slate-950 sm:block">
                  {currency(amount)}
                </p>
              </div>
            );
          })}
          {activeClothTypes.length === 0 ? (
            <p className="p-4 text-sm text-rose-700">
              No active cloth items for this hotel. Ask the owner to enable items in Rates.
            </p>
          ) : null}
        </div>
      </section>

      <section className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="label">Bill total</p>
          <p className="text-3xl font-bold text-slate-950">{currency(total)}</p>
        </div>
        <button type="button" className="btn-primary" onClick={saveBill} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save bill
        </button>
      </section>

      {message ? <p className="text-sm text-rose-700">{message}</p> : null}

      <section className="panel overflow-hidden">
        <div className="border-b border-slate-200 p-4">
          <h2 className="font-bold text-slate-950">Bills on {date}</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {todayBills.map((bill) => (
            <div key={bill.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-bold text-slate-950">Bill #{bill.bill_number}</p>
                <p className="text-sm text-slate-600">
                  {bill.hotels?.name} · {currency(bill.total_amount)}
                </p>
              </div>
              <Link href={`/bills/${bill.id}`} className="btn-secondary">
                <Eye className="h-4 w-4" />
                View
              </Link>
            </div>
          ))}
          {todayBills.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No bills saved for this date yet.</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
