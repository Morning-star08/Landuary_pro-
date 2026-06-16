import NepaliDate from "nepali-date-converter";

export type CalendarMode = "bs" | "ad";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function localIso(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function localDateFromIso(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function adToBs(adDate: string) {
  try {
    return new NepaliDate(localDateFromIso(adDate)).format("YYYY-MM-DD");
  } catch {
    return "";
  }
}

export function bsToAd(bsDate: string) {
  try {
    return localIso(new NepaliDate(bsDate).toJsDate());
  } catch {
    return "";
  }
}

export function addBsDays(bsDate: string, days: number) {
  try {
    const date = new NepaliDate(bsDate);
    date.setDate(date.getDate() + days);
    return date.format("YYYY-MM-DD");
  } catch {
    return bsDate;
  }
}

export function todayBs() {
  return new NepaliDate().format("YYYY-MM-DD");
}

export function normalizeBsInput(value: string) {
  const parts = value.trim().replaceAll("/", "-").split("-");
  if (parts.length !== 3) return value.trim();

  const [year, month, day] = parts;
  return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export function bsMonthBounds(bsMonth: string) {
  const [year, month] = bsMonth.split("-").map(Number);
  const start = new NepaliDate(year, month - 1, 1).toJsDate();
  const nextMonth = month === 12
    ? new NepaliDate(year + 1, 0, 1).toJsDate()
    : new NepaliDate(year, month, 1).toJsDate();
  const end = new Date(nextMonth);
  end.setDate(end.getDate() - 1);

  return {
    start: localIso(start),
    end: localIso(end),
  };
}

export function displayBillDate(dateAd: string, dateBs?: string | null) {
  const bs = dateBs || adToBs(dateAd);
  return bs ? `${bs} B.S. / ${dateAd} A.D.` : `${dateAd} A.D.`;
}
