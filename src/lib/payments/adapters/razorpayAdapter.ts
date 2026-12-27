import type {
  PaymentCheckoutResult,
  PaymentGatewayAdapter,
  PaymentOrderRequest,
  PaymentPluginConfig,
} from '../types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: unknown) => void) => void;
    };
  }
}

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

let scriptLoadPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptLoadPromise) return scriptLoadPromise;
  scriptLoadPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        const ok = Boolean(window.Razorpay);
        if (!ok) scriptLoadPromise = null;
        resolve(ok);
      }, { once: true });
      existing.addEventListener('error', () => {
        existing.remove();
        scriptLoadPromise = null;
        resolve(false);
      }, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const ok = Boolean(window.Razorpay);
      if (!ok) scriptLoadPromise = null;
      resolve(ok);
    };
    script.onerror = () => {
      script.remove();
      scriptLoadPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return scriptLoadPromise;
}

/**
 * Pluggable Razorpay Standard Checkout adapter.
 *
 * Security rule: NEVER place Razorpay key_secret or verify payment signatures in the browser.
 * Set VITE_PAYMENT_PROVIDER=razorpay, VITE_RAZORPAY_KEY_ID, and VITE_PAYMENT_API_BASE_URL
 * pointing to your backend implementing:
 *   - POST /api/v1/orders           -> returns { orderId, amountPaise, currency }
 *   - POST /api/v1/payments/verify  -> verifies HMAC signature & marks order paid
 */
export const razorpayAdapter: PaymentGatewayAdapter = {
  id: 'razorpay',
  displayName: 'Razorpay (UPI / Cards / NetBanking)',
  supportsLivePayments: true,

  isConfigured(config: PaymentPluginConfig): boolean {
    return Boolean(config.razorpayKeyId?.trim() && config.apiBaseUrl?.trim());
  },

  getStatusLabel(config: PaymentPluginConfig): string {
    if (!this.isConfigured(config)) {
      return 'Razorpay plugin installed · Waiting for API keys & backend URL';
    }
    return 'Secured checkout via Razorpay (UPI, Cards & NetBanking)';
  },

  async startCheckout(
    request: PaymentOrderRequest,
    config: PaymentPluginConfig
  ): Promise<PaymentCheckoutResult> {
    if (!this.isConfigured(config)) {
      throw new Error(
        'Razorpay is not configured yet. Add VITE_RAZORPAY_KEY_ID and VITE_PAYMENT_API_BASE_URL when your backend is ready.'
      );
    }

    const baseUrl = config.apiBaseUrl!.replace(/\/+$/, '');
    const orderRes = await fetch(`${baseUrl}/api/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (!orderRes.ok) {
      throw new Error('Could not create payment order with server.');
    }
    const serverOrder = (await orderRes.json()) as {
      orderId: string;
      amountPaise: number;
      currency: string;
    };

    const sdkReady = await loadRazorpayScript();
    if (!sdkReady || !window.Razorpay) {
      throw new Error('Unable to load Razorpay Checkout. Check your internet connection and retry.');
    }

    return new Promise<PaymentCheckoutResult>((resolve) => {
      let settled = false;
      let lastFailureMessage = '';
      const finish = (result: PaymentCheckoutResult) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

      const rzp = new window.Razorpay!({
        key: config.razorpayKeyId,
        amount: serverOrder.amountPaise,
        currency: serverOrder.currency || 'INR',
        name: 'JASHNIKA EVENTS',
        description: `${request.eventTitle} — ${request.tierName} × ${request.quantity}`,
        order_id: serverOrder.orderId,
        prefill: {
          name: request.buyerName,
          email: request.buyerEmail,
          contact: request.buyerPhone,
        },
        theme: { color: '#E00087' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch(`${baseUrl}/api/v1/payments/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                localOrderRef: request.localOrderRef,
                ...response,
              }),
            });
            if (!verifyRes.ok) {
              finish({
                provider: 'razorpay',
                status: 'pending_verification',
                gatewayOrderId: response.razorpay_order_id,
                gatewayPaymentId: response.razorpay_payment_id,
                message: 'Payment received — verification pending. Please check My Passes shortly.',
                canIssuePass: false,
              });
              return;
            }
            finish({
              provider: 'razorpay',
              status: 'captured',
              gatewayOrderId: response.razorpay_order_id,
              gatewayPaymentId: response.razorpay_payment_id,
              message: 'Payment verified successfully.',
              canIssuePass: true,
            });
          } catch {
            finish({
              provider: 'razorpay',
              status: 'pending_verification',
              gatewayOrderId: response.razorpay_order_id,
              gatewayPaymentId: response.razorpay_payment_id,
              message: 'Network drop during verification. Do not pay again; contact support with your payment ID.',
              canIssuePass: false,
            });
          }
        },
        modal: {
          ondismiss: () => {
            if (lastFailureMessage) {
              finish({
                provider: 'razorpay',
                status: 'failed',
                gatewayOrderId: serverOrder.orderId,
                message: lastFailureMessage,
                canIssuePass: false,
              });
              return;
            }
            finish({
              provider: 'razorpay',
              status: 'cancelled',
              gatewayOrderId: serverOrder.orderId,
              message: 'Payment window was closed before completing checkout.',
              canIssuePass: false,
            });
          },
        },
      });
      // Razorpay keeps the modal open after payment.failed so the buyer can retry.
      // Record the failure and settle only if the modal closes without a successful retry.
      rzp.on('payment.failed', () => {
        lastFailureMessage = 'Payment failed. No passes were issued. You may retry safely.';
      });
      rzp.open();
    });
  },
};
