-- Run once on Supabase SQL editor (Coolify DB).
-- Atomic seat hold / expire / mark-paid for Bank Fincorp bot.

CREATE OR REPLACE FUNCTION hold_seat_and_prepare_enrollment(
  p_lead_id text,
  p_slot_id text,
  p_amount_paise int,
  p_hold_minutes int
)
RETURNS json
LANGUAGE plpgsql
AS $$
DECLARE
  v_slot "DemoSlot"%ROWTYPE;
  v_pending "Enrollment"%ROWTYPE;
  v_enrollment "Enrollment"%ROWTYPE;
  v_enrollment_id text;
  v_now timestamptz := now();
  v_hold_expires timestamptz;
BEGIN
  SELECT * INTO v_slot FROM "DemoSlot" WHERE id = p_slot_id FOR UPDATE;
  IF NOT FOUND OR v_slot."isActive" IS NOT TRUE THEN
    RAISE EXCEPTION 'SLOT_UNAVAILABLE';
  END IF;
  IF v_slot."startsAt" <= v_now THEN
    RAISE EXCEPTION 'SLOT_STARTED';
  END IF;
  IF GREATEST(0, v_slot."heldCount") + v_slot."paidCount" >= v_slot.capacity THEN
    RAISE EXCEPTION 'SLOT_FULL';
  END IF;

  IF EXISTS (
    SELECT 1 FROM "Enrollment"
    WHERE "leadId" = p_lead_id AND "slotId" = p_slot_id AND status IN ('paid', 'attended')
  ) THEN
    RAISE EXCEPTION 'ALREADY_BOOKED_SLOT';
  END IF;

  SELECT * INTO v_pending FROM "Enrollment"
  WHERE "leadId" = p_lead_id AND status IN ('held', 'pending_payment')
  ORDER BY "createdAt" DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    UPDATE "Enrollment"
    SET status = 'cancelled', "cancelledAt" = v_now, "updatedAt" = v_now
    WHERE id = v_pending.id;

    UPDATE "DemoSlot"
    SET "heldCount" = GREATEST(0, "heldCount" - 1), "updatedAt" = v_now
    WHERE id = v_pending."slotId" AND "heldCount" > 0;
  END IF;

  -- re-lock target slot after possible prior release
  SELECT * INTO v_slot FROM "DemoSlot" WHERE id = p_slot_id FOR UPDATE;
  IF NOT FOUND OR v_slot."isActive" IS NOT TRUE OR v_slot."startsAt" <= v_now THEN
    RAISE EXCEPTION 'SLOT_UNAVAILABLE';
  END IF;
  IF GREATEST(0, v_slot."heldCount") + v_slot."paidCount" >= v_slot.capacity THEN
    RAISE EXCEPTION 'SLOT_FULL';
  END IF;

  v_hold_expires := v_now + (p_hold_minutes || ' minutes')::interval;
  v_enrollment_id := replace(gen_random_uuid()::text, '-', '');

  INSERT INTO "Enrollment" (
    id, "leadId", "slotId", status, "holdExpiresAt", "amountPaise",
    "paymentReminders", "classReminders", "createdAt", "updatedAt"
  ) VALUES (
    v_enrollment_id, p_lead_id, p_slot_id, 'held', v_hold_expires, p_amount_paise,
    0, 0, v_now, v_now
  )
  RETURNING * INTO v_enrollment;

  UPDATE "DemoSlot"
  SET "heldCount" = "heldCount" + 1, "updatedAt" = v_now
  WHERE id = p_slot_id;

  UPDATE "Lead"
  SET "botState" = 'SEAT_HELD', "updatedAt" = v_now
  WHERE id = p_lead_id;

  RETURN json_build_object(
    'enrollment', row_to_json(v_enrollment),
    'slot', row_to_json(v_slot)
  );
END;
$$;

CREATE OR REPLACE FUNCTION expire_holds()
RETURNS json
LANGUAGE plpgsql
AS $$
DECLARE
  r RECORD;
  v_now timestamptz := now();
  v_count int := 0;
BEGIN
  FOR r IN
    SELECT * FROM "Enrollment"
    WHERE status IN ('held', 'pending_payment')
      AND "holdExpiresAt" IS NOT NULL
      AND "holdExpiresAt" < v_now
    FOR UPDATE
  LOOP
    UPDATE "Enrollment"
    SET status = 'expired', "cancelledAt" = v_now, "updatedAt" = v_now
    WHERE id = r.id;

    UPDATE "DemoSlot"
    SET "heldCount" = GREATEST(0, "heldCount" - 1), "updatedAt" = v_now
    WHERE id = r."slotId" AND "heldCount" > 0;

    UPDATE "Payment"
    SET status = 'expired', "updatedAt" = v_now
    WHERE "enrollmentId" = r.id AND status IN ('created', 'pending');

    UPDATE "Lead"
    SET "botState" = 'SHOWING_SLOTS', "updatedAt" = v_now
    WHERE id = r."leadId";

    v_count := v_count + 1;
  END LOOP;

  RETURN json_build_object('expired', v_count);
