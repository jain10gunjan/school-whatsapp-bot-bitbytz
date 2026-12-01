import { getAdminFromSession } from "@/lib/auth/admin";
import { AdmissionNav } from "@/components/admission-nav";
import { AdminToaster } from "@/components/admin-toaster";
import { countHandoverOpen } from "@/lib/db/queries/leads";
import "./admission.css";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdminFromSession();

  if (!admin) {
    return (
      <>
        <AdminToaster />
        {children}
      </>
    );
  }

  let handoverCount = 0;
  try {
    handoverCount = await countHandoverOpen();
  } catch {
    handoverCount = 0;
  }

  return (
    <div className="ad-root" data-theme="light">
      <AdminToaster />
      <div className="ad-shell">
        <AdmissionNav username={admin.email} handoverCount={handoverCount} />
        <div className="ad-main">{children}</div>
      </div>
    </div>
  );
}
