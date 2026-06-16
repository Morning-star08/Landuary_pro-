"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { clothOrderIndex, displayClothName, sortClothTypes } from "@/lib/cloth-order";
import { POSTGRES_INTEGER_MAX } from "@/lib/number-input";
import { currency } from "@/lib/utils";
import type { ClothType, Hotel, HotelRate } from "@/lib/types";

function safeSortOrder(value: number | undefined, fallback: number) {
  if (value === undefined) return fallback;

  return Number.isInteger(value) && value > 0 && value <= POSTGRES_INTEGER_MAX ? value : fallback;
}

export function RateManager() {
  const supabase = createClient();
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [clothTypes, setClothTypes] = useState<ClothType[]>([]);
  const [rates, setRates] = useState<Record<string, string>>({});
  const [activeItems, setActiveItems] = useState<Record<string, boolean>>({});
  const [sortOrders, setSortOrders] = useState<Record<string, number>>({});
  const [supportsHotelSorting, setSupportsHotelSorting] = useState(true);
  const [selectedHotel, setSelectedHotel] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedHotelName = useMemo(
    () => hotels.find((hotel) => hotel.id === selectedHotel)?.name,
    [hotels, selectedHotel],
  );

  async function load() {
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
    const sortingEnabled = !rateResultWithSort.error?.message.includes("sort_order");
    const rateResult = sortingEnabled
      ? rateResultWithSort
      : await supabase.from("hotel_rates").select("id,hotel_id,cloth_type_id,rate,is_active");

    if (rateResult.error) {
      setMessage(rateResult.error.message);
      return;
    }

    const loadedRates: Record<string, string> = {};
    const loadedActiveItems: Record<string, boolean> = {};
    const loadedSortOrders: Record<string, number> = {};
    (rateResult.data as HotelRate[] | null)?.forEach((rate) => {
      const key = `${rate.hotel_id}:${rate.cloth_type_id}`;
      const cloth = clothResult.data?.find((item) => item.id === rate.cloth_type_id);
      loadedRates[key] = String(rate.rate);
      loadedActiveItems[key] = rate.is_active;
      loadedSortOrders[key] =
        Number(rate.sort_order ?? 0) || (cloth ? (clothOrderIndex(cloth.name) + 1) * 10 : 9990);
    });

    setHotels(hotelResult.data ?? []);
    setClothTypes(sortClothTypes(clothResult.data ?? []));
    setRates(loadedRates);
    setActiveItems(loadedActiveItems);
    setSortOrders(loadedSortOrders);
    setSupportsHotelSorting(sortingEnabled);
    if (!sortingEnabled) {
      setMessage("Run supabase/add_hotel_item_sort_order.sql to save a different item order for each hotel.");
    }
    setSelectedHotel((current) => current || hotelResult.data?.[0]?.id || "");
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const orderedClothTypes = useMemo(() => {
    return [...clothTypes].sort((a, b) => {
      const aOrder = sortOrders[`${selectedHotel}:${a.id}`] || (clothOrderIndex(a.name) + 1) * 10;
      const bOrder = sortOrders[`${selectedHotel}:${b.id}`] || (clothOrderIndex(b.name) + 1) * 10;

      if (aOrder !== bOrder) return aOrder - bOrder;
      return displayClothName(a.name).localeCompare(displayClothName(b.name));
    });
  }, [clothTypes, selectedHotel, sortOrders]);

  function moveItem(index: number, direction: "up" | "down") {
    const nextIndex = direction === "up" ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= orderedClothTypes.length) return;

    const updated = [...orderedClothTypes];
    const current = updated[index];
    updated[index] = updated[nextIndex];
    updated[nextIndex] = current;

    const nextSortOrders = { ...sortOrders };
    updated.forEach((cloth, itemIndex) => {
      nextSortOrders[`${selectedHotel}:${cloth.id}`] = (itemIndex + 1) * 10;
    });
    setSortOrders(nextSortOrders);
  }

  async function saveRates() {
    setSaving(true);
    setMessage("");

    const payload = clothTypes
      .map((cloth, index) => {
        const key = `${selectedHotel}:${cloth.id}`;
        const row = {
          hotel_id: selectedHotel,
          cloth_type_id: cloth.id,
          rate: Number(rates[key] || 0),
          is_active: activeItems[key] ?? true,
          ...(supportsHotelSorting
            ? { sort_order: safeSortOrder(sortOrders[key], (index + 1) * 10) }
            : {}),
        };

        return row;
      })
      .filter((row) => Number.isFinite(row.rate));

    const { error } = await supabase
      .from("hotel_rates")
      .upsert(payload, { onConflict: "hotel_id,cloth_type_id" });

    setSaving(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage(
      supportsHotelSorting
        ? "Rates and hotel item order saved."
        : "Rates saved. Run the hotel item sort SQL to save per-hotel ordering.",
    );
    await load();
  }

  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <label className="label">Hotel</label>
        <select
          className="input mt-1 max-w-md"
          value={selectedHotel}
          onChange={(event) => setSelectedHotel(event.target.value)}
        >
          {hotels.map((hotel) => (
            <option key={hotel.id} value={hotel.id}>
              {hotel.name}
            </option>
          ))}
        </select>
      </section>

      <section className="panel overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-950">{selectedHotelName || "Hotel rates"}</h2>
            <p className="text-sm text-slate-600">
              Active items appear on the bill entry screen in this hotel&apos;s saved order.
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={saveRates} disabled={saving || !selectedHotel}>
            <Save className="h-4 w-4" />
            Save rates/order
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {orderedClothTypes.map((cloth, index) => {
            const key = `${selectedHotel}:${cloth.id}`;
            return (
              <div key={cloth.id} className="grid gap-3 p-4 sm:grid-cols-[80px_1fr_140px_220px_160px] sm:items-center">
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn-secondary px-3"
                    onClick={() => moveItem(index, "up")}
                    disabled={index === 0 || !selectedHotel}
                    title="Move up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="btn-secondary px-3"
                    onClick={() => moveItem(index, "down")}
                    disabled={index === orderedClothTypes.length - 1 || !selectedHotel}
                    title="Move down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
                <div>
                  <p className="font-semibold text-slate-950">{displayClothName(cloth.name)}</p>
                  <p className="text-xs text-slate-500">
                    Current rate {currency(Number(rates[key] || 0))}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-teal-700"
                    checked={activeItems[key] ?? true}
                    onChange={(event) => setActiveItems({ ...activeItems, [key]: event.target.checked })}
                  />
                  Active
                </label>
                <input
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  value={rates[key] ?? ""}
                  onChange={(event) => setRates({ ...rates, [key]: event.target.value })}
                />
                <span className="text-sm text-slate-500">per piece</span>
              </div>
            );
          })}
        </div>
      </section>

      {message ? <p className="text-sm text-slate-600">{message}</p> : null}
    </div>
  );
}
