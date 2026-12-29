import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ORDERS_QUERY_KEYS } from "../constants/orders.constants";
import {
  PAYMENT_CONSTANTS,
  PAYMENTS_QUERY_KEYS,
  TERMINAL_PAYMENT_STATUSES,
} from "../constants/payment.constants";
import { paymentService } from "../services/payment.service";
import type {
  CreatePaymentInput,
  PaymentDetail,
  VerifyPaymentInput,
} from "../types/payment";

export function useCreatePayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreatePaymentInput) =>
      paymentService.createPayment(payload),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({
        queryKey: PAYMENTS_QUERY_KEYS.byOrder(variables.orderId),
      });
    },
  });
}

export function useVerifyPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      paymentId,
      payload,
    }: {
      paymentId: string;
      payload: VerifyPaymentInput;
    }) => paymentService.verifyPayment(paymentId, payload),
    onSuccess: (response) => {
      const payment = response.data;
      queryClient.setQueryData(
        PAYMENTS_QUERY_KEYS.detail(payment.id),
        payment,
      );
      void queryClient.invalidateQueries({
        queryKey: PAYMENTS_QUERY_KEYS.byOrder(payment.orderId),
      });
      void queryClient.invalidateQueries({
        queryKey: ORDERS_QUERY_KEYS.customerDetail(payment.orderId),
      });
      void queryClient.invalidateQueries({
        queryKey: ORDERS_QUERY_KEYS.customerAll,
      });
    },
  });
}

export function useMyOrderPayments(orderId: string) {
  return useQuery({
    queryKey: PAYMENTS_QUERY_KEYS.byOrder(orderId),
    queryFn: () => paymentService.listMyOrderPayments(orderId),
    enabled: Boolean(orderId),
  });
}

export function useMyPaymentById(paymentId: string) {
  return useQuery({
    queryKey: PAYMENTS_QUERY_KEYS.detail(paymentId),
    queryFn: () => paymentService.getMyPaymentById(paymentId),
    enabled: Boolean(paymentId),
  });
}

interface UsePaymentPollingOptions {
  paymentId: string;
  enabled: boolean;
  intervalMs?: number;
  maxAttempts?: number;
  onTerminal?: (payment: PaymentDetail) => void;
}

/**
 * Controlled polling for payments awaiting webhook or provider confirmation.
 * Stops automatically when a terminal status is reached or maxAttempts expires.
 */
export function usePaymentStatusPolling({
  paymentId,
  enabled,
  intervalMs = PAYMENT_CONSTANTS.POLL_INTERVAL_MS,
  maxAttempts = PAYMENT_CONSTANTS.POLL_MAX_ATTEMPTS,
  onTerminal,
}: UsePaymentPollingOptions) {
  const [attempts, setAttempts] = useState(0);
  const [exhausted, setExhausted] = useState(false);
  const terminalNotifiedRef = useRef<string | null>(null);
  const onTerminalRef = useRef(onTerminal);

  useEffect(() => {
    onTerminalRef.current = onTerminal;
  }, [onTerminal]);

  const query = useQuery({
    queryKey: PAYMENTS_QUERY_KEYS.detail(paymentId),
    queryFn: async () => {
      setAttempts((count) => count + 1);
      return paymentService.getMyPaymentById(paymentId);
    },
    enabled: Boolean(paymentId) && enabled && !exhausted,
    refetchInterval: (q) => {
      if (!enabled || exhausted) return false;
      const status = q.state.data?.status;
      if (status && TERMINAL_PAYMENT_STATUSES.includes(status)) return false;
      if (attempts >= maxAttempts) return false;
      return intervalMs;
    },
    retry: 2,
  });

  useEffect(() => {
    if (!enabled) return;
    const data = query.data;
    if (data && TERMINAL_PAYMENT_STATUSES.includes(data.status)) {
      if (terminalNotifiedRef.current !== data.id) {
        terminalNotifiedRef.current = data.id;
        onTerminalRef.current?.(data);
      }
      return;
    }
    if (attempts >= maxAttempts && !exhausted) {
      setExhausted(true);
    }
  }, [attempts, enabled, exhausted, maxAttempts, query.data]);

  const resetPolling = () => {
    setAttempts(0);
    setExhausted(false);
    terminalNotifiedRef.current = null;
    void query.refetch();
  };

  return {
    ...query,
    attempts,
    maxAttempts,
    exhausted,
    resetPolling,
  };
}
