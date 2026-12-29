import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PAYMENTS_QUERY_KEYS } from "../constants/payment.constants";
import { paymentService } from "../services/payment.service";
import type {
  InitiateRefundInput,
  ListAdminPaymentsParams,
} from "../types/payment";

export function useAdminPayments(params: ListAdminPaymentsParams = {}) {
  return useQuery({
    queryKey: PAYMENTS_QUERY_KEYS.adminList(params),
    queryFn: () => paymentService.listAdminPayments(params),
    placeholderData: (previous) => previous,
  });
}

export function useAdminPaymentById(paymentId: string) {
  return useQuery({
    queryKey: PAYMENTS_QUERY_KEYS.adminDetail(paymentId),
    queryFn: () => paymentService.getAdminPaymentById(paymentId),
    enabled: Boolean(paymentId),
  });
}

export function useAdminPaymentRefunds(paymentId: string) {
  return useQuery({
    queryKey: PAYMENTS_QUERY_KEYS.adminRefunds(paymentId),
    queryFn: () => paymentService.listRefundsForPayment(paymentId),
    enabled: Boolean(paymentId),
  });
}

export function useInitiateRefund() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      paymentId,
      payload,
    }: {
      paymentId: string;
      payload: InitiateRefundInput;
    }) => paymentService.initiateRefund(paymentId, payload),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({
        queryKey: PAYMENTS_QUERY_KEYS.adminDetail(variables.paymentId),
      });
      void queryClient.invalidateQueries({
        queryKey: PAYMENTS_QUERY_KEYS.adminRefunds(variables.paymentId),
      });
      void queryClient.invalidateQueries({
        queryKey: PAYMENTS_QUERY_KEYS.adminAll,
      });
    },
  });
}

export function useReconcilePayments() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => paymentService.reconcilePayments(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: PAYMENTS_QUERY_KEYS.adminAll,
      });
    },
  });
}
