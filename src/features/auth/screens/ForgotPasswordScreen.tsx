import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button, InlineMessage } from "@/components/ui";
import { requestPasswordReset } from "@/features/auth/api/authApi";
import { AuthFooterLink } from "@/features/auth/components/AuthFooterLink";
import { AuthScreenLayout } from "@/features/auth/components/AuthScreenLayout";
import { ControlledTextField } from "@/features/auth/components/ControlledTextField";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/features/auth/schemas";
import { toAuthActionMessage } from "@/lib/errors/authErrorMessages";

export function ForgotPasswordScreen() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { control, handleSubmit, formState } = useForm<ForgotPasswordInput>({
    defaultValues: { email: "" },
    mode: "onChange",
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    try {
      setSubmitError(null);
      setSentTo(null);
      await requestPasswordReset(email);
      setSentTo(email);
    } catch (error) {
      setSubmitError(toAuthActionMessage(error));
    }
  });

  return (
    <AuthScreenLayout
      footer={<AuthFooterLink href="/(auth)/sign-in" linkLabel="Sign in" prompt="Remembered it?" />}
      subtitle="We'll email you a link to choose a new one."
      title="Forgot password"
    >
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
        onSubmitEditing={() => void onSubmit()}
        placeholder="you@example.com"
        returnKeyType="send"
        textContentType="emailAddress"
      />

      {sentTo ? (
        <InlineMessage
          message={`If there's an account for ${sentTo}, a link is on its way. Open it on this phone.`}
          title="Check your email"
          tone="success"
        />
      ) : null}
      {submitError ? <InlineMessage message={submitError} tone="danger" /> : null}

      <Button
        disabled={!formState.isValid || formState.isSubmitting}
        loading={formState.isSubmitting}
        onPress={onSubmit}
        title="Email me a link"
      />
    </AuthScreenLayout>
  );
}
