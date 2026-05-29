"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { PrintButton } from "@/components/print-button";
import { createClient } from "@/lib/supabase/client";
import { clothOrderIndex, displayClothName, sortBillItems } from "@/lib/cloth-order";
import { business, currency, monthBounds } from "@/lib/utils";
import type { Bill, Hotel } from "@/lib/types";

type ReportRow = {
  clothTypeId: string;
  name: string;
  quantitiesByBill: Record<string, number>;
  totalQuantity: number;
  rate: number;
  amount: number;
};

function plainMoney(value: number) {
  return value.toLocaleString("en-NP", { maximumFractionDigits: 2 });
}

function blankZero(value: number) {
  return value ? String(value) : "";
}

function excelCell(value: string | number | null | undefined) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function MonthlyReport() {
  const supabase = createClient();
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [hotelId, setHotelId] = useState("");
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [bills, setBills] = useState<Bill[]>([]);
  const [message, setMessage] = useState("");

  const selectedHotel = hotels.find((hotel) => hotel.id === hotelId);
  const grandTotal = bills.reduce((sum, bill) => sum + Number(bill.total_amount), 0);
  const dailySummary = useMemo(() => {
    return bills.reduce<Record<string, { count: number; total: number }>>((days, bill) => {
      days[bill.date] ??= { count: 0, total: 0 };
      days[bill.date].count += 1;
      days[bill.date].total += Number(bill.total_amount);
      return days;
    }, {});
  }, [bills]);

  const monthlyRows = useMemo(() => {
    const rows = new Map<string, ReportRow>();

    bills.forEach((bill) => {
      (bill.bill_items ?? []).forEach((item) => {
        const row = rows.get(item.cloth_type_id) ?? {
          clothTypeId: item.cloth_type_id,
          name: displayClothName(item.cloth_types?.name) || "Unknown item",
          quantitiesByBill: {},
          totalQuantity: 0,
          rate: Number(item.rate_at_time),
          amount: 0,
        };
        const billNumber = String(bill.bill_number);
        const quantity = Number(item.quantity);

        row.quantitiesByBill[billNumber] = (row.quantitiesByBill[billNumber] ?? 0) + quantity;
        row.totalQuantity += quantity;
        row.rate = Number(item.rate_at_time);
        row.amount += Number(item.amount);
        rows.set(item.cloth_type_id, row);
      });
    });

    return Array.from(rows.values()).sort((a, b) => {
      const aIndex = clothOrderIndex(a.name);
      const bIndex = clothOrderIndex(b.name);

      if (aIndex !== bIndex) return aIndex - bIndex;
      return a.name.localeCompare(b.name);
    });
  }, [bills]);

  const billQuantities = useMemo(() => {
    return bills.reduce<Record<string, number>>((totals, bill) => {
      totals[String(bill.bill_number)] = (bill.bill_items ?? []).reduce(
        (sum, item) => sum + Number(item.quantity),
        0,
      );
      return totals;
    }, {});
  }, [bills]);

  const totalQuantity = monthlyRows.reduce((sum, row) => sum + row.totalQuantity, 0);

  async function loadHotels() {
    const { data, error } = await supabase
      .from("hotels")
      .select("id,name,address,contact,bill_number_series")
      .order("name");
    if (error) {
      setMessage(error.message);
      return;
    }
    setHotels(data ?? []);
    setHotelId((current) => current || data?.[0]?.id || "");
  }

  async function loadReport() {
    if (!hotelId || !month) return;
    setMessage("");
    const bounds = monthBounds(month);
    const { data, error } = await supabase
      .from("bills")
      .select(
        "id,hotel_id,bill_number,date,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series),bill_items(id,bill_id,cloth_type_id,quantity,rate_at_time,amount,cloth_types(id,name))",
      )
      .eq("hotel_id", hotelId)
      .gte("date", bounds.start)
      .lte("date", bounds.end)
      .order("date", { ascending: true })
      .order("bill_number", { ascending: true });

    if (error) {
      setMessage(error.message);
      return;
    }

    setBills((data as unknown as Bill[] | null) ?? []);
  }

  function exportExcel() {
    if (!bills.length) {
      setMessage("Generate a report before exporting.");
      return;
    }

    const billNumberCells = bills.map((bill) => `<th>${excelCell(bill.bill_number)}</th>`).join("");
    const dateCells = bills.map((bill) => `<th>${new Date(`${bill.date}T00:00:00`).getDate()}</th>`).join("");
    const rows = monthlyRows
      .map((row, index) => {
        const quantityCells = bills
          .map((bill) => `<td>${excelCell(row.quantitiesByBill[String(bill.bill_number)] ?? "")}</td>`)
          .join("");

        return `<tr><td>${index + 1}</td><td class="item">${excelCell(row.name)}</td>${quantityCells}<td>${excelCell(row.totalQuantity)}</td><td>${excelCell(plainMoney(row.rate))}</td><td>${excelCell(plainMoney(row.amount))}</td></tr>`;
      })
      .join("");
    const totalCells = bills
      .map((bill) => `<td>${excelCell(billQuantities[String(bill.bill_number)] ?? "")}</td>`)
      .join("");
    const title = `${selectedHotel?.name ?? "Hotel"} - ${month} Monthly Bill`;

    const excelHtml = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 11px; }
            th, td { border: 1px solid #000; padding: 3px 5px; text-align: center; }
            .title { font-size: 16px; font-weight: 700; text-align: left; }
            .item { text-align: left; min-width: 130px; }
            .total { font-weight: 700; }
          </style>
        </head>
        <body>
          <table>
            <tr><th class="title" colspan="${bills.length + 5}">${excelCell(title)}</th></tr>
            <tr><th colspan="2">Chalani No:</th>${billNumberCells}<th colspan="3">Total</th></tr>
            <tr><th>SN</th><th>Items</th>${dateCells}<th>Total</th><th>Rate</th><th>Total Amount</th></tr>
            ${rows}
            <tr class="total"><td colspan="2">Total</td>${totalCells}<td>${excelCell(totalQuantity)}</td><td></td><td>${excelCell(plainMoney(grandTotal))}</td></tr>
          </table>
        </body>
      </html>`;

    const blob = new Blob(["\ufeff", excelHtml], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedHotel?.name ?? "monthly-report"}-${month}.xls`.replaceAll(" ", "-");
    link.click();
    URL.revokeObjectURL(url);
  }

  useEffect(() => {
    loadHotels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId]);

  return (
    <div className="space-y-5">
      <section className="panel grid gap-3 p-4 md:grid-cols-[1fr_180px_auto_auto_auto] no-print">
        <select className="input" value={hotelId} onChange={(event) => setHotelId(event.target.value)}>
          {hotels.map((hotel) => (
            <option key={hotel.id} value={hotel.id}>
              {hotel.name}
            </option>
          ))}
        </select>
        <input className="input" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        <button type="button" className="btn-primary" onClick={loadReport}>
          <Search className="h-4 w-4" />
          Generate
        </button>
        <button type="button" className="btn-secondary" onClick={exportExcel}>
          <Download className="h-4 w-4" />
          Excel File
        </button>
        <PrintButton label="Print report" />
      </section>

      {message ? <p className="text-sm text-rose-700 no-print">{message}</p> : null}

      <article className="print-page panel bg-white p-6 text-slate-950 sm:p-8">
        <header className="monthly-report-header flex flex-col gap-3 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-700">{business.name}</p>
            <h1 className="mt-2 text-3xl font-black">Monthly Laundry Report</h1>
            <p className="mt-2 text-sm text-slate-600">
              {selectedHotel?.name} - {month}
            </p>
            <p className="text-sm text-slate-600">{business.address}</p>
            <p className="text-sm text-slate-600">{selectedHotel?.address}</p>
          </div>
          <div className="sm:text-right">
            <p className="label">Grand total</p>
            <p className="mt-1 text-3xl font-black">{currency(grandTotal)}</p>
            <p className="mt-2 text-sm text-slate-600">{bills.length} bills</p>
          </div>
        </header>

        <section className="compact-monthly-print pt-3">
          <table className="compact-monthly-table w-full border-collapse">
            <thead>
              <tr>
                <th colSpan={2}>Chalani No:</th>
                {bills.map((bill) => (
                  <th key={bill.id}>{bill.bill_number}</th>
                ))}
                <th colSpan={3}>Total</th>
              </tr>
              <tr>
                <th>SN</th>
                <th>Items</th>
                {bills.map((bill) => (
                  <th key={bill.id}>{new Date(`${bill.date}T00:00:00`).getDate()}</th>
                ))}
                <th>Total</th>
                <th>Rate</th>
                <th>Total Amount</th>
              </tr>
            </thead>
            <tbody>
              {monthlyRows.map((row, index) => (
                <tr key={row.clothTypeId}>
                  <td>{index + 1}</td>
                  <td>{row.name}</td>
                  {bills.map((bill) => (
                    <td key={bill.id}>{blankZero(row.quantitiesByBill[String(bill.bill_number)] ?? 0)}</td>
                  ))}
                  <td>{blankZero(row.totalQuantity)}</td>
                  <td>{plainMoney(row.rate)}</td>
                  <td>{plainMoney(row.amount)}</td>
                </tr>
              ))}
              {bills.length ? (
                <tr>
                  <td colSpan={2}>Total</td>
                  {bills.map((bill) => (
                    <td key={bill.id}>{blankZero(billQuantities[String(bill.bill_number)] ?? 0)}</td>
                  ))}
                  <td>{blankZero(totalQuantity)}</td>
                  <td />
                  <td>{plainMoney(grandTotal)}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </section>

        <div className="screen-monthly-report">
          <section className="py-5">
            <h2 className="text-lg font-bold">Daily summary</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px]">
                <thead className="table-head">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Bills</th>
                    <th className="px-4 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {Object.entries(dailySummary).map(([date, day]) => (
                    <tr key={date}>
                      <td className="px-4 py-3 font-semibold">{date}</td>
                      <td className="px-4 py-3 text-right">{day.count}</td>
                      <td className="px-4 py-3 text-right font-semibold">{currency(day.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="py-5">
            <h2 className="text-lg font-bold">Itemized breakdown</h2>
            <div className="mt-3 space-y-5">
              {bills.map((bill) => (
                <div key={bill.id} className="border border-slate-200">
                  <div className="flex flex-wrap justify-between gap-2 bg-slate-100 px-4 py-3">
                    <a className="font-bold text-teal-700 underline" href={`/bills/${bill.id}`}>
                      Bill #{bill.bill_number}
                    </a>
                    <p className="text-sm text-slate-600">
                      {bill.date} - {bill.is_paid ? "Paid" : "Unpaid"} - {currency(bill.total_amount)}
                    </p>
                  </div>
                  <table className="w-full min-w-[680px]">
                    <thead className="table-head">
                      <tr>
                        <th className="px-4 py-3">Cloth type</th>
                        <th className="px-4 py-3 text-right">Quantity</th>
                        <th className="px-4 py-3 text-right">Rate</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {sortBillItems(bill.bill_items ?? []).map((item) => (
                        <tr key={item.id}>
                          <td className="px-4 py-3 font-semibold">{displayClothName(item.cloth_types?.name)}</td>
                          <td className="px-4 py-3 text-right">{item.quantity}</td>
                          <td className="px-4 py-3 text-right">{currency(item.rate_at_time)}</td>
                          <td className="px-4 py-3 text-right font-semibold">{currency(item.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </section>
        </div>
      </article>
    </div>
  );
}
