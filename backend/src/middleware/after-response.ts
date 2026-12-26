import { NextFunction, Request, Response } from "express";
import { waitUntil } from "@vercel/functions";

// Audit entries, pushes, emails and van ETA updates finish after the reply is
// sent. Vercel may pause the server as soon as it has replied, which would lose
// them, so each request asks it to stay awake a little longer. Reads only write
// an audit entry; changes may send a push (each capped at 10 seconds).
export const AFTER_READ_MS = 3_000;
export const AFTER_CHANGE_MS = 15_000;

export function finishWorkAfterResponse(req: Request, res: Response, next: NextFunction): void {
  const reading = req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS";
  waitUntil(
    new Promise<void>((resolve) => {
      // "close" follows every response, including one the caller dropped.
      res.once("close", () => setTimeout(resolve, reading ? AFTER_READ_MS : AFTER_CHANGE_MS));
    })
  );
  next();
}
