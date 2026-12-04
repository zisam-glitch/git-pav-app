import { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown, useAnimatedRef, useAnimatedStyle, useScrollOffset } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { AppIcon, Button, FlowHeader, IconButton, Skeleton, ThemedText } from "@/components";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { safeHaptics } from "@/lib/haptics";
import { colors, shadows, spacing, toothModelColors } from "@/theme";
import { useOdontogram } from "@/features/hooks/use-dental-api";
import { useCurrentUser } from "@/features/auth/auth-store";
import { LOWER_CHART_ROW, UPPER_CHART_ROW, fdiText, toothLabel } from "@/features/records/tooth-number";
import {
  CONDITION_LABEL, SURFACE_LABEL, buildChart, findingDetail, findings, lastUpdated, toothName,
  type ChartCondition, type ChartTooth,
} from "@/features/records/tooth-chart";
import { ukDateLabel } from "@/features/booking/uk-time";
import { ToothModel3D } from "@/features/records/tooth-3d/tooth-model-3d";
import { TOOTH_MODEL_CREDIT } from "@/features/records/tooth-3d/tooth-model-data";
import { toothLooks } from "@/features/records/tooth-3d/tooth-looks";
import { VIEWS, type BoneMode, type ViewName } from "@/features/records/tooth-3d/jaw-renderer";
import { MAX_OPEN, REST_OPEN } from "@/features/records/tooth-3d/jaw-layout";

// Patient tooth chart. A 3D model of the mouth takes the top half of the
// screen, with everything that acts on it laid over it: back in the corner,
// the upper teeth down the left edge and the lower teeth down the right, and
// the model's own controls along the bottom (Mobbin 4f6a44a6, 8e9b8ab4).
// Choosing a tooth flies in to it. The model cannot be read by a screen
// reader, so the tooth buttons do everything the model does. Both columns
// read facing the patient (18…11 21…28, then 48…41 31…38). Scrolling the
// text gives it more of the screen: the model shrinks and its controls go.

const READING_ORDER = [...UPPER_CHART_ROW, ...LOWER_CHART_ROW];
const VIEW_LABEL: Record<ViewName, string> = { front: "Front", open: "Inside", upper: "Upper", lower: "Lower", side: "Side" };
const BONES: BoneMode[] = ["ghost", "solid", "off"];
const BONE_LABEL: Record<BoneMode, string> = { ghost: "See-through", solid: "Solid", off: "Hidden" };
/** Each press of the mouth buttons opens or closes it by this many degrees. */
const OPEN_STEP = 5;
/** The screen's own colour with no strength, for fades that end in it. */
const CLEAR = "rgba(255,255,255,0)";
/** Room the row of model controls takes at the top of the stage, and the hint or focus pill at the bottom. */
const CONTROLS_HEIGHT = 52;
const DOCK_HEIGHT = 40;
/** A fade that runs across the screen instead of down it. */
const ACROSS = { start: { x: 0, y: 0 }, end: { x: 1, y: 0 } };
const LEGEND: ChartCondition[] = ["healthy", "decay", "filling", "missing", "unrecorded"];
const LEGEND_LABEL: Partial<Record<ChartCondition, string>> = { decay: "Decay", filling: "Filling or crown" };

function toothStyle(condition: ChartCondition) {
  switch (condition) {
    case "healthy": return styles.toothSound;
    case "decay": return styles.toothDecay;
    case "filling":
    case "crown": return styles.toothTreated;
    case "missing": return styles.toothMissing;
    default: return styles.toothUnrecorded;
  }
}

/** Height of a tooth button and the gap between two, used to scroll the chosen one into view. */
const TAB_HEIGHT = 40;
const TAB_GAP = 4;
/** Room for the "Upper" or "Lower" label at the head of a column. */
const ARCH_LABEL_HEIGHT = 20;
/** How far the ends of a column fade into the screen. */
const COLUMN_FADE = 24;

