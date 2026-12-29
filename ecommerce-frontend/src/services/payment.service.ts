import { PAYMENT_ENDPOINTS } from "../constants/payment.constants";
import type {
  CreatePaymentInput,
  InitiateRefundInput,
  ListAdminPaymentsParams,
  PaymentCheckoutSession,
  PaymentDetail,
  PaymentListDataResponse,
  PaymentListResponse,
  PaymentMutationResponse,
  PaymentProviderListResponse,
  PaymentProviderOption,
  PaymentSummary,
  ReconciliationResult,
  Refund,
  VerifyPaymentInput,
} from "../types/payment";
import { api } from "./api";

function cleanParams<T extends object>(params: T): Partial<T> {
  const result: Partial<T> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      (result as Record<string, unknown>)[key] = value;
    }
  }
  return result;
}

export const paymentService = {
  async listAvailableProviders(): Promise<PaymentProviderOption[]> {
    const { data } = await api.get<PaymentProviderListResponse>(
      PAYMENT_ENDPOINTS.PROVIDERS,
    );
    return data.data;
  },

  async createPayment(
    payload: CreatePaymentInput,
  ): Promise<PaymentMutationResponse<PaymentCheckoutSession>> {
    const { data } = await api.post<
      PaymentMutationResponse<PaymentCheckoutSession>
    >(PAYMENT_ENDPOINTS.CREATE, payload);
    return data;
  },

  async listMyOrderPayments(orderId: string): Promise<PaymentSummary[]> {
    const { data } = await api.get<PaymentListDataResponse<PaymentSummary>>(
      PAYMENT_ENDPOINTS.BY_ORDER(orderId),
    );
    return data.data;
  },

  async getMyPaymentById(paymentId: string): Promise<PaymentDetail> {
    const { data } = await api.get<PaymentDetail>(
      PAYMENT_ENDPOINTS.BY_ID(paymentId),
    );
    return data;
  },

  async verifyPayment(
    paymentId: string,
    payload: VerifyPaymentInput,
  ): Promise<PaymentMutationResponse<PaymentDetail>> {
    const { data } = await api.post<PaymentMutationResponse<PaymentDetail>>(
      PAYMENT_ENDPOINTS.VERIFY(paymentId),
      payload,
    );
    return data;
  },

  async listAdminPayments(
    params: ListAdminPaymentsParams = {},
  ): Promise<PaymentListResponse> {
    const { data } = await api.get<PaymentListResponse>(
      PAYMENT_ENDPOINTS.ADMIN_LIST,
      { params: cleanParams(params) },
    );
    return data;
  },

  async getAdminPaymentById(paymentId: string): Promise<PaymentDetail> {
    const { data } = await api.get<PaymentDetail>(
      PAYMENT_ENDPOINTS.ADMIN_DETAIL(paymentId),
    );
    return data;
  },

  async listRefundsForPayment(paymentId: string): Promise<Refund[]> {
    const { data } = await api.get<PaymentListDataResponse<Refund>>(
      PAYMENT_ENDPOINTS.ADMIN_REFUNDS(paymentId),
    );
    return data.data;
  },

  async initiateRefund(
    paymentId: string,
    payload: InitiateRefundInput,
  ): Promise<PaymentMutationResponse<Refund>> {
    const { data } = await api.post<PaymentMutationResponse<Refund>>(
      PAYMENT_ENDPOINTS.ADMIN_REFUNDS(paymentId),
      payload,
    );
    return data;
  },

  async reconcilePayments(): Promise<
    PaymentMutationResponse<ReconciliationResult>
  > {
    const { data } = await api.post<
      PaymentMutationResponse<ReconciliationResult>
    >(PAYMENT_ENDPOINTS.ADMIN_RECONCILE, {});
    return data;
  },
};
