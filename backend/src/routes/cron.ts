import crypto from "crypto";
import { NextFunction, Request, Response, Router } from "express";
import { env } from "../config/env";
import {
  awardMissedVisitPointsWithLock,
  checkPushReceiptsWithLock,
  issueMissedReferralVouchersWithLock,
  processDueScheduledNotificationsWithLock,
  processExpiredSlotHoldsWithLock,
  processExpiredVanRequestsWithLock,
  retryFailedAppointmentEmailsWithLock,
  retryFailedVanDepositReleasesWithLock,
  runRetentionSweepWithLock,
} from "../lib/background-jobs";
import { runAuditFailureCheck, runAuditIntegrityCheck, runAuditRetentionCheck } from "../lib/audit-monitoring";
import { logFailure } from "../lib/best-effort";

// The same work startBackgroundJobs and startAuditMonitoring do on timers, for
// a host that pauses the server between requests (Vercel). backend/vercel.json
// holds the times. Each job takes a database lease, so an overlapping or
// repeated call is safe. A job added to the timers must be added here too.
const JOBS: Record<string, Record<string, () => Promise<unknown>>> = {
  "every-minute": {
    "slot hold expiry": processExpiredSlotHoldsWithLock,
    "reminder dispatch": processDueScheduledNotificationsWithLock,
    "van request expiry": processExpiredVanRequestsWithLock,
    "van deposit retry": retryFailedVanDepositReleasesWithLock,
    "appointment email retry": retryFailedAppointmentEmailsWithLock,
    "visit points catch-up": () => awardMissedVisitPointsWithLock(),
    "referral voucher catch-up": () => issueMissedReferralVouchersWithLock(),
  },
  "every-5-minutes": { "audit failure check": runAuditFailureCheck },
  "every-15-minutes": { "push receipts": () => checkPushReceiptsWithLock() },
  hourly: { "audit integrity check": runAuditIntegrityCheck },
  daily: { "retention sweep": runRetentionSweepWithLock, "audit retention": runAuditRetentionCheck },
};
export const CRON_SCHEDULES = Object.keys(JOBS);

const digest = (value: string) => crypto.createHash("sha256").update(value).digest();

/** Vercel sends CRON_SECRET as a bearer token. Without one set, nobody gets in. */
function requireCronSecret(req: Request, res: Response, next: NextFunction) {
  const secret = env.cronSecret;
  const given = req.headers.authorization ?? "";
  if (!secret || secret.length < 16 || !crypto.timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  return next();
}

const router = Router();

router.get("/:schedule", requireCronSecret, async (req: Request, res: Response) => {
  const schedule = String(req.params.schedule);
  const jobs = CRON_SCHEDULES.includes(schedule) ? JOBS[schedule] : undefined;
  if (!jobs) return res.status(404).json({ error: "Not found" });

  // One at a time: a serverless database pool is small. One failure doesn't stop the rest.
  const failed: string[] = [];
  for (const [name, run] of Object.entries(jobs)) {
    try {
      await run();
    } catch (err) {
      failed.push(name);
      logFailure(`${name} job`)(err);
    }
  }
  return res.status(failed.length ? 500 : 200).json({ ran: Object.keys(jobs).length, failed });
});

export default router;