/** One arch as a column of tooth buttons that scrolls up and down, fading out at both ends. */
function ToothColumn({ label, order, chart, selected, onSelect, style }: {
  label: string; order: readonly number[]; chart: ChartTooth[]; selected: number; onSelect: (n: number) => void; style: object;
}) {
  const scroller = useRef<ScrollView>(null);
  // The column's height changes as the stage shrinks; only its first measure and a new choice move the buttons.
  const height = useRef(0);
  const [measured, setMeasured] = useState(false);
  const index = order.indexOf(selected);
  // Bring the chosen tooth to the middle of its column.
  useEffect(() => {
    if (index < 0 || !measured) return;
    const y = COLUMN_FADE + ARCH_LABEL_HEIGHT + TAB_GAP + index * (TAB_HEIGHT + TAB_GAP);
    scroller.current?.scrollTo({ y: Math.max(0, y - (height.current - TAB_HEIGHT) / 2), animated: true });
  }, [index, measured]);
  return <View style={[styles.column, style]} onLayout={(e) => { height.current = e.nativeEvent.layout.height; setMeasured(true); }}>
    <ScrollView ref={scroller} showsVerticalScrollIndicator={false} contentContainerStyle={styles.columnTabs}>
      <ThemedText style={styles.archLabel}>{label}</ThemedText>
      {order.map((n) => {
        const tooth = chart[n - 1];
        const isSelected = n === selected;
        return <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: isSelected }}
          accessibilityLabel={`${toothLabel(n)}, ${toothName(n)}: ${CONDITION_LABEL[tooth.condition]}`}
          onPress={() => onSelect(n)} style={({ pressed }) => [styles.tab, toothStyle(tooth.condition), isSelected && styles.tabSelected, pressed && styles.pressed]}>
          <ThemedText style={styles.tabText}>{fdiText(n)}</ThemedText>
        </Pressable>;
      })}
    </ScrollView>
    <LinearGradient pointerEvents="none" colors={[colors.background, CLEAR]} style={styles.columnFadeTop} />
    <LinearGradient pointerEvents="none" colors={[CLEAR, colors.background]} style={styles.columnFadeBottom} />
  </View>;
}

