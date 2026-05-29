import { OwnerOnly } from "@/components/owner-only";
import { PageHeader } from "@/components/page-header";
import { RateManager } from "@/components/rate-manager";

export const dynamic = "force-dynamic";

export default function RatesPage() {
  return (
    <OwnerOnly>
      <PageHeader
        title="Hotel rates"
        description="Set different cloth rates per hotel. Saved bills keep their original rate."
      />
      <RateManager />
    </OwnerOnly>
  );
}

