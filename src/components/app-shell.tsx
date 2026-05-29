import Link from "next/link";
import {
  Building2,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  ReceiptText,
  Shirt,
  Users,
} from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import type { Profile } from "@/lib/types";
import { business } from "@/lib/utils";

const ownerLinks = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/entry", label: "New Bill", icon: ClipboardList },
  { href: "/bills", label: "Bills", icon: ReceiptText },
  { href: "/reports", label: "Reports", icon: FileSpreadsheet },
  { href: "/hotels", label: "Hotels", icon: Building2 },
  { href: "/cloth", label: "Cloth", icon: Shirt },
  { href: "/rates", label: "Rates", icon: ClipboardList },
  { href: "/staff", label: "Staff", icon: Users },
];

const staffLinks = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/entry", label: "New Bill", icon: ClipboardList },
  { href: "/bills", label: "My Bills", icon: ReceiptText },
];

export function AppShell({
  profile,
  children,
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const links = profile.role === "owner" ? ownerLinks : staffLinks;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur no-print">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-3">
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-teal-700 text-white">
                <Shirt className="h-5 w-5" />
              </div>
              <div>
                <p className="text-base font-bold text-slate-950">{business.name}</p>
                <p className="text-xs text-slate-500">{business.address}</p>
              </div>
            </Link>
            <div className="lg:hidden">
              <SignOutButton />
            </div>
          </div>

          <nav className="flex gap-2 overflow-x-auto pb-1 lg:pb-0">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
              >
                <link.icon className="h-4 w-4" />
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-900">{profile.name}</p>
              <p className="text-xs capitalize text-slate-500">{profile.role}</p>
            </div>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 lg:py-8">{children}</main>
    </div>
  );
}
