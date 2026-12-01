/**
 * Document download links are signed by the server and expire (15 minutes in
 * `GET /api/patients/:id/documents`). A list left open longer would open a dead
 * link, so an expired or nearly expired link is refreshed before opening.
 */

export interface DocumentLinkLike {
  id: string;
  downloadUrl?: string | null;
  signedUrl?: string | null;
  expiresAt?: string | null;
}

/** The link to open, if the record has a usable web address. */
export function documentUrl(doc: DocumentLinkLike): string | null {
  const url = doc.downloadUrl || doc.signedUrl || "";
  return url.startsWith("https://") || url.startsWith("http://") ? url : null;
}

/** True when the signed link has expired or will within the margin. */
export function linkExpired(doc: DocumentLinkLike, now = Date.now(), marginMs = 30_000): boolean {
  if (!doc.expiresAt) return false;
  const at = Date.parse(doc.expiresAt);
  return Number.isFinite(at) && at - marginMs <= now;
}

/**
 * The link to open for a document: the current one, or a fresh one from a
 * refetch when it has expired. Null when no usable link exists.
 */
export async function freshDocumentUrl(
  doc: DocumentLinkLike,
  refetch: () => Promise<DocumentLinkLike[] | undefined>,
  now = Date.now(),
): Promise<string | null> {
  if (!linkExpired(doc, now)) return documentUrl(doc);
  const latest = (await refetch())?.find((d) => d.id === doc.id);
  return latest ? documentUrl(latest) : null;
}
