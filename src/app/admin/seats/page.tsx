import { requireAdminPage } from "@/lib/auth/admin";
import type { BusRouteRow, SchoolSeat, VisitSlotRow } from "@/lib/db/types";
import {
  listBusRoutes,
  listLeadsForVisitSlots,
  listSchoolSeats,
  listVisitSlots,
  seedDefaultSeatsAndRoutes,
  seedSampleVisitSlotsIfEmpty,
} from "@/lib/db/queries/seats";
import { SeatsClient } from "@/components/admission/seats-client";

export const dynamic = "force-dynamic";

export default async function SeatsPage() {
  await requireAdminPage();

  let seats: SchoolSeat[] = [];
  let slots: VisitSlotRow[] = [];
  let routes: BusRouteRow[] = [];
  let bookings: Awaited<ReturnType<typeof listLeadsForVisitSlots>> = [];
  try {
    seats = await listSchoolSeats();
    if (!seats.length) {
      await seedDefaultSeatsAndRoutes();
      seats = await listSchoolSeats();
      routes = await listBusRoutes();
    } else {
      routes = await listBusRoutes();
    }
    slots = await listVisitSlots(false);
    if (!slots.length) {
      slots = await seedSampleVisitSlotsIfEmpty();
    }
    bookings = await listLeadsForVisitSlots(slots.map((s) => s.id)).catch(() => []);
  } catch (err) {
    console.error("[seats page]", err);
  }

  return (
    <>
      <div className="ad-top">
        <div>
          <h1>Seats aur visits</h1>
          <p>Yahan ke numbers bot parents ko batata hai. Booked parents niche linked hain.</p>
        </div>
      </div>
      <SeatsClient
        initialSeats={JSON.parse(JSON.stringify(seats))}
        initialSlots={JSON.parse(JSON.stringify(slots))}
        initialRoutes={JSON.parse(JSON.stringify(routes))}
        initialBookings={JSON.parse(JSON.stringify(bookings))}
      />
    </>
  );
}
