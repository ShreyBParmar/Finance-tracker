export const CURRENCY_CONFIG = {
  INR: { symbol: "₹", locale: "en-IN", name: "Indian Rupee (₹)" },
  USD: { symbol: "$", locale: "en-US", name: "US Dollar ($)" },
  EUR: { symbol: "€", locale: "de-DE", name: "Euro (€)" },
  GBP: { symbol: "£", locale: "en-GB", name: "British Pound (£)" },
  JPY: { symbol: "¥", locale: "ja-JP", name: "Japanese Yen (¥)" },
  CAD: { symbol: "C$", locale: "en-CA", name: "Canadian Dollar (C$)" },
  AUD: { symbol: "A$", locale: "en-AU", name: "Australian Dollar (A$)" },
};

export function formatMoney(amount, currency = "INR") {
  const num = Number(amount ?? 0);
  const cfg = CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.INR;
  try {
    return new Intl.NumberFormat(cfg.locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${cfg.symbol}${num.toFixed(2)}`;
  }
}

export function formatDate(dateStr) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export const PAYMENT_METHOD_LABELS = {
  cash: "Cash",
  upi: "UPI",
  credit_card: "Credit Card",
  debit_card: "Debit Card",
  bank_transfer: "Bank Transfer",
  other: "Other",
};

export function formatPaymentMethod(method) {
  return PAYMENT_METHOD_LABELS[method] || method;
}
