import fs from "fs";
import path from "path";
import express from "express";
import { EventEmitter } from "events";
import type { AddressInfo } from "net";
import type { Server } from "http";

const ran: string[] = [];
const mockJob = (name: string) => jest.fn(async () => void ran.push(name));

jest.mock("../lib/background-jobs", () => ({
  processExpiredSlotHoldsWithLock: mockJob("slots"),
  processDueScheduledNotificationsWithLock: mockJob("reminders"),
  processExpiredVanRequestsWithLock: mockJob("vans"),
  retryFailedVanDepositReleasesWithLock: mockJob("deposits"),
  retryFailedAppointmentEmailsWithLock: mockJob("emails"),
  awardMissedVisitPointsWithLock: mockJob("points"),
  issueMissedReferralVouchersWithLock: mockJob("vouchers"),
  checkPushReceiptsWithLock: mockJob("receipts"),
  runRetentionSweepWithLock: mockJob("retention"),
}));
jest.mock("../lib/audit-monitoring", () => ({
  runAuditIntegrityCheck: mockJob("integrity"),
  runAuditFailureCheck: mockJob("failures"),
  runAuditRetentionCheck: mockJob("audit-retention"),
}));
jest.mock("../lib/best-effort", () => ({ logFailure: () => () => undefined }));
const mockWaitUntil = jest.fn();
jest.mock("@vercel/functions", () => ({ waitUntil: (p: Promise<unknown>) => mockWaitUntil(p) }));

import cronRoutes, { CRON_SCHEDULES } from "../routes/cron";
import * as jobs from "../lib/background-jobs";
import { AFTER_CHANGE_MS, AFTER_READ_MS, finishWorkAfterResponse } from "../middleware/after-response";

const SECRET = "synthetic-cron-secret-0123456789";

describe("scheduled jobs over HTTP (Vercel)", () => {
  let server: Server;
  const saved = process.env.CRON_SECRET;
  const call = (name: string, token?: string) =>
    fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/cron/${name}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  beforeAll((done) => {
    server = express().use("/api/cron", cronRoutes).listen(0, "127.0.0.1", done);
  });
  afterAll((done) => {
    if (saved === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = saved;
    server.close(done);
  });
  beforeEach(() => {
    ran.length = 0;
    process.env.CRON_SECRET = SECRET;
  });

  it("refuses a missing or wrong secret, and everyone when none is set", async () => {
    expect((await call("every-minute")).status).toBe(401);
    expect((await call("every-minute", "wrong")).status).toBe(401);
    delete process.env.CRON_SECRET;
    expect((await call("every-minute", SECRET)).status).toBe(401);
    expect((await call("every-minute", "undefined")).status).toBe(401);
    expect(ran).toEqual([]);
  });

  it("runs every job across the schedules, and nothing for an unknown one", async () => {
    for (const name of CRON_SCHEDULES) expect((await call(name, SECRET)).status).toBe(200);
    expect(ran.sort()).toEqual(
      ["audit-retention", "deposits", "emails", "failures", "integrity", "points", "receipts", "reminders", "retention", "slots", "vans", "vouchers"]
    );
    expect((await call("constructor", SECRET)).status).toBe(404);
  });

  it("carries on after one job fails, and reports it", async () => {
    (jobs.processExpiredSlotHoldsWithLock as jest.Mock).mockRejectedValueOnce(new Error("synthetic"));
    const res = await call("every-minute", SECRET);
    expect(res.status).toBe(500);
    expect(((await res.json()) as { failed: string[] }).failed).toEqual(["slot hold expiry"]);
    expect(ran).toContain("reminders");
  });

  it("vercel.json calls exactly the schedules that exist", () => {
    const config = JSON.parse(fs.readFileSync(path.join(__dirname, "../../vercel.json"), "utf-8"));
    expect(config.crons.map((c: { path: string }) => c.path).sort()).toEqual(CRON_SCHEDULES.map((n) => `/api/cron/${n}`).sort());
  });

  it("every leased job on a timer is also in the scheduled routes", () => {
    const read = (f: string) => fs.readFileSync(path.join(__dirname, "..", f), "utf-8");
    const timers = read("lib/background-jobs.ts").split("export function startBackgroundJobs")[1];
    const cron = read("routes/cron.ts");
    const onTimers = [...new Set(timers.match(/\w+WithLock/g))];
    expect(onTimers.length).toBeGreaterThan(5);
    expect(onTimers.filter((name) => !cron.includes(name))).toEqual([]);
  });
});

describe("work after the reply (Vercel)", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it.each([["GET", AFTER_READ_MS], ["POST", AFTER_CHANGE_MS]])("keeps the server awake after a %s", async (method, wait) => {
    mockWaitUntil.mockClear();
    const res = new EventEmitter();
    const next = jest.fn();
    finishWorkAfterResponse({ method } as never, res as never, next);
    expect(next).toHaveBeenCalled();
    let finished = false;
    void (mockWaitUntil.mock.calls[0][0] as Promise<void>).then(() => (finished = true));
    res.emit("close");
    await jest.advanceTimersByTimeAsync(wait - 1);
    expect(finished).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    expect(finished).toBe(true);
  });
});
