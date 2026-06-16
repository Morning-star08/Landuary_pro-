"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { PrintButton } from "@/components/print-button";
import { createClient } from "@/lib/supabase/client";
import { clothOrderIndex, displayClothName, sortBillItemsByHotelOrder } from "@/lib/cloth-order";
import { business, currency, isoToday, monthBounds } from "@/lib/utils";
import type { Bill, Hotel, HotelRate } from "@/lib/types";
import {
  adToBs,
  bsMonthBounds,
  bsToAd,
  displayBillDate,
  normalizeBsInput,
  todayBs,
  type CalendarMode,
} from "@/lib/nepali-date";

type ReportPeriodMode = "month" | "range";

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

function billDateLabel(bill: Bill, calendarMode: CalendarMode, periodMode: ReportPeriodMode) {
  const date = calendarMode === "bs" ? bill.date_bs || adToBs(bill.date) : bill.date;
  const [, month, day] = date.split("-");

  if (periodMode === "range") {
    return month && day ? `${Number(month)}/${Number(day)}` : "";
  }

  if (calendarMode === "bs") {
    return day ? String(Number(day)) : "";
  }

  return String(new Date(`${bill.date}T00:00:00`).getDate());
}

function reportPeriodLabel(
  periodMode: ReportPeriodMode,
  calendarMode: CalendarMode,
  month: string,
  startDate: string,
  endDate: string,
  startDateBs: string,
  endDateBs: string,
) {
  if (periodMode === "month") {
    return `${month} ${calendarMode === "bs" ? "B.S." : "A.D."}`;
  }

  return calendarMode === "bs"
    ? `${normalizeBsInput(startDateBs)} to ${normalizeBsInput(endDateBs)} B.S.`
    : `${startDate} to ${endDate} A.D.`;
}

