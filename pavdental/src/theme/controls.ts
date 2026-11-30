import { spacing, sizes } from './spacing';
import { radius } from './radius';

/** Measured from the saved Wise iOS references at their native 3x scale. */
export const controlMetrics = {
  field: {
    height: sizes.input,
    radius: radius.sm,
    inset: spacing.md,
    labelGap: spacing.xxs,
    borderWidth: 1,
    focusBorderWidth: 3,
    searchRadius: sizes.input / 2,
  },
  button: { height: sizes.button, compactHeight: sizes.input },
  icon: { size: 20, navigationSize: 24, searchStroke: 2, closeStroke: 1.5 },
  iconButton: { diameter: spacing.md * 2 + spacing.xs, inset: spacing.xs },
} as const;
