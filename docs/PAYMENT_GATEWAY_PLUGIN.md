# Payment Gateway Plugin Guide — JASHNIKA EVENTS

A clean, plug-and-play payment gateway slot is built into [`src/lib/payments/`](../src/lib/payments/).

Right now, the app runs safely on **`manual_preview`** mode (no card or UPI account is charged). When you are ready to accept real payments later, follow these steps — no rewrite of your UI components is needed!

## Included Files
- `src/lib/payments/types.ts` — Shared plugin interface (`PaymentGatewayAdapter`).
- `src/lib/payments/registry.ts` — Selects active provider from env vars; falls back safely to preview mode if keys are missing.
- `src/lib/payments/adapters/manualPreviewAdapter.ts` — Active safe default (₹0 charged).
- `src/lib/payments/adapters/razorpayAdapter.ts` — Ready-to-activate Razorpay Standard Checkout slot.

## How to Plug In Razorpay Later (5 Simple Steps)
1. Complete Razorpay business KYC under JASHNIKA EVENTS bank account.
2. Deploy a secure backend API (e.g., Cloud Run / Node Express / Firebase Functions) implementing:
   - `POST /api/v1/orders` — creates a Razorpay order server-side using **integer paise** (`amountPaise`) from immutable DB prices.
   - `POST /api/v1/payments/verify` — verifies Razorpay HMAC signature using `RAZORPAY_KEY_SECRET` (kept **only** on server!).
   - `POST /api/v1/webhooks/gateway` — verifies raw-body webhook signature idempotently.
3. Add these **public** variables to your build `.env` / CI secrets (never put `KEY_SECRET` in frontend!):
   ```env
   VITE_PAYMENT_PROVIDER="razorpay"
   VITE_RAZORPAY_KEY_ID="rzp_test_..."
   VITE_PAYMENT_API_BASE_URL="https://api.jashnikaevents.com"
   ```
4. Test success, failure, cancel, duplicate webhook, and refund flows in **Razorpay Test/Sandbox mode**.
5. Switch `VITE_RAZORPAY_KEY_ID` to your live key only after CA tax sign-off and legal policies approval.

## Using Another Provider (Cashfree / PhonePe / Stripe)
Create `src/lib/payments/adapters/<provider>Adapter.ts` implementing `PaymentGatewayAdapter`, then register it via `registerPaymentGateway(adapter)` in `src/lib/payments/registry.ts`.
