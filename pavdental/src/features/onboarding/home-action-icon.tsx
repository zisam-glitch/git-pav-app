import { AppIcon, type AppIconName } from "@/components";
import { colors } from "@/theme";

// Action cards share the original Wise glyph and weight with the rest of the app.
export function HomeActionIcon({ name }: { name: AppIconName }) {
  return <AppIcon name={name} size={24} color={colors.label} />;
}
