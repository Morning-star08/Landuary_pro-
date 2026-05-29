"use client";

import { FormEvent, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

export function StaffManager() {
  const supabase = createClient();
  const [staff, setStaff] = useState<Profile[]>([]);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState("");

  async function load() {
    const { data, error } = await supabase
      .from("users")
      .select("id,name,email,role")
      .eq("role", "staff")
      .order("name")
      .returns<Profile[]>();

    if (error) {
      setMessage(error.message);
      return;
    }

    setStaff(data ?? []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    const response = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await response.json();

    if (!response.ok) {
      setMessage(json.error ?? "Could not create staff account.");
      return;
    }

    setForm({ name: "", email: "", password: "" });
    await load();
  }

  async function removeStaff(userId: string) {
    if (!confirm("Remove this staff account?")) return;
    const response = await fetch("/api/staff", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    const json = await response.json();
    if (!response.ok) {
      setMessage(json.error ?? "Could not remove staff account.");
      return;
    }
    await load();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
      <form onSubmit={createStaff} className="panel space-y-4 p-5">
        <h2 className="text-lg font-bold text-slate-950">Add staff</h2>
        <div>
          <label className="label">Name</label>
          <input className="input mt-1" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input mt-1" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
        </div>
        <div>
          <label className="label">Temporary password</label>
          <input className="input mt-1" type="password" minLength={6} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required />
        </div>
        {message ? <p className="text-sm text-rose-700">{message}</p> : null}
        <button className="btn-primary" type="submit">
          <Plus className="h-4 w-4" />
          Create staff
        </button>
      </form>

      <section className="panel divide-y divide-slate-100">
        {staff.map((member) => (
          <div key={member.id} className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="font-semibold text-slate-950">{member.name}</p>
              <p className="text-sm text-slate-600">{member.email}</p>
            </div>
            <button type="button" className="btn-danger" onClick={() => removeStaff(member.id)}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {staff.length === 0 ? <p className="p-4 text-sm text-slate-500">No staff accounts yet.</p> : null}
      </section>
    </div>
  );
}
