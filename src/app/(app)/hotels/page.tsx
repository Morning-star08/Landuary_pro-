import { PageHeader } from "@/components/page-header";
import { HotelManager } from "@/components/hotel-manager";
import { OwnerOnly } from "@/components/owner-only";

export const dynamic = "force-dynamic";

export default function HotelsPage() {
  return (
    <OwnerOnly>
      <PageHeader
        title="Hotel clients"
        description="Manage hotel details and the next bill number used for each hotel."
      />
      <HotelManager />
    </OwnerOnly>
  );
}
