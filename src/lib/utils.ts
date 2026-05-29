import { clsx, type ClassValue } from "clsx";

export const business = {
  name: "EVER GREEN LAUNDRY SERVICE",
  address: "Pokhara-7, Ratnachowk",
};

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function currency(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);

  return `Rs. ${new Intl.NumberFormat("en-NP", {
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function isoToday() {
  return new Date().toISOString().slice(0, 10);
}

export function monthBounds(month: string) {
  const [year, monthIndex] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, monthIndex - 1, 1));
  const end = new Date(Date.UTC(year, monthIndex, 0));

  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}
