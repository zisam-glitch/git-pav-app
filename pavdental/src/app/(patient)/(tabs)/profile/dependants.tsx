import { useState } from "react";
import { View, StyleSheet, Alert, Modal, TouchableOpacity } from "react-native";
import * as Haptics from "expo-haptics";
import { ThemedText, Button, Input, EmptyState, CheckboxMark, FormFrame, FormLoadError, FormLoading, ListRow, IconTile } from "@/components";
import {
  useDependants,
  useAddDependantMutation,
  useUpdateDependantMutation,
  useRemoveDependantMutation,
} from "@/features/account/account-hooks";
import type { DependantItem, DependantRelationship } from "@/features/account/account-api";
import { changedDependantFields } from "@/features/account/dependant-edits";
import { RowPill } from "@/components/settings/RowPill";
import { colors, spacing } from "@/theme";
import { calendarDateLabel } from "@/features/booking/uk-time";

// Only a parent or guardian adds a child under 16 (decisions log #17).
const RELATIONSHIPS: DependantRelationship[] = ["Son", "Daughter", "Ward"];

export default function DependantsScreen() {
  const { data: dependantsData, isLoading, isError, refetch } = useDependants();
  const dependants = dependantsData ?? [];
  const addDependant = useAddDependantMutation();
  const updateDependant = useUpdateDependantMutation();
  const removeDependant = useRemoveDependantMutation();

  const [modalVisible, setModalVisible] = useState(false);
  // The dependant being edited, or null when adding a new one.
  const [editing, setEditing] = useState<DependantItem | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState("");
  // "Other" only for older profiles being edited; it can't be picked.
  const [relationship, setRelationship] = useState<DependantRelationship | "Other">("Son");
  const [isGuardian, setIsGuardian] = useState(false);

  const resetForm = () => {
    setEditing(null);
    setFirstName("");
    setLastName("");
    setDob("");
    setRelationship("Son");
    setIsGuardian(false);
  };

  const openAdd = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEdit = (dep: DependantItem) => {
    setEditing(dep);
    setFirstName(dep.firstName);
    setLastName(dep.lastName);
    setDob(String(dep.dob).slice(0, 10));
    setRelationship(dep.relationship);
    setModalVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    if (!firstName.trim() || !lastName.trim() || !dob.trim()) {
      Alert.alert("Missing Fields", "Please complete all required fields for your child/dependant.");
      return;
    }
    const updates = changedDependantFields(editing, { firstName, lastName, dob, relationship });

    if (Object.keys(updates).length === 0) {
      setModalVisible(false);
      resetForm();
      return;
    }

    try {
      await updateDependant.mutateAsync({ id: editing.id, updates });
      setModalVisible(false);
      resetForm();
      Alert.alert("Profile Updated", `${firstName.trim()}'s details have been saved.`);
    } catch (err: unknown) {
      // The server explains age refusals in plain words.
      Alert.alert(
        "Could not save changes",
        err instanceof Error && err.message ? err.message : "Could not update the dependant profile."
      );
    }
  };

  const handleAdd = async () => {
    if (!firstName || !lastName || !dob) {
      Alert.alert("Missing Fields", "Please complete all required fields for your child/dependant.");
      return;
    }
    if (!isGuardian) {
      Alert.alert("Confirm parental responsibility", "Confirm you are this child's parent or legal guardian.");
      return;
    }
    if (relationship === "Other") {
      Alert.alert("Missing Fields", "Please choose the child's relationship to you.");
      return;
    }

    try {
      await addDependant.mutateAsync({
        firstName,
        lastName,
        dob,
        relationship,
        consentSigned: true,
      });

      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // optional
      }

      setModalVisible(false);
      resetForm();
      Alert.alert("Child Profile Linked", `${firstName}'s profile has been linked to your account.`);
    } catch (err: unknown) {
      // The server explains age and guardian refusals in plain words.
      Alert.alert("Could not add child", (err instanceof Error && err.message) || "Could not link dependant profile.");
    }
  };

  const handleRemove = (id: string, name: string) => {
    Alert.alert("Unlink Dependant?", `Are you sure you want to unlink ${name}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Unlink",
        style: "destructive",
        onPress: async () => {
          try {
            await removeDependant.mutateAsync(id);
            try {
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch {
              // optional
            }
          } catch {
            Alert.alert("Error", "Could not unlink profile.");
          }
        },
      },
    ]);
  };

  // Until the list has loaded (or if it can't), don't say "No linked dependants":
  // a parent could add the same child again.
  if (isLoading) {
    return <FormFrame title="Dependants & family"><FormLoading label="Loading your dependants" /></FormFrame>;
  }
  if (isError && dependantsData === undefined) {
    return (
      <FormFrame title="Dependants & family">
        <FormLoadError message="We couldn't load your dependants. Check your connection and try again." onRetry={() => refetch()} />
      </FormFrame>
    );
  }

  return (
    <FormFrame
      title="Dependants & family"
      summary="Manage linked dental appointments and pediatric records for children under 16 where you hold legal parental responsibility."
    >
      {/* Wise "Recipients" (Mobbin b3256c9e): the add action is the first row
          (outlined + circle, title, chevron), then a grey caption over a
          hairline and one flat row per person with an initials circle. */}
      {dependants.length > 0 ? (
        <View style={styles.addRow}>
          <ListRow
            inset="flush"
            title="Add child / dependant profile"
            left={<IconTile icon="plus" />}
            chevron
            onPress={openAdd}
          />
        </View>
      ) : null}
      {dependants.length > 0 ? (
        <View style={styles.caption}>
          <ThemedText variant="overline">Linked children</ThemedText>
        </View>
      ) : null}
      <View style={dependants.length > 0 ? styles.listAfterCaption : styles.list}>
        {dependants.length === 0 ? (
          <EmptyState
            illustration="family"
            heading="No linked dependants"
            body="Add children under 16 where you hold legal parental responsibility to manage their bookings and pediatric records."
            actionLabel="Add child / dependant"
            onAction={openAdd}
            icon="profile"
          />
        ) : (
          dependants.map((dep) => {
            const age = Math.floor(
              (Date.now() - new Date(dep.dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000)
            );

            return (
              <View key={dep.id} style={styles.depRow}>
                <View style={styles.depTop}>
                  <View style={styles.avatarCircle}>
                    <ThemedText style={styles.avatarInitial}>{`${dep.firstName[0] ?? ""}${dep.lastName[0] ?? ""}`.toUpperCase()}</ThemedText>
                  </View>
                  <View style={styles.depInfo}>
                    <ThemedText style={styles.depName}>{`${dep.firstName} ${dep.lastName}`}</ThemedText>
                    <ThemedText style={styles.muted}>{`${dep.relationship} · Age ${age}`}</ThemedText>
                    <ThemedText style={styles.muted}>Date of Birth: {calendarDateLabel(String(dep.dob))}</ThemedText>
                    <ThemedText style={[styles.consentText, { color: dep.consentSigned ? colors.success : colors.warning }]}>
                      {dep.consentSigned ? "Parental consent active" : "Consent pending"}
                    </ThemedText>
                  </View>
                </View>
                {/* Small grey pills, like Wise's row "Edit" pills */}
                <View style={styles.depActions}>
                  <RowPill title="Edit" accessibilityLabel={`Edit ${dep.firstName}'s details`} onPress={() => openEdit(dep)} />
                  <RowPill title="Unlink" accessibilityLabel={`Unlink ${dep.firstName}`} destructive onPress={() => handleRemove(dep.id, dep.firstName)} />
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Full screen, so the keyboard never covers the save button */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setModalVisible(false)}
      >
        <FormFrame
          title={editing ? "Edit child profile" : "Add child profile"}
          onBack={() => setModalVisible(false)}
          footer={
            editing ? (
              <Button
                title={updateDependant.isPending ? "Saving..." : "Save changes"}
                onPress={handleSaveEdit}
                disabled={updateDependant.isPending || !firstName || !lastName || !dob}
                loading={updateDependant.isPending}
              />
            ) : (
              <Button
                title={addDependant.isPending ? "Linking..." : "Link profile"}
                onPress={handleAdd}
                disabled={addDependant.isPending || !firstName || !lastName || !isGuardian}
                loading={addDependant.isPending}
              />
            )
          }
        >
          <View style={styles.modalContent}>
            <Input
              label="Child's first name *"
              placeholder="e.g. Leo"
              value={firstName}
              onChangeText={setFirstName}
            />

            <Input
              label="Child's last name *"
              placeholder="e.g. Jenkins"
              value={lastName}
              onChangeText={setLastName}
            />

            <Input
              label="Date of birth (YYYY-MM-DD) *"
              placeholder="e.g. 2018-06-15"
              value={dob}
              onChangeText={setDob}
            />

            <View style={styles.relSection} accessibilityRole="radiogroup" accessibilityLabel="Relationship">
              <ThemedText style={styles.relLabel}>Relationship *</ThemedText>
              <View style={styles.relPills}>
                {RELATIONSHIPS.map((r) => (
                  <TouchableOpacity accessibilityRole="radio" accessibilityLabel={r} accessibilityState={{ selected: relationship === r, checked: relationship === r }}
                    key={r}
                    onPress={() => setRelationship(r)}
                    style={[styles.relPill, relationship === r && styles.relPillActive]}
                  >
                    <ThemedText style={[styles.relPillText, relationship === r && styles.relPillTextActive]}>{r}</ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {editing ? null : (
            <TouchableOpacity accessibilityLabel="I am this child's parent or legal guardian"
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isGuardian }}
              onPress={() => setIsGuardian((v) => !v)}
              style={styles.guardianRow}
            >
              <CheckboxMark checked={isGuardian} />
              <ThemedText style={styles.guardianText}>
                I am this child's parent or legal guardian. Children must be under 16; young people aged 16 or over
                can create their own account.
              </ThemedText>
            </TouchableOpacity>
            )}
          </View>
        </FormFrame>
      </Modal>
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  addRow: { marginTop: spacing.md },
  caption: {
    borderBottomColor: colors.separator,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  listAfterCaption: { marginTop: spacing.xxs },
  avatarCircle: {
    alignItems: "center",
    borderColor: colors.separator,
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  avatarInitial: { fontSize: 18, lineHeight: 24, fontWeight: "600", color: colors.label },
  consentText: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  depActions: { flexDirection: "row", gap: spacing.xs, paddingLeft: 64, paddingTop: spacing.xs },
  depInfo: { flex: 1, gap: 2 },
  depName: { fontSize: 16, lineHeight: 24, fontWeight: "600", color: colors.label },
  depRow: { paddingVertical: spacing.md },
  depTop: { alignItems: "center", flexDirection: "row", gap: 16 },
  guardianRow: { alignItems: "flex-start", flexDirection: "row", gap: spacing.sm },
  guardianText: { color: colors.secondaryLabel, flex: 1, fontSize: 14, lineHeight: 20 },
  list: { marginTop: 24 },
  modalContent: { gap: spacing.lg, marginTop: 24 },
  muted: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  relLabel: { color: colors.label, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  // Wise choice chip: outlined white pill; the chosen one fills.
  relPill: {
    backgroundColor: colors.background,
    borderColor: colors.inputUnderline,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 40,
    paddingHorizontal: 16,
  },
  relPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  relPillText: { color: colors.label, fontSize: 14, fontWeight: "600", lineHeight: 20 },
  relPillTextActive: { color: colors.onAccent, fontWeight: "700" },
  relPills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  relSection: { gap: spacing.xs },
});
