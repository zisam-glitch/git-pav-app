# Pav Dental booking payment · 3 December 2026

Scope: the payment summary (`summary.tsx`) and the confirmation (`confirmed.tsx`) in `src/app/(patient)/booking/`. **Layout and type only.** Slot holding, the countdown, vouchers, the deposit, Apple Pay and card payment, the confirmation watch and every wording of the policy are unchanged. No Stripe, capture or refund behaviour was touched.

## References

Wise layout references only: [account details](https://mobbin.com/screens/d3ec2182-0a47-45d7-a002-f35a6744036a) (flat rows) and [business details form](https://mobbin.com/screens/fe024deb-7b16-461a-8e78-33f20fbe5c13) (back circle and large title).

## Layout

- **Review and pay:** a 32/38 title under the step bar, as on every other booking step. The three grey cards (who, appointment details, payment breakdown) become flat sections with 22/28 headings. The cancellation policy keeps its grey panel, since it is a notice. The pay buttons stay pinned.
- **Confirmation:** the title is 32/38 with a header role and the sub-text 16/24, matching the rest of the app. The illustration, status pill and buttons are unchanged.

## Not changed

- `runBookingPayment`, `useStripePay`, the hold timer, the voucher and dependant logic.
- Money amounts, the deposit rules and the cancellation policy text.
- The Verifying / confirmed / timeout states of the confirmation.

## Evidence

Native captures (iPhone 17 Pro, iOS 26.5, 3x) from `prepare-records.py populated booking/summary` with `DRAFT=summary` (slot held for 9 minutes, one child, one voucher, Apple Pay offered), all synthetic. Details in `capture-log.txt`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/summary-before.png` |
| After | `native/summary.png`, `native/summary-lower.png` |

The confirmation screen was not captured: it needs a live appointment status, and only its type changed. It is covered by the existing tests and the code diff.

## Tests

`src/__component__/booking-payment-redesign.test.tsx` has 3 tests: the page title and section headers, the amounts and policy still shown, and payment starting with the same input. `booking-summary.test.tsx` is unchanged and passes.
