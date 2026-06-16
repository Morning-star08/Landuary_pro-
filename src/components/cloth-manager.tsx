"use client";

import { FormEvent, useEffect, useState } from "react";
import { Edit3, Plus, Save, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { displayClothName, sortClothTypes } from "@/lib/cloth-order";
import type { ClothType } from "@/lib/types";

export function ClothManager() {
  const supabase = createClient();
  const [clothTypes, setClothTypes] = useState<ClothType[]>([]);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<ClothType | null>(null);
  const [message, setMessage] = useState("");

  async function loadClothTypes() {
    const { data, error } = await supabase.from("cloth_types").select("id,name");
    if (error) {
      setMessage(error.message);
      return;
    }
    setClothTypes(sortClothTypes(data ?? []));
  }

  useEffect(() => {
    loadClothTypes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    const result = editing
      ? await supabase.from("cloth_types").update({ name }).eq("id", editing.id)
      : await supabase.from("cloth_types").insert({ name });

    if (result.error) {
      setMessage(result.error.message);
      return;
    }

    setName("");
    setEditing(null);
    await loadClothTypes();
  }

  async function remove(id: string) {
    if (!confirm("Delete this cloth type? Existing bills may prevent deletion.")) return;
    const { error } = await supabase.from("cloth_types").delete().eq("id", id);
    if (error) {
      setMessage(error.message);
      return;
    }
    await loadClothTypes();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <form onSubmit={save} className="panel space-y-4 p-5">
        <h2 className="text-lg font-bold text-slate-950">
          {editing ? "Edit cloth type" : "Add cloth type"}
        </h2>
        <div>
          <label className="label">Cloth name</label>
          <input
            className="input mt-1"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Bedsheet"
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
            <button
              className="btn-secondary"
              type="button"
              onClick={() => {
                setEditing(null);
                setName("");
              }}
            >
              <X className="h-4 w-4" />
              Cancel
            </button>
          ) : null}
        </div>
      </form>

      <section className="panel overflow-hidden">
        <div className="border-b border-slate-200 p-4">
          <h2 className="font-bold text-slate-950">Cloth items</h2>
          <p className="text-sm text-slate-600">Items are shown to staff in the standard laundry order.</p>
        </div>

        <div className="divide-y divide-slate-100">
        {clothTypes.map((cloth, index) => (
          <div key={cloth.id} className="grid gap-3 p-4 sm:grid-cols-[56px_1fr_auto] sm:items-center">
            <p className="text-sm font-bold text-slate-400">{index + 1}</p>
            <p className="font-semibold text-slate-950">{displayClothName(cloth.name)}</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setEditing(cloth);
                  setName(cloth.name);
                }}
              >
                <Edit3 className="h-4 w-4" />
              </button>
              <button type="button" className="btn-danger" onClick={() => remove(cloth.id)}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        </div>
      </section>
    </div>
  );
}
