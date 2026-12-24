export const SUPPORTED_CURRENCIES = ["GBP", "EUR", "AUD", "CAD", "USD", "INR"] as const;

export type ClinicCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const DEFAULT_CURRENCY: ClinicCurrency = "GBP";

export interface CurrencyConfig {
  code: ClinicCurrency;
  symbol: string;
  locale: string;
  label: string;
  shortLabel: string;
  countryCode: string;
  supportsUpi: boolean;
  regLabel: string;
  regPlaceholder: string;
  phonePlaceholder: string;
}

export const CURRENCY_CONFIGS: Record<ClinicCurrency, CurrencyConfig> = {
  GBP: {
    code: "GBP",
    symbol: "£",
    locale: "en-GB",
    label: "GBP (£) — United Kingdom",
    shortLabel: "GBP (£)",
    countryCode: "44",
    supportsUpi: false,
    regLabel: "GDC Registration Number",
    regPlaceholder: "e.g. GDC-123456",
    phonePlaceholder: "+44 20 7946 0958",
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    locale: "en-IE",
    label: "EUR (€) — Ireland / Europe",
    shortLabel: "EUR (€)",
    countryCode: "353",
    supportsUpi: false,
    regLabel: "Dental Council / IDC Reg Number",
    regPlaceholder: "e.g. IDC-12345",
    phonePlaceholder: "+353 1 654 9000",
  },
  AUD: {
    code: "AUD",
    symbol: "A$",
    locale: "en-AU",
    label: "AUD (A$) — Australia",
    shortLabel: "AUD (A$)",
    countryCode: "61",
    supportsUpi: false,
    regLabel: "AHPRA Registration Number",
    regPlaceholder: "e.g. DEN0001234567",
    phonePlaceholder: "+61 2 8000 0000",
  },
  CAD: {
    code: "CAD",
    symbol: "C$",
    locale: "en-CA",
    label: "CAD (C$) — Canada",
    shortLabel: "CAD (C$)",
    countryCode: "1",
    supportsUpi: false,
    regLabel: "Provincial Dental License Number",
    regPlaceholder: "e.g. RCDSO-12345",
    phonePlaceholder: "+1 416 555 0199",
  },
  USD: {
    code: "USD",
    symbol: "$",
    locale: "en-US",
    label: "USD ($) — United States",
    shortLabel: "USD ($)",
    countryCode: "1",
    supportsUpi: false,
    regLabel: "State Dental License / NPI",
    regPlaceholder: "e.g. NPI-1234567890",
    phonePlaceholder: "+1 415 555 0199",
  },
  INR: {
    code: "INR",
    symbol: "₹",
    locale: "en-IN",
    label: "INR (₹) — India",
    shortLabel: "INR (₹)",
    countryCode: "91",
    supportsUpi: true,
    regLabel: "State Dental Council / DCI Reg Number",
    regPlaceholder: "e.g. DCI-MH-49210",
    phonePlaceholder: "+91 98200 11223",
  },
};

export const PAYMENT_METHOD_OPTIONS = ["Card", "Bank Transfer", "Cash", "Insurance", "UPI"] as const;
export type ClinicPaymentMethod = (typeof PAYMENT_METHOD_OPTIONS)[number];

export function normalizeCurrency(currency?: string | null): ClinicCurrency {
  const upper = currency?.trim().toUpperCase();
  if (upper && upper in CURRENCY_CONFIGS) {
    return upper as ClinicCurrency;
  }
  return DEFAULT_CURRENCY;
}

export function getCurrencyConfig(currency?: string | null): CurrencyConfig {
  return CURRENCY_CONFIGS[normalizeCurrency(currency)];
}

export function formatMoney(
  amount: number,
  currency?: string | null,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
): string {
  const config = getCurrencyConfig(currency);
  return new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: config.code,
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
    maximumFractionDigits: options?.maximumFractionDigits ?? 0,
  }).format(amount || 0);
}

export function getClinicPaymentMethods(currency?: string | null): readonly ClinicPaymentMethod[] {
  const config = getCurrencyConfig(currency);
  return config.supportsUpi
    ? ["UPI", "Card", "Bank Transfer", "Cash"]
    : ["Card", "Bank Transfer", "Cash", "Insurance"];
}

export function getDefaultPaymentMethod(currency?: string | null): ClinicPaymentMethod {
  return getCurrencyConfig(currency).supportsUpi ? "UPI" : "Card";
}

export function formatWhatsAppRecipient(phone: string, currency?: string | null): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (trimmed.startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  const { countryCode } = getCurrencyConfig(currency);
  const withoutLeadingZero = digits.replace(/^0+/, "");
  if (withoutLeadingZero.startsWith(countryCode) && withoutLeadingZero.length >= countryCode.length + 9) {
    return withoutLeadingZero;
  }
  return `${countryCode}${withoutLeadingZero}`;
}
