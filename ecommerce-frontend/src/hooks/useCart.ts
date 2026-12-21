import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CART_QUERY_KEY } from "../constants/cart.constants";
import {
  addCartItemSchema,
  createOrderSchema,
  updateCartItemSchema,
} from "../schemas/cart.schema";
import { cartService } from "../services/cart.service";
import { orderService } from "../services/order.service";
import { useAuthStore } from "../store/auth.store";
import type {
  AddCartItemInput,
  Cart,
  CreateOrderInput,
  UpdateCartItemInput,
} from "../types/cart";

export function useCanAccessCart(): boolean {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  if (!accessToken) return false;
  if (!user?.roles || user.roles.length === 0) return true;

  return user.roles.some(({ role }) => role.name === "USER");
}

export function useCart() {
  const canAccessCart = useCanAccessCart();

  return useQuery({
    queryKey: CART_QUERY_KEY,
    queryFn: cartService.getCart,
    enabled: canAccessCart,
  });
}

export function useAddToCart() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: AddCartItemInput) => {
      const parsed = addCartItemSchema.parse(input);
      return cartService.addItem(parsed);
    },
    onSuccess: (response) => {
      queryClient.setQueryData<Cart>(CART_QUERY_KEY, response.data);
      void queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
}

export function useUpdateCartItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      productId,
      quantity,
    }: { productId: string } & UpdateCartItemInput) => {
      const parsed = updateCartItemSchema.parse({ quantity });
      return cartService.updateItem(productId, parsed);
    },
    onSuccess: (response) => {
      queryClient.setQueryData<Cart>(CART_QUERY_KEY, response.data);
      void queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
}

export function useRemoveCartItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (productId: string) => cartService.removeItem(productId),
    onSuccess: (response) => {
      queryClient.setQueryData<Cart>(CART_QUERY_KEY, response.data);
      void queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
}

export function useClearCart() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cartService.clearCart,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateOrderInput) => {
      const parsed = createOrderSchema.parse(input);
      return orderService.createOrder(parsed);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
    },
  });
}
