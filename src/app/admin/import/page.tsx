import { requireAdminPage } from "@/lib/auth/admin";
import { ImportClient } from "@/components/admission/import-client";

export default async function ImportPage() {
  await requireAdminPage();
  return (
    <>
      <div className="ad-top">
        <div>
          <h1>CSV → Leads (Bulk send pool)</h1>
          <p>
            Parents ki CSV lao (naam + number + class). Class category se map hogi, phir Bulk send mein
            filter karke bhejoge.
          </p>
        </div>
      </div>
      <ImportClient />
    </>
  );
}
