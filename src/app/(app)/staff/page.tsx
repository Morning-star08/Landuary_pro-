import { OwnerOnly } from "@/components/owner-only";
import { PageHeader } from "@/components/page-header";
import { StaffManager } from "@/components/staff-manager";

export const dynamic = "force-dynamic";

export default function StaffPage() {
  return (
    <OwnerOnly>
      <PageHeader
        title="Staff accounts"
        description="Create and remove staff logins. Staff can enter data but cannot change rates."
      />
      <StaffManager />
    </OwnerOnly>
  );
}

