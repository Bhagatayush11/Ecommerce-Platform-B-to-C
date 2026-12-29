import { useQuery } from "@tanstack/react-query";
import { PAYMENTS_QUERY_KEYS } from "../constants/payment.constants";
import { paymentService } from "../services/payment.service";
import type { PaymentProviderOption } from "../types/payment";

export function usePaymentMethods(currency?: string) {
  const query = useQuery({
    queryKey: PAYMENTS_QUERY_KEYS.providers,
    queryFn: () => paymentService.listAvailableProviders(),
    staleTime: 60_000,
  });

  const normalizedCurrency = currency?.trim().toUpperCase();
  const providers: PaymentProviderOption[] = query.data ?? [];
  const enabledProviders = providers.filter((provider) => {
    if (!provider.enabled) return false;
    if (!normalizedCurrency) return true;
    return provider.supportedCurrencies.includes(normalizedCurrency);
  });

  return {
    ...query,
    providers,
    enabledProviders,
  };
}