END;
$$;

CREATE OR REPLACE FUNCTION mark_enrollment_paid(
  p_enrollment_id text,
  p_razorpay_payment_id text DEFAULT NULL,
  p_razorpay_order_id text DEFAULT NULL,
  p_raw_payload json DEFAULT '{}'::json,
  p_referral_reward_paise int DEFAULT 5000
)
RETURNS json
LANGUAGE plpgsql
AS $$
DECLARE
  v_payment "Payment"%ROWTYPE;
  v_enrollment "Enrollment"%ROWTYPE;
  v_lead "Lead"%ROWTYPE;
  v_slot "DemoSlot"%ROWTYPE;
  v_now timestamptz := now();
  v_attendance_id text;
  v_reward_id text;
BEGIN
  SELECT * INTO v_payment FROM "Payment"
  WHERE "enrollmentId" = p_enrollment_id
  ORDER BY "createdAt" DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'reason', 'payment_not_found');
  END IF;

  IF v_payment.status = 'paid' THEN
    SELECT * INTO v_enrollment FROM "Enrollment" WHERE id = p_enrollment_id;
    SELECT * INTO v_lead FROM "Lead" WHERE id = v_payment."leadId";
    SELECT * INTO v_slot FROM "DemoSlot" WHERE id = v_enrollment."slotId";
    RETURN json_build_object(
      'ok', true,
      'reason', 'already_paid',
      'payment', row_to_json(v_payment),
      'enrollment', row_to_json(v_enrollment),
      'lead', row_to_json(v_lead),
      'slot', row_to_json(v_slot)
    );
  END IF;

  SELECT * INTO v_enrollment FROM "Enrollment" WHERE id = p_enrollment_id FOR UPDATE;
  SELECT * INTO v_lead FROM "Lead" WHERE id = v_payment."leadId" FOR UPDATE;
  SELECT * INTO v_slot FROM "DemoSlot" WHERE id = v_enrollment."slotId" FOR UPDATE;

  UPDATE "Payment" SET
    status = 'paid',
    "razorpayPaymentId" = COALESCE(p_razorpay_payment_id, "razorpayPaymentId"),
    "razorpayOrderId" = COALESCE(p_razorpay_order_id, "razorpayOrderId"),
    "paidAt" = v_now,
    "rawPayload" = COALESCE(p_raw_payload, '{}'::json),
    "updatedAt" = v_now
  WHERE id = v_payment.id
  RETURNING * INTO v_payment;

  UPDATE "Enrollment" SET
    status = 'paid',
    "paidAt" = v_now,
    "holdExpiresAt" = NULL,
    "updatedAt" = v_now
  WHERE id = p_enrollment_id
  RETURNING * INTO v_enrollment;

  UPDATE "DemoSlot" SET
    "paidCount" = "paidCount" + 1,
    "updatedAt" = v_now
  WHERE id = v_enrollment."slotId"
  RETURNING * INTO v_slot;

  UPDATE "Lead" SET
    "botState" = 'PAID',
    "updatedAt" = v_now
  WHERE id = v_payment."leadId"
  RETURNING * INTO v_lead;

  IF NOT EXISTS (SELECT 1 FROM "Attendance" WHERE "enrollmentId" = p_enrollment_id) THEN
    v_attendance_id := replace(gen_random_uuid()::text, '-', '');
    INSERT INTO "Attendance" (
      id, "leadId", "enrollmentId", status, "createdAt", "updatedAt"
    ) VALUES (
      v_attendance_id, v_payment."leadId", p_enrollment_id, 'unknown', v_now, v_now
    );
  END IF;

  IF v_lead."referredById" IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM "ReferralReward"
      WHERE "earnerLeadId" = v_lead."referredById" AND "sourceLeadId" = v_lead.id
    ) THEN
      v_reward_id := replace(gen_random_uuid()::text, '-', '');
      INSERT INTO "ReferralReward" (
        id, "earnerLeadId", "sourceLeadId", "amountPaise", status, "createdAt", "updatedAt"
      ) VALUES (
        v_reward_id, v_lead."referredById", v_lead.id, p_referral_reward_paise, 'pending', v_now, v_now
      );
    END IF;
  END IF;

  RETURN json_build_object(
    'ok', true,
    'reason', 'marked_paid',
    'payment', row_to_json(v_payment),
    'enrollment', row_to_json(v_enrollment),
    'lead', row_to_json(v_lead),
    'slot', row_to_json(v_slot)
  );
END;
$$;

-- Allow service role to execute
GRANT EXECUTE ON FUNCTION hold_seat_and_prepare_enrollment(text, text, int, int) TO service_role, authenticated, anon;
GRANT EXECUTE ON FUNCTION expire_holds() TO service_role, authenticated, anon;
GRANT EXECUTE ON FUNCTION mark_enrollment_paid(text, text, text, json, int) TO service_role, authenticated, anon;
