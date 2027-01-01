export const AUTH_SUCCESS_MESSAGES = {
  LOGGED_IN: "You have signed in successfully.",
  LOGGED_OUT: "You have signed out successfully.",
  REGISTERED: "Your account has been created successfully.",
  TOKEN_REFRESHED: "Your session has been refreshed successfully.",
} as const;

export const USER_SUCCESS_MESSAGES = {
  PROFILE_RETRIEVED: "Profile retrieved successfully.",
  PROFILE_UPDATED: "Profile updated successfully.",
  STATUS_UPDATED: "User status updated successfully.",
  USER_CREATED: "User created successfully.",
} as const;

export const ADDRESS_SUCCESS_MESSAGES = {
  CREATED: "Address added successfully.",
  DELETED: "Address deleted successfully",
  LIST_RETRIEVED: "Addresses retrieved successfully.",
  RETRIEVED: "Address retrieved successfully.",
  UPDATED: "Address updated successfully.",
} as const;

export const PRODUCT_SUCCESS_MESSAGES = {
  CREATED: "Product created successfully.",
  DELETED: "Product deleted successfully.",
  ARCHIVED: "Product archived successfully.",
  LIST_RETRIEVED: "Products retrieved successfully.",
  RETRIEVED: "Product retrieved successfully.",
  UPDATED: "Product updated successfully.",
} as const;

export const PRODUCT_IMAGE_SUCCESS_MESSAGES = {
  CREATED: "Product images uploaded successfully.",
  LIST_RETRIEVED: "Product images retrieved successfully.",
  RETRIEVED: "Product image retrieved successfully.",
  UPDATED: "Product image updated successfully.",
  PRIMARY_UPDATED: "Primary product image updated successfully.",
  REORDERED: "Product images reordered successfully.",
  DELETED: "Product image deleted successfully.",
} as const;

export const CATEGORY_SUCCESS_MESSAGES = {
  CREATED: "Product category created successfully.",
  DELETED: "Product category deleted successfully.",
  LIST_RETRIEVED: "Product categories retrieved successfully.",
  UPDATED: "Product category updated successfully.",
} as const;

export const CART_SUCCESS_MESSAGES = {
  CLEARED: "Cart cleared successfully.",
  ITEM_ADDED: "Item added to your cart.",
  ITEM_REMOVED: "Item removed from your cart.",
  ITEM_UPDATED: "Cart item updated successfully.",
  RETRIEVED: "Cart retrieved successfully.",
} as const;

export const WISHLIST_SUCCESS_MESSAGES = {
  ITEM_ADDED: "Item added to your wishlist.",
  ITEM_REMOVED: "Item removed from your wishlist.",
  RETRIEVED: "Wishlist retrieved successfully.",
} as const;

export const ORDER_SUCCESS_MESSAGES = {
  CANCELLED: "Order cancelled successfully.",
  CREATED: "Order placed successfully.",
  LIST_RETRIEVED: "Orders retrieved successfully.",
  RETRIEVED: "Order retrieved successfully.",
  HISTORY_RETRIEVED: "Order status history retrieved successfully.",
  STATUS_UPDATED: "Order status updated successfully.",
} as const;

export const PAYMENT_SUCCESS_MESSAGES = {
  INITIATED: "Payment initiated successfully.",
  COMPLETED: "Payment completed successfully.",
  REFUND_ISSUED: "Refund processed successfully.",
  VERIFIED: "Payment verified successfully.",
  RECONCILED: "Payment reconciliation completed.",
} as const;

export const COUPON_SUCCESS_MESSAGES = {
  APPLIED: "Coupon applied successfully.",
  CREATED: "Coupon created successfully.",
  DELETED: "Coupon deleted successfully.",
  UPDATED: "Coupon updated successfully.",
} as const;

export const INVENTORY_SUCCESS_MESSAGES = {
  STOCK_UPDATED: "Inventory updated successfully.",
  LIST_RETRIEVED: "Inventory records retrieved successfully.",
  RETRIEVED: "Inventory details retrieved successfully.",
  LOW_STOCK_RETRIEVED: "Low stock inventory retrieved successfully.",
  HISTORY_RETRIEVED: "Inventory transaction history retrieved successfully.",
  STOCK_ADDED: "Stock added successfully.",
  STOCK_REMOVED: "Stock removed successfully.",
  STOCK_ADJUSTED: "Inventory adjusted successfully.",
} as const;

export const REVIEW_SUCCESS_MESSAGES = {
  CREATED: "Review submitted successfully.",
  DELETED: "Review deleted successfully.",
  UPDATED: "Review updated successfully.",
} as const;

export const SHIPPING_SUCCESS_MESSAGES = {
  DETAILS_RETRIEVED: "Shipping details retrieved successfully.",
  STATUS_UPDATED: "Shipping status updated successfully.",
} as const;

export const BULK_IMPORT_SUCCESS_MESSAGES = {
  UPLOADED: "Import file uploaded and parsed successfully.",
  VALIDATED: "Import rows validated successfully.",
  CONFIRMED: "Bulk import confirmed and queued for processing.",
  JOB_RETRIEVED: "Bulk import job retrieved successfully.",
  PREVIEW_RETRIEVED: "Bulk import preview retrieved successfully.",
  RESULTS_RETRIEVED: "Bulk import results retrieved successfully.",
  HISTORY_RETRIEVED: "Bulk import history retrieved successfully.",
} as const;

export const PRODUCT_VARIANT_SUCCESS_MESSAGES = {
  ATTRIBUTE_CREATED: "Product attribute created successfully.",
  ATTRIBUTE_LIST_RETRIEVED: "Product attributes retrieved successfully.",
  ATTRIBUTE_RETRIEVED: "Product attribute retrieved successfully.",
  ATTRIBUTE_UPDATED: "Product attribute updated successfully.",
  ATTRIBUTE_DELETED: "Product attribute deleted successfully.",
  ATTRIBUTE_DEACTIVATED: "Product attribute deactivated successfully.",
  ATTRIBUTE_VALUE_CREATED: "Attribute value added successfully.",
  ATTRIBUTE_VALUE_UPDATED: "Attribute value updated successfully.",
  ATTRIBUTE_VALUE_DELETED: "Attribute value deleted successfully.",
  COMBINATIONS_GENERATED: "Variant combinations generated successfully.",
  VARIANTS_CREATED: "Product variants created successfully.",
  VARIANT_LIST_RETRIEVED: "Product variants retrieved successfully.",
  VARIANT_RETRIEVED: "Product variant retrieved successfully.",
  VARIANT_UPDATED: "Product variant updated successfully.",
  VARIANT_STATUS_UPDATED: "Product variant status updated successfully.",
  VARIANT_DELETED: "Product variant deleted successfully.",
  VARIANT_ARCHIVED: "Product variant archived successfully.",
} as const;

export const ADMIN_SUCCESS_MESSAGES = {
  OPERATION_COMPLETED: "Administrative operation completed successfully.",
} as const;

export const VERIFICATION_SUCCESS_MESSAGES = {
  EMAIL_OTP_SENT:
    "If the account is eligible, a verification code has been sent to your email address.",
  EMAIL_VERIFIED: "Email address verified successfully.",
  PHONE_OTP_SENT:
    "A verification code has been sent to your phone number.",
  PHONE_VERIFIED: "Phone number verified successfully.",
} as const;
