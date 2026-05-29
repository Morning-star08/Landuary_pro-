import { PageHeader } from "@/components/page-header";
import { BillEntry } from "@/components/bill-entry";

export const dynamic = "force-dynamic";

export default function EntryPage() {
  return (
    <>
      <PageHeader
        title="New laundry bill"
        description="Select a hotel, confirm the bill number, add cloth quantities, and save."
      />
      <BillEntry />
    </>
  );
}

