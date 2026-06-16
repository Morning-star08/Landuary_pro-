"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Eye, Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Bill, ClothType, Hotel, HotelRate } from "@/lib/types";
import { currency, isoToday } from "@/lib/utils";
import { clothOrderIndex, displayClothName, sortClothTypes } from "@/lib/cloth-order";
import { MAX_INTEGER_INPUT, parseIntegerInput, POSTGRES_INTEGER_MAX } from "@/lib/number-input";
import {
  addBsDays,
  adToBs,
  bsToAd,
  type CalendarMode,
  displayBillDate,
  normalizeBsInput,
  todayBs,
} from "@/lib/nepali-date";

export function BillEntry() {
  const supabase = createClient();
  const router = useRouter();
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [clothTypes, setClothTypes] = useState<ClothType[]>([]);
  const [rates, setRates] = useState<HotelRate[]>([]);
  const [todayBills, setTodayBills] = useState<Bill[]>([]);
  const [hotelId, setHotelId] = useState("");
  const [date, setDate] = useState(isoToday());
  const [dateBs, setDateBs] = useState(todayBs());
  const [calendarMode, setCalendarMode] = useState<CalendarMode>("bs");
  const [billNumber, setBillNumber] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [savingMode, setSavingMode] = useState<"invoice" | "next" | null>(null);

  const rateMap = useMemo(() => {
    const map = new Map<string, number>();
    rates.forEach((rate) => map.set(`${rate.hotel_id}:${rate.cloth_type_id}`, Number(rate.rate)));
    return map;
  }, [rates]);

  const activeClothTypes = useMemo(() => {
    const hotelRates = rates.filter((rate) => rate.hotel_id === hotelId && rate.is_active);
    const activeIds = new Set(hotelRates.map((rate) => rate.cloth_type_id));
    const orderMap = new Map(
      hotelRates.map((rate) => [rate.cloth_type_id, Number(rate.sort_order ?? 0)]),
    );

    return clothTypes
      .filter((cloth) => activeIds.has(cloth.id))
      .sort((a, b) => {
        const aOrder = orderMap.get(a.id) || (clothOrderIndex(a.name) + 1) * 10;
        const bOrder = orderMap.get(b.id) || (clothOrderIndex(b.name) + 1) * 10;

        if (aOrder !== bOrder) return aOrder - bOrder;
        return displayClothName(a.name).localeCompare(displayClothName(b.name));
      });
  }, [clothTypes, hotelId, rates]);

  const total = activeClothTypes.reduce((sum, cloth) => {
    const { value: quantity = 0 } = parseIntegerInput(quantities[cloth.id] ?? "", {
      label: "Quantity",
      min: 0,
      allowEmpty: true,
    });
    const rate = rateMap.get(`${hotelId}:${cloth.id}`) ?? 0;
    return sum + (quantity ?? 0) * rate;
  }, 0);

  async function loadBaseData() {
    const [hotelResult, clothResult] = await Promise.all([
      supabase.from("hotels").select("id,name,address,contact,bill_number_series").order("name"),
      supabase.from("cloth_types").select("id,name"),
    ]);

    if (hotelResult.error || clothResult.error) {
      setMessage(hotelResult.error?.message ?? clothResult.error?.message ?? "");
      return;
    }

    const rateResultWithSort = await supabase
      .from("hotel_rates")
      .select("id,hotel_id,cloth_type_id,rate,is_active,sort_order");
    const rateResult = rateResultWithSort.error?.message.includes("sort_order")
      ? await supabase.from("hotel_rates").select("id,hotel_id,cloth_type_id,rate,is_active")
      : rateResultWithSort;

    if (rateResult.error) {
      setMessage(rateResult.error.message);
      return;
    }

    const sortedClothTypes = sortClothTypes(clothResult.data ?? []);
    setHotels(hotelResult.data ?? []);
    setClothTypes(sortedClothTypes);
    setRates((rateResult.data as HotelRate[] | null) ?? []);
    setHotelId((current) => current || hotelResult.data?.[0]?.id || "");
  }

  async function loadTodayBills(targetDate = date) {
    const billsWithBs = await supabase
      .from("bills")
      .select("id,hotel_id,bill_number,date,date_bs,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series)")
      .eq("date", targetDate)
      .order("bill_number", { ascending: false });

    const { data, error } = billsWithBs.error?.message.includes("date_bs")
      ? await supabase
          .from("bills")
          .select("id,hotel_id,bill_number,date,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series)")
          .eq("date", targetDate)
          .order("bill_number", { ascending: false })
      : billsWithBs;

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

  function changeAdDate(nextDate: string) {
    setDate(nextDate);
    setDateBs(adToBs(nextDate));
  }

  function changeBsDate(nextDateBs: string) {
    const normalized = normalizeBsInput(nextDateBs);
    setDateBs(normalized);
    const nextAd = bsToAd(normalized);
    if (nextAd) {
      setDate(nextAd);
    }
  }

  async function saveBill(mode: "invoice" | "next") {
    setMessage("");
    setSavingMode(mode);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const billNumberResult = parseIntegerInput(billNumber, { label: "Bill number" });

    if (!hotelId || !billNumberResult.value) {
      setSavingMode(null);
      setMessage(billNumberResult.error ?? "Choose a hotel and confirm the bill number.");
      return;
    }

    const itemRows = [];

    for (const cloth of activeClothTypes) {
      const quantityResult = parseIntegerInput(quantities[cloth.id] ?? "", {
        label: `${displayClothName(cloth.name)} quantity`,
        min: 0,
        allowEmpty: true,
      });

      if (quantityResult.error || quantityResult.value === null) {
        setSavingMode(null);
        setMessage(quantityResult.error ?? "Enter valid quantities before saving.");
        return;
      }

      if (quantityResult.value > 0) {
        itemRows.push({
          cloth_type_id: cloth.id,
          quantity: quantityResult.value,
          rate_at_time: rateMap.get(`${hotelId}:${cloth.id}`) ?? 0,
        });
      }
    }

    if (itemRows.length === 0) {
      setSavingMode(null);
      setMessage("Enter at least one quantity.");
      return;
    }

    const billPayload = {
      hotel_id: hotelId,
      bill_number: billNumberResult.value,
      date,
      date_bs: dateBs || adToBs(date),
      created_by: user.id,
    };

    let billResult = await supabase
      .from("bills")
      .insert(billPayload)
      .select("id")
      .single();

    if (billResult.error?.message.includes("date_bs")) {
      const fallbackPayload = {
        hotel_id: billPayload.hotel_id,
        bill_number: billPayload.bill_number,
        date: billPayload.date,
        created_by: billPayload.created_by,
      };
      billResult = await supabase.from("bills").insert(fallbackPayload).select("id").single();
    }

    const { data: bill, error: billError } = billResult;

    if (billError || !bill) {
      setSavingMode(null);
      setMessage(billError?.message ?? "Could not create bill.");
      return;
    }

    const { error: itemError } = await supabase.from("bill_items").insert(
      itemRows.map((item) => ({
        bill_id: bill.id,
        ...item,
      })),
    );

    if (itemError) {
      setSavingMode(null);
      setMessage(itemError.message);
      return;
    }

    setQuantities({});

    if (mode === "next") {
      const nextBs = addBsDays(dateBs || adToBs(date), 1);
      const nextAd = bsToAd(nextBs);
      const nextBillNumber = billNumberResult.value + 1;

      setDateBs(nextBs);
      if (nextAd) setDate(nextAd);
      if (nextBillNumber <= POSTGRES_INTEGER_MAX) setBillNumber(String(nextBillNumber));
      setMessage(`Saved. Ready for next day: ${nextBs} B.S.`);
      await loadTodayBills(nextAd || date);
      setSavingMode(null);
      return;
    }

    setSavingMode(null);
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
          <div className="mt-1 grid grid-cols-2 gap-2">
            <button
              type="button"
              className={calendarMode === "bs" ? "btn-primary" : "btn-secondary"}
              onClick={() => setCalendarMode("bs")}
            >
              B.S.
            </button>
            <button
              type="button"
              className={calendarMode === "ad" ? "btn-primary" : "btn-secondary"}
              onClick={() => setCalendarMode("ad")}
            >
              A.D.
            </button>
          </div>
          {calendarMode === "bs" ? (
            <input
              className="input mt-2"
              value={dateBs}
              placeholder="2083-02-18"
              inputMode="numeric"
              onChange={(event) => changeBsDate(event.target.value)}
            />
          ) : (
            <input
              className="input mt-2"
              type="date"
              value={date}
              onChange={(event) => changeAdDate(event.target.value)}
            />
          )}
          <p className="mt-1 text-xs text-slate-500">{displayBillDate(date, dateBs)}</p>
        </div>
        <div>
          <label className="label">Bill number</label>
          <input
            className="input mt-1"
            type="number"
            min={1}
            max={MAX_INTEGER_INPUT}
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
            const { value: quantity = 0 } = parseIntegerInput(quantities[cloth.id] ?? "", {
              label: "Quantity",
              min: 0,
              allowEmpty: true,
            });
            const rate = rateMap.get(`${hotelId}:${cloth.id}`) ?? 0;
            const amount = (quantity ?? 0) * rate;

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
                  max={MAX_INTEGER_INPUT}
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
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            className="btn-primary"
            onClick={() => saveBill("next")}
            disabled={savingMode !== null}
          >
            {savingMode === "next" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CalendarDays className="h-4 w-4" />
            )}
            Save & Next Day
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => saveBill("invoice")}
            disabled={savingMode !== null}
          >
            {savingMode === "invoice" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save & Invoice
          </button>
        </div>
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
