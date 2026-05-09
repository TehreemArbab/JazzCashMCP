import { z } from "zod";

const ConfigSchema = z.object({
  merchantId: z.string().min(1, "JAZZCASH_MERCHANT_ID is required"),
  password: z.string().min(1, "JAZZCASH_PASSWORD is required"),
  integritySalt: z.string().min(1, "JAZZCASH_INTEGRITY_SALT is required"),
  environment: z.enum(["sandbox", "production"]).default("sandbox"),
  hostedCheckoutUrl: z.string().url(),
  mobileWalletUrl: z.string().url(),
  inquiryUrl: z.string().url(),
  refundUrl: z.string().url(),
  returnUrl: z.string().url().optional(),
  defaultLanguage: z.string().default("EN"),
  defaultCurrency: z.string().default("PKR"),
  defaultVersion: z.string().default("1.1"),
});

export type Config = z.infer<typeof ConfigSchema>;

const SANDBOX = {
  hostedCheckoutUrl: "https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/",
  mobileWalletUrl: "https://sandbox.jazzcash.com.pk/ApplicationAPI/API/Payment/DoMWalletTransaction",
  inquiryUrl: "https://sandbox.jazzcash.com.pk/ApplicationAPI/API/PaymentInquiry/Inquire",
  refundUrl: "https://sandbox.jazzcash.com.pk/ApplicationAPI/API/Payment/RefundTransaction",
};

const PRODUCTION = {
  hostedCheckoutUrl: "https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/",
  mobileWalletUrl: "https://payments.jazzcash.com.pk/ApplicationAPI/API/Payment/DoMWalletTransaction",
  inquiryUrl: "https://payments.jazzcash.com.pk/ApplicationAPI/API/PaymentInquiry/Inquire",
  refundUrl: "https://payments.jazzcash.com.pk/ApplicationAPI/API/Payment/RefundTransaction",
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const environment = (env.JAZZCASH_ENV ?? "sandbox") as "sandbox" | "production";
  const defaults = environment === "production" ? PRODUCTION : SANDBOX;

  return ConfigSchema.parse({
    merchantId: env.JAZZCASH_MERCHANT_ID,
    password: env.JAZZCASH_PASSWORD,
    integritySalt: env.JAZZCASH_INTEGRITY_SALT,
    environment,
    hostedCheckoutUrl: env.JAZZCASH_HOSTED_CHECKOUT_URL ?? defaults.hostedCheckoutUrl,
    mobileWalletUrl: env.JAZZCASH_MOBILE_WALLET_URL ?? defaults.mobileWalletUrl,
    inquiryUrl: env.JAZZCASH_INQUIRY_URL ?? defaults.inquiryUrl,
    refundUrl: env.JAZZCASH_REFUND_URL ?? defaults.refundUrl,
    returnUrl: env.JAZZCASH_RETURN_URL,
    defaultLanguage: env.JAZZCASH_LANGUAGE ?? "EN",
    defaultCurrency: env.JAZZCASH_CURRENCY ?? "PKR",
    defaultVersion: env.JAZZCASH_VERSION ?? "1.1",
  });
}
