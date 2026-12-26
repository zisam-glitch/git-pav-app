type Environment = Record<string, string | undefined>;

/**
 * Fills in settings Vercel and its Supabase integration already provide under
 * other names, so nobody has to copy secrets by hand. A setting that is present
 * always wins. Does nothing on any other host.
 *
 * APP_ENV exists because Vercel runs every server with NODE_ENV=production,
 * and a test server must run as staging (test payments, no live keys).
 */
export function applyVercelSettings(environment: Environment): void {
  if (environment.VERCEL !== "1") return;
  const fill = (name: string, value: string | undefined) => {
    if (!environment[name]?.trim() && value?.trim()) environment[name] = value.trim();
  };

  if (environment.APP_ENV?.trim()) environment.NODE_ENV = environment.APP_ENV.trim();
  // The pooled address (the direct one runs out of connections on serverless).
  fill("DATABASE_URL", environment.POSTGRES_PRISMA_URL);
  // Vercel sets this to the project's own address; one proxy sits in front.
  const host = environment.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  fill("API_BASE_URL", host ? `https://${host}` : undefined);
  fill("TRUST_PROXY", "1");
}
