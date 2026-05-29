import { BillsTable } from "@/components/bills-table";
import { PageHeader } from "@/components/page-header";

export const dynamic = "force-dynamic";

export default function BillsPage() {
  return (
    <>
      <PageHeader title="Bills" description="Filter, review, print, mark paid, or delete bills." />
      <BillsTable />
    </>
  );
}

