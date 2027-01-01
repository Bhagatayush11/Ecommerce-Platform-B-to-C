export const AUTH_ERROR_MESSAGES = {
  ACCOUNT_INACTIVE: "This account is currently inactive.",
  AUTHENTICATION_REQUIRED: "Please sign in to continue.",
  EMAIL_OR_PHONE_ALREADY_REGISTERED:
    "An account with this email or phone number already exists.",
  INVALID_ACCESS_TOKEN: "The access token is invalid or has expired.",
  INVALID_BEARER_TOKEN: "A valid bearer token is required.",
  INVALID_CREDENTIALS: "The email, phone, or password is incorrect.",
  INVALID_REFRESH_TOKEN: "The refresh token is invalid or has expired.",
  PROVIDE_ONE_LOGIN_IDENTIFIER: "Provide either email or phone, not both.",
  REFRESH_TOKEN_REUSE_DETECTED:
    "This refresh token has already been used. Please sign in again.",
} as const;

export const AUTHORIZATION_ERROR_MESSAGES = {
  INSUFFICIENT_PERMISSIONS: "You do not have permission to perform this action.",
} as const;

export const COMMON_ERROR_MESSAGES = {
  RESOURCE_NOT_FOUND: "Resource not found.",
} as const;

export const USER_ERROR_MESSAGES = {
  NOT_FOUND: "User not found.",
} as const;

export const ADDRESS_ERROR_MESSAGES = {
  ID_REQUIRED: "Address ID is required.",
  NOT_FOUND: "Address not found.",
} as const;

export const PRODUCT_ERROR_MESSAGES = {
  NOT_FOUND: "Product not found.",
  UNAVAILABLE: "This product is currently unavailable.",
  DUPLICATE_SKU: "A product with this SKU already exists.",
  DUPLICATE_SLUG: "A product with this slug already exists.",
  INVALID_CATEGORY: "The selected product category is invalid.",
  INACTIVE_CATEGORY: "The selected product category is inactive.",
  INVALID_PRICE: "The product price is invalid.",
  COMPARE_AT_PRICE_REQUIRED:
    "Compare-at price must be greater than or equal to the product price.",
  REFERENCED_BY_OTHER_ENTITIES:
    "This product cannot be deleted because it is referenced by other entities.",
} as const;

export const PRODUCT_IMAGE_ERROR_MESSAGES = {
  PRODUCT_NOT_FOUND: "Product not found.",
  IMAGE_NOT_FOUND: "Product image not found.",
  INVALID_FILE_TYPE: "Only JPEG, PNG, and WebP image files are allowed.",
  INVALID_FILE_CONTENT: "The uploaded file content is not a supported image.",
  FILE_TOO_LARGE: "An uploaded image exceeds the maximum file size.",
  INVALID_FILE_COUNT: "The number of uploaded images is invalid.",
  IMAGE_LIMIT_REACHED: "This product has reached its image limit.",
  ALT_TEXT_COUNT_MISMATCH:
    "Provide one alt-text entry for each uploaded image.",
  INVALID_IMAGE_OWNERSHIP:
    "One or more images do not belong to the specified product.",
  CLOUDINARY_NOT_CONFIGURED:
    "Image storage is not configured. Please contact support.",
  CLOUDINARY_UPLOAD_FAILED:
    "The image upload could not be completed. Please try again.",
  CLOUDINARY_DELETE_FAILED:
    "The image could not be removed from storage. Please try again.",
  OPERATION_FAILED: "The product image operation could not be completed.",
} as const;

export const CATEGORY_ERROR_MESSAGES = {
  NOT_FOUND: "Product category not found.",
  DUPLICATE_NAME: "A category with this name already exists.",
  DUPLICATE_SLUG: "A category with this slug already exists.",
  SELF_PARENT: "A category cannot be its own parent.",
  CIRCULAR_PARENT: "This parent would create a circular category hierarchy.",
  HAS_SUBCATEGORIES: "This category cannot be deleted while it has subcategories.",
  INACTIVE: "This category is inactive.",
  HAS_PRODUCTS: "This category cannot be deleted while products use it.",
} as const;

