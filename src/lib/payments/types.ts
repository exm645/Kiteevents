export type PaymentProviderId = 'manual_preview' | 'razorpay' | (string & {});

export type PaymentOrderStatus =
  | 'not_required'
  | 'created'
  | 'pending_verification'
  | 'captured'
  | 'failed'
  | 'cancelled';

export interface PaymentOrderRequest {
  /** Local reference generated before calling payment gateway. */
  localOrderRef: string;
  eventId: string;
  eventTitle: string;
  tierId: string;
  tierName: string;
  quantity: number;
  /** Whole INR total for current UI compatibility. */
  amountINR: number;
  /** Integer paise (amountINR * 100) for Indian payment gateways like Razorpay. */
  amountPaise: number;
  currency: 'INR';
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
}

export interface PaymentCheckoutResult {
  provider: PaymentProviderId;
  status: PaymentOrderStatus;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  message: string;
  /**
   * True only when either (a) the server verified a real captured payment,
   * or (b) running explicitly in preview/manual mode where no card is charged.
   */
  canIssuePass: boolean;
}

export interface PaymentPluginConfig {
  provider: PaymentProviderId;
  razorpayKeyId?: string;
  apiBaseUrl?: string;
}

export interface PaymentGatewayAdapter {
  readonly id: PaymentProviderId;
  readonly displayName: string;
  readonly supportsLivePayments: boolean;
  /** Returns true when required public keys & backend URL are configured. */
  isConfigured(config: PaymentPluginConfig): boolean;
  /** Short human-readable status badge for checkout UI. */
  getStatusLabel(config: PaymentPluginConfig): string;
  /**
   * Launches hosted checkout / preview flow.
   * Real gateways MUST create orders & verify signatures strictly on the backend API.
   */
  startCheckout(
    request: PaymentOrderRequest,
    config: PaymentPluginConfig
  ): Promise<PaymentCheckoutResult>;
}
