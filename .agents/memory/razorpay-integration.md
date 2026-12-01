---
name: Razorpay integration architecture
description: How Razorpay payments work in Brutal Mirror (Expo + Express), why native SDK was avoided, and key security decisions.
---

## The rule
Use `WebBrowser.openAuthSessionAsync(checkoutUrl, 'brutalmirror://')` instead of `react-native-razorpay` native SDK. Expo managed workflow can't use native modules in Expo Go. Never put a reusable session token in the checkout URL; use a short-lived, order-specific, single-use checkout authorization instead.

**Why:** `react-native-razorpay` requires native linking; Expo managed workflow doesn't support it without a development build. The hosted WebBrowser flow is compatible, but a reusable bearer token in a URL can leak through browser history, logs, and referrers.

**How to apply:** Keep the hosted WebBrowser checkout page and `brutalmirror://` completion redirect. Pass only a short-lived, order-bound, single-use authorization to checkout, and ensure it cannot authenticate unrelated API requests.

## Payment flow
1. Mobile: `POST /api/billing/create-order` (Bearer token) → `{ orderId, amount, currency, keyId, packId, credits, packLabel }`
2. Mobile: Use an order-specific, short-lived, single-use checkout authorization; never put the reusable session token in the URL.
3. Mobile: `WebBrowser.openAuthSessionAsync(checkoutUrl, 'brutalmirror://')` 
4. Backend: validates the scoped checkout authorization and order ownership, renders HTML with Razorpay checkout.js
5. HTML: auto-opens Razorpay and completes payment verification without granting the checkout authorization access to other authenticated APIs
6. Backend: verifies HMAC-SHA256 signature, adds credits in a DB transaction
7. HTML: redirects to `brutalmirror://payment/success?credits=XX&balance=YY`
8. Mobile: detects redirect, updates credits via `updateCreditsBalance(newBalance)`, shows toast

## Security decisions
- Pack prices/credits defined server-side only (`src/lib/razorpay.ts` PACKS config), never trust frontend
- Reusable session tokens in checkout URLs are unsafe and must be replaced by a scoped, single-use authorization
- Idempotency: if same razorpay_order_id already `verified`, return current balance without re-adding credits
- Signature verification: `HMAC-SHA256(key_secret, orderId + "|" + paymentId)` compared with `crypto.timingSafeEqual`
- User can only verify their own orders (userId ownership check in verify-payment endpoint)

## rawBody for webhook
`express.json()` in `app.ts` has a `verify` callback that captures `req.rawBody`. The webhook handler at `POST /api/billing/razorpay-webhook` reads `req.rawBody` (typed as `ReqWithRawBody`) for signature verification. Credits are NOT granted from webhook — only from `/verify-payment` (webhook just updates order status).

## Environment variables required
- `RAZORPAY_KEY_ID` — Razorpay key ID (test: `rzp_test_...`, live: `rzp_live_...`)
- `RAZORPAY_KEY_SECRET` — Razorpay key secret (NEVER expose to frontend)
- `RAZORPAY_WEBHOOK_SECRET` — Razorpay webhook secret (optional, for webhook signature verification)

## DB table
`payment_orders` — tracks every order: userId, razorpayOrderId (unique), razorpayPaymentId, razorpaySignature, packId, amountInPaise, currency, credits, status (created/paid/failed/cancelled/verified), metadata, paidAt.
