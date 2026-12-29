/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_PRODUCT_IMAGE_MAX_FILE_SIZE_BYTES?: string;
  readonly VITE_PRODUCT_IMAGE_MAX_FILES_PER_REQUEST?: string;
  readonly VITE_PRODUCT_IMAGE_MAX_PER_PRODUCT?: string;
  readonly VITE_STRIPE_PUBLISHABLE_KEY?: string;
  readonly VITE_PAYPAL_CLIENT_ID?: string;
  readonly VITE_PAYPAL_MODE?: "sandbox" | "live";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