export const CART_ERROR_MESSAGES = {
  EMPTY: "Your cart is empty.",
  ITEM_NOT_FOUND: "Cart item not found.",
  NOT_FOUND: "Cart not found.",
  PRODUCT_NOT_FOUND: "Product not found.",
  PRODUCT_UNAVAILABLE: "This product is currently unavailable.",
  VARIANT_NOT_FOUND: "The selected product variant was not found.",
  VARIANT_UNAVAILABLE: "The selected product variant is currently unavailable.",
  VARIANT_REQUIRED: "Please select a product variant before adding to cart.",
  INVALID_QUANTITY: "Quantity must be a positive integer.",
  MAX_QUANTITY_EXCEEDED: "Requested quantity exceeds the maximum allowed per item.",
  INSUFFICIENT_STOCK: "There is not enough stock to fulfill this cart.",
} as const;

export const WISHLIST_ERROR_MESSAGES = {
  ITEM_NOT_FOUND: "Wishlist item not found.",
  NOT_FOUND: "Wishlist not found.",
} as const;

export const ORDER_ERROR_MESSAGES = {
  CANNOT_BE_CANCELLED: "This order can no longer be cancelled.",
  ALREADY_CANCELLED: "This order has already been cancelled.",
  EMPTY_CART: "Cannot place an order with an empty cart.",
  ITEM_NOT_FOUND: "Order item not found.",
  NOT_FOUND: "Order not found.",
  SHIPPING_ADDRESS_NOT_FOUND: "Shipping address not found.",
  BILLING_ADDRESS_NOT_FOUND: "Billing address not found.",
  PRODUCT_UNAVAILABLE: "One or more items in your cart are unavailable.",
  INSUFFICIENT_STOCK: "One or more items in your cart have insufficient stock.",
  INVALID_STATUS_TRANSITION: "The requested order status transition is not allowed.",
  STATUS_CONFLICT:
    "Order status has changed concurrently. Please refresh and try again.",
  TERMINAL_STATUS: "Order is already in a final status and cannot be changed.",
  INVALID_DATE_RANGE: "The start date must be on or before the end date.",
  PAYMENT_REQUIRED: "Payment is required before this order can be confirmed.",
} as const;

export const PAYMENT_ERROR_MESSAGES = {
  FAILED: "Payment could not be completed. Please try again.",
  INVALID_SIGNATURE: "The payment verification could not be completed.",
  NOT_FOUND: "Payment record not found.",
  REFUND_FAILED: "The refund could not be processed. Please try again later.",
  PROVIDER_NOT_SUPPORTED: "The selected payment provider is not supported.",
  PROVIDER_NOT_CONFIGURED:
    "The selected payment provider is currently unavailable.",
  UNSUPPORTED_CURRENCY:
    "The selected payment provider does not support this currency.",
  INVALID_AMOUNT: "The payment amount is invalid.",
  AMOUNT_MISMATCH: "The verified payment amount does not match the order.",
  CURRENCY_MISMATCH: "The verified payment currency does not match the order.",
  PROVIDER_REFERENCE_MISMATCH:
    "The verified payment reference does not match the payment record.",
  ORDER_NOT_ELIGIBLE: "This order is not eligible for payment.",
  ORDER_ALREADY_PAID: "This order has already been paid.",
  INVALID_STATUS_TRANSITION:
    "The requested payment status transition is not allowed.",
  STATUS_CONFLICT:
    "Payment status changed concurrently. Please refresh and try again.",
  NOT_REFUNDABLE: "Only captured payments can be refunded.",
  REFUND_EXCEEDS_CAPTURED:
    "The requested refund amount exceeds the remaining refundable amount.",
  INVALID_WEBHOOK_PAYLOAD: "The webhook payload is invalid.",
  MISSING_WEBHOOK_SIGNATURE: "Webhook signature header is missing.",
  MISSING_RAW_BODY: "Raw request body is required for webhook verification.",
} as const;

export const COUPON_ERROR_MESSAGES = {
  EXPIRED: "This coupon has expired.",
  INVALID: "This coupon is invalid or cannot be applied to this order.",
  USAGE_LIMIT_REACHED: "This coupon has reached its usage limit.",
} as const;

