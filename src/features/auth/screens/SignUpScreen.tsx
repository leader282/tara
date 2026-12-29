import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Linking, Pressable, StyleSheet, type TextInput, View } from "react-native";

import { AppText, Button, InlineMessage, OptionCard } from "@/components/ui";
import { AuthFooterLink } from "@/features/auth/components/AuthFooterLink";
import { AuthScreenLayout } from "@/features/auth/components/AuthScreenLayout";
import { ControlledTextField } from "@/features/auth/components/ControlledTextField";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { signUpSchema, type SignUpInput } from "@/features/auth/schemas";
import { PRIVACY_POLICY_URL, TERMS_URL } from "@/features/settings/privacyLinks";
import { toAuthActionMessage } from "@/lib/errors/authErrorMessages";
import { spacing } from "@/theme/tokens";

const checkEmailMessage =
  "Check your email to confirm your account. After confirmation, sign in to continue.";

export function SignUpScreen() {
  const { signUp } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);

  const { control, handleSubmit, reset, formState } = useForm<SignUpInput>({
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
    },
    mode: "onChange",
    resolver: zodResolver(signUpSchema),
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      setSubmitError(null);
      setNotice(null);

      const result = await signUp(values);

      if (result.requiresEmailConfirmation) {
        setNotice(checkEmailMessage);
        reset({
          email: values.email,
          password: "",
          confirmPassword: "",
        });
      }
    } catch (error) {
      setSubmitError(toAuthActionMessage(error));
    }
  });

  return (
    <AuthScreenLayout
      footer={
        <AuthFooterLink
          href="/(auth)/sign-in"
          linkLabel="Sign in"
          prompt="Already have an account?"
        />
      }
      subtitle="Create your account for Tara. It only takes a minute."
      title="Create your account"
    >
      <View style={styles.fields}>
        <ControlledTextField
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          control={control}
          keyboardType="email-address"
          label="Email"
          leftIcon="mail-outline"
          name="email"
          onSubmitEditing={() => passwordRef.current?.focus()}
          placeholder="you@example.com"
          returnKeyType="next"
          submitBehavior="submit"
          textContentType="emailAddress"
        />
        <ControlledTextField
          accessibilityLabel="Password"
          autoCapitalize="none"
          autoComplete="new-password"
          autoCorrect={false}
          control={control}
          helperText="At least 8 characters."
          label="Password"
          leftIcon="lock-closed-outline"
          name="password"
          onSubmitEditing={() => confirmPasswordRef.current?.focus()}
          placeholder="Create a password"
          ref={passwordRef}
          returnKeyType="next"
          secureTextEntry
          submitBehavior="submit"
          textContentType="newPassword"
        />
        <ControlledTextField
          accessibilityLabel="Confirm password"
          autoCapitalize="none"
          autoCorrect={false}
          control={control}
          label="Confirm password"
          leftIcon="shield-checkmark-outline"
          name="confirmPassword"
          onSubmitEditing={() => {
            if (formState.isValid && acceptedTerms) {
              void onSubmit();
            }
          }}
          placeholder="Re-enter your password"
          ref={confirmPasswordRef}
          returnKeyType="go"
          secureTextEntry
          textContentType="password"
        />
      </View>

      <View style={styles.terms}>
        <OptionCard
          indicator="check"
          label="I'm 18 or older and agree to the Terms and Privacy Policy"
          onPress={() => setAcceptedTerms((current) => !current)}
          selected={acceptedTerms}
        />
        <View style={styles.termsLinks}>
          <Pressable accessibilityRole="link" hitSlop={10} onPress={() => void Linking.openURL(TERMS_URL)}>
            <AppText color="primaryStrong" variant="label">
              Read the terms
            </AppText>
          </Pressable>
          <Pressable accessibilityRole="link" hitSlop={10} onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}>
            <AppText color="primaryStrong" variant="label">
              Privacy policy
            </AppText>
          </Pressable>
        </View>
      </View>

      {notice ? <InlineMessage message={notice} title="Almost there" tone="success" /> : null}

      {submitError ? <InlineMessage message={submitError} tone="danger" /> : null}

      <Button
        disabled={!formState.isValid || !acceptedTerms || formState.isSubmitting}
        loading={formState.isSubmitting}
        onPress={onSubmit}
        title="Create account"
      />
    </AuthScreenLayout>
  );
}

const styles = StyleSheet.create({
  fields: {
    gap: spacing.lg,
  },
  terms: {
    gap: spacing.md,
  },
  termsLinks: {
    flexDirection: "row",
    gap: spacing.xl,
    justifyContent: "center",
  },
});
