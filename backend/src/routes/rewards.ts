import crypto from "crypto";
import { Router, Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { pseudonymiseIp } from "../lib/audit-security";
import { createAuditLogWithIntegrity } from "../lib/audit-integrity";
import { availableVoucherWhere, POINTS_PER_COMPLETED_VISIT, REWARDS_CATALOG } from "../lib/rewards";
import { LIST_CAPS } from "../lib/list-caps";
import { brushingWeekStart, currentWeek, logSession, WEEK_DAYS } from "../lib/brushing-week";

const router = Router();

const redeemRewardSchema = z.object({
  rewardId: z.string().trim().min(1).max(50),
}).strict();

const logBrushingSchema = z.object({
  day: z.enum(WEEK_DAYS).optional(),
  session: z.enum(["am", "pm"]),
  durationSec: z.number().int().min(30).max(600),
}).strict();

async function getOrCreateMetrics(userId: string) {
  let metric = await prisma.oralHealthMetric.findUnique({ where: { userId } });
  if (!metric) {
    metric = await prisma.oralHealthMetric.create({
      // Points and streak start at zero. Clinical measures and advice stay
      // null until a clinician records them (CS-05).
      data: { userId },
    });
  }
  return metric;
}

// ─── GET /api/rewards ─────────────────────────────────────────────────────────
router.get("/", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.sub;
  const [metric, redemptions, vouchers] = await Promise.all([
    getOrCreateMetrics(userId),
    prisma.rewardRedemption.findMany({
      where: { userId },
      orderBy: { redeemedAt: "desc" },
      take: LIST_CAPS.rewardHistory,
    }),
    prisma.rewardRedemption.findMany({
      where: availableVoucherWhere(userId),
      orderBy: { redeemedAt: "asc" },
      select: { id: true, voucherCode: true, rewardTitle: true, discountPence: true, redeemedAt: true },
    }),
  ]);

  return res.json({
    pointsBalance: metric.pointsBalance,
    streakDays: metric.streakDays,
    pointsPerCompletedVisit: POINTS_PER_COMPLETED_VISIT,
    catalog: REWARDS_CATALOG,
    vouchers,
    redemptions,
  });
});

// ─── POST /api/rewards/redeem ─────────────────────────────────────────────────
router.post("/redeem", requireAuth, validateBody(redeemRewardSchema), async (req: AuthRequest, res: Response) => {
  const userId = req.user!.sub;
  const { rewardId } = req.body;

  const item = REWARDS_CATALOG.find((r) => r.id === rewardId);
  if (!item) {
    return res.status(404).json({ error: "Reward item not found" });
  }

  await getOrCreateMetrics(userId);

  const voucherCode = `PAV-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  const txResult = await prisma.$transaction(async (tx) => {
    const decremented = await tx.oralHealthMetric.updateMany({
      where: {
        userId,
        pointsBalance: { gte: item.pointsCost },
      },
      data: {
        pointsBalance: { decrement: item.pointsCost },
      },
    });

    if (decremented.count === 0) {
      const current = await tx.oralHealthMetric.findUnique({ where: { userId } });
      return {
        insufficient: true as const,
        pointsBalance: current?.pointsBalance ?? 0,
      };
    }

    const updatedMetric = await tx.oralHealthMetric.findUniqueOrThrow({
      where: { userId },
    });

    const redemption = await tx.rewardRedemption.create({
      data: {
        userId,
        rewardId: item.id,
        rewardTitle: item.title,
        pointsCost: item.pointsCost,
        voucherCode,
        discountPence: item.discountPence,
      },
    });

    return {
      insufficient: false as const,
      updatedMetric,
      redemption,
    };
  });

  if (txResult.insufficient) {
    return res.status(422).json({
      error: `Insufficient points balance. Need ${item.pointsCost - txResult.pointsBalance} more points.`,
    });
  }

  const { updatedMetric, redemption } = txResult;

  await createAuditLogWithIntegrity({
    action: "rewards.perk_redeemed",
    actorId: userId,
    resourceId: redemption.id,
    sessionId: req.user!.sessionId,
    ipHash: pseudonymiseIp(req.ip || ""),
    metadata: { rewardId: item.id, pointsCost: item.pointsCost, voucherCode },
  });

  return res.status(201).json({
    pointsBalance: updatedMetric.pointsBalance,
    redemption,
    voucherCode,
  });
});

// ─── GET /api/rewards/insights ────────────────────────────────────────────────
router.get("/insights", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.sub;
  const metric = await getOrCreateMetrics(userId);

  return res.json({
    plaqueIndexPercent: metric.plaqueIndexPercent,
    bleedingPercent: metric.bleedingPercent,
    recallDaysRemaining: metric.recallDaysRemaining,
    streakDays: metric.streakDays,
    pointsBalance: metric.pointsBalance,
    practitionerAdvice: metric.practitionerAdvice,
    // A new patient, or a patient whose last log was in an earlier UK week,
    // sees an empty week.
    weeklyBrushing: currentWeek(metric.weeklyBrushing, metric.weeklyBrushingWeekOf, new Date()),
    updatedAt: metric.updatedAt,
  });
});

// ─── POST /api/rewards/brushing-log ───────────────────────────────────────────
router.post("/brushing-log", requireAuth, validateBody(logBrushingSchema), async (req: AuthRequest, res: Response) => {
  const userId = req.user!.sub;
  const { day = "Sun", session, durationSec } = req.body;
  await getOrCreateMetrics(userId);

  // Retry when another log for this patient lands between the read and the
  // write, so two posts for the same session can't both count.
  for (let attempt = 0; attempt < 3; attempt++) {
    const metric = await prisma.oralHealthMetric.findUniqueOrThrow({ where: { userId } });
    const now = new Date();
    const week = currentWeek(metric.weeklyBrushing, metric.weeklyBrushingWeekOf, now);
    const updatedWeek = logSession(week, day, session, durationSec);

    // This session is already logged: a repeat post changes nothing.
    if (!updatedWeek) {
      return res.json({
        pointsBalance: metric.pointsBalance,
        streakDays: metric.streakDays,
        weeklyBrushing: week,
      });
    }

    const written = await prisma.oralHealthMetric.updateMany({
      where: { userId, updatedAt: metric.updatedAt },
      // Self-reported brushing earns no points (decisions log #14): points
      // come only from completed appointments.
      data: {
        streakDays: { increment: 1 },
        weeklyBrushing: updatedWeek,
        weeklyBrushingWeekOf: brushingWeekStart(now),
      },
    });
    if (written.count === 1) {
      const updated = await prisma.oralHealthMetric.findUniqueOrThrow({ where: { userId } });
      return res.json({
        pointsBalance: updated.pointsBalance,
        streakDays: updated.streakDays,
        weeklyBrushing: updatedWeek,
      });
    }
  }

  return res.status(409).json({ error: "Brushing log changed while saving. Please try again." });
});

export default router;