export const INVENTORY_ERROR_MESSAGES = {
  INSUFFICIENT_STOCK: "There is not enough stock available.",
  INSUFFICIENT_RESERVED_STOCK:
    "There is not enough reserved stock to release.",
  NOT_FOUND: "Inventory record not found.",
  PRODUCT_NOT_FOUND: "Product not found.",
  INVALID_QUANTITY: "Quantity must be a positive integer.",
  INVALID_ADJUSTMENT: "Adjustment must be a non-zero integer.",
  NEGATIVE_STOCK: "Stock cannot become negative.",
  INVALID_DATE_RANGE: "The start date must be on or before the end date.",
} as const;

export const REVIEW_ERROR_MESSAGES = {
  ALREADY_SUBMITTED: "You have already reviewed this product.",
  NOT_FOUND: "Review not found.",
  PURCHASE_REQUIRED: "You must purchase this product before reviewing it.",
} as const;

export const SHIPPING_ERROR_MESSAGES = {
  NOT_FOUND: "Shipping information not found.",
  SERVICE_UNAVAILABLE: "Shipping is temporarily unavailable for this address.",
} as const;

export const ADMIN_ERROR_MESSAGES = {
  OPERATION_NOT_ALLOWED: "This administrative action is not allowed.",
  RESOURCE_NOT_FOUND: "The requested administrative resource was not found.",
  ACCOUNT_ALREADY_EXISTS: "An account with this email or phone already exists.",
} as const;

export const VALIDATION_ERROR_MESSAGES = {
  INVALID_ROUTE_PARAMETERS: "Invalid route parameters.",
  VALIDATION_FAILED: "Validation failed.",
} as const;

export const DATABASE_ERROR_MESSAGES = {
  RECORD_ALREADY_EXISTS: "A record with that value already exists.",
  OPERATION_FAILED: "The request could not be completed right now.",
} as const;

export const REDIS_ERROR_MESSAGES = {
  SERVICE_UNAVAILABLE: "This service is temporarily unavailable. Please try again.",
} as const;

export const ROUTE_ERROR_MESSAGES = {
  NOT_FOUND: "Route not found.",
} as const;

export const BULK_IMPORT_ERROR_MESSAGES = {
  JOB_NOT_FOUND: "Bulk import job not found.",
  FILE_REQUIRED: "Please upload a supported file (.xlsx, .xls, .xml, or .pdf).",
  INVALID_FILE_TYPE: "Unsupported file type. Allowed formats: .xlsx, .xls, .xml, and .pdf.",
  INVALID_FILE_SIGNATURE: "The uploaded file content does not match its declared format.",
  FILE_TOO_LARGE: "Uploaded file exceeds the maximum allowed size.",
  INVALID_EXCEL: "The Excel file could not be parsed. Please verify it is a valid workbook.",
  SHEET_NOT_FOUND: "The selected worksheet was not found in the workbook.",
  INVALID_XML: "The XML file is malformed and could not be parsed.",
  XML_XXE_DETECTED: "XML external entities, DTDs, or entity expansions are not allowed.",
  INVALID_PDF: "The PDF file could not be parsed.",
  PDF_SCANNED_OCR_UNAVAILABLE: "This PDF appears to be scanned or contains no selectable text. OCR service is not configured.",
  ROW_LIMIT_EXCEEDED: "The uploaded file exceeds the maximum allowed number of rows.",
  JOB_NOT_READY_FOR_CONFIRM: "Validate the import job before confirming.",
  JOB_ALREADY_PROCESSING: "This import job is already processing or completed.",
  MANUAL_REVIEW_REQUIRED: "One or more uncertain PDF rows require manual review before importing.",
  RATE_LIMIT_EXCEEDED: "Too many import upload requests. Please try again later.",
  NO_ROWS_FOUND: "No product records were found in the uploaded file.",
  IDEMPOTENCY_CONFLICT: "An import job with this idempotency key already exists.",
} as const;

