import type {
  PaymentCheckoutResult,
  PaymentGatewayAdapter,
  PaymentOrderRequest,
  PaymentPluginConfig,
} from '../types';

/**
 * Default safe adapter used until a live payment gateway + backend API is plugged in.
 * Does NOT charge any card or UPI account.
 */
export const manualPreviewAdapter: PaymentGatewayAdapter = {
  id: 'manual_preview',
  displayName: 'Preview Mode (No Charge)',
  supportsLivePayments: false,

  isConfigured(_config: PaymentPluginConfig): boolean {
    return true;
  },

  getStatusLabel(_config: PaymentPluginConfig): string {
    return 'Payment gateway plugin ready · Preview mode (no money charged)';
  },

  async startCheckout(request: PaymentOrderRequest): Promise<PaymentCheckoutResult> {
    return {
      provider: 'manual_preview',
      status: 'not_required',
      gatewayOrderId: `PREVIEW-${request.localOrderRef}`,
      message: 'Preview reservation confirmed. No payment card or UPI account was charged.',
      canIssuePass: true,
    };
  },
};
