"use client";

import { useEffect, useMemo, useState } from "react";
import { Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { displayClothName, sortClothTypes } from "@/lib/cloth-order";
import { currency } from "@/lib/utils";
import type { ClothType, Hotel, HotelRate } from "@/lib/types";

export function RateManager() {
  const supabase = createClient();
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [clothTypes, setClothTypes] = useState<ClothType[]>([]);
  const [rates, setRates] = useState<Record<string, string>>({});
  const [activeItems, setActiveItems] = useState<Record<string, boolean>>({});
  const [selectedHotel, setSelectedHotel] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedHotelName = useMemo(
    () => hotels.find((hotel) => hotel.id === selectedHotel)?.name,
    [hotels, selectedHotel],
  );

  async function load() {
    const [hotelResult, clothResult, rateResult] = await Promise.all([
      supabase.from("hotels").select("id,name,address,contact,bill_number_series").order("name"),
      supabase.from("cloth_types").select("id,name"),
      supabase.from("hotel_rates").select("id,hotel_id,cloth_type_id,rate,is_active"),
    ]);

    if (hotelResult.error || clothResult.error || rateResult.error) {
      setMessage(hotelResult.error?.message ?? clothResult.error?.message ?? rateResult.error?.message ?? "");
      return;
    }

    const loadedRates: Record<string, string> = {};
    const loadedActiveItems: Record<string, boolean> = {};
    (rateResult.data as HotelRate[] | null)?.forEach((rate) => {
      loadedRates[`${rate.hotel_id}:${rate.cloth_type_id}`] = String(rate.rate);
      loadedActiveItems[`${rate.hotel_id}:${rate.cloth_type_id}`] = rate.is_active;
    });

    setHotels(hotelResult.data ?? []);
    setClothTypes(sortClothTypes(clothResult.data ?? []));
    setRates(loadedRates);
    setActiveItems(loadedActiveItems);
    setSelectedHotel((current) => current || hotelResult.data?.[0]?.id || "");
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveRates() {
    setSaving(true);
    setMessage("");

    const payload = clothTypes
      .map((cloth) => ({
        hotel_id: selectedHotel,
        cloth_type_id: cloth.id,
        rate: Number(rates[`${selectedHotel}:${cloth.id}`] || 0),
        is_active: activeItems[`${selectedHotel}:${cloth.id}`] ?? true,
      }))
      .filter((row) => Number.isFinite(row.rate));

    const { error } = await supabase
      .from("hotel_rates")
      .upsert(payload, { onConflict: "hotel_id,cloth_type_id" });

    setSaving(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Rates saved.");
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
              Active items appear on the bill entry screen for this hotel.
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={saveRates} disabled={saving || !selectedHotel}>
            <Save className="h-4 w-4" />
            Save rates
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {clothTypes.map((cloth) => {
            const key = `${selectedHotel}:${cloth.id}`;
            return (
              <div key={cloth.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_140px_220px_160px] sm:items-center">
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
