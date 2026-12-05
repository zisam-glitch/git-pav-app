import { memo, useMemo, useState } from "react";
import { Image, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { illustrationColors } from "@/theme";
import { sz } from "@/theme/scale";

// ─── Spot illustrations ───────────────────────────────────────────────────────
// Streamline "New York" art from the Pav Dental Figma file, recoloured to the
// app palette by scripts/build-illustrations.mjs, plus two drawn to match
// (conversation, video-call). Screens pick one by meaning, never by file.
//
// One require per piece, read only when first drawn: Metro doesn't tree-shake,
// and each piece is 25–70 KB of path data.
/* eslint-disable @typescript-eslint/no-var-requires -- reason: lazy synchronous require per illustration avoids loading all 25-70 KB SVG strings upfront */
const ART = {
  bookingConfirmed: () => require("./art/being-creative").default,
  accountCreated: () => require("./art/business-card").default,
  appointments: () => require("./art/business-trip").default,
  messages: () => require("./art/conversation").default,
  video: () => require("./art/video-call").default,
  documents: () => require("./art/data-cloud").default,
  writing: () => require("./art/code-learning").default,
  plans: () => require("./art/solutions").default,
  payments: () => require("./art/ab-testing").default,
  family: () => require("./art/beta-testing").default,
  schedule: () => require("./art/designing-website").default,
  notFound: () => require("./art/asking").default,
  error: () => require("./art/bugs").default,
  offline: () => require("./art/designer-desk").default,
  // Success-screen pieces. Each has painted PNG art below; the SVG is the fallback.
  cancelled: () => require("./art/business-trip").default,
  vanComplete: () => require("./art/being-creative").default,
  accessDenied: () => require("./art/asking").default,
  referFriend: () => require("./art/conversation").default,
  // Callout-card pieces (ArtCallout). Made in Gemini: emergency (first-aid case with a bandaged tooth), paymentPending (card with an hourglass).
  emergency: () => require("./art/bugs").default,
  paymentPending: () => require("./art/ab-testing").default,
} satisfies Record<string, () => string>;
/* eslint-enable @typescript-eslint/no-var-requires */

// ─── Painted art ──────────────────────────────────────────────────────────────
// Transparent PNGs of chunky 3D objects with a painted green texture, in the
// style of Wise's success art, used on success screens (220pt) and empty states.
// Every piece has one, so the SVGs above are only the fallback: a name missing
// here, or a PNG that fails to load, draws its SVG.
const PNG_ART: Partial<Record<keyof typeof ART, ImageSourcePropType>> = {
  bookingConfirmed: require("../../../assets/illustrations/booking-confirmed.png"),
  cancelled: require("../../../assets/illustrations/appointment-cancelled.png"),
  vanComplete: require("../../../assets/illustrations/van-complete.png"),
  accessDenied: require("../../../assets/illustrations/access-denied.png"),
  referFriend: require("../../../assets/illustrations/refer-friend.png"),
  // Empty and error states.
  accountCreated: require("../../../assets/illustrations/account-created.png"),
  messages: require("../../../assets/illustrations/messages.png"),
  video: require("../../../assets/illustrations/video.png"),
  documents: require("../../../assets/illustrations/documents.png"),
  writing: require("../../../assets/illustrations/writing.png"),
  plans: require("../../../assets/illustrations/plans.png"),
  payments: require("../../../assets/illustrations/payments.png"),
  family: require("../../../assets/illustrations/family.png"),
  schedule: require("../../../assets/illustrations/schedule.png"),
  error: require("../../../assets/illustrations/error.png"),
  emergency: require("../../../assets/illustrations/emergency.png"),
  paymentPending: require("../../../assets/illustrations/payment-pending.png"),
  offline: require("../../../assets/illustrations/offline.png"),
  notFound: require("../../../assets/illustrations/not-found.png"),
  appointments: require("../../../assets/illustrations/appointments.png"),
};

export type IllustrationName = keyof typeof ART;

const cache = new Map<IllustrationName, string>();

/** The art with palette tokens filled in. Exported for tests. */
export function illustrationXml(name: IllustrationName): string {
  const cached = cache.get(name);
  if (cached) return cached;
  const raw: string = ART[name]();
  const xml = raw.replace(/\{(\w+)\}/g, (token: string, key: string) => {
    const colour: string | undefined = illustrationColors[key as keyof typeof illustrationColors];
    if (!colour) throw new Error(`Illustration "${name}" uses unknown colour token ${token}`);
    return colour;
  });
  cache.set(name, xml);
  return xml;
}

export const ILLUSTRATION_NAMES = Object.keys(ART) as IllustrationName[];

/** Names drawn from painted PNG art rather than SVG. Exported for tests. */
export const PNG_ILLUSTRATION_NAMES = Object.keys(PNG_ART) as IllustrationName[];

interface IllustrationProps {
  name: IllustrationName;
  /** Width and height in points. Default 180. */
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/** Decorative: hidden from screen readers, so the heading beside it carries the meaning. */
export const Illustration = memo(function Illustration({ name, size: designSize = 180, style }: IllustrationProps) {
  // size is in iPhone 17 Pro points; drawn at this screen's scale.
  const size = sz(designSize);
  const png = PNG_ART[name];
  const [pngFailed, setPngFailed] = useState(false);
  const usePng = png !== undefined && !pngFailed;
  const xml = useMemo(() => (usePng ? null : illustrationXml(name)), [name, usePng]);
  return (
    <View
      style={[{ width: size, height: size }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {usePng ? (
        <Image
          source={png}
          style={{ width: size, height: size }}
          resizeMode="contain"
          accessible={false}
          accessibilityIgnoresInvertColors
          onError={() => setPngFailed(true)}
        />
      ) : (
        <SvgXml xml={xml ?? illustrationXml(name)} width={size} height={size} />
      )}
    </View>
  );
});
