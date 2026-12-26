import { createFileRoute } from "@tanstack/react-router";
import { AccountLinkLayout } from "@/components/account/account-link-layout";
import { noindexHead } from "@/lib/seo";

// Google Play requires a public web page, linked from the store listing, that
// says how to delete a Pav Dental app account and what is kept. The wording
// matches the app's Delete account screen and backend/src/lib/erasure.ts:
// change them together.
export const Route = createFileRoute("/delete-account")({
  head: () => noindexHead("Delete your app account | Pav Dental"),
  component: DeleteAccountPage,
});

const LINK = "text-fg underline underline-offset-4";

function DeleteAccountPage() {
  return (
    <AccountLinkLayout title="Delete your Pav Dental app account">
      <h2 className="text-label text-fg">In the app</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Cancel any upcoming appointments.</li>
        <li>Open Profile, then Delete account.</li>
        <li>Type DELETE, enter your password and confirm.</li>
      </ol>
      <p>You are signed out on every device straight away.</p>

      <h2 className="text-label text-fg">Without the app</h2>
      <p>
        Email{" "}
        <a className={LINK} href="mailto:dpo@pavdental.com?subject=Delete%20my%20Pav%20Dental%20app%20account">
          dpo@pavdental.com
        </a>{" "}
        from the address on your account and ask us to delete it. We may ask you to confirm who you are first. Please
        don't include health details in the email.
      </p>

      <h2 className="text-label text-fg">What we delete</h2>
      <p>
        Your login, contact details, saved cards, notifications and rewards, within one month of your request.
      </p>

      <h2 className="text-label text-fg">What we keep</h2>
      <p>
        We must keep dental records for a period after your last treatment. They are stored securely until that period
        ends. See our{" "}
        <a className={LINK} href="/privacy-policy">
          privacy policy
        </a>
        .
      </p>
    </AccountLinkLayout>
  );
}
