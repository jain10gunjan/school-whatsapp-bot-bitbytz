import { requireAdminPage } from "@/lib/auth/admin";
import { TemplatesClient } from "@/components/admission/templates-client";

export default async function TemplatesPage() {
  await requireAdminPage();
  return (
    <>
      <div className="ad-top">
        <div>
          <h1>Templates</h1>
          <p>WhatsApp template ka preview aur approval status.</p>
        </div>
      </div>
      <TemplatesClient />
    </>
  );
}
