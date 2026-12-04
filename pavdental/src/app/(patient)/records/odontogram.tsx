import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppIcon, Button, FlowHeader, Skeleton, ThemedText } from "@/components";
import { usePullToRefresh } from "@/lib/pull-to-refresh";
import { safeHaptics } from "@/lib/haptics";
import { colors, spacing, toothModelColors } from "@/theme";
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

// Patient tooth chart. Header, title and rows follow the accepted Pav/Wise
// detail pattern (Mobbin f990eb35, dbd8e658). A 3D model of the mouth leads the
// screen: it shows every tooth first, and choosing one flies in to it. The
// model cannot be read by a screen reader, so the row of tooth buttons under
// it does everything the model does. Both read facing the patient
// (18…11 21…28 over 48…41 31…38), so the patient's right is on the left.

const READING_ORDER = [...UPPER_CHART_ROW, ...LOWER_CHART_ROW];
const VIEW_LABEL: Record<ViewName, string> = { front: "Front", open: "Inside", upper: "Upper", lower: "Lower", side: "Side" };
const VIEW_HINT: Record<ViewName, string> = {
  front: "From the front", open: "From below, into the mouth", upper: "The biting surfaces of the upper teeth",
  lower: "The biting surfaces of the lower teeth", side: "From your right side",
};
const BONES: BoneMode[] = ["ghost", "solid", "off"];
const BONE_LABEL: Record<BoneMode, string> = { ghost: "See-through", solid: "Solid", off: "Hidden" };
/** Each press of the mouth buttons opens or closes it by this many degrees. */
const OPEN_STEP = 5;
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

function ArchRow({ order, chart, selected, onSelect }: {
  order: readonly number[]; chart: ChartTooth[]; selected: number; onSelect: (n: number) => void;
}) {
  return <View style={styles.arch}>
    {order.map((n, i) => {
      const tooth = chart[n - 1];
      const isSelected = n === selected;
      return <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: isSelected }}
        accessibilityLabel={`${toothLabel(n)}, ${toothName(n)}: ${CONDITION_LABEL[tooth.condition]}`}
        onPress={() => onSelect(n)} style={[styles.toothTarget, i === 8 && styles.midline]}>
        <View style={[styles.tooth, toothStyle(tooth.condition), isSelected && styles.toothSelected]} />
      </Pressable>;
    })}
  </View>;
}

