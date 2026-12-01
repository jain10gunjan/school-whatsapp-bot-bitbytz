"use client";

import { useState } from "react";
import toast from "react-hot-toast";

type Seat = {
  id: string;
  classKey: string;
  labelHinglish: string;
  labelEn: string;
  totalSeats: number;
  filledSeats: number;
  waitlistOpen: boolean;
};

type Slot = {
  id: string;
  label: string;
  startsAt: string;
  capacity: number;
  booked: number;
  isActive: boolean;
};

type Route = {
  id: string;
  areaKey: string;
  areaLabel: string;
  routeName: string;
};

type Booking = {
  id: string;
  name: string | null;
  profileName: string | null;
  waId: string;
  childName: string | null;
  visitSlotId: string | null;
  visitAt: string | null;
  crmStatus: string;
};

export function SeatsClient({
  initialSeats,
  initialSlots,
  initialRoutes,
  initialBookings = [],
}: {
  initialSeats: Seat[];
  initialSlots: Slot[];
  initialRoutes: Route[];
  initialBookings?: Booking[];
}) {
  const [seats, setSeats] = useState(initialSeats);
  const [slots, setSlots] = useState(initialSlots);
  const [routes, setRoutes] = useState(initialRoutes);
  const [bookings] = useState(initialBookings);
  const [newSlot, setNewSlot] = useState({ label: "", startsAt: "", capacity: 6 });

  function bookingsFor(slotId: string) {
    return bookings.filter((b) => b.visitSlotId === slotId);
  }

  async function saveSeat(seat: Seat) {
    const res = await fetch("/api/admin/admission/seats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "seat",
        classKey: seat.classKey,
        labelHinglish: seat.labelHinglish,
        labelEn: seat.labelEn,
        totalSeats: seat.totalSeats,
        filledSeats: seat.filledSeats,
        waitlistOpen: seat.waitlistOpen,
      }),
    });
    const json = await res.json();
    if (!res.ok) return toast.error(json.error || "Save failed");
    setSeats((prev) => prev.map((s) => (s.classKey === json.seat.classKey ? json.seat : s)));
    toast.success("Seat updated");
  }

  async function saveRoute(route: Route) {
    const res = await fetch("/api/admin/admission/seats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "route",
        areaKey: route.areaKey,
        areaLabel: route.areaLabel,
        routeName: route.routeName,
      }),
    });
    const json = await res.json();
    if (!res.ok) return toast.error(json.error || "Save failed");
    setRoutes((prev) => prev.map((r) => (r.areaKey === json.route.areaKey ? json.route : r)));
    toast.success("Route updated");
  }

  async function addSlot() {
    if (!newSlot.label || !newSlot.startsAt) return toast.error("Label aur time chahiye");
    const res = await fetch("/api/admin/admission/seats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "slot",
        label: newSlot.label,
        startsAt: new Date(newSlot.startsAt).toISOString(),
        capacity: newSlot.capacity,
      }),
    });
    const json = await res.json();
    if (!res.ok) return toast.error(json.error || "Save failed");
    setSlots((prev) => [...prev, json.slot]);
    setNewSlot({ label: "", startsAt: "", capacity: 6 });
    toast.success("Slot add ho gaya");
  }

  return (
    <div className="ad-grid" style={{ gap: 16 }}>
      <div className="ad-grid ad-g3" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 16 }}>
        {seats.map((seat) => {
          const left = Math.max(0, seat.totalSeats - seat.filledSeats);
          const pct = seat.totalSeats ? Math.round((seat.filledSeats / seat.totalSeats) * 100) : 0;
          return (
            <div className="ad-card" key={seat.id || seat.classKey}>
              <h2>{seat.labelHinglish}</h2>
              <div style={{ fontFamily: "var(--font-head)", fontSize: 38, fontWeight: 600 }}>{left}</div>
              <div className="ad-muted" style={{ marginBottom: 8 }}>
                seats left
              </div>
              <div className="ad-prog">
                <i style={{ width: `${pct}%` }} />
              </div>
              <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center" }}>
                <span className="ad-muted">Bhari</span>
                <button
                  type="button"
                  className="ad-btn sm"
                  onClick={() =>
                    setSeats((prev) =>
                      prev.map((s) =>
                        s.classKey === seat.classKey
                          ? { ...s, filledSeats: Math.max(0, s.filledSeats - 1) }
                          : s,
                      ),
                    )
                  }
                >
                  -
                </button>
                <b>{seat.filledSeats}</b>
                <button
                  type="button"
                  className="ad-btn sm"
                  onClick={() =>
                    setSeats((prev) =>
                      prev.map((s) =>
                        s.classKey === seat.classKey
                          ? { ...s, filledSeats: Math.min(s.totalSeats, s.filledSeats + 1) }
                          : s,
                      ),
                    )
                  }
                >
                  +
                </button>
              </div>
              <div className="ad-fld" style={{ marginTop: 10 }}>
                <label>Kul seats</label>
                <input
                  type="number"
                  value={seat.totalSeats}
                  onChange={(e) =>
                    setSeats((prev) =>
                      prev.map((s) =>
                        s.classKey === seat.classKey
                          ? { ...s, totalSeats: Number(e.target.value) || 0 }
                          : s,
                      ),
                    )
                  }
                />
              </div>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={seat.waitlistOpen}
                  onChange={(e) =>
                    setSeats((prev) =>
                      prev.map((s) =>
                        s.classKey === seat.classKey ? { ...s, waitlistOpen: e.target.checked } : s,
                      ),
                    )
                  }
                />
                Waitlist open
              </label>
              <div className="ad-muted" style={{ fontSize: 12, margin: "8px 0" }}>
                Bot kahega:{" "}
                {left > 0
                  ? `"${seat.labelHinglish} mein abhi ${left} seats bachi hain."`
                  : seat.waitlistOpen
                    ? `"Seats full hain, waitlist mein naam jod dein?"`
                    : `"Is session ke admissions band hain."`}
              </div>
              <button type="button" className="ad-btn pri sm" onClick={() => saveSeat(seat)}>
                Save
              </button>
            </div>
          );
        })}
      </div>

      <div className="ad-grid ad-g2e">
        <div className="ad-card">
          <h2 style={{ marginBottom: 12 }}>Visit slots</h2>
          <table className="ad-table">
            <thead>
              <tr>
                <th>Label</th>
                <th>Booked</th>
                <th>Parents</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {slots.map((s) => {
                const parents = bookingsFor(s.id);
                return (
                  <tr key={s.id}>
                    <td>{s.label}</td>
                    <td>
                      {s.booked} / {s.capacity}
                    </td>
                    <td>
                      {parents.length === 0 ? (
                        <span className="ad-muted">—</span>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          {parents.map((p) => (
                            <a
                              key={p.id}
                              className="ad-chip ok"
                              href={`/admin/inbox?lead=${p.id}`}
                              title={p.waId}
                              style={{ textDecoration: "none", width: "fit-content" }}
                            >
                              Already booked · {p.childName || p.name || p.profileName || p.waId}
                            </a>
                          ))}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className={`ad-chip ${s.booked >= s.capacity ? "bad" : "ok"}`}>
                        {s.booked >= s.capacity ? "Full" : "Open"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="ad-fld" style={{ marginTop: 12 }}>
            <label>Naya slot</label>
            <input
              placeholder="Somvar 11 AM"
              value={newSlot.label}
              onChange={(e) => setNewSlot((s) => ({ ...s, label: e.target.value }))}
            />
            <input
              type="datetime-local"
              value={newSlot.startsAt}
              onChange={(e) => setNewSlot((s) => ({ ...s, startsAt: e.target.value }))}
            />
            <button type="button" className="ad-btn pri sm" onClick={addSlot}>
              Add slot
            </button>
          </div>
        </div>

        <div className="ad-card">
          <h2 style={{ marginBottom: 12 }}>Bus routes</h2>
          <table className="ad-table">
            <thead>
              <tr>
                <th>Area</th>
                <th>Route</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {routes.map((r) => (
                <tr key={r.id || r.areaKey}>
                  <td>{r.areaLabel}</td>
                  <td>
                    <input
                      value={r.routeName}
                      onChange={(e) =>
                        setRoutes((prev) =>
                          prev.map((x) =>
                            x.areaKey === r.areaKey ? { ...x, routeName: e.target.value } : x,
                          ),
                        )
                      }
                      style={{ width: 120 }}
                    />
                  </td>
                  <td>
                    <button type="button" className="ad-btn sm" onClick={() => saveRoute(r)}>
                      Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
