export function normalizePatientName(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function normalizePatientPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 12 && (digits.startsWith("91") || digits.startsWith("44") || digits.startsWith("353"))) {
    return digits.slice(digits.startsWith("353") ? 3 : 2);
  }
  if (digits.length === 11 && (digits.startsWith("61") || digits.startsWith("1"))) {
    return digits.slice(digits.startsWith("61") ? 2 : 1);
  }
  return digits;
}

export function getPatientPhoneQuery(query: string) {
  return /^[+\d().\s-]+$/.test(query) ? normalizePatientPhone(query) : "";
}

export function isBookingMobile(phone: string) {
  return /^\d{9,15}$/.test(getPatientPhoneQuery(phone.trim()));
}

export function normalizeOnlineRegistrationPhone(phone: string) {
  const input = phone.trim();
  if (!/^\+?[\d().\s-]+$/.test(input)) return "";
  if (input.indexOf("+", 1) !== -1) return "";

  const digits = input.replace(/\D/g, "");
  if (input.startsWith("+")) {
    if (!/^[1-9]\d{9,14}$/.test(digits)) return "";
    return normalizePatientPhone(input);
  }

  if (digits.startsWith("00")) {
    const intlDigits = digits.slice(2);
    if (!/^[1-9]\d{9,14}$/.test(intlDigits)) return "";
    return normalizePatientPhone(intlDigits);
  }

  // Local national format: 10 digits (e.g. CA/US/IN) or 10-11 digits with leading 0 (UK/IE/AU/IN)
  if (!(digits.length === 10 || (digits.startsWith("0") && digits.length === 11))) {
    return "";
  }

  const normalized = normalizePatientPhone(input);
  return /^\d{9,10}$/.test(normalized) ? normalized : "";
}
