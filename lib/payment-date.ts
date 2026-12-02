export interface ReceiptYearMonth {
    year: number;
    month: number;
    dateKey: string;
}

export interface ResolvedPaymentPeriod {
    billingMonth: number;
    billingYear: number;
    receiptDate: string;
}

/**
 * Strictly parses a YYYY-MM-DD calendar date string into numeric year/month.
 */
export function parseReceiptDateYearMonth(receiptDate?: string | null): ReceiptYearMonth | null {
    const clean = (receiptDate || "").trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    const check = new Date(Date.UTC(year, month - 1, day));
    if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day
    ) {
        return null;
    }

    return { year, month, dateKey: clean };
}

/**
 * Rule: Whenever a payment receipt has an explicit receipt date, billing_month
 * and billing_year MUST match that receipt date's calendar month and year so
 * revenue always lands in the receipt date's month.
 */
export function resolveManualPaymentPeriod(
    receiptDate: string | null | undefined,
    fallbackMonth: number | undefined,
    fallbackYear: number | undefined,
    istToday: { year: number; month: number; dateKey: string }
): ResolvedPaymentPeriod {
    const parsed = parseReceiptDateYearMonth(receiptDate);
    if (parsed) {
        return {
            billingMonth: parsed.month,
            billingYear: parsed.year,
            receiptDate: parsed.dateKey,
        };
    }

    const month = fallbackMonth && fallbackMonth >= 1 && fallbackMonth <= 12
        ? fallbackMonth
        : istToday.month;
    const year = fallbackYear && fallbackYear >= 2000
        ? fallbackYear
        : istToday.year;

    return {
        billingMonth: month,
        billingYear: year,
        receiptDate: istToday.dateKey,
    };
}

/**
 * Returns the canonical display/filter date for a payment receipt: explicit
 * receipt_date when set, otherwise created_at.
 */
export function getPaymentEffectiveDate(payment: {
    receipt_date?: string | null;
    created_at?: string | null;
}): string {
    return payment.receipt_date || payment.created_at || "";
}
