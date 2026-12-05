import { formatGbp } from "@/lib/money";
import { useState } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ThemedText, Button, EmptyState, Input, ListRow, IconTile, useBottomSpace } from "@/components";
import { colors, spacing, radius } from "@/theme";
import { toothLabel, fdiToUniversal } from "@/features/records/tooth-number";
import { createTreatmentPlan } from "@/features/records/records-api";
import { useServices } from "@/features/hooks/use-dental-api";

interface PlanItem {
  code: string;
  description: string;
  costPence: number;
  toothNumber?: number;
}

// D-08: prices come from the practice's own services list, which the owner
// sets on the dashboard (Team & Services). Anything else is a custom item.

export default function TreatmentPlanBuilderScreen() {
  // The footer keeps clear of the iPhone home indicator and the Android navigation bar.
  const footerBottom = useBottomSpace(spacing.sm);
  const router = useRouter();
  const params = useLocalSearchParams<{
    patientId: string;
    appointmentId?: string;
    patientName?: string;
  }>();

  const patientId = params.patientId || "";
  const { data: services, isLoading: servicesLoading, isError: servicesError } = useServices();
  const [title, setTitle] = useState("Comprehensive Dental Treatment Plan");
  const [items, setItems] = useState<PlanItem[]>([]);
  const [selectedTooth, setSelectedTooth] = useState<string>("");
  const [customDesc, setCustomDesc] = useState<string>("");
  const [customCostPounds, setCustomCostPounds] = useState<string>("");
  const [customCode, setCustomCode] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // The clinician types the FDI number (e.g. 36); it is stored as Universal.
  const toothFromInput = (): number | undefined =>
    selectedTooth ? fdiToUniversal(parseInt(selectedTooth, 10)) ?? undefined : undefined;

  function addItem(proc: { code: string; description: string; costPence: number }) {
    const tooth = toothFromInput();
    setItems((prev) => [
      ...prev,
      {
        code: proc.code,
        description: proc.description + (tooth ? ` (${toothLabel(tooth)})` : ""),
        costPence: proc.costPence,
        toothNumber: tooth && !isNaN(tooth) ? tooth : undefined,
      },
    ]);
    setSelectedTooth("");
  }

  function addCustomItem() {
    if (!customDesc.trim() || !customCostPounds.trim()) return;
    const costPence = Math.round(parseFloat(customCostPounds) * 100);
    if (isNaN(costPence) || costPence <= 0) return;

    const tooth = toothFromInput();
    setItems((prev) => [
      ...prev,
      {
        code: customCode.trim() || "CUST01",
        description: customDesc.trim() + (tooth ? ` (${toothLabel(tooth)})` : ""),
        costPence,
        toothNumber: tooth && !isNaN(tooth) ? tooth : undefined,
      },
    ]);

    setCustomDesc("");
    setCustomCostPounds("");
    setCustomCode("");
    setSelectedTooth("");
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const totalPence = items.reduce((sum, item) => sum + item.costPence, 0);

  async function handleSavePlan() {
    if (!patientId || items.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      await createTreatmentPlan(patientId, {
        title: title.trim() || "Treatment Plan",
        items,
      });
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || "Failed to create treatment plan");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* The stack header draws the round back button; the screen owns its large title. */}
        <View style={styles.headerBlock}>
          <ThemedText variant="largeTitle" accessibilityRole="header" style={styles.title}>
            Treatment plan builder
          </ThemedText>
          {params.patientName ? (
            <ThemedText variant="body" style={styles.lede}>
              Patient: {params.patientName}
            </ThemedText>
          ) : null}
        </View>

        {success ? (
          <View style={styles.successBlock}>
            <IconTile icon="checkCircle" tone="ink" />
            <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
              Treatment plan created
            </ThemedText>
            <ThemedText variant="body" style={styles.lede}>
              Plan "{title.trim() || "Treatment Plan"}" has been saved with {items.length} items totaling{" "}
              {formatGbp(totalPence)}. The patient can review and sign it via the app.
            </ThemedText>
          </View>
        ) : (
          <>
            {error ? (
              <View style={styles.errorBanner}>
                <ThemedText variant="footnote" style={styles.errorText} accessibilityRole="alert">
                  {error}
                </ThemedText>
              </View>
            ) : null}

            {/* Plan Title */}
            <Input
              label="Plan title"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Comprehensive Dental Treatment Plan"
            />

            {/* Quick Add Procedures: one flat row per practice service */}
            <View style={styles.section}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
                Add standard procedures
              </ThemedText>
              <Input
                label="Tooth, FDI (optional)"
                placeholder="e.g. 36"
                keyboardType="numeric"
                value={selectedTooth}
                onChangeText={setSelectedTooth}
                containerStyle={styles.toothField}
              />

              {servicesLoading ? (
                <ThemedText variant="footnote" style={styles.note}>
                  Loading the practice's price list…
                </ThemedText>
              ) : servicesError || !services?.length ? (
                <ThemedText variant="footnote" style={styles.note}>
                  The practice's price list couldn't be loaded. Add items below with their price.
                </ThemedText>
              ) : (
                <View>
                  {services.map((svc) => {
                    const price = formatGbp(svc.pricePence).replace(/\.00$/, "");
                    return (
                      <ListRow
                        key={svc.id}
                        inset="flush"
                        title={svc.name}
                        left={<IconTile icon="plus" />}
                        right={
                          <ThemedText variant="headline" style={styles.rowValue}>
                            {price}
                          </ThemedText>
                        }
                        accessibilityLabel={`${svc.name} (${price})`}
                        onPress={() => addItem({ code: svc.id, description: svc.name, costPence: svc.pricePence })}
                      />
                    );
                  })}
                </View>
              )}
            </View>

            {/* Custom Item Form */}
            <View style={styles.section}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
                Add custom procedure
              </ThemedText>
              <Input
                placeholder="Description (e.g. Custom Night Guard)"
                value={customDesc}
                onChangeText={setCustomDesc}
              />
              <View style={styles.customRow}>
                <Input
                  placeholder="Code (optional)"
                  value={customCode}
                  onChangeText={setCustomCode}
                  containerStyle={styles.customField}
                />
                <Input
                  placeholder="Cost (£)"
                  keyboardType="decimal-pad"
                  value={customCostPounds}
                  onChangeText={setCustomCostPounds}
                  containerStyle={styles.customField}
                />
              </View>
              <Button title="Add" size="lg" variant="secondary" onPress={addCustomItem} />
            </View>

            {/* Plan Items & Total */}
            <View style={styles.section}>
              <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
                Plan Items ({items.length})
              </ThemedText>

              {items.length === 0 ? (
                <EmptyState
                  illustration="plans"
                  heading="No items in this plan"
                  body="Select procedures above to assemble the treatment plan."
                  icon="notes"
                />
              ) : (
                <>
                  {/* Invoice line items: name and code on the left, the price on the right, hairlines between. */}
                  <View>
                    {items.map((item, idx) => (
                      <View key={idx} style={[styles.lineItem, idx > 0 && styles.lineDivider]}>
                        <View style={styles.lineText}>
                          <ThemedText variant="headline" style={styles.rowValue}>
                            {item.description}
                          </ThemedText>
                          <ThemedText variant="footnote" style={styles.note}>
                            {`Code: ${item.code}`}
                          </ThemedText>
                        </View>
                        <View style={styles.lineTrail}>
                          <ThemedText variant="headline" style={styles.rowValue}>
                            {formatGbp(item.costPence)}
                          </ThemedText>
                          <Button title="Remove" size="sm" variant="ghost" onPress={() => removeItem(idx)} />
                        </View>
                      </View>
                    ))}
                  </View>

                  {/* Invoice total: a flat bold row under a hairline, not a panel. */}
                  <View style={styles.totalPanel}>
                    <ThemedText variant="headline" style={styles.totalLabel}>
                      Total estimated cost:
                    </ThemedText>
                    <ThemedText variant="headline" style={styles.totalVal}>
                      {formatGbp(totalPence)}
                    </ThemedText>
                  </View>
                </>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {success ? (
        <View style={[styles.footer, { paddingBottom: footerBottom }]}>
          <Button title="Return to patient file" size="lg" variant="primary" onPress={() => router.back()} />
        </View>
      ) : items.length > 0 ? (
        <View style={[styles.footer, { paddingBottom: footerBottom }]}>
          <Button
            title={saving ? "Saving plan…" : "Create & send plan"}
            size="lg"
            variant="primary"
            loading={saving}
            onPress={handleSavePlan}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
  customField: {
    flex: 1,
  },
  customRow: {
    flexDirection: "row",
    gap: spacing.sm,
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
  lede: {
    color: colors.secondaryLabel,
    fontSize: 16,
    lineHeight: 24,
  },
  note: {
    color: colors.secondaryLabel,
  },
  rowValue: {
    color: colors.label,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.label,
    fontSize: 22,
    fontWeight: "600",
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  successBlock: {
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  title: {
    color: colors.label,
    fontSize: 32,
    letterSpacing: -0.8,
    lineHeight: 38,
  },
  toothField: {
    maxWidth: 200,
  },
  lineDivider: {
    borderTopColor: colors.separator,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  lineItem: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  lineText: {
    flex: 1,
    gap: 2,
  },
  lineTrail: {
    alignItems: "flex-end",
  },
  totalLabel: {
    color: colors.label,
    flex: 1,
  },
  totalPanel: {
    alignItems: "center",
    borderTopColor: colors.label,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  totalVal: {
    color: colors.label,
  },
});
