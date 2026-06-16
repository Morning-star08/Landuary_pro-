"use client";

import { FormEvent, useEffect, useState } from "react";
import { Edit3, Plus, Save, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Hotel } from "@/lib/types";
import { MAX_INTEGER_INPUT, parseIntegerInput } from "@/lib/number-input";

const emptyHotel = {
  name: "",
  address: "",
  contact: "",
  bill_number_series: 1,
};

export function HotelManager() {
  const supabase = createClient();
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [form, setForm] = useState(emptyHotel);
  const [editing, setEditing] = useState<Hotel | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadHotels() {
    setLoading(true);
    const { data, error } = await supabase
      .from("hotels")
      .select("id,name,address,contact,bill_number_series")
      .order("name");
    setLoading(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setHotels(data ?? []);
  }

  useEffect(() => {
    loadHotels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startEdit(hotel: Hotel) {
    setEditing(hotel);
    setForm({
      name: hotel.name,
      address: hotel.address,
      contact: hotel.contact,
      bill_number_series: hotel.bill_number_series,
    });
  }

  function reset() {
    setEditing(null);
    setForm(emptyHotel);
  }

  async function saveHotel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    const billSeriesResult = parseIntegerInput(form.bill_number_series, {
      label: "Next bill number",
    });

    if (billSeriesResult.error || billSeriesResult.value === null) {
      setMessage(billSeriesResult.error ?? "Enter a valid next bill number.");
      return;
    }

    const payload = {
      ...form,
      bill_number_series: billSeriesResult.value,
    };

    const result = editing
      ? await supabase.from("hotels").update(payload).eq("id", editing.id)
      : await supabase.from("hotels").insert(payload);

    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    reset();
    await loadHotels();
  }

  async function deleteHotel(id: string) {
    if (!confirm("Delete this hotel? Bills linked to it will prevent deletion.")) return;
    const { error } = await supabase.from("hotels").delete().eq("id", id);
    if (error) {
      setMessage(error.message);
      return;
    }
    await loadHotels();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
      <form onSubmit={saveHotel} className="panel space-y-4 p-5">
        <h2 className="text-lg font-bold text-slate-950">{editing ? "Edit hotel" : "Add hotel"}</h2>
        <div>
          <label className="label">Hotel name</label>
          <input
            className="input mt-1"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            required
          />
        </div>
        <div>
          <label className="label">Address</label>
          <textarea
            className="input mt-1 min-h-24"
            value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })}
          />
        </div>
        <div>
          <label className="label">Contact number</label>
          <input
            className="input mt-1"
            value={form.contact}
            onChange={(event) => setForm({ ...form, contact: event.target.value })}
          />
        </div>
        <div>
          <label className="label">Next bill number</label>
          <input
            className="input mt-1"
            type="number"
            min={1}
            max={MAX_INTEGER_INPUT}
            value={form.bill_number_series}
            onChange={(event) =>
              setForm({ ...form, bill_number_series: Number(event.target.value) })
            }
            required
          />
        </div>
        {message ? <p className="text-sm text-rose-700">{message}</p> : null}
        <div className="flex gap-2">
          <button className="btn-primary" type="submit">
            {editing ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editing ? "Save" : "Add"}
          </button>
          {editing ? (
            <button className="btn-secondary" type="button" onClick={reset}>
              <X className="h-4 w-4" />
              Cancel
            </button>
          ) : null}
        </div>
      </form>

      <section className="panel overflow-hidden">
        <div className="border-b border-slate-200 p-4">
          <h2 className="font-bold text-slate-950">Hotel clients</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="table-head">
              <tr>
                <th className="px-4 py-3">Hotel</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Next bill</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td className="px-4 py-6 text-slate-500" colSpan={5}>
                    Loading hotels...
                  </td>
                </tr>
              ) : null}
              {hotels.map((hotel) => (
                <tr key={hotel.id}>
                  <td className="px-4 py-3 font-semibold text-slate-950">{hotel.name}</td>
                  <td className="px-4 py-3 text-slate-600">{hotel.address}</td>
                  <td className="px-4 py-3 text-slate-600">{hotel.contact}</td>
                  <td className="px-4 py-3 text-slate-600">{hotel.bill_number_series}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button type="button" className="btn-secondary" onClick={() => startEdit(hotel)}>
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={() => deleteHotel(hotel.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
