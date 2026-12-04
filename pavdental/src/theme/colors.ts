// ─── Semantic palette — Wise iOS baseline (docs/redesign/reference-map.md) ────
// Static LIGHT values (app is light-only — see app.json userInterfaceStyle).
// A white canvas, warm neutral surfaces for cards and fills, forest-green ink
// for icons, links and dark surfaces, and Wise's bright green only for the
// primary action and selected controls. Colour beyond that is for status.
// Never hardcode hexes in screens.
//
// Every text colour passes WCAG AA (4.5:1) on both the canvas and the card
// surface; src/__tests__/accessibility.test.ts checks this.
export const colors = {
  clinicInk: "#103B39",
  clinicCanvas: "#FBF8F2",
  // Core ink — Wise "forest green": icons, links, dark surfaces, selected chips
  ink: "#163300", // 13.9:1 on white
  inkSoft: "#0E2400", // pressed ink
  onInk: "#FFFFFF",
  inkSubtle: "#E8EBE6", // neutral fill — secondary buttons, chips, icon buttons

  // Brand accent — Wise "bright green": primary buttons and selected controls only
  accent: "#9FE870",
  accentPressed: "#80E142",
  onAccent: "#163300", // 9.3:1 on accent
  accentSubtle: "#E2F6D5", // light green pills ("Add money", "Request")

  // Text
  label: "#0E0F0C",
  secondaryLabel: "#454745", // 9.4:1 on white
  tertiaryLabel: "#5F615F", // placeholders, disabled, inactive tab icons (AA on fills too)

  // Surfaces
  background: "#FFFFFF", // screen canvas
  systemBackground: "#EBEEE9", // cards and grouped surfaces on the canvas
  secondaryBackground: "#FFFFFF", // subtle fill on a card
  tertiaryBackground: "#FFFFFF", // text fields
  sheet: "#FFFFFF", // bottom sheets and modals
  tabBar: "#FFFFFF",

  // Lines
  separator: "#E2E4DF", // row dividers, card borders
  inputUnderline: "#868685", // text field border (3.6:1, enough for a control outline)

  // Status semantics
  success: "#2F5711", // text-safe green
  successFill: "#2F5711", // check circles
  switchOn: "#153301", // switch track when on (matches the Wise reference)
  switchOff: "#E9E9E9", // switch track when off
  successSubtle: "#E2F6D5",
  warning: "#5C4A00",
  warningFill: "#EDC843",
  warningSubtle: "#FBF2CF",
  danger: "#A8200D",
  dangerSubtle: "#FBE7E3",
  info: "#163300", // links are forest green and underlined, as in Wise
  infoSubtle: "#E2F6D5",

  // Toast / snackbar
  toast: "#0E0F0C",

  // Always-fixed values (do not adapt to theme)
  onTint: "#FFFFFF",
  alwaysBlack: "#000000",
  alwaysWhite: "#FFFFFF",
  scrim: "rgba(14, 15, 12, 0.4)",

  // The call screen is dark whatever the theme, so the picture and white controls always read (V42).
  callStage: "#0B0F0A",
  callControl: "rgba(255,255,255,0.18)",
  callControlSubtle: "rgba(255,255,255,0.12)",
} as const;

// ─── Illustration palette ─────────────────────────────────────────────────────
// Fills for the Streamline "New York" art in src/components/illustrations.
// The art's own red, navy and purple are swapped for the brand greens; a warm
// yellow stays as the one contrast colour, and skin keeps three natural tones.
// Decorative only: never used for text.
export const illustrationColors = {
  line: colors.ink, // outlines and hair
  paper: colors.alwaysWhite,
  accent: colors.accent, // the art's main pop colour
  accentDeep: colors.accentPressed,
  deep: colors.success, // clothing and large dark fills
  leaf: "#4E7A26",
  sage: "#C9D6B4",
  lime: "#D8EE8C",
  mint: "#C2EBA4",
  mist: colors.accentSubtle,
  sun: colors.warningFill,
  cream: colors.warningSubtle,
  skinLight: "#F7D7C4",
  skinMid: "#DFA27F",
  skinDeep: "#8E5B45",
} as const;

export type IllustrationColor = keyof typeof illustrationColors;

// ─── 3D tooth model palette ───────────────────────────────────────────────────
// Colours for the tooth chart's 3D model. The owner asked for the lifelike look
// of the model's source: ivory enamel, yellower roots and see-through bone. The
// model has no panel behind it, so these must read on the screen's own background. Findings keep their own colour
// so they still read at a glance.
export const toothModelColors = {
  enamel: "#E8E1D0",
  root: "#CFAE74",
  bone: "#B3A78B",
  // Findings are earth colours that sit with the bone: brick for decay and a
  // deep teal, the bone's opposite, for work already done (a filling or crown).
  decay: "#B4452C",
  decaySubtle: "#F6E5DF", // the tab of a decayed tooth
  decayEdge: "#963621", // 6.6:1 on white
  treated: "#3E7C86",
  treatedSubtle: "#E0EEEF", // the tab of a treated tooth
  treatedEdge: "#2C626B", // 6.9:1 on white
  // Not recorded is a flat warm stone, so it reads as blank beside enamel.
  unrecorded: "#C4BEB2",
  unrecordedSubtle: "#ECE9E3",
  unrecordedEdge: "#A39C8E",
  // A missing tooth is an umber outline with nothing inside.
  missing: "#5C5346",
  selected: "#E3A93C", // the glow on the chosen tooth
} as const;
