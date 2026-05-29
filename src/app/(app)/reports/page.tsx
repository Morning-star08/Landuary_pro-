import { MonthlyReport } from "@/components/monthly-report";
import { OwnerOnly } from "@/components/owner-only";
import { PageHeader } from "@/components/page-header";

export const dynamic = "force-dynamic";

export default function ReportsPage() {
  return (
    <OwnerOnly>
      <PageHeader
        title="Monthly reports"
        description="Generate one-page Excel-style monthly bills with print and export options."
      />
      <MonthlyReport />
    </OwnerOnly>
  );
}
