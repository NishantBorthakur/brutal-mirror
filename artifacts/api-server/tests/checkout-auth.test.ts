import assert from "node:assert/strict";
import test from "node:test";
import {
  createCheckoutAuthorizationToken,
  hashCheckoutAuthorizationToken,
  isCheckoutAuthorizationToken,
} from "../src/lib/checkout-auth";
import { generateCheckoutHtml } from "../src/lib/razorpay";

test("checkout capabilities are random, URL-safe, and stored as hashes", () => {
  const first = createCheckoutAuthorizationToken();
  const second = createCheckoutAuthorizationToken();

  assert.notEqual(first, second);
  assert.equal(isCheckoutAuthorizationToken(first), true);
  assert.equal(isCheckoutAuthorizationToken("short"), false);
  assert.equal(isCheckoutAuthorizationToken(undefined), false);
  assert.equal(hashCheckoutAuthorizationToken(first).length, 64);
  assert.notEqual(hashCheckoutAuthorizationToken(first), first);
});

test("checkout HTML uses a scoped verification token without a bearer session", () => {
  const verificationToken = createCheckoutAuthorizationToken();
  const html = generateCheckoutHtml({
    keyId: "rzp_test_public_key",
    orderId: "order_test_1",
    amount: 9900,
    currency: "INR",
    packLabel: "Value Pack",
    credits: 50,
    verificationToken,
    apiBase: "https://api.example.test",
  });

  assert.ok(html.includes(verificationToken));
  assert.match(html, /checkoutVerificationToken/);
  assert.doesNotMatch(html, /Authorization["']?\s*:/);
  assert.doesNotMatch(html, /Bearer\s/);
});
