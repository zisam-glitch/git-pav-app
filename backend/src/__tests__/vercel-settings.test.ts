import { spawnSync } from "child_process";
import path from "path";
import { applyVercelSettings } from "../config/vercel";
import { hostedMockPaymentsProblem } from "../config/env";

describe("settings on Vercel", () => {
  it("uses the names Vercel provides", () => {
    const e: Record<string, string | undefined> = {
      VERCEL: "1",
      NODE_ENV: "production",
      APP_ENV: "staging",
      POSTGRES_PRISMA_URL: "postgresql://pooled.example.test/db",
      VERCEL_PROJECT_PRODUCTION_URL: "api.example.test",
    };
    applyVercelSettings(e);
    expect(e).toMatchObject({
      NODE_ENV: "staging",
      DATABASE_URL: "postgresql://pooled.example.test/db",
      API_BASE_URL: "https://api.example.test",
      TRUST_PROXY: "1",
    });
  });

  it("keeps a setting that is already there, and stays production without APP_ENV", () => {
    const e: Record<string, string | undefined> = {
      VERCEL: "1", NODE_ENV: "production", DATABASE_URL: "postgresql://own.example.test/db", POSTGRES_PRISMA_URL: "postgresql://other.example.test/db",
    };
    applyVercelSettings(e);
    expect(e.DATABASE_URL).toBe("postgresql://own.example.test/db");
    expect(e.NODE_ENV).toBe("production");
  });

  it("changes nothing on other hosts", () => {
    const e = { NODE_ENV: "production", APP_ENV: "development", POSTGRES_PRISMA_URL: "x" };
    const before = { ...e };
    applyVercelSettings(e);
    expect(e).toEqual(before);
  });

  it("never allows mock payments there", () => {
    expect(hostedMockPaymentsProblem({ VERCEL: "1" } as unknown as NodeJS.ProcessEnv, undefined)).toMatch(/VERCEL/);
  });

  it("the build refuses sample data on a production server", () => {
    const script = path.join(__dirname, "../../scripts/vercel-build.sh");
    // `npx` is replaced by a shell function that does nothing, so no database or download is involved.
    const run = (env: Record<string, string>) =>
      spawnSync("sh", ["-c", `npx() { echo "ran $*"; }; . "${script}"`], { env: { PATH: process.env.PATH ?? "", ...env } as never, encoding: "utf-8" });
    const refused = run({ ALLOW_SEED: "demo", APP_ENV: "production", POSTGRES_URL_NON_POOLING: "x" });
    expect(refused.status).toBe(1);
    expect(refused.stdout).not.toContain("seed.ts");
    const allowed = run({ ALLOW_SEED: "demo", APP_ENV: "staging", RUN_MIGRATIONS: "1", POSTGRES_URL_NON_POOLING: "x" });
    expect(allowed.status).toBe(0);
    expect(allowed.stdout).toMatch(/migrate deploy[\s\S]*seed\.ts/);
    expect(run({ RUN_MIGRATIONS: "1" }).status).toBe(1);
  });
});
