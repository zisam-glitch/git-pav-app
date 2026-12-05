import { useState, useEffect } from "react";
import { ukDateTimeLabel } from "@/features/booking/uk-time";
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ThemedText, Badge, Button, AppIcon, ErrorState, Input, ListRow, IconTile, useBottomSpace } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { fetchOdontogram, updateOdontogram, fetchOdontogramHistory } from "@/features/records/records-api";
import { toLabel } from "@/lib/text";
import { reportCaughtError } from "@/lib/caught-errors";
import { toothLabel, fdiText, UPPER_CHART_ROW, LOWER_CHART_ROW } from "@/features/records/tooth-number";

const TOOTH_CONDITIONS = [
  "healthy",
  "decay",
  "filled",
  "missing",
  "crown",
  "implant",
  "root_canal",
] as const;

type ToothCondition = typeof TOOTH_CONDITIONS[number];

interface OdontogramHistoryEntry {
  id?: string;
  toothNumber: number;
  arch: string;
  quadrant: string;
  condition: string;
  notes?: string | null;
  createdAt: string;
}

export default function OdontogramEditorScreen() {
  // The footer keeps clear of the iPhone home indicator and the Android navigation bar.
  const footerBottom = useBottomSpace(spacing.sm);
  const params = useLocalSearchParams<{
    patientId: string;
    appointmentId?: string;
    patientName?: string;
  }>();

  const patientId = params.patientId || "";
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Map of toothNumber -> { condition, notes, arch, quadrant }
  const [teethState, setTeethState] = useState<Record<number, { condition: ToothCondition; notes?: string }>>({});
  const [selectedTooth, setSelectedTooth] = useState<number>(1);
  const [toothNote, setToothNote] = useState<string>("");
  const [history, setHistory] = useState<OdontogramHistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // A chart that failed to load must never look like 32 healthy teeth: saving
  // it would overwrite the patient's real chart.
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Initialize 32 teeth
  useEffect(() => {
    async function loadData() {
      if (!patientId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      setLoadFailed(false);
      try {
        const [records, hist] = await Promise.all([
          fetchOdontogram(patientId),
          fetchOdontogramHistory(patientId).catch((err) => {
            reportCaughtError(err, "odontogram-history load");
            return [];
          }),
        ]);

        const initial: Record<number, { condition: ToothCondition; notes?: string }> = {};
        for (let i = 1; i <= 32; i++) {
          initial[i] = { condition: "healthy" };
        }
        for (const r of records) {
          initial[r.toothNumber] = {
            condition: r.condition,
            notes: r.notes || undefined,
          };
        }
        setTeethState(initial);
        setHistory(hist || []);
      } catch (err: unknown) {
        setLoadFailed(true);
        setError(err instanceof Error ? err.message : "Failed to load odontogram");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [patientId, reloadKey]);

  function getArchAndQuadrant(toothNumber: number): { arch: "upper" | "lower"; quadrant: "upper_right" | "upper_left" | "lower_right" | "lower_left" } {
    if (toothNumber >= 1 && toothNumber <= 8) {
      return { arch: "upper", quadrant: "upper_right" };
    }
    if (toothNumber >= 9 && toothNumber <= 16) {
      return { arch: "upper", quadrant: "upper_left" };
    }
    if (toothNumber >= 17 && toothNumber <= 24) {
      return { arch: "lower", quadrant: "lower_left" };
    }
    return { arch: "lower", quadrant: "lower_right" };
  }

  function handleSelectTooth(num: number) {
    setSelectedTooth(num);
    setToothNote(teethState[num]?.notes || "");
  }

  function handleConditionChange(cond: ToothCondition) {
    setTeethState((prev) => ({
      ...prev,
      [selectedTooth]: {
        ...prev[selectedTooth],
        condition: cond,
      },
    }));
  }

  function handleSaveNote() {
    setTeethState((prev) => ({
      ...prev,
      [selectedTooth]: {
        ...prev[selectedTooth],
        notes: toothNote,
      },
    }));
  }

  async function handleSaveChart() {
    if (!patientId || loadFailed) return;
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const payload = Object.entries(teethState).map(([numStr, data]) => {
        const num = parseInt(numStr, 10);
        const { arch, quadrant } = getArchAndQuadrant(num);
        return {
          toothNumber: num,
          arch,
          quadrant,
          condition: data.condition,
          notes: data.notes || undefined,
        };
      });

      await updateOdontogram(patientId, payload);
      setSuccessMessage("Dental chart saved with append-only audit trail.");
      // Refresh history
      const updatedHist = await fetchOdontogramHistory(patientId).catch((err) => {
        reportCaughtError(err, "odontogram-history refresh");
        return [];
      });
      setHistory(updatedHist);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save odontogram");
    } finally {
      setSaving(false);
    }
  }

  const chartReady = !!patientId && !loading && !loadFailed;

  const renderTooth = (num: number) => {
    const state = teethState[num];
    const isSelected = selectedTooth === num;
    return (
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${toothLabel(num)}${state?.condition ? `, ${state.condition}` : ""}`} accessibilityState={{ selected: isSelected }}
        key={num}
        style={[
          styles.toothButton,
          state?.condition === "decay" && styles.toothDecay,
          state?.condition === "filled" && styles.toothFilled,
          state?.condition === "missing" && styles.toothMissing,
          isSelected && styles.toothSelected,
        ]}
        onPress={() => handleSelectTooth(num)}
      >
        <ThemedText variant="caption" style={[styles.toothNumText, isSelected && styles.toothNumTextSelected]}>
          {fdiText(num)}
        </ThemedText>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* The stack header draws the round back button; the screen owns its large title. */}
        <View style={styles.headerBlock}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            Odontogram editor
          </ThemedText>
          {params.patientName ? (
            <ThemedText variant="body" style={styles.lede}>
              Patient: {params.patientName}
            </ThemedText>
          ) : null}
          {/* With no patient there is no chart and no history to switch between. */}
          <View style={styles.toggleRow}>
            {patientId ? <Button
              title={showHistory ? "View chart" : "View history"}
              variant="secondary"
              size="sm"
              onPress={() => setShowHistory(!showHistory)}
            /> : null}
          </View>
        </View>

        {successMessage ? (
          <View style={styles.successBanner}>
            <AppIcon name="checkCircle" size={18} color={colors.success} />
            <ThemedText variant="footnote" style={styles.successText}>
              {successMessage}
            </ThemedText>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner}>
            <ThemedText variant="footnote" style={styles.errorText}>
              {error}
            </ThemedText>
          </View>
        ) : null}

        {!patientId ? (
          <ErrorState illustration="notFound" message="Open the dental chart from a patient's appointment. There is no patient selected." />
        ) : loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.ink} size="small" />
            <ThemedText variant="body" style={styles.loadingText}>
              Loading dental chart…
            </ThemedText>
          </View>
        ) : loadFailed ? (
          <ErrorState message="We couldn't load this patient's chart, so it can't be edited safely. Check the connection and try again." onRetry={() => setReloadKey((k) => k + 1)} />
        ) : showHistory ? (
          /* History View (PT-3 audit): flat rows, newest as the API returns them */
          <View style={styles.section}>
            <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
              Append-Only Tooth History ({history.length} Entries)
            </ThemedText>
            {history.length === 0 ? (
              <ThemedText variant="footnote" style={styles.emptyNote}>
                No previous changes logged for this patient.
              </ThemedText>
            ) : (
              <View>
                {history.map((h, idx) => (
                  <ListRow
                    key={h.id || idx}
                    inset="flush"
                    left={<IconTile icon="history" />}
                    title={`${toothLabel(h.toothNumber)} (${h.arch} - ${h.quadrant})`}
                    subtitle={[h.notes ? `Notes: ${h.notes}` : null, ukDateTimeLabel(new Date(h.createdAt))]
                      .filter(Boolean)
                      .join("\n")}
                    right={
                      <Badge
                        label={toLabel(h.condition)}
                        variant={
                          h.condition === "decay"
                            ? "danger"
                            : h.condition === "filled"
                            ? "info"
                            : "default"
                        }
                      />
                    }
                  />
                ))}
              </View>
            )}
          </View>
        ) : (
          <>
            {/* Tooth Grid: the chart sits on one tinted panel, as body-map pickers in health apps do. */}
            <View style={[styles.section, styles.chartPanel]}>
              <ThemedText variant="overline" style={styles.archLabel}>
                Upper (18–11, 21–28)
              </ThemedText>
              <View style={styles.teethRow}>{UPPER_CHART_ROW.map(renderTooth)}</View>

              <ThemedText variant="overline" style={[styles.archLabel, styles.archGap]}>
                Lower (48–41, 31–38)
              </ThemedText>
              <View style={styles.teethRow}>{LOWER_CHART_ROW.map(renderTooth)}</View>

              {/* Legend: what the tooth colours mean */}
              <View style={styles.legendRow}>
                <View style={[styles.legendPill, styles.toothDecay]}>
                  <ThemedText variant="micro" style={styles.legendText}>{toLabel("decay")}</ThemedText>
                </View>
                <View style={[styles.legendPill, styles.toothFilled]}>
                  <ThemedText variant="micro" style={styles.legendText}>{toLabel("filled")}</ThemedText>
                </View>
                <View style={[styles.legendPill, styles.legendMissing]}>
                  <ThemedText variant="micro" style={styles.legendText}>{toLabel("missing")}</ThemedText>
                </View>
              </View>
            </View>

            {/* Tooth Inspector & Editor */}
            <View style={styles.section}>
              <View style={styles.inspectorHeader}>
                <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
                  {toothLabel(selectedTooth)} details
                </ThemedText>
                <Badge
                  label={toLabel(teethState[selectedTooth]?.condition || "healthy")}
                  variant={
                    teethState[selectedTooth]?.condition === "decay"
                      ? "danger"
                      : teethState[selectedTooth]?.condition === "filled"
                      ? "info"
                      : "default"
                  }
                />
              </View>

              <ThemedText variant="overline" style={styles.label}>
                Condition
              </ThemedText>
              <View style={styles.conditionRow}>
                {TOOTH_CONDITIONS.map((cond) => {
                  const isActive = teethState[selectedTooth]?.condition === cond;
                  return (
                    <TouchableOpacity accessibilityRole="radio" accessibilityLabel={toLabel(cond)} accessibilityState={{ selected: isActive }}
                      key={cond}
                      hitSlop={{ top: 4, bottom: 4 }}
                      style={[styles.condChip, isActive && styles.condChipActive]}
                      onPress={() => handleConditionChange(cond)}
                    >
                      <ThemedText
                        variant="footnote"
                        style={[styles.condChipText, isActive && styles.condChipTextActive]}
                      >
                        {toLabel(cond)}
                      </ThemedText>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Input
                label="Clinical notes"
                placeholder="e.g. Incipient caries, mesial cavity, crown margin sound..."
                value={toothNote}
                onChangeText={setToothNote}
                onBlur={handleSaveNote}
                multiline
                containerStyle={styles.notesField}
              />
            </View>
          </>
        )}
      </ScrollView>

      {chartReady && !showHistory ? (
        <View style={[styles.footer, { paddingBottom: footerBottom }]}>
          <Button
            title={saving ? "Saving chart…" : "Save dental chart"}
            size="lg"
            variant="primary"
            loading={saving}
            onPress={handleSaveChart}
          />
        </View>
      ) : null}
    </View>
  );
}

const TOOTH_SIZE = 38;

const styles = StyleSheet.create({
  chartPanel: {
    backgroundColor: colors.systemBackground,
    borderCurve: "continuous",
    borderRadius: radius.xl,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  archGap: {
    marginTop: spacing.sm,
  },
  archLabel: {
    color: colors.secondaryLabel,
    textAlign: "center",
  },
  // Outlined white pill on the canvas; bright green when chosen (Wise selected control).
  condChip: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  condChipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  condChipText: {
    color: colors.label,
    fontWeight: "600",
  },
  condChipTextActive: {
    color: colors.onAccent,
    fontWeight: "700",
  },
  conditionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  container: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
  },
  emptyNote: {
    color: colors.secondaryLabel,
  },
  errorBanner: {
    backgroundColor: colors.dangerSubtle,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  errorText: {
    color: colors.danger,
  },
  footer: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.sm,
  },
  headerBlock: {
    gap: spacing.xs,
  },
  inspectorHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  label: {
    color: colors.secondaryLabel,
    marginTop: spacing.xs,
  },
  lede: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  legendMissing: {
    backgroundColor: colors.background,
    borderColor: colors.inputUnderline,
    borderStyle: "dashed",
    borderWidth: 1,
  },
  legendPill: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  legendText: {
    color: colors.label,
  },
  loadingRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    paddingVertical: spacing.xl,
  },
  loadingText: {
    color: colors.secondaryLabel,
  },
  notesField: {
    marginTop: spacing.sm,
  },
  section: {
    gap: spacing.xs,
  },
  sectionTitle: {
    color: colors.label,
    flexShrink: 1,
    fontSize: 22,
    fontWeight: "600",
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  successBanner: {
    alignItems: "center",
    backgroundColor: colors.successSubtle,
    borderRadius: radius.lg,
    flexDirection: "row",
    gap: spacing.xs,
    padding: spacing.md,
  },
  successText: {
    color: colors.success,
    flex: 1,
    fontWeight: "600",
  },
  teethRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xxs,
    justifyContent: "center",
  },
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
  toggleRow: {
    alignItems: "flex-start",
    marginTop: spacing.xxs,
  },
  toothButton: {
    alignItems: "center",
    backgroundColor: colors.background,
    borderColor: colors.separator,
    borderRadius: radius.full,
    borderWidth: 1,
    height: TOOTH_SIZE,
    justifyContent: "center",
    width: TOOTH_SIZE,
  },
  toothDecay: {
    backgroundColor: colors.dangerSubtle,
    borderColor: colors.danger,
  },
  toothFilled: {
    backgroundColor: colors.infoSubtle,
    borderColor: colors.info,
  },
  toothMissing: {
    borderColor: colors.inputUnderline,
    borderStyle: "dashed",
    opacity: 0.5,
  },
  toothNumText: {
    color: colors.label,
    fontWeight: "600",
  },
  toothNumTextSelected: {
    color: colors.onInk,
  },
  // Chosen tooth: forest ink fill, white number (Wise chip selection).
  toothSelected: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
    borderStyle: "solid",
    opacity: 1,
  },
});