function ToothRow({ tooth, detail, onPress }: { tooth: ChartTooth; detail: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${toothLabel(tooth.toothNumber)}, ${toothName(tooth.toothNumber)}. ${detail}. Open details`}
    onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <View style={styles.rowCircle}><ThemedText style={styles.rowCircleText}>{fdiText(tooth.toothNumber)}</ThemedText></View>
    <View style={styles.rowText}>
      <ThemedText style={styles.rowTitle}>{toothName(tooth.toothNumber)}</ThemedText>
      <ThemedText style={styles.rowSubtitle}>{detail}</ThemedText>
    </View>
    <AppIcon name="chevronRight" size={20} color={colors.label} />
  </Pressable>;
}

export default function OdontogramScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const refresh = usePullToRefresh();
  const userId = useCurrentUser()?.id || "";
  const query = useOdontogram(userId);
  const loaded = query.data !== undefined;
  const chart = useMemo(() => buildChart(query.data), [query.data]);
  const charted = chart.filter((t) => t.condition !== "unrecorded").length;
  const found = useMemo(() => findings(chart, READING_ORDER), [chart]);
  const updated = lastUpdated(chart);

  const params = useLocalSearchParams<{ toothModal?: string; tooth?: string }>();
  const firstCharted = READING_ORDER.find((n) => chart[n - 1].condition !== "unrecorded") ?? 1;
  const [picked, setPicked] = useState<number | null>(params.tooth ? parseInt(params.tooth, 10) || null : null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // True while the model is zoomed in on the selected tooth.
  const [focused, setFocused] = useState(!!params.tooth);
  useEffect(() => {
    if (params.tooth) { setPicked(parseInt(params.tooth, 10) || null); setFocused(true); }
    if (params.toothModal === "true") setSheetOpen(true);
  }, [params.tooth, params.toothModal]);
  const looks = useMemo(() => toothLooks(chart), [chart]);
  const [view, setView] = useState<ViewName>("front");
  const [mouthOpen, setMouthOpen] = useState(REST_OPEN);
  const [bone, setBone] = useState<BoneMode>("ghost");
  const tap = () => { safeHaptics.selectionAsync().catch(() => {}); };
  const nextView = () => { tap(); setView((v) => VIEWS[(VIEWS.indexOf(v) + 1) % VIEWS.length]); setFocused(false); };
  const openMouth = (by: number) => { tap(); setMouthOpen((o) => Math.min(MAX_OPEN, Math.max(0, o + by))); };
  const nextBone = () => { tap(); setBone((b) => BONES[(BONES.indexOf(b) + 1) % BONES.length]); };
  // The model and the text share the screen half and half; once the text is scrolled it takes 60%.
  const windowHeight = useWindowDimensions().height;
  const stageHeight = Math.round(windowHeight * 0.5);
  const compactHeight = Math.round(windowHeight * 0.4);
  const give = stageHeight - compactHeight;
  // The stage gives way as the text is scrolled, a point for a point, so the text climbs with the finger and stays joined to it.
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  // Past halfway the controls are out of reach as well as out of sight.
  const [compact, setCompact] = useState(false);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setCompact(e.nativeEvent.contentOffset.y > give / 2);
  // The model keeps its full-size drawing and is scaled down with its stage, so nothing is redrawn while it moves.
  // At full size it sits under the row of controls; once they have gone it moves up into their room.
  const modelTop = insets.top + CONTROLS_HEIGHT;
  const modelHeight = stageHeight - modelTop - DOCK_HEIGHT;
  const compactTop = insets.top;
  const scale = Math.min(1, (compactHeight - compactTop - DOCK_HEIGHT) / modelHeight);
  const rise = compactTop + (modelHeight * scale) / 2 - (modelTop + modelHeight / 2);
  const stageStyle = useAnimatedStyle(() => ({ height: stageHeight - Math.min(give, Math.max(0, offset.value)) }));
  const modelStyle = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, offset.value / give));
    return { transform: [{ translateY: t * rise }, { scale: 1 + t * (scale - 1) }] };
  });
  const controlsStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, offset.value / give)) }));
  // The stage has already taken up that much of the scroll, so the text is held back by it and moves once, not twice.
  const textStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(give, Math.max(0, offset.value)) }] }));
  const selected = picked && picked >= 1 && picked <= 32 ? picked : firstCharted;
  const tooth = chart[selected - 1];

  const select = (n: number) => { safeHaptics.impactAsync("light").catch(() => {}); setPicked(n); setFocused(true); };
  const open = (n: number) => { setPicked(n); setFocused(true); setSheetOpen(true); };
  // A tap on the model: a tooth zooms in to it, empty space zooms back out.
  const pickOnModel = (n: number | null) => { if (n) select(n); else setFocused(false); };
  const book = () => { setSheetOpen(false); router.push("/(patient)/booking/service-catalog" as never); };

  const summary = !loaded
    ? query.isError ? null : "Loading your chart" // the alert explains a failure
    : charted
      ? `${charted} ${charted === 1 ? "tooth" : "teeth"} charted${updated ? ` · Updated ${ukDateLabel(updated, { day: "numeric", month: "short", year: "numeric" })}` : ""}`
      : null; // the "No chart yet" callout says it

  const hasModel = loaded && charted > 0;

  return <View style={styles.screen}>
    {hasModel
      ? <Animated.View style={[styles.stage, stageStyle]}>
        <Animated.View style={[styles.model, { top: modelTop, height: modelHeight }, modelStyle]}>
          <ToothModel3D looks={looks} selected={selected} focused={focused} view={view} mouthOpen={mouthOpen} bone={bone}
            onPick={pickOnModel} style={StyleSheet.absoluteFill}
            accessibilityLabel="3D model of your teeth. Use the tooth buttons beside it to choose a tooth." />
          {/* The model melts into the screen on every side instead of being cut off at an edge. */}
          <LinearGradient pointerEvents="none" colors={[colors.background, CLEAR]} style={styles.fadeTop} />
          <LinearGradient pointerEvents="none" colors={[CLEAR, colors.background]} style={styles.fadeBottom} />
          <LinearGradient pointerEvents="none" colors={[colors.background, CLEAR]} start={ACROSS.start} end={ACROSS.end} style={styles.fadeLeft} />
          <LinearGradient pointerEvents="none" colors={[CLEAR, colors.background]} start={ACROSS.start} end={ACROSS.end} style={styles.fadeRight} />
        </Animated.View>

        <IconButton icon="arrowLeft" label="Go back" variant="soft" onPress={() => router.back()}
          style={[styles.tool, styles.back, { top: insets.top + 4 }]} />
        <ToothColumn label="Upper" order={UPPER_CHART_ROW} chart={chart} selected={selected} onSelect={select}
          style={{ left: spacing.gutter, top: insets.top + 56 }} />
        <ToothColumn label="Lower" order={LOWER_CHART_ROW} chart={chart} selected={selected} onSelect={select}
          style={{ right: spacing.gutter, top: insets.top + 56 }} />

        {/* The mouth, the view and the bone, in the corner opposite the back button. They step aside while the text is being read. */}
        <Animated.View style={[styles.tools, { top: insets.top + 4 }, controlsStyle]} pointerEvents={compact ? "none" : "auto"}
          accessibilityElementsHidden={compact} importantForAccessibility={compact ? "no-hide-descendants" : "auto"}>
          <View style={styles.toolGroup}>
            <IconButton icon="minus" label="Close the mouth" disabled={mouthOpen <= 0} onPress={() => openMouth(-OPEN_STEP)} style={styles.tool} />
            <ThemedText style={styles.toolValue} accessibilityLabel={`Mouth open ${mouthOpen} degrees`}>{mouthOpen}°</ThemedText>
            <IconButton icon="plus" label="Open the mouth wider" disabled={mouthOpen >= MAX_OPEN} onPress={() => openMouth(OPEN_STEP)} style={styles.tool} />
          </View>
          {/* One button turns the model to its next standing view. */}
          <IconButton icon="compass" label={`View: ${VIEW_LABEL[view]}`} variant="soft" onPress={nextView} style={styles.tool} />
          <IconButton icon={bone === "off" ? "eyeOff" : "eye"} label={`Jaw bone: ${BONE_LABEL[bone]}`} onPress={nextBone}
            variant={bone === "solid" ? "solid" : "soft"} color={bone === "solid" ? colors.background : colors.ink} style={styles.tool} />
        </Animated.View>
        {/* Along the bottom, between the columns: how to use the model. */}
        <View pointerEvents="box-none" style={styles.dock}>
          {!focused && <Animated.Text style={[styles.stageHint, controlsStyle]} importantForAccessibility="no" accessibilityElementsHidden>Drag to turn · Tap a tooth</Animated.Text>}
        </View>
      </Animated.View>
      : <View style={[styles.content, { paddingTop: insets.top }]}>
        <FlowHeader insetHandled />
      </View>}

    <Animated.ScrollView ref={scrollRef} testID="tooth-chart-text" onScroll={hasModel ? onScroll : undefined} scrollEventThrottle={16}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }, hasModel && { paddingBottom: insets.bottom + 88 + give, minHeight: windowHeight - compactHeight + give }]}
      refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}>
      <Animated.View style={hasModel && textStyle}>
      {/* The model needs no title over it; without one the screen still says what it is. */}
      {!hasModel && <ThemedText accessibilityRole="header" style={styles.title}>Tooth chart</ThemedText>}
      {!hasModel && summary && <ThemedText style={styles.summary}>{summary}</ThemedText>}

      {query.isError && <View style={styles.notice}>
        <ThemedText accessibilityRole="alert" style={styles.rowSubtitle}>
          {loaded ? "We couldn’t refresh your chart. Showing the last update." : "We couldn’t load your tooth chart. Please try again."}
        </ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="Try again" onPress={() => query.refetch()} style={styles.linkTarget}>
          <ThemedText style={styles.link}>Try again</ThemedText>
        </Pressable>
      </View>}

      {!loaded && !query.isError && <View accessibilityLabel="Loading your chart" style={styles.chartCard}>
        <Skeleton height={44} borderRadius={8} /><Skeleton height={44} borderRadius={8} />
      </View>}

      {loaded && !charted && <View style={styles.callout}>
        <View style={styles.calloutIcon}><AppIcon name="calendar" size={24} color={colors.ink} /></View>
        <View style={styles.calloutText}>
          <ThemedText style={styles.rowTitle}>No chart yet</ThemedText>
          <ThemedText style={styles.rowSubtitle}>Your dentist adds your tooth chart at your first examination.</ThemedText>
        </View>
        <Button title="Book an examination" size="sm" onPress={book} style={styles.calloutAction} />
      </View>}

      {hasModel && <>
        <View style={styles.legend} accessible accessibilityLabel="Key: sound, decay, filling or crown, missing, not recorded">
          {LEGEND.map((c) => <View key={c} style={styles.legendItem}>
            <View style={[styles.legendSwatch, toothStyle(c)]} />
            <ThemedText style={styles.legendLabel}>{LEGEND_LABEL[c] ?? CONDITION_LABEL[c]}</ThemedText>
          </View>)}
        </View>

        <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Findings</ThemedText>
        {found.length
          ? found.map((t) => <ToothRow key={t.toothNumber} tooth={t} detail={findingDetail(t)} onPress={() => open(t.toothNumber)} />)
          : <ThemedText style={styles.rowSubtitle}>No findings recorded. Every charted tooth is recorded as sound.</ThemedText>}

        {/* The model's licence asks for this credit where the model is shown. */}
        <ThemedText style={styles.stageCredit}>{TOOTH_MODEL_CREDIT}</ThemedText>
      </>}
      </Animated.View>
    </Animated.ScrollView>

    {/* The tooth in focus floats over the foot of the screen: leave it, or open what is recorded for it. */}
    {hasModel && focused && <Animated.View key={selected} entering={FadeInDown.duration(220)} pointerEvents="box-none"
      style={[styles.focusFloat, { bottom: insets.bottom + 12 }]}>
      <View style={styles.focusBar}>
        <IconButton icon="close" label="Show all teeth" variant="soft" onPress={() => setFocused(false)} style={styles.tool} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Open details for ${toothLabel(selected)}`} onPress={() => open(selected)}
          style={({ pressed }) => [styles.focusPill, pressed && styles.pressed]}>
          <ThemedText numberOfLines={1} style={styles.focusText}>
            <ThemedText style={styles.focusTooth}>{`T${fdiText(selected)}`}</ThemedText>{`  ${toothName(selected)}`}
          </ThemedText>
          <AppIcon name="chevronRight" size={16} color={colors.ink} />
        </Pressable>
      </View>
    </Animated.View>}

    <Modal visible={sheetOpen} animationType="slide" transparent onRequestClose={() => setSheetOpen(false)}>
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close tooth details" style={styles.backdrop} onPress={() => setSheetOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.sheetHeader}>
            <View style={styles.rowText}>
              <ThemedText accessibilityRole="header" style={styles.sheetTitle}>{toothLabel(selected)}</ThemedText>
              <ThemedText style={styles.rowSubtitle}>{toothName(selected)}</ThemedText>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setSheetOpen(false)} style={styles.closeButton}>
              <AppIcon name="close" size={16} color={colors.ink} />
            </Pressable>
          </View>
          {/* The tooth alone, whole, to turn round. The text under it says everything it shows. */}
          {hasModel && sheetOpen && <ToothModel3D solo looks={looks} selected={selected} focused={false} view="front" mouthOpen={REST_OPEN} bone="off"
            style={styles.sheetTooth} accessibilityLabel={`3D model of ${toothLabel(selected)}, ${toothName(selected)}. Drag to turn it.`} />}
          <ScrollView contentContainerStyle={styles.sheetBody}>
            <View style={styles.detail}>
              <ThemedText style={styles.detailLabel}>Recorded condition</ThemedText>
              <ThemedText style={styles.detailValue}>{CONDITION_LABEL[tooth.condition]}</ThemedText>
            </View>
            {tooth.surfaces.length > 0 && <View style={styles.detail}>
              <ThemedText style={styles.detailLabel}>Surfaces</ThemedText>
              {tooth.surfaces.map(([surface, condition]) => <View key={surface} style={styles.surfaceRow}>
                <ThemedText style={styles.surfaceName}>{SURFACE_LABEL[surface] ?? surface}</ThemedText>
                <ThemedText style={[styles.surfaceName, condition === "decay" && styles.decayText]}>{CONDITION_LABEL[condition]}</ThemedText>
              </View>)}
            </View>}
            {tooth.notes && <View style={styles.detail}>
              <ThemedText style={styles.detailLabel}>Notes from your dentist</ThemedText>
              <ThemedText style={styles.detailValue}>{tooth.notes}</ThemedText>
            </View>}
            <ThemedText style={styles.rowSubtitle}>Questions about this tooth? Ask your dentist at your next visit or by message.</ThemedText>
          </ScrollView>
          <Button title="Book an appointment" onPress={book} />
        </View>
      </View>
    </Modal>
  </View>;
}