export const PRODUCT_VARIANT_ERROR_MESSAGES = {
  ATTRIBUTE_NOT_FOUND: "Product attribute not found.",
  ATTRIBUTE_INACTIVE: "This product attribute is inactive.",
  DUPLICATE_ATTRIBUTE_SLUG: "An attribute with this name or slug already exists.",
  ATTRIBUTE_IN_USE:
    "This attribute is used by existing variants and cannot be deleted. Deactivate it instead.",
  ATTRIBUTE_VALUE_NOT_FOUND: "Product attribute value not found.",
  DUPLICATE_ATTRIBUTE_VALUE:
    "This value already exists for the selected attribute.",
  ATTRIBUTE_VALUE_IN_USE:
    "This attribute value is used by existing variants and cannot be deleted.",
  VARIANT_NOT_FOUND: "Product variant not found.",
  VARIANT_UNAVAILABLE: "The selected product variant is currently unavailable.",
  VARIANT_REQUIRED: "Please select a product variant before continuing.",
  DUPLICATE_SKU: "A product variant with this SKU already exists.",
  DUPLICATE_COMBINATION:
    "A variant with this exact attribute combination already exists for this product.",
  INVALID_ATTRIBUTE_SELECTION:
    "Each variant must have valid, active attribute values with at most one value per attribute.",
  EMPTY_COMBINATIONS:
    "Provide at least one attribute with values to generate combinations.",
  TOO_MANY_COMBINATIONS:
    "The generated combinations exceed the maximum allowed per request.",
  INVALID_PRICE: "The variant price is invalid.",
  COMPARE_AT_PRICE_INVALID:
    "Compare-at price must be greater than or equal to the variant price.",
  VARIANT_REFERENCED_BY_ORDERS:
    "This variant is referenced by historical orders and cannot be hard deleted. It has been archived instead.",
  CANNOT_CHANGE_REFERENCED_ATTRIBUTES:
    "Attribute values cannot be changed for a variant that is referenced by historical orders.",
  PRODUCT_NOT_FOUND: "Product not found.",
} as const;

export const SERVER_ERROR_MESSAGES = {
  INTERNAL_ERROR: "Internal server error.",
} as const;

export const VERIFICATION_ERROR_MESSAGES = {
  INVALID_OR_EXPIRED_OTP: "The verification code is invalid or has expired.",
  OTP_EXPIRED: "The verification code has expired. Please request a new one.",
  MAX_ATTEMPTS_EXCEEDED:
    "Maximum verification attempts exceeded. Please request a new code.",
  RESEND_COOLDOWN:
    "Please wait before requesting another verification code.",
  RATE_LIMIT_EXCEEDED:
    "Too many verification requests. Please try again later.",
  CONCURRENT_REQUEST:
    "A verification request is already in progress. Please try again.",
  EMAIL_ALREADY_VERIFIED: "Your email address is already verified.",
  PHONE_ALREADY_VERIFIED: "Your phone number is already verified.",
  PHONE_REQUIRED: "Please provide a valid phone number to verify.",
  PHONE_INVALID: "Please enter a valid international phone number.",
  PHONE_ALREADY_IN_USE:
    "This phone number is already associated with another account.",
  EMAIL_ALREADY_IN_USE:
    "This email address is already associated with another account.",
  REDIS_UNAVAILABLE:
    "Verification service is temporarily unavailable. Please try again later.",
  EMAIL_PROVIDER_NOT_CONFIGURED:
    "Email delivery service is not configured. Please contact support.",
  EMAIL_DELIVERY_FAILED:
    "Failed to send verification email. Please try again later.",
  SMS_PROVIDER_NOT_CONFIGURED:
    "SMS delivery service is not configured. Please contact support.",
  SMS_DELIVERY_FAILED:
    "Failed to send verification SMS. Please try again later.",
  EMAIL_VERIFICATION_REQUIRED:
    "Please verify your email address before continuing.",
  PHONE_VERIFICATION_REQUIRED:
    "Please verify your phone number before continuing.",
  EMAIL_AND_PHONE_VERIFICATION_REQUIRED:
    "Please verify both your email address and phone number before continuing.",
} as const;
