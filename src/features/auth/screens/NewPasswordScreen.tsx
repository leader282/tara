import { zodResolver } from "@hookform/resolvers/zod";
import { Redirect, router } from "expo-router";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { StyleSheet, type TextInput, View } from "react-native";

import { useToast } from "@/components/feedback/ToastProvider";
import { Button, GateLoadingScreen, InlineMessage } from "@/components/ui";
import { updatePassword } from "@/features/auth/api/authApi";
import { AuthScreenLayout } from "@/features/auth/components/AuthScreenLayout";
import { ControlledTextField } from "@/features/auth/components/ControlledTextField";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { newPasswordSchema, type NewPasswordInput } from "@/features/auth/schemas";
import { toAuthActionMessage } from "@/lib/errors/authErrorMessages";
import { spacing } from "@/theme/tokens";

export function NewPasswordScreen() {
  const { isAuthenticated, isInitializing } = useAuth();
  const toast = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const confirmRef = useRef<TextInput>(null);

  const { control, handleSubmit, formState } = useForm<NewPasswordInput>({
    defaultValues: { password: "", confirmPassword: "" },
    mode: "onChange",
    resolver: zodResolver(newPasswordSchema),
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    try {
      setSubmitError(null);
      await updatePassword(password);
      toast.show({ tone: "success", title: "Password changed", message: "Use it the next time you sign in." });
      router.replace("/");
    } catch (error) {
      setSubmitError(toAuthActionMessage(error));
    }
  });

  if (isInitializing) {
    return <GateLoadingScreen label="Loading Tara..." />;
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <AuthScreenLayout subtitle="Pick something you don't use anywhere else." title="Choose a new password">
      <View style={styles.fields}>
        <ControlledTextField
          accessibilityLabel="New password"
          autoCapitalize="none"
          autoComplete="new-password"
          autoCorrect={false}
          control={control}
          helperText="At least 8 characters."
          label="New password"
          leftIcon="lock-closed-outline"
          name="password"
          onSubmitEditing={() => confirmRef.current?.focus()}
          returnKeyType="next"
          secureTextEntry
          submitBehavior="submit"
          textContentType="newPassword"
        />
        <ControlledTextField
          accessibilityLabel="Confirm new password"
          autoCapitalize="none"
          autoCorrect={false}
          control={control}
          label="Confirm new password"
          leftIcon="shield-checkmark-outline"
          name="confirmPassword"
          onSubmitEditing={() => void onSubmit()}
          ref={confirmRef}
          returnKeyType="go"
          secureTextEntry
          textContentType="newPassword"
        />
      </View>

      {submitError ? <InlineMessage message={submitError} tone="danger" /> : null}

      <Button
        disabled={!formState.isValid || formState.isSubmitting}
        loading={formState.isSubmitting}
        onPress={onSubmit}
        title="Save password"
      />
      <Button onPress={() => router.replace("/")} title="Not now" variant="ghost" />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  fields: {
    gap: spacing.lg,
  },
});
