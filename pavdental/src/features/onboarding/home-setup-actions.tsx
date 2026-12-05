import { useState } from 'react';
import Svg, { Rect } from 'react-native-svg';
import { HomeActionIcon } from './home-action-icon';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AppIcon, ThemedText } from '@/components';
import { colors, spacing } from '@/theme';
import { sz } from '@/theme/scale';
import type { HomeSetupAction } from './home-actions';

export function HomeSetupActions({ actions, optional, onAction, onOptionalViewed, ready = true, style }: {
  style?: StyleProp<ViewStyle>;
  optionalViewed?: boolean;
  onOptionalViewed?: () => void;
  ready?: boolean;
  active?: boolean;
  actions: HomeSetupAction[];
  optional: HomeSetupAction[];
  onAction: (action: HomeSetupAction) => void;
}) {
  // One queue, required first. Optional items remain until their page is opened.
  if ((!ready && !actions.length) || (!actions.length && !optional.length)) return null;
  const visible = [...actions, ...optional].slice(0, 3);
  return <View style={[styles.section, style]} testID="home-setup-actions">
    <View style={styles.list}>
      {visible.map(action => <HomeActionCard key={action.id} action={action}
        required={actions.some(required => required.id === action.id)} onAction={action => { if (!actions.some(required => required.id === action.id)) onOptionalViewed?.(); onAction(action); }} />)}
      {!visible.length && <ThemedText style={styles.empty}>You’re all caught up.</ThemedText>}
    </View>
  </View>;
}
function HomeActionCard({ action, required, onAction }: {
  action: HomeSetupAction; required: boolean; onAction: (action: HomeSetupAction) => void;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  return <Pressable accessibilityRole="button" accessibilityLabel={action.title}
    accessibilityHint={required ? 'Action required. Opens the remaining setup step.' : 'Optional account setup. Opening this page clears the suggestion.'}
    onPress={() => onAction(action)}
    onLayout={({ nativeEvent: { layout } }) => setSize(previous => previous.width === layout.width && previous.height === layout.height ? previous : { width: layout.width, height: layout.height })}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Rect x={0.75} y={0.75} width={Math.max(0, size.width - 1.5)} height={Math.max(0, size.height - 1.5)}
        rx={sz(16) - 0.75} fill="none" stroke={actionCardColors.border} strokeWidth={1.5} strokeDasharray="6 6" />
    </Svg>
    <View style={styles.icon} accessible={false}>
      <HomeActionIcon name={action.icon} />
      <View style={styles.add}><AppIcon name="plus" size={13} color={colors.ink} /></View>
    </View>
    <ThemedText style={styles.title}>{action.title}</ThemedText>
  </Pressable>;
}
// Measured from the original 3x Wise action-card frame, local to this surface.
const actionCardColors = { icon: '#EBEDE8', border: '#E0E0E0' };
const styles = StyleSheet.create({
  section: { gap: 22, marginHorizontal: spacing.gutter },
  list: { gap: 10 },
  row: { minHeight: 80, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  icon: { width: 48, height: 48, borderRadius: 24, backgroundColor: actionCardColors.icon, alignItems: 'center', justifyContent: 'center' },
  add: { position: 'absolute', right: -1, bottom: -1, width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.background, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.label },
  pressed: { opacity: 0.7 },
  empty: { color: colors.secondaryLabel, fontSize: 14, lineHeight: 20 },
});
