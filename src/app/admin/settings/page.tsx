import { requireAdminPage } from "@/lib/auth/admin";
import { ChangePasswordForm } from "@/components/change-password-form";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const admin = await requireAdminPage();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--ink)]">Settings</h1>
        <p className="mt-1 text-[var(--muted)]">Account security for {admin.email}</p>
      </div>
      <ChangePasswordForm />
    </div>
  );
}
