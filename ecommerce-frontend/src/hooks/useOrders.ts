import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ORDERS_QUERY_KEYS } from "../constants/orders.constants";
import {
  cancelOrderSchema,
  updateOrderStatusSchema,
} from "../schemas/orders.schema";
import { ordersService } from "../services/orders.service";
import { useAuthStore } from "../store/auth.store";
import type {
  AdminOrderDetail,
  CancelOrderInput,
  ListAdminOrdersParams,
  ListMyOrdersParams,
  OrderDetail,
  UpdateOrderStatusInput,
} from "../types/orders";

export function useMyOrders(params: ListMyOrdersParams = {}) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: ORDERS_QUERY_KEYS.customerList(params),
    queryFn: () => ordersService.listMyOrders(params),
    enabled: Boolean(accessToken),
  });
}

export function useMyOrderById(orderId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: ORDERS_QUERY_KEYS.customerDetail(orderId),
    queryFn: () => ordersService.getMyOrderById(orderId),
    enabled: Boolean(accessToken) && orderId.length > 0,
  });
}

export function useCancelMyOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      orderId,
      reason,
    }: { orderId: string } & CancelOrderInput) => {
      const normalized = reason?.trim() ? { reason: reason.trim() } : {};
      const parsed = cancelOrderSchema.parse(normalized);
      return ordersService.cancelMyOrder(orderId, parsed);
    },
    onSuccess: async (response, variables) => {
      queryClient.setQueryData<OrderDetail>(
        ORDERS_QUERY_KEYS.customerDetail(variables.orderId),
        response.data,
      );
      await queryClient.invalidateQueries({
        queryKey: ORDERS_QUERY_KEYS.customerAll,
      });
    },
  });
}

export function useAdminOrders(params: ListAdminOrdersParams = {}) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: ORDERS_QUERY_KEYS.adminList(params),
    queryFn: () => ordersService.listAdminOrders(params),
    enabled: Boolean(accessToken),
  });
}

export function useAdminOrderById(orderId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: ORDERS_QUERY_KEYS.adminDetail(orderId),
    queryFn: () => ordersService.getAdminOrderById(orderId),
    enabled: Boolean(accessToken) && orderId.length > 0,
  });
}

export function useUpdateAdminOrderStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      orderId,
      status,
      reason,
    }: { orderId: string } & UpdateOrderStatusInput) => {
      const normalized = reason?.trim()
        ? { status, reason: reason.trim() }
        : { status };
      const parsed = updateOrderStatusSchema.parse(normalized);
      return ordersService.updateAdminOrderStatus(orderId, parsed);
    },
    onSuccess: async (response, variables) => {
      queryClient.setQueryData<AdminOrderDetail>(
        ORDERS_QUERY_KEYS.adminDetail(variables.orderId),
        response.data,
      );
      await queryClient.invalidateQueries({
        queryKey: ORDERS_QUERY_KEYS.adminAll,
      });
    },
  });
}

export function useCancelAdminOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      orderId,
      reason,
    }: { orderId: string } & CancelOrderInput) => {
      const normalized = reason?.trim() ? { reason: reason.trim() } : {};
      const parsed = cancelOrderSchema.parse(normalized);
      return ordersService.cancelAdminOrder(orderId, parsed);
    },
    onSuccess: async (response, variables) => {
      queryClient.setQueryData<AdminOrderDetail>(
        ORDERS_QUERY_KEYS.adminDetail(variables.orderId),
        response.data,
      );
      await queryClient.invalidateQueries({
        queryKey: ORDERS_QUERY_KEYS.adminAll,
      });
    },
  });
}
