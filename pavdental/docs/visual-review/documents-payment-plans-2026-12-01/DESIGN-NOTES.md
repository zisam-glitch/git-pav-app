# Pav Dental documents and payment plans · 1 December 2026

Scope: `src/app/(patient)/records/vault.tsx` (Documents) and `financing.tsx` (Payment plans), the last two screens the Records hub opens. All wording is unchanged.

## References

Wise layout references only:

- **Activity list** ([Mobbin dbd8e658](https://mobbin.com/screens/dbd8e658-3f48-42f6-85d1-f9845a925cec)): document rows.
- **Payments tab** ([Mobbin dad183c2](https://mobbin.com/screens/dad183c2-80c8-4fa5-9efa-10766f8fd940)): the single payment-plans row.
- **Review details** ([Mobbin f990eb35](https://mobbin.com/screens/f990eb35-85c9-41e4-9a75-4f11cd79e79c)): header and title.

## Documents

- **Layout:** the accepted back circle and large title, the existing subtitle, and the existing security sentence on a grey panel. Below that, a "Newest first · N documents" heading and Wise rows. The whole row opens the document (before: a separate 44pt button). The icons are image (X-ray), pill (prescription), receipt (invoice) and shield (data export), with a document icon as the default.
- **Bug fixed: expired links.** The server signs each download link for 15 minutes (`GET /api/patients/:id/documents`). A list left open or cached longer opened a dead link. An expired or nearly expired link is now refreshed before opening (`document-link.ts`), and a failure shows an alert instead of doing nothing.
- **Bug fixed: dead buttons.** A document without a usable link showed a download button that did nothing. Its row now says "Not available to download" and is disabled. Only `http(s)` links are opened.
- **Bug fixed: cached documents hidden.** A failed refresh used to hide documents that had already loaded behind the error. They now stay visible with a refresh notice. An initial failure still shows the error with Try again.
- **Pagination:** loading more still happens on scroll, and a "Load more documents" button is added as a fallback. Pull to refresh is new.

## Payment plans

- **Layout:** the accepted back circle, title and the existing explanation. Under "See payment plan options", one Wise row reads "Open finance page · Opens our website in your browser" with an external-link glyph. The existing note follows. The fallback URL and the "never show limits, rates or approvals" rule (decisions log #5) are unchanged.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with synthetic documents from `prepare-records.py STATE records/vault` and `records/financing`. Details are in `capture-log.txt` and `index-captures.json`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/documents-before.png`, `native/payment-plans-before.png` |
| Documents | `native/documents.png` |
| Documents initial error | `native/documents-error.png` |
| Payment plans | `native/payment-plans.png` |

## Tests

`src/__component__/documents-payment-plans.test.tsx` has 9 tests, covering:

- link validation and expiry refresh
- opening from a row, and refetching an expired link
- disabling a row with no link
- an open failure alert
- keeping cached documents with paging
- the loading, empty and initial error states
- the payment-plans link and its fallback

The Maestro journey still finds the security sentence.

Not covered: real signed links against live storage, larger text, small phones and Android.
