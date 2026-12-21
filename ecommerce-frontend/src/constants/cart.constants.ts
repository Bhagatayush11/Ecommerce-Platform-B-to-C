export const CART_CONSTANTS = {
  MIN_ITEM_QUANTITY: 1,
  MAX_ITEM_QUANTITY: 99,
  ID_MAX_LENGTH: 30,
  ORDER_NOTES_MAX_LENGTH: 500,
  ORDER_IDEMPOTENCY_KEY_MAX_LENGTH: 100,
} as const;

export const CART_QUERY_KEY = ["cart"] as const;

export const CART_MESSAGES = {
  PAGE_TITLE: "Shopping Cart",
  ITEM_ADDED: "Item added to your cart.",
  ITEM_UPDATED: "Cart quantity updated.",
  ITEM_REMOVED: "Item removed from your cart.",
  CART_CLEARED: "Your cart has been cleared.",
  EMPTY_TITLE: "Your cart is empty",
  EMPTY_DESCRIPTION:
    "Looks like you haven’t added any products yet. Explore our storefront to find something you’ll love.",
  CONTINUE_SHOPPING: "Continue Shopping",
  CLEAR_CART: "Clear cart",
  CLEAR_CART_CONFIRM_TITLE: "Clear shopping cart?",
  CLEAR_CART_CONFIRM_DESCRIPTION:
    "All items in your cart will be removed. You can always add them back later.",
  CHECKOUT_BUTTON: "Proceed to Checkout",
  UNAVAILABLE_CHECKOUT_WARNING:
    "Some items in your cart are unavailable or exceed available stock. Please update or remove them before checking out.",
  ORDER_CREATED_TITLE: "Order placed successfully",
  ORDER_CREATED_DESCRIPTION:
    "Your order has been created and your cart has been cleared.",
} as const;
