"use client";

import { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { displayClothName, sortBillItems, sortClothTypes } from "@/lib/cloth-order";
import type { Bill, BillItem, ClothType } from "@/lib/types";
import { adToBs, bsToAd, displayBillDate, normalizeBsInput } from "@/lib/nepali-date";
import { MAX_INTEGER_INPUT, parseIntegerInput } from "@/lib/number-input";

type EditableItem = BillItem & { isNew?: boolean; delete?: boolean; tempKey: string };

export function BillEditor({ bill, clothTypes }: { bill: Bill; clothTypes: ClothType[] }) {
  const supabase = createClient();
  const router = useRouter();
  const sortedClothTypes = sortClothTypes(clothTypes);
  const [billNumber, setBillNumber] = useState(String(bill.bill_number));
  const [date, setDate] = useState(bill.date);
  const [dateBs, setDateBs] = useState(bill.date_bs || adToBs(bill.date));
  const [isPaid, setIsPaid] = useState(bill.is_paid);
  const [items, setItems] = useState<EditableItem[]>(
    (bill.bill_items ?? []).map((item) => ({ ...item, tempKey: item.id })),
  );
  const [message, setMessage] = useState("");

  function addItem() {
    setItems([
      ...items,
      {
        id: crypto.randomUUID(),
        tempKey: crypto.randomUUID(),
        bill_id: bill.id,
        cloth_type_id: sortedClothTypes[0]?.id ?? "",
        quantity: 1,
        rate_at_time: 0,
        amount: 0,
        isNew: true,
      },
    ]);
  }

  function updateItem(tempKey: string, patch: Partial<EditableItem>) {
    setItems((current) =>
      current.map((item) => (item.tempKey === tempKey ? { ...item, ...patch } : item)),
    );
  }

  function changeAdDate(nextDate: string) {
    setDate(nextDate);
    setDateBs(adToBs(nextDate));
  }

  function changeBsDate(nextDateBs: string) {
    const normalized = normalizeBsInput(nextDateBs);
    setDateBs(normalized);
    const nextAd = bsToAd(normalized);
    if (nextAd) setDate(nextAd);
  }

  async function save() {
    setMessage("");

    const billNumberResult = parseIntegerInput(billNumber, { label: "Bill number" });

    if (billNumberResult.error || billNumberResult.value === null) {
      setMessage(billNumberResult.error ?? "Enter a valid bill number.");
      return;
    }

    const parsedQuantities = new Map<string, number>();

    for (const item of items) {
      if (item.delete) continue;

      const quantityResult = parseIntegerInput(item.quantity, {
        label: `${displayClothName(item.cloth_types?.name ?? "Item")} quantity`,
      });

      if (quantityResult.error || quantityResult.value === null) {
        setMessage(quantityResult.error ?? "Enter valid quantities before saving.");
        return;
      }

      parsedQuantities.set(item.tempKey, quantityResult.value);
    }

    const updatePayload = {
      bill_number: billNumberResult.value,
      date,
      date_bs: dateBs || adToBs(date),
      is_paid: isPaid,
    };

    let billUpdateResult = await supabase
      .from("bills")
      .update(updatePayload)
      .eq("id", bill.id);

    if (billUpdateResult.error?.message.includes("date_bs")) {
      billUpdateResult = await supabase
        .from("bills")
        .update({
          bill_number: updatePayload.bill_number,
          date: updatePayload.date,
          is_paid: updatePayload.is_paid,
        })
        .eq("id", bill.id);
    }

    const { error: billError } = billUpdateResult;

    if (billError) {
      setMessage(billError.message);
      return;
    }

    for (const item of items) {
      if (item.delete && !item.isNew) {
        const { error } = await supabase.from("bill_items").delete().eq("id", item.id);
        if (error) {
          setMessage(error.message);
          return;
        }
        continue;
      }

      if (item.delete) continue;

      const payload = {
        bill_id: bill.id,
        cloth_type_id: item.cloth_type_id,
        quantity: parsedQuantities.get(item.tempKey) ?? item.quantity,
        rate_at_time: Number(item.rate_at_time),
      };

      const result = item.isNew
        ? await supabase.from("bill_items").insert(payload)
        : await supabase.from("bill_items").update(payload).eq("id", item.id);

      if (result.error) {
        setMessage(result.error.message);
        return;
      }
    }

    setMessage("Bill saved.");
    router.refresh();
  }

  const activeItems = sortBillItems(items.filter((item) => !item.delete));

  return (
    <section className="panel space-y-4 p-5 no-print">
      <div>
        <h2 className="text-lg font-bold text-slate-950">Edit bill</h2>
        <p className="text-sm text-slate-600">Owner-only changes update totals automatically.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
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
        <div>
          <label className="label">Date B.S.</label>
          <input className="input mt-1" value={dateBs} onChange={(event) => changeBsDate(event.target.value)} />
          <p className="mt-1 text-xs text-slate-500">{displayBillDate(date, dateBs)}</p>
        </div>
        <div>
          <label className="label">Date A.D.</label>
          <input className="input mt-1" type="date" value={date} onChange={(event) => changeAdDate(event.target.value)} />
        </div>
        <div className="sm:col-span-1">
          <label className="label">Status</label>
          <select className="input mt-1" value={isPaid ? "paid" : "unpaid"} onChange={(event) => setIsPaid(event.target.value === "paid")}>
            <option value="unpaid">Unpaid</option>
            <option value="paid">Paid</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {activeItems.map((item) => (
          <div key={item.tempKey} className="grid gap-3 sm:grid-cols-[1fr_120px_140px_48px]">
            <select
              className="input"
              value={item.cloth_type_id}
              onChange={(event) => updateItem(item.tempKey, { cloth_type_id: event.target.value })}
            >
              {sortedClothTypes.map((cloth) => (
                <option key={cloth.id} value={cloth.id}>
                  {displayClothName(cloth.name)}
                </option>
              ))}
            </select>
            <input
              className="input"
              type="number"
              min={1}
              max={MAX_INTEGER_INPUT}
              value={item.quantity}
              onChange={(event) => updateItem(item.tempKey, { quantity: Number(event.target.value) })}
            />
            <input
              className="input"
              type="number"
              min={0}
              step="0.01"
              value={item.rate_at_time}
              onChange={(event) => updateItem(item.tempKey, { rate_at_time: Number(event.target.value) })}
            />
            <button
              type="button"
              className="btn-danger px-0"
              onClick={() => updateItem(item.tempKey, { delete: true })}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {message ? <p className="text-sm text-slate-600">{message}</p> : null}

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={addItem}>
          <Plus className="h-4 w-4" />
          Add item
        </button>
        <button type="button" className="btn-primary" onClick={save}>
          <Save className="h-4 w-4" />
          Save changes
        </button>
      </div>
    </section>
  );
}
