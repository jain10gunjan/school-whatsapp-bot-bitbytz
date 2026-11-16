import { requireAdminPage } from "@/lib/auth/admin";
import { SlotForm } from "@/components/slot-form";
import { SlotAdminRow } from "@/components/slot-admin-row";
import { AdminSlotCalendar } from "@/components/admin-slot-calendar";
import { T } from "@/lib/db/tables";
import { mapDemoSlot } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function SlotsPage() {
  await requireAdminPage();

  const { data } = await supabase.from(T.DemoSlot).select("*").order("startsAt", { ascending: true });
  const slots = (data || []).map((r) => mapDemoSlot(r as Record<string, unknown>));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Demo slots</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Add or hide slots here — the WhatsApp bot shows them as a clickable week/month calendar.
        </p>
      </div>

      <AdminSlotCalendar slots={slots} />
      <SlotForm />

      <div className="bf-table-wrap">
        <table className="bf-table min-w-[960px]">
          <thead>
            <tr>
              <th>Title</th>
              <th>Starts</th>
              <th>Held</th>
              <th>Paid</th>
              <th>Capacity</th>
              <th>Active</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {slots.map((s) => (
              <SlotAdminRow
                key={s.id}
                id={s.id}
                title={s.title}
                startsAtLabel={s.startsAt.toLocaleString("en-IN", { timeZone: s.timezone })}
                heldCount={s.heldCount}
                paidCount={s.paidCount}
                capacity={s.capacity}
                isActive={s.isActive}
                joinUrl={s.joinUrl}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
