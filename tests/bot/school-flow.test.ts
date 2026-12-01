import { beforeEach, describe, expect, it } from "vitest";
import { resetVisitBookings, type SeatRow } from "@/lib/bot/school/data";
import { schoolTick, schoolTurn, waLimitViolations, type SchoolState } from "@/lib/bot/school/flow";

const now = new Date(Date.UTC(2026, 10, 17, 5, 30)); // Tue 17 Nov 2026, 11:00 IST
const closed = new Date(Date.UTC(2026, 10, 15, 5, 30)); // Sun 15 Nov 2026, 11:00 IST

function go(state: SchoolState | null, text: string, at = now, extra?: { source?: "ctwa" | "organic" | "justdial"; profileName?: string; seats?: SeatRow[] }) {
  return schoolTurn(
    state,
    { text, source: extra?.source, profileName: extra?.profileName },
    at,
    extra?.seats ? { seats: extra.seats } : undefined,
  );
}

describe("school admission flow", () => {
  beforeEach(() => resetVisitBookings());

  it("starts a Click-to-WhatsApp chat with a language choice", () => {
    const result = go(null, "Hi, admission ki details chahiye", now, { source: "ctwa", profileName: "Ravi Sharma" });
    expect(result.state.node).toBe("n_meta_welcome");
    expect(result.state.parent_name).toBe("Ravi");
    expect(result.state.source_tag).toBe("META_CTWA");
    expect(result.messages[0]).toMatchObject({ kind: "buttons" });
    expect(waLimitViolations(result.messages)).toEqual([]);
  });

  it("qualifies class, child, area, then sends seats and the brochure", () => {
    let result = go(null, "hi", now, { profileName: "Anita" });
    result = go(result.state, "lang_en");
    expect(result.state.language).toBe("en");
    expect(result.state.node).toBe("n_class");

    result = go(result.state, "class_1_5");
    expect(result.state.node).toBe("n_child_name");
    result = go(result.state, "Aarav Sharma");
    expect(result.state.child_name).toBe("Aarav Sharma");
    expect(result.state.node).toBe("n_area");

    result = go(result.state, "vijay_nagar");
    expect(result.state.bus_route).toBe("Route 4");
    expect(result.state.seats_left).toBe(8);
    expect(result.state.node).toBe("n_next_action");
    expect(result.state.crm_status).toBe("Qualified");
    const text = result.messages.find((message) => message.kind === "text");
    expect(text && "body" in text && text.body).toContain("8");
    expect(text && "body" in text && text.body).toContain("Route 4");
    expect(result.messages.some((message) => message.kind === "document")).toBe(true);
    expect(waLimitViolations(result.messages)).toEqual([]);
  });

  it("asks for the area in words when the parent picks other", () => {
    let result = go(null, "hindi", now, { profileName: "Anita" });
    result = go(result.state, "nursery_kg");
    result = go(result.state, "Aarav Sharma");
    result = go(result.state, "other_area");
    result = go(result.state, "Super Corridor");
    expect(result.state.bus_route).toBe("pending");
    const text = result.messages.find((message) => message.kind === "text");
    expect(text && "body" in text && text.body).toContain("12");
    expect(text && "body" in text && text.body).toContain("check");
  });

  it("retries a bad child name twice, then hands over", () => {
    let result = go(null, "english");
    result = go(result.state, "1");
    result = go(result.state, "A1");
    expect(result.state.node).toBe("n_name_retry");
    result = go(result.state, "@@");
    expect(result.state.node).toBe("n_name_retry");
    result = go(result.state, "123");
    expect(result.state.node).toBe("n_counselor_handover");
    expect(result.state.paused).toBe(true);
    const text = result.messages[0];
    expect(text && "body" in text && text.body.toLowerCase()).toContain("5 and 6");
  });

  it("uses the closed-office handover outside Mon–Sat 9:00–17:00", () => {
    let result = go(null, "english", closed);
    result = go(result.state, "counselor", closed);
    expect(result.state.crm_status).toBe("Handover");
    const text = result.messages[0];
    expect(text && "body" in text && text.body.toLowerCase()).toContain("closed");
  });

  it("books a campus visit and pins the school", () => {
    let result = go(null, "english", now, { profileName: "Anita" });
    result = go(result.state, "Nursery / KG");
    result = go(result.state, "Aarav Sharma");
    result = go(result.state, "1");
    result = go(result.state, "book_visit");
    const list = result.messages.find((message) => message.kind === "list");
    expect(list && list.kind === "list" && list.rows).toHaveLength(3);
    expect(waLimitViolations(result.messages)).toEqual([]);
    const slotId = list && list.kind === "list" ? list.rows[0].id : "";
    result = go(result.state, slotId);
    expect(result.state.crm_status).toBe("Visit booked");
    expect(result.state.visit_slot_id).toBe(slotId);
    expect(result.state.visits.some((v) => v.id === slotId)).toBe(true);
    expect(result.messages.some((message) => message.kind === "location")).toBe(true);
    expect(result.effects.some((e) => e.type === "alert_counselor" && e.reason.includes("booked"))).toBe(true);

    // Multiple visits: booking again mentions already booked and adds another slot.
    result = go(result.state, "Book another visit");
    expect(result.messages.some((m) => m.kind === "text" && /already booked/i.test(m.body))).toBe(true);
    const list2 = result.messages.find((message) => message.kind === "list");
    const slotId2 = list2 && list2.kind === "list" ? list2.rows[0].id : "";
    result = go(result.state, slotId2);
    expect(result.state.visits.length).toBeGreaterThanOrEqual(1);
    expect(result.state.crm_status).toBe("Visit booked");
  });

  it("offers the waitlist when the class is full", () => {
    const seats: SeatRow[] = [
      {
        class_key: "nursery_kg",
        hinglish: "Nursery / KG",
        en: "Nursery / KG",
        total_seats: 40,
        filled_seats: 40,
        seats_left: 0,
        waitlist_open: true,
      },
    ];
    let result = go(null, "english", now, { seats });
    result = go(result.state, "nursery_kg", now, { seats });
    result = go(result.state, "Aarav Sharma", now, { seats });
    result = go(result.state, "palasia", now, { seats });
    expect(result.state.node).toBe("n_waitlist");
    result = go(result.state, "waitlist_yes", now, { seats });
    expect(result.state.crm_status).toBe("Waitlisted");
  });

  it("stops the number and restarts only from menu", () => {
    let result = go(null, "english");
    result = go(result.state, "stop");
    expect(result.state.opt_out).toBe(true);
    result = go(result.state, "hello");
    expect(result.state.opt_out).toBe(true);
    result = go(result.state, "menu");
    expect(result.state.opt_out).toBe(false);
    expect(result.state.node).toBe("n_class");
  });

  it("hands over after two unrecognised replies", () => {
    let result = go(null, "english");
    result = go(result.state, "banana");
    expect(result.state.node).toBe("n_fallback");
    result = go(result.state, "banana");
    expect(result.state.node).toBe("n_counselor_handover");
  });

  it("repeats the question when the parent sends a photo", () => {
    let result = go(null, "english");
    result = schoolTurn(result.state, { messageType: "image" }, now);
    expect(result.messages[0]).toMatchObject({ kind: "text" });
    expect(result.messages.some((message) => message.kind === "list")).toBe(true);
    expect(result.state.node).toBe("n_class");
  });

  it("sends the day-3 follow-up after Later", () => {
    let result = go(null, "hi", now, { source: "justdial", profileName: "Ravi" });
    expect(result.state.node).toBe("n_justdial_template");
    result = go(result.state, "later");
    expect(result.state.crm_status).toBe("Follow-up");
    const due = schoolTick(result.state, new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000 + 60_000));
    expect(due?.state.node).toBe("n_followup_d3");
    expect(due?.template?.name).toBe("followup_d3_v1");
    expect(waLimitViolations(due?.messages || [])).toEqual([]);
  });
});
