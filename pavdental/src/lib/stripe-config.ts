/**
 * The Stripe publishable key the app starts with (test mode only). Empty when
 * the build has none, as in review builds: then StripeProvider never sets
 * Stripe up, and asking it about Google Pay crashes Android outright
 * ("PaymentConfiguration was not initialized"), so screens check this first.
 */
export const STRIPE_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_STRIPE_PK ?? "";
