import cron from "node-cron";
import {
  runClassRemindersJob,
  runExpireHoldsJob,
  runPaymentRemindersJob,
} from "@/lib/cron/jobs";

declare global {
  // eslint-disable-next-line no-var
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

  console.log("[cron] Bank Fincorp jobs scheduled");
}
