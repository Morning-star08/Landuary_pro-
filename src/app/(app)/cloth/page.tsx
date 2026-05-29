import { ClothManager } from "@/components/cloth-manager";
import { OwnerOnly } from "@/components/owner-only";
import { PageHeader } from "@/components/page-header";

export const dynamic = "force-dynamic";

export default function ClothPage() {
  return (
    <OwnerOnly>
      <PageHeader
        title="Cloth items"
        description="Maintain the master list used in rates, billing, invoices, and reports."
      />
      <ClothManager />
    </OwnerOnly>
  );
}