export function MonthlyReport() {
  const supabase = createClient();
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [hotelId, setHotelId] = useState("");
  const [calendarMode, setCalendarMode] = useState<CalendarMode>("bs");
  const [periodMode, setPeriodMode] = useState<ReportPeriodMode>("month");
  const [month, setMonth] = useState(todayBs().slice(0, 7));
  const [startDate, setStartDate] = useState(monthBounds(isoToday().slice(0, 7)).start);
  const [endDate, setEndDate] = useState(monthBounds(isoToday().slice(0, 7)).end);
  const [startDateBs, setStartDateBs] = useState(`${todayBs().slice(0, 7)}-01`);
  const [endDateBs, setEndDateBs] = useState(todayBs());
  const [bills, setBills] = useState<Bill[]>([]);
  const [hotelRates, setHotelRates] = useState<HotelRate[]>([]);
  const [message, setMessage] = useState("");

  const selectedHotel = hotels.find((hotel) => hotel.id === hotelId);
  const periodLabel = reportPeriodLabel(
    periodMode,
    calendarMode,
    month,
    startDate,
    endDate,
    startDateBs,
    endDateBs,
  );
  const grandTotal = bills.reduce((sum, bill) => sum + Number(bill.total_amount), 0);
  const dailySummary = useMemo(() => {
    return bills.reduce<Record<string, { count: number; total: number }>>((days, bill) => {
      const key = calendarMode === "bs" ? bill.date_bs || adToBs(bill.date) : bill.date;
      days[key] ??= { count: 0, total: 0 };
      days[key].count += 1;
      days[key].total += Number(bill.total_amount);
      return days;
    }, {});
  }, [bills, calendarMode]);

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
      const aRate = hotelRates.find((rate) => rate.cloth_type_id === a.clothTypeId);
      const bRate = hotelRates.find((rate) => rate.cloth_type_id === b.clothTypeId);
      const aIndex = Number(aRate?.sort_order ?? 0) || (clothOrderIndex(a.name) + 1) * 10;
      const bIndex = Number(bRate?.sort_order ?? 0) || (clothOrderIndex(b.name) + 1) * 10;

      if (aIndex !== bIndex) return aIndex - bIndex;
      return a.name.localeCompare(b.name);
    });
  }, [bills, hotelRates]);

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
    if (!hotelId) return;
    setMessage("");

    let bounds: { start: string; end: string };

    if (periodMode === "month") {
      if (!month) return;
      bounds = calendarMode === "bs" ? bsMonthBounds(month) : monthBounds(month);
    } else if (calendarMode === "bs") {
      const normalizedStart = normalizeBsInput(startDateBs);
      const normalizedEnd = normalizeBsInput(endDateBs);
      const start = bsToAd(normalizedStart);
      const end = bsToAd(normalizedEnd);

      if (!start || !end) {
        setMessage("Enter a valid B.S. start and end date, for example 2083-01-15.");
        return;
      }

      bounds = { start, end };
    } else {
      if (!startDate || !endDate) {
        setMessage("Enter a valid start and end date.");
        return;
      }

      bounds = { start: startDate, end: endDate };
    }

    if (bounds.start > bounds.end) {
      setMessage("Start date must be before end date.");
      return;
    }

    const ratesResultWithSort = await supabase
      .from("hotel_rates")
      .select("id,hotel_id,cloth_type_id,rate,is_active,sort_order")
      .eq("hotel_id", hotelId);

    const ratesResult = ratesResultWithSort.error?.message.includes("sort_order")
      ? await supabase
          .from("hotel_rates")
          .select("id,hotel_id,cloth_type_id,rate,is_active")
          .eq("hotel_id", hotelId)
      : ratesResultWithSort;

    if (!ratesResult.error) {
      setHotelRates((ratesResult.data as HotelRate[] | null) ?? []);
    }

    const { data, error } = await supabase
      .from("bills")
      .select(
        "id,hotel_id,bill_number,date,date_bs,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series),bill_items(id,bill_id,cloth_type_id,quantity,rate_at_time,amount,cloth_types(id,name))",
      )
      .eq("hotel_id", hotelId)
      .gte("date", bounds.start)
      .lte("date", bounds.end)
      .order("date", { ascending: true })
      .order("bill_number", { ascending: true });

    if (error?.message.includes("date_bs")) {
      const fallback = await supabase
        .from("bills")
        .select(
          "id,hotel_id,bill_number,date,total_amount,is_paid,created_by,hotels(id,name,address,contact,bill_number_series),bill_items(id,bill_id,cloth_type_id,quantity,rate_at_time,amount,cloth_types(id,name))",
        )
        .eq("hotel_id", hotelId)
        .gte("date", bounds.start)
        .lte("date", bounds.end)
        .order("date", { ascending: true })
        .order("bill_number", { ascending: true });

      if (fallback.error) {
        setMessage(fallback.error.message);
        return;
      }

      setBills((fallback.data as unknown as Bill[] | null) ?? []);
      return;
    }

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
    const dateCells = bills
      .map((bill) => `<th>${excelCell(billDateLabel(bill, calendarMode, periodMode))}</th>`)
      .join("");
    const sequenceCells = bills
      .map((bill, index) => `<th>${index + 1}</th>`)
      .join("");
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
            <colgroup>
              <col style="width: 34px" />
              <col style="width: 140px" />
              ${bills.map(() => '<col style="width: 34px" />').join("")}
              <col style="width: 48px" />
              <col style="width: 46px" />
              <col style="width: 76px" />
            </colgroup>
            <tr><th class="title" colspan="${bills.length + 5}">${excelCell(business.name)}</th></tr>
            <tr><th colspan="${bills.length + 5}">${excelCell(business.address)}</th></tr>
            <tr><th colspan="${bills.length + 5}">${excelCell(selectedHotel?.name ?? "Hotel")} - ${excelCell(selectedHotel?.address ?? "")}</th></tr>
            <tr><th colspan="${bills.length + 5}">Laundry Statement ${excelCell(periodLabel)}</th></tr>
            <tr><th colspan="2">Chalani No:</th>${billNumberCells}<th colspan="3">Total</th></tr>
            <tr><th colspan="2">Date</th>${dateCells}<th colspan="3"></th></tr>
            <tr><th>SN</th><th>Items</th>${sequenceCells}<th>Total</th><th>Rate</th><th>Total Amount</th></tr>
            ${rows}
            <tr class="total"><td colspan="2">Total</td>${totalCells}<td>${excelCell(totalQuantity)}</td><td></td><td>${excelCell(plainMoney(grandTotal))}</td></tr>
          </table>
        </body>
      </html>`;

    const blob = new Blob(["\ufeff", excelHtml], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedHotel?.name ?? "laundry-report"}-${periodLabel}.xls`.replaceAll(" ", "-");
    link.click();
    URL.revokeObjectURL(url);
  }

  function changeCalendarMode(nextMode: CalendarMode) {
    setCalendarMode(nextMode);

    if (nextMode === "bs") {
      const bsToday = todayBs();
      setMonth(bsToday.slice(0, 7));
      setStartDateBs(`${bsToday.slice(0, 7)}-01`);
      setEndDateBs(bsToday);
      return;
    }

    const adToday = isoToday();
    const adMonth = adToday.slice(0, 7);
    const bounds = monthBounds(adMonth);
    setMonth(adMonth);
    setStartDate(bounds.start);
    setEndDate(bounds.end);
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
      <section className="panel grid gap-3 p-4 md:grid-cols-[1fr_145px_145px_260px_auto_auto_auto] no-print">
        <select className="input" value={hotelId} onChange={(event) => setHotelId(event.target.value)}>
          {hotels.map((hotel) => (
            <option key={hotel.id} value={hotel.id}>
              {hotel.name}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={calendarMode}
          onChange={(event) => {
            const nextMode = event.target.value as CalendarMode;
            changeCalendarMode(nextMode);
          }}
        >
          <option value="bs">B.S.</option>
          <option value="ad">A.D.</option>
        </select>
        <select
          className="input"
          value={periodMode}
          onChange={(event) => setPeriodMode(event.target.value as ReportPeriodMode)}
        >
          <option value="month">Month</option>
          <option value="range">Custom range</option>
        </select>
        {periodMode === "month" ? (
          calendarMode === "bs" ? (
            <input
              className="input"
              value={month}
              placeholder="2083-02"
              onChange={(event) => setMonth(event.target.value)}
            />
          ) : (
            <input className="input" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
          )
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {calendarMode === "bs" ? (
              <>
                <input
                  className="input"
                  value={startDateBs}
                  placeholder="2083-01-15"
                  onChange={(event) => setStartDateBs(event.target.value)}
                />
                <input
                  className="input"
                  value={endDateBs}
                  placeholder="2083-02-15"
                  onChange={(event) => setEndDateBs(event.target.value)}
                />
              </>
            ) : (
              <>
                <input className="input" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
                <input className="input" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
              </>
            )}
          </div>
        )}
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
        <header className="monthly-report-header border-b-2 border-slate-900 pb-5">
          <div className="report-title-block text-center">
            <p className="report-business-name text-2xl font-black uppercase tracking-wide text-slate-950">
              {business.name}
            </p>
            <p className="report-business-address mt-1 text-sm font-semibold text-slate-700">
              {business.address}
            </p>
            <p className="report-statement mt-3 text-base font-bold text-slate-950">
              Laundry Statement - {periodLabel}
            </p>
          </div>
          <div className="report-hotel-row mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hotel name</p>
              <p className="report-hotel-name text-lg font-black text-slate-950">{selectedHotel?.name}</p>
              <p className="report-hotel-address text-sm font-semibold text-slate-700">{selectedHotel?.address}</p>
            </div>
            <div className="report-total-box sm:text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Grand total</p>
              <p className="report-grand-total text-2xl font-black">{currency(grandTotal)}</p>
              <p className="text-sm font-semibold text-slate-600">{bills.length} bills</p>
            </div>
          </div>
        </header>

        <section className="compact-monthly-print pt-3">
          <table className="compact-monthly-table w-full border-collapse">
            <colgroup>
              <col className="report-sn-col" />
              <col className="report-item-col" />
              {bills.map((bill) => (
                <col key={bill.id} className="report-bill-col" />
              ))}
              <col className="report-total-col" />
              <col className="report-rate-col" />
              <col className="report-amount-col" />
            </colgroup>
            <thead>
              <tr>
                <th colSpan={2}>Chalani No:</th>
                {bills.map((bill) => (
                  <th key={bill.id}>{bill.bill_number}</th>
                ))}
                <th colSpan={3}>Total</th>
              </tr>
              <tr>
                <th colSpan={2}>Date</th>
                {bills.map((bill) => (
                  <th key={bill.id}>{billDateLabel(bill, calendarMode, periodMode)}</th>
                ))}
                <th colSpan={3} />
              </tr>
              <tr>
                <th>SN</th>
                <th>Items</th>
                {bills.map((bill, index) => (
                  <th key={bill.id}>{index + 1}</th>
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
                      {displayBillDate(bill.date, bill.date_bs)} - {bill.is_paid ? "Paid" : "Unpaid"} - {currency(bill.total_amount)}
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
                      {sortBillItemsByHotelOrder(bill.bill_items ?? [], hotelRates).map((item) => (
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
