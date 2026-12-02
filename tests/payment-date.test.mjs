import test from "node:test";
import assert from "node:assert/strict";
import {
    parseReceiptDateYearMonth,
    resolveManualPaymentPeriod,
    getPaymentEffectiveDate,
} from "../lib/payment-date.ts";

test("parseReceiptDateYearMonth: parses valid YYYY-MM-DD and rejects invalid dates", () => {
    assert.deepEqual(parseReceiptDateYearMonth("2026-11-12"), {
        year: 2026,
        month: 11,
        dateKey: "2026-11-12",
    });
    assert.equal(parseReceiptDateYearMonth("2026-02-31"), null);
    assert.equal(parseReceiptDateYearMonth(""), null);
});

test("resolveManualPaymentPeriod: receipt date strictly overrides billing_month and billing_year across months and years", () => {
    const istDec2 = { year: 2026, month: 12, dateKey: "2026-12-02" };

    // Re-creating a November 12 receipt on December 2 must map to 11/2026 revenue
    assert.deepEqual(
        resolveManualPaymentPeriod("2026-11-12", 12, 2026, istDec2),
        { billingMonth: 11, billingYear: 2026, receiptDate: "2026-11-12" }
    );

    // Cross-year backdate
    assert.deepEqual(
        resolveManualPaymentPeriod("2025-12-29", 1, 2026, istDec2),
        { billingMonth: 12, billingYear: 2025, receiptDate: "2025-12-29" }
    );

    // Omitted receipt date defaults receiptDate to IST today while honoring valid fallback month/year
    assert.deepEqual(
        resolveManualPaymentPeriod("", undefined, undefined, istDec2),
        { billingMonth: 12, billingYear: 2026, receiptDate: "2026-12-02" }
    );
});

test("getPaymentEffectiveDate: prefers receipt_date over created_at", () => {
    assert.equal(
        getPaymentEffectiveDate({
            receipt_date: "2026-11-12",
            created_at: "2026-12-02T09:53:24Z",
        }),
        "2026-11-12"
    );
    assert.equal(
        getPaymentEffectiveDate({
            receipt_date: null,
            created_at: "2026-12-02T09:53:24Z",
        }),
        "2026-12-02T09:53:24Z"
    );
});
