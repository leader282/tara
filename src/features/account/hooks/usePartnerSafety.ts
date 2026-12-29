import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getBlockedAccounts, reportPartner, unblockAccount } from "@/features/account/api/accountApi";
import { clearCoupleScopedQueries } from "@/features/account/hooks/useLeaveCouple";
import { toAccountActionMessage } from "@/lib/errors/accountErrorMessages";
import { queryKeys } from "@/lib/query/queryKeys";

export function usePartnerSafety(userId: string) {
  const queryClient = useQueryClient();
  const blockedKey = queryKeys.account.blocked(userId);
  const blocked = useQuery({ queryKey: blockedKey, queryFn: getBlockedAccounts });

  const report = useMutation({
    mutationFn: reportPartner,
    onSuccess: async (didBlock) => {
      if (!didBlock) {
        return;
      }
      await queryClient.invalidateQueries({ queryKey: blockedKey });
      await clearCoupleScopedQueries(userId, queryClient);
    },
  });

  const unblock = useMutation({
    mutationFn: unblockAccount,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: blockedKey }),
  });

  const error = report.error ?? unblock.error;

  return {
    blocked: blocked.data ?? [],
    report: report.mutateAsync,
    isReporting: report.isPending,
    unblock: unblock.mutate,
    unblockingId: unblock.isPending ? unblock.variables : null,
    errorMessage: error ? toAccountActionMessage(error) : null,
  };
}