const SOUND_BORDER = "#D6D6D3";
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.gutter },
  title: { fontSize: 28, lineHeight: 34, letterSpacing: -0.6, fontWeight: "600", marginTop: 12 },
  summary: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginTop: 4 },
  notice: { gap: 4, marginTop: 16 },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  // The model has no panel or frame: it floats at the top of the screen from edge to edge, with its controls over it.
  stage: { overflow: "hidden" },
  model: { position: "absolute", left: 0, right: 0 },
  fadeTop: { position: "absolute", left: 0, right: 0, top: 0, height: 32 },
  fadeBottom: { position: "absolute", left: 0, right: 0, bottom: 0, height: 32 },
  fadeLeft: { position: "absolute", left: 0, top: 0, bottom: 0, width: 72 },
  fadeRight: { position: "absolute", right: 0, top: 0, bottom: 0, width: 72 },
  back: { position: "absolute", left: spacing.gutter },
  // A column of tooth buttons down each edge, coloured by what is recorded for each tooth.
  column: { position: "absolute", bottom: 8, width: 44 },
  columnTabs: { paddingVertical: COLUMN_FADE, gap: TAB_GAP, alignItems: "center" },
  columnFadeTop: { position: "absolute", left: 0, right: 0, top: 0, height: COLUMN_FADE },
  columnFadeBottom: { position: "absolute", left: 0, right: 0, bottom: 0, height: COLUMN_FADE },
  archLabel: { height: ARCH_LABEL_HEIGHT, fontSize: 11, lineHeight: ARCH_LABEL_HEIGHT, fontWeight: "600", textAlign: "center", color: colors.secondaryLabel },
  tab: { width: 44, height: TAB_HEIGHT, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  tabSelected: { borderColor: colors.ink, borderWidth: 3 },
  tabText: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.label },
  dock: { position: "absolute", left: spacing.gutter + 48, right: spacing.gutter + 48, bottom: 8, alignItems: "center", gap: 8 },
  tools: { position: "absolute", right: spacing.gutter, flexDirection: "row", alignItems: "center", gap: 8 },
  toolGroup: { flexDirection: "row", alignItems: "center", borderRadius: 22, backgroundColor: colors.inkSubtle },
  tool: { width: 44, height: 44 },
  toolValue: { minWidth: 28, textAlign: "center", fontSize: 12, lineHeight: 16, fontWeight: "600", color: colors.ink },
  focusFloat: { position: "absolute", left: spacing.gutter, right: spacing.gutter, alignItems: "center" },
  focusBar: {
    maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 4, padding: 6, borderRadius: 28, backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator,
    boxShadow: shadows.raised,
  },
  focusPill: { flexShrink: 1, height: 44, paddingLeft: 12, paddingRight: 10, flexDirection: "row", alignItems: "center", gap: 4 },
  focusText: { flexShrink: 1, fontSize: 15, lineHeight: 20, color: colors.secondaryLabel },
  focusTooth: { fontSize: 15, lineHeight: 20, fontWeight: "600", color: colors.ink },
  stageHint: { textAlign: "center", fontSize: 12, lineHeight: 16, color: colors.secondaryLabel },
  stageCredit: { marginTop: 24, fontSize: 11, lineHeight: 14, color: colors.secondaryLabel },
  chartCard: { marginTop: 20, gap: 4 },
  toothSound: { backgroundColor: colors.background, borderColor: SOUND_BORDER },
  toothDecay: { backgroundColor: toothModelColors.decaySubtle, borderColor: toothModelColors.decayEdge, borderWidth: 2 },
  toothTreated: { backgroundColor: toothModelColors.treatedSubtle, borderColor: toothModelColors.treatedEdge, borderWidth: 2 },
  toothMissing: { backgroundColor: "transparent", borderColor: toothModelColors.missing, borderStyle: "dashed", borderWidth: 2 },
  toothUnrecorded: { backgroundColor: toothModelColors.unrecordedSubtle, borderColor: toothModelColors.unrecordedEdge },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 8, marginTop: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendSwatch: { width: 12, height: 16, borderRadius: 4, borderWidth: 1 },
  legendLabel: { fontSize: 12, lineHeight: 16, color: colors.secondaryLabel },
  sectionTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3, fontWeight: "600", marginTop: 32, marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 72, paddingVertical: 12 },
  rowCircle: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.separator, alignItems: "center", justifyContent: "center" },
  rowCircleText: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.ink },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, lineHeight: 24, fontWeight: "600", color: colors.label },
  rowSubtitle: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  pressed: { opacity: 0.7 },
  callout: { marginTop: 24, padding: 16, borderRadius: 16, backgroundColor: colors.inkSubtle, flexDirection: "row", flexWrap: "wrap", gap: 16 },
  calloutIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  calloutText: { flex: 1, gap: 4 },
  calloutAction: { width: "100%" },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: colors.scrim },
  backdrop: { flex: 1 },
  sheet: { maxHeight: "85%", backgroundColor: colors.sheet, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, paddingHorizontal: spacing.gutter, gap: 16 },
  sheetHeader: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  sheetTitle: { fontSize: 22, lineHeight: 28, fontWeight: "600", color: colors.label },
  closeButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.inkSubtle, alignItems: "center", justifyContent: "center" },
  sheetTooth: { height: 200, alignSelf: "stretch" },
  sheetBody: { gap: 20, paddingBottom: 8 },
  detail: { gap: 4 },
  detailLabel: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  detailValue: { fontSize: 16, lineHeight: 22, color: colors.label },
  surfaceRow: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 4 },
  surfaceName: { fontSize: 16, lineHeight: 22, color: colors.label },
  decayText: { color: colors.danger, fontWeight: "600" },
});
