import cron from "node-cron";
import {
  runClassRemindersJob,
  runExpireHoldsJob,
  runPaymentRemindersJob,
} from "@/lib/cron/jobs";
import { runSchoolFollowups } from "@/lib/bot/school/followups";
import { processAllActiveCampaigns } from "@/lib/db/queries/campaigns";

declare global {
  var __bankFincorpCronStarted: boolean | undefined;
}

export function startCronJobs() {
  if (process.env.NEXT_RUNTIME === "edge") return;
  if (globalThis.__bankFincorpCronStarted) return;
  if (process.env.DISABLE_CRON === "1") return;

  globalThis.__bankFincorpCronStarted = true;

  cron.schedule("*/1 * * * *", async () => {
    try {
      await runExpireHoldsJob();
    } catch (err) {
      console.error("[cron] expire holds", err);
    }
  });

  cron.schedule("*/3 * * * *", async () => {
    try {
      await runPaymentRemindersJob();
    } catch (err) {
      console.error("[cron] payment reminders", err);
    }
  });

  cron.schedule("*/5 * * * *", async () => {
    try {
      await runClassRemindersJob();
    } catch (err) {
      console.error("[cron] class reminders", err);
    }
  });

  cron.schedule("*/15 * * * *", async () => {
    try {
      await runSchoolFollowups();
    } catch (err) {
      console.error("[cron] school followups", err);
    }
  });

  cron.schedule("*/2 * * * *", async () => {
    try {
      await processAllActiveCampaigns();
    } catch (err) {
      console.error("[cron] campaigns", err);
    }
  });

  console.log("[cron] jobs scheduled");
}
