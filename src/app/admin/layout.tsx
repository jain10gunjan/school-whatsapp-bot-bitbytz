import { getAdminFromSession } from "@/lib/auth/admin";
import { AdminNav } from "@/components/admin-nav";
import { AdminToaster } from "@/components/admin-toaster";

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

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-6 md:flex-row md:gap-8 md:px-6 md:py-8">
      <AdminToaster />
      <AdminNav username={admin.email} />
      <div className="min-w-0 flex-1 pb-10">{children}</div>
    </div>
  );
}
