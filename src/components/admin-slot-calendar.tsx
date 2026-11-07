import { toDateKey, formatMonthLabel, SLOT_TZ } from "@/lib/bot/calendar";

type Slot = {
  id: string;
  title: string;
  startsAt: Date;
  timezone: string;
  isActive: boolean;
  heldCount: number;
  paidCount: number;
  capacity: number;
};

/** Simple month grid of slot counts for admin (Asia/Kolkata). */
export function AdminSlotCalendar({ slots }: { slots: Slot[] }) {
  const now = new Date();
  const year = Number(
    new Intl.DateTimeFormat("en-CA", { timeZone: SLOT_TZ, year: "numeric" }).format(now),
  );
  const month = Number(
    new Intl.DateTimeFormat("en-CA", { timeZone: SLOT_TZ, month: "2-digit" }).format(now),
  );

  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const byDay = new Map<string, number>();
  for (const s of slots) {
    if (!s.isActive) continue;
    const open = Math.max(0, s.capacity - Math.max(0, s.heldCount) - s.paidCount);
    if (open <= 0) continue;
    if (s.startsAt <= now) continue;
    const key = toDateKey(s.startsAt, s.timezone || SLOT_TZ);
    if (!key.startsWith(prefix)) continue;
    byDay.set(key, (byDay.get(key) || 0) + open);
  }

  const firstKey = `${prefix}01`;
  const first = new Date(`${firstKey}T12:00:00+05:30`);
  const startWeekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    new Intl.DateTimeFormat("en-US", { timeZone: SLOT_TZ, weekday: "short" }).format(first),
  );
  // Monday-first grid
  const mondayOffset = (startWeekday + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: ({ key: string; day: number; count: number } | null)[] = [];
  for (let i = 0; i < mondayOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${prefix}${String(d).padStart(2, "0")}`;
    cells.push({ key, day: d, count: byDay.get(key) || 0 });
  }

  const monthLabel = formatMonthLabel(firstKey, "en");

  return (
    <div className="bf-card p-4">
      <h2 className="font-[family-name:var(--font-display)] text-xl">
        Bot calendar · {monthLabel}
      </h2>
      <p className="mt-1 text-xs text-[var(--muted)]">
        Open seat counts by day (what users can pick in WhatsApp). Hide/add slots below to change it.
      </p>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="py-1 text-[var(--muted)]">
            {d}
          </div>
        ))}
        {cells.map((c, i) =>
          c ? (
            <div
              key={c.key}
              className={`rounded-md border px-1 py-2 ${
                c.count > 0
                  ? "border-[var(--accent)]/40 bg-[var(--accent)]/10"
                  : "border-[var(--line)] opacity-50"
              }`}
            >
              <div>{c.day}</div>
              <div className="text-[10px] text-[var(--muted)]">{c.count ? `${c.count} open` : "—"}</div>
            </div>
          ) : (
            <div key={`e-${i}`} />
          ),
        )}
      </div>
    </div>
  );
}