function NumberRow({ order }: { order: readonly number[] }) {
  return <View style={styles.arch} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
    {order.map((n, i) => <ThemedText key={n} style={[styles.toothNumber, i === 8 && styles.midline]}>{fdiText(n)}</ThemedText>)}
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
  const showView = (v: ViewName) => { tap(); setView(v); setFocused(false); };
  const openMouth = (by: number) => { tap(); setMouthOpen((o) => Math.min(MAX_OPEN, Math.max(0, o + by))); };
  const nextBone = () => { tap(); setBone((b) => BONES[(BONES.indexOf(b) + 1) % BONES.length]); };
  const stageHeight = Math.round(Math.min(340, Math.max(230, useWindowDimensions().height * 0.37)));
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

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.content}>
      <FlowHeader insetHandled />
      <ThemedText accessibilityRole="header" style={styles.title}>Tooth chart</ThemedText>
      {summary && <ThemedText style={styles.summary}>{summary}</ThemedText>}
    </View>

    {loaded && charted > 0 && <><View style={[styles.stage, { height: stageHeight }]}>
      <ToothModel3D looks={looks} selected={selected} focused={focused} view={view} mouthOpen={mouthOpen} bone={bone}
        onPick={pickOnModel} style={StyleSheet.absoluteFill}
        accessibilityLabel="3D model of your teeth. Use the tooth buttons below to choose a tooth." />
      {focused
        ? <>
          <Pressable accessibilityRole="button" accessibilityLabel="Show all teeth" onPress={() => setFocused(false)}
            style={({ pressed }) => [styles.stagePill, pressed && styles.pressed]}>
            <ThemedText style={styles.stagePillText}>All teeth</ThemedText>
          </Pressable>
          <View style={styles.stageCaption} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <ThemedText style={styles.stageTooth}>{toothLabel(selected)}</ThemedText>
            <ThemedText style={styles.stageName}>{toothName(selected)}</ThemedText>
          </View>
        </>
        : <ThemedText style={styles.stageHint} importantForAccessibility="no" accessibilityElementsHidden>Drag to turn · Tap a tooth</ThemedText>}
    </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.controls} contentContainerStyle={styles.controlsRow}>
        {VIEWS.map((v) => {
          const on = !focused && view === v;
          return <Pressable key={v} accessibilityRole="button" accessibilityLabel={`${VIEW_LABEL[v]} view`} accessibilityHint={VIEW_HINT[v]}
            accessibilityState={{ selected: on }} onPress={() => showView(v)}
            style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}>
            <ThemedText style={[styles.chipText, on && styles.chipTextOn]}>{VIEW_LABEL[v]}</ThemedText>
          </Pressable>;
        })}
        <View style={styles.stepper}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close the mouth" disabled={mouthOpen <= 0}
            accessibilityState={{ disabled: mouthOpen <= 0 }} onPress={() => openMouth(-OPEN_STEP)}
            style={({ pressed }) => [styles.step, mouthOpen <= 0 && styles.stepOff, pressed && styles.pressed]}>
            <ThemedText style={styles.stepText}>−</ThemedText>
          </Pressable>
          <ThemedText style={styles.stepValue} accessibilityLabel={`Mouth open ${mouthOpen} degrees`}>Mouth {mouthOpen}°</ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel="Open the mouth wider" disabled={mouthOpen >= MAX_OPEN}
            accessibilityState={{ disabled: mouthOpen >= MAX_OPEN }} onPress={() => openMouth(OPEN_STEP)}
            style={({ pressed }) => [styles.step, mouthOpen >= MAX_OPEN && styles.stepOff, pressed && styles.pressed]}>
            <ThemedText style={styles.stepText}>+</ThemedText>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Jaw bone: ${BONE_LABEL[bone]}`} accessibilityHint="Changes how the jaw bone is drawn"
          onPress={nextBone} style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
          <ThemedText style={styles.chipText}>Bone: {BONE_LABEL[bone].toLowerCase()}</ThemedText>
        </Pressable>
      </ScrollView>
      {/* The model's licence asks for this credit where the model is shown. */}
      <ThemedText style={styles.stageCredit}>{TOOTH_MODEL_CREDIT}</ThemedText>
    </>}

    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      refreshControl={<RefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}>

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

      {loaded && charted > 0 && <>
        <View style={styles.chartCard}>
          <ThemedText style={styles.archLabel}>Upper teeth</ThemedText>
          <NumberRow order={UPPER_CHART_ROW} />
          <ArchRow order={UPPER_CHART_ROW} chart={chart} selected={selected} onSelect={select} />
          <View style={styles.archGap} />
          <ArchRow order={LOWER_CHART_ROW} chart={chart} selected={selected} onSelect={select} />
          <NumberRow order={LOWER_CHART_ROW} />
          <ThemedText style={styles.archLabel}>Lower teeth</ThemedText>
          <View style={styles.sides} accessible={false}>
            <ThemedText style={styles.sideLabel}>Your right</ThemedText>
            <ThemedText style={styles.sideLabel}>Your left</ThemedText>
          </View>
        </View>

        <View style={styles.legend} accessible accessibilityLabel="Key: sound, decay, filling or crown, missing, not recorded">
          {LEGEND.map((c) => <View key={c} style={styles.legendItem}>
            <View style={[styles.legendSwatch, toothStyle(c)]} />
            <ThemedText style={styles.legendLabel}>{LEGEND_LABEL[c] ?? CONDITION_LABEL[c]}</ThemedText>
          </View>)}
        </View>

        <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Selected tooth</ThemedText>
        <ToothRow tooth={tooth} detail={tooth.condition === "unrecorded" ? CONDITION_LABEL.unrecorded : findingDetail(tooth)} onPress={() => open(selected)} />

        <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Findings</ThemedText>
        {found.length
          ? found.map((t) => <ToothRow key={t.toothNumber} tooth={t} detail={findingDetail(t)} onPress={() => open(t.toothNumber)} />)
          : <ThemedText style={styles.rowSubtitle}>No findings recorded. Every charted tooth is recorded as sound.</ThemedText>}
      </>}
    </ScrollView>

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
  title: { fontSize: 32, lineHeight: 38, letterSpacing: -0.8, fontWeight: "600", marginTop: 16 },
  summary: { fontSize: 16, lineHeight: 24, color: colors.secondaryLabel, marginTop: 8 },
  notice: { gap: 4, marginTop: 16 },
  linkTarget: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  link: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600", textDecorationLine: "underline" },
  // The model sits on one dark panel so the teeth and the see-through bone stand out; its controls float on the panel.
  stage: { marginHorizontal: spacing.gutter, marginTop: 16, borderRadius: 24, borderCurve: "continuous", overflow: "hidden", backgroundColor: toothModelColors.stage, borderWidth: 1, borderColor: toothModelColors.stageEdge },
  stagePill: { position: "absolute", top: 12, left: 12, height: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.inkSubtle, justifyContent: "center" },
  stagePillText: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.ink },
  stageCaption: { position: "absolute", left: 16, right: 16, bottom: 12 },
  stageTooth: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: toothModelColors.onStage },
  stageName: { fontSize: 14, lineHeight: 20, color: toothModelColors.onStageSecondary },
  // One row of controls under the model: views, the mouth, the jaw bone. It scrolls sideways on a narrow phone.
  controls: { flexGrow: 0, flexShrink: 0, height: 44, marginTop: 8 },
  controlsRow: { paddingHorizontal: spacing.gutter, gap: 8, alignItems: "center" },
  chip: { height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.inkSubtle, justifyContent: "center" },
  chipOn: { backgroundColor: colors.onAccent },
  chipText: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.ink },
  chipTextOn: { color: colors.background },
  stepper: { flexDirection: "row", alignItems: "center", height: 44, borderRadius: 22, backgroundColor: colors.inkSubtle },
  step: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  stepOff: { opacity: 0.35 },
  stepText: { fontSize: 20, lineHeight: 24, fontWeight: "600", color: colors.ink },
  stepValue: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: colors.ink, minWidth: 76, textAlign: "center" },
  stageCredit: { marginHorizontal: spacing.gutter, marginTop: 6, fontSize: 11, lineHeight: 14, color: colors.secondaryLabel },
  stageHint: { position: "absolute", left: 0, right: 0, bottom: 12, textAlign: "center", fontSize: 12, lineHeight: 16, color: toothModelColors.onStageSecondary },
  // The tooth buttons read as a small map under the model, with no frame.
  chartCard: { marginTop: 20, gap: 4 },
  archLabel: { fontSize: 12, lineHeight: 16, fontWeight: "600", color: colors.secondaryLabel, marginVertical: 4 },
  arch: { flexDirection: "row", gap: 2 },
  midline: { marginLeft: 6 },
  archGap: { height: 8 },
  toothNumber: { flex: 1, fontSize: 10, lineHeight: 12, textAlign: "center", color: colors.tertiaryLabel },
  toothTarget: { flex: 1, height: 44, justifyContent: "center" },
  tooth: { height: 36, borderRadius: 7, borderWidth: 1 },
  toothSound: { backgroundColor: colors.background, borderColor: SOUND_BORDER },
  toothDecay: { backgroundColor: colors.dangerSubtle, borderColor: colors.danger, borderWidth: 2 },
  toothTreated: { backgroundColor: colors.warningSubtle, borderColor: colors.warning },
  toothMissing: { backgroundColor: "transparent", borderColor: colors.inputUnderline, borderStyle: "dashed" },
  toothUnrecorded: { backgroundColor: colors.inkSubtle, borderColor: colors.inkSubtle },
  toothSelected: { borderColor: colors.ink, borderWidth: 3 },
  sides: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: colors.separator, paddingTop: 8, marginTop: 4 },
  sideLabel: { fontSize: 12, lineHeight: 16, color: colors.secondaryLabel },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 8, marginTop: 16, paddingBottom: 8 },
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
  sheetBody: { gap: 20, paddingBottom: 8 },
  detail: { gap: 4 },
  detailLabel: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  detailValue: { fontSize: 16, lineHeight: 22, color: colors.label },
  surfaceRow: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 4 },
  surfaceName: { fontSize: 16, lineHeight: 22, color: colors.label },
  decayText: { color: colors.danger, fontWeight: "600" },
});
