import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { AppText, Button, InlineMessage, OptionCard, TextField } from "@/components/ui";
import { REPORT_DETAILS_MAX_LENGTH, REPORT_REASONS, type ReportReason } from "@/features/account/constants";
import { usePartnerSafety } from "@/features/account/hooks/usePartnerSafety";
import { SettingsDangerZone } from "@/features/settings/components/SettingsDangerZone";
import { spacing } from "@/theme/tokens";

type ReportPartnerCardProps = {
  userId: string;
  onBlocked: () => void;
};

export function ReportPartnerCard({ userId, onBlocked }: ReportPartnerCardProps) {
  const safety = usePartnerSafety(userId);
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [block, setBlock] = useState(false);
  const [sent, setSent] = useState(false);

  const send = async (selected: ReportReason) => {
    try {
      const didBlock = await safety.report({ reason: selected, details, block });
      setIsOpen(false);
      setReason(null);
      setDetails("");
      setBlock(false);
      setSent(true);
      if (didBlock) {
        onBlocked();
      }
    } catch {
      // Shown from the hook.
    }
  };

  const handleSend = () => {
    if (!reason) {
      return;
    }
    if (!block) {
      void send(reason);
      return;
    }
    Alert.alert("Block your partner?", "Your shared space closes for both of you, and you can't be paired again unless you unblock them.", [
      { text: "Cancel", style: "cancel" },
      { text: "Report and block", style: "destructive", onPress: () => void send(reason) },
    ]);
  };

  return (
    <SettingsDangerZone
      description="Tell us if your partner has done something harmful. They aren't told who reported them."
      icon="flag-outline"
      title="Report or block"
    >
      {sent ? <InlineMessage message="Report sent. We'll look into it." tone="success" /> : null}
      {safety.errorMessage ? <InlineMessage message={safety.errorMessage} tone="danger" /> : null}

      {isOpen ? (
        <>
          {REPORT_REASONS.map((option) => (
            <OptionCard
              key={option.value}
              label={option.label}
              onPress={() => setReason(option.value)}
              selected={reason === option.value}
            />
          ))}
          <TextField
            label="What happened (optional)"
            maxLength={REPORT_DETAILS_MAX_LENGTH}
            multiline
            onChangeText={setDetails}
            showCount
            value={details}
          />
          <OptionCard
            description="Unpairs you and stops you being paired again"
            indicator="check"
            label="Also block them"
            onPress={() => setBlock((current) => !current)}
            selected={block}
          />
          <Button
            disabled={!reason || safety.isReporting}
            icon="flag-outline"
            loading={safety.isReporting}
            onPress={handleSend}
            title="Send report"
            variant="danger"
          />
          <Button onPress={() => setIsOpen(false)} title="Cancel" variant="ghost" />
        </>
      ) : (
        <Button
          icon="flag-outline"
          onPress={() => {
            setSent(false);
            setIsOpen(true);
          }}
          title="Report or block your partner"
          variant="outline"
        />
      )}

      {safety.blocked.map((account) => (
        <View key={account.blockedId} style={styles.blockedRow}>
          <AppText numberOfLines={1} style={styles.blockedName} variant="label">
            Blocked: {account.name}
          </AppText>
          <Button
            loading={safety.unblockingId === account.blockedId}
            onPress={() => safety.unblock(account.blockedId)}
            size="sm"
            title="Unblock"
            variant="outline"
          />
        </View>
      ))}
    </SettingsDangerZone>
  );
}

const styles = StyleSheet.create({
  blockedRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  blockedName: {
    flex: 1,
  },
});
