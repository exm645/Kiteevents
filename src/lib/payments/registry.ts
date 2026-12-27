import { manualPreviewAdapter } from './adapters/manualPreviewAdapter';
import { razorpayAdapter } from './adapters/razorpayAdapter';
import type { PaymentGatewayAdapter, PaymentPluginConfig, PaymentProviderId } from './types';

const registry = new Map<PaymentProviderId, PaymentGatewayAdapter>([
  [manualPreviewAdapter.id, manualPreviewAdapter],
  [razorpayAdapter.id, razorpayAdapter],
]);

export function registerPaymentGateway(adapter: PaymentGatewayAdapter): void {
  registry.set(adapter.id, adapter);
}

export function listPaymentGateways(): PaymentGatewayAdapter[] {
  return Array.from(registry.values());
}

export function getPaymentPluginConfig(): PaymentPluginConfig {
  const env: Record<string, unknown> =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env as Record<string, unknown>)
      : {};
  const rawProvider = String(env.VITE_PAYMENT_PROVIDER ?? '').trim().toLowerCase();
  const provider: PaymentProviderId =
    rawProvider && registry.has(rawProvider as PaymentProviderId)
      ? (rawProvider as PaymentProviderId)
      : 'manual_preview';

  return {
    provider,
    razorpayKeyId: String(env.VITE_RAZORPAY_KEY_ID ?? '').trim() || undefined,
    apiBaseUrl: String(env.VITE_PAYMENT_API_BASE_URL ?? '').trim() || undefined,
  };
}

/**
 * Resolves the active payment gateway adapter.
 * Falls back safely to manualPreviewAdapter if the chosen live provider
 * is missing its public key or backend API base URL.
 */
export function resolvePaymentGateway(config: PaymentPluginConfig = getPaymentPluginConfig()): {
  adapter: PaymentGatewayAdapter;
  config: PaymentPluginConfig;
  isLiveReady: boolean;
} {
  const requested = registry.get(config.provider) ?? manualPreviewAdapter;
  if (requested.supportsLivePayments && !requested.isConfigured(config)) {
    return {
      adapter: manualPreviewAdapter,
      config: { ...config, provider: 'manual_preview' },
      isLiveReady: false,
    };
  }
  return {
    adapter: requested,
    config,
    isLiveReady: requested.supportsLivePayments && requested.isConfigured(config),
  };
}
