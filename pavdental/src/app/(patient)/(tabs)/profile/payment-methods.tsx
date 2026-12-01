import { useState } from "react";
import { View, StyleSheet, Alert, Modal, ActivityIndicator, TouchableOpacity } from "react-native";
import * as Haptics from "expo-haptics";
import { CardField, useStripe, CardFieldInput } from "@stripe/stripe-react-native";
import { ThemedText, Badge, Button, AppIcon, EmptyState, FormFrame, FormLoadError, FormLoading } from "@/components";
import {
  usePaymentMethods,
  useRemovePaymentMethodMutation,
  useSetDefaultPaymentMethodMutation,
} from "@/features/account/account-hooks";
import { accountApi } from "@/features/account/account-api";
import { colors, spacing } from "@/theme";
import { useQueryClient } from "@tanstack/react-query";

export default function PaymentMethodsScreen() {
  const { data: paymentMethodsData, isLoading, isError, refetch } = usePaymentMethods();
  const paymentMethods = paymentMethodsData ?? [];
  const removeMethod = useRemovePaymentMethodMutation();
  const setDefault = useSetDefaultPaymentMethodMutation();
  const { confirmSetupIntent } = useStripe();
  const queryClient = useQueryClient();

  const [modalVisible, setModalVisible] = useState(false);
  const [cardDetails, setCardDetails] = useState<CardFieldInput.Details | null>(null);
  const [cardHolder, setCardHolder] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleAddCard = async () => {
    if (!cardDetails?.complete) {
      Alert.alert("Incomplete Card", "Please enter all card details.");
      return;
    }

    setIsSaving(true);
    try {
      // 1. Ask the server for a SetupIntent client secret
      const { clientSecret, isMock } = await accountApi.createSetupIntent();

      // Local development runs Stripe in mock mode, which can't save a card:
      // say so rather than handing Stripe a secret it can't open.
      if (isMock) {
        Alert.alert(
          "Not available in test mode",
          "This server is running without Stripe keys, so cards can't be saved. Add Stripe test keys to the backend to try it."
        );
        setIsSaving(false);
        return;
      }

      // 2. Let Stripe tokenise the card — raw PAN never leaves the SDK
      const { setupIntent, error } = await confirmSetupIntent(clientSecret, {
        paymentMethodType: "Card",
        paymentMethodData: {
          billingDetails: cardHolder ? { name: cardHolder } : undefined,
        },
      });

      if (error) {
        Alert.alert("Card Error", error.message);
        setIsSaving(false);
        return;
      }

      // 3. Tell our server to store the resulting paymentMethodId. Without one
      // nothing was saved, so don't say it was.
      if (!setupIntent?.paymentMethodId) {
        throw new Error("Your card wasn't saved. Please try again.");
      }
      await accountApi.attachPaymentMethod(setupIntent.paymentMethodId);
      queryClient.invalidateQueries({ queryKey: ["payment-methods"] });

      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {
        // optional
      }

      setModalVisible(false);
      setCardDetails(null);
      setCardHolder("");
      Alert.alert("Card Added", "Your payment method has been saved securely.");
    } catch (err: unknown) {
      Alert.alert("Error", (err instanceof Error && err.message) || "Could not save payment card.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = (id: string, isDefault: boolean) => {
    if (isDefault && paymentMethods.length > 1) {
      Alert.alert("Cannot Remove Default", "Please set another payment method as default before removing this one.");
      return;
    }

    Alert.alert("Remove Payment Method?", "Are you sure you want to remove this card?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await removeMethod.mutateAsync(id);
            try {
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch {
              // optional
            }
          } catch {
            Alert.alert("Error", "Failed to remove payment card.");
          }
        },
      },
    ]);
  };

  const handleSetDefault = async (id: string) => {
    try {
      await setDefault.mutateAsync(id);
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // optional
      }
    } catch {
      Alert.alert("Error", "Could not update default card.");
    }
  };

  if (isLoading) {
    return <FormFrame title="Payment methods"><FormLoading label="Loading your saved cards" /></FormFrame>;
  }

  if (isError && paymentMethodsData === undefined) {
    return (
      <FormFrame title="Payment methods">
        <FormLoadError message="We couldn't load your saved cards. Check your connection and try again." onRetry={() => refetch()} />
      </FormFrame>
    );
  }

  return (
    <FormFrame
      title="Payment methods"
      summary={'Your saved cards appear when you pay a deposit, so you can pick one instead of typing it in. You can also tick "save card" while paying. Payments are handled by Stripe.'}
    >
      <View style={styles.cardsList}>
        {paymentMethods.length === 0 ? (
          <EmptyState
            illustration="payments"
            heading="No payment methods saved"
            body="Save a payment card for faster deposit checkout, or add one during your next booking."
            actionLabel="Add payment card"
            onAction={() => setModalVisible(true)}
            icon="creditCard"
          />
        ) : (
          paymentMethods.map((pm) => (
            <View key={pm.id} style={styles.cardRow}>
              <View style={styles.cardTop}>
                <View style={styles.brandIconWrap}>
                  <AppIcon name="creditCard" size={24} color={colors.ink} />
                </View>
                <View style={styles.cardInfo}>
                  <ThemedText style={styles.cardName}>{pm.brand.toUpperCase()} •••• {pm.last4}</ThemedText>
                  <ThemedText style={styles.cardExp}>
                    Expires {String(pm.expMonth).padStart(2, "0")}/{pm.expYear}
                  </ThemedText>
                </View>
                {pm.isDefault ? <Badge variant="success" label="Default" /> : null}
              </View>
              <View style={styles.cardActions}>
                {pm.isDefault ? null : (
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="Make this card the default" onPress={() => handleSetDefault(pm.id)} style={styles.linkTarget}>
                    <ThemedText style={styles.setDefaultText}>Make Default</ThemedText>
                  </TouchableOpacity>
                )}
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Remove card" onPress={() => handleRemove(pm.id, pm.isDefault)} style={styles.linkTarget}>
                  <ThemedText style={styles.deleteText}>Remove Card</ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>

      {paymentMethods.length > 0 ? (
        <View style={styles.addButton}>
          <Button
            title="Add payment method"
            icon={<AppIcon name="plus" size={18} color={colors.ink} />}
            variant="secondary"
            onPress={() => setModalVisible(true)}
          />
        </View>
      ) : null}

      {/* Add Card Modal: full screen so the keyboard never covers Save */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalRoot}>
        <FormFrame
          title="Add card"
          onBack={() => setModalVisible(false)}
          footer={
            <Button
              title={isSaving ? "Saving card..." : "Save card securely"}
              onPress={handleAddCard}
              disabled={isSaving || !cardDetails?.complete}
              loading={isSaving}
            />
          }
        >
          <View style={styles.modalContent}>
            <ThemedText style={styles.stripeNote}>
              Your card details are encrypted and tokenised by Stripe. Pav Dental never sees your card number.
            </ThemedText>

            {/* Stripe native card input — PCI-compliant */}
            <CardField
              postalCodeEnabled={false}
              placeholders={{ number: "4242 4242 4242 4242" }}
              cardStyle={{
                backgroundColor: colors.secondaryBackground as string,
                textColor: colors.label as string,
                placeholderColor: colors.secondaryLabel as string,
                borderColor: colors.separator as string,
                borderWidth: 1,
                borderRadius: 10,
              }}
              style={styles.cardField}
              onCardChange={(details) => setCardDetails(details)}
            />
          </View>
        </FormFrame>
        {isSaving && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={colors.ink} />
          </View>
        )}
        </View>
      </Modal>
    </FormFrame>
  );
}

const styles = StyleSheet.create({
  brandIconWrap: {
    alignItems: "center",
    borderColor: "#D6D6D3",
    borderRadius: 24,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  cardActions: {
    flexDirection: "row",
    gap: spacing.md,
    paddingLeft: 64,
  },
  cardExp: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
  cardField: {
    height: 50,
    marginVertical: spacing.xs,
    width: "100%",
  },
  cardInfo: { flex: 1, gap: 2 },
  cardName: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: colors.label },
  cardRow: { gap: 0, paddingVertical: spacing.xs },
  cardTop: {
    alignItems: "center",
    flexDirection: "row",
    gap: 16,
    minHeight: 64,
  },
  cardsList: { marginTop: 24 },
  addButton: { marginTop: spacing.md },
  deleteText: { color: colors.danger, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  linkTarget: { minHeight: 44, justifyContent: "center" },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.2)",
    justifyContent: "center",
  },
  modalRoot: { flex: 1 },
  modalContent: { gap: spacing.lg, marginTop: 24 },
  setDefaultText: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  stripeNote: { fontSize: 14, lineHeight: 20, color: colors.secondaryLabel },
});
