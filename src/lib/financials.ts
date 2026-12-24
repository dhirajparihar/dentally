import { FeeItem, PaymentTransaction, Patient } from "@/lib/mockData";
import { formatMoney } from "@/lib/currency";

export interface PatientFinancialSummary {
  gross: number;
  discount: number;
  billed: number;
  paid: number;
  refunded: number;
  netPaid: number;
  due: number;
  advance: number;
  isSettled: boolean;
}

export interface PatientBalance {
  due: number;
  advance: number;
}

export interface FeeSettlement {
  status: "paid" | "partial" | "unpaid";
  allocatedAmount: number;
  balanceDue: number;
}

/**
 * Computes FIFO fee settlement for a patient based on chronological payments.
 * When total payments >= cumulative fee amounts, earlier fees are fully "paid".
 * When a fee is partially covered, status is "partial".
 * Any remaining fees are "unpaid".
 */
export function calculateFeeSettlements(
  patientFees: FeeItem[],
  patientPayments: PaymentTransaction[]
): Map<string, FeeSettlement> {
  const result = new Map<string, FeeSettlement>();
  const grossPaid = patientPayments
    .filter((p) => !p.isRefund)
    .reduce((sum, p) => sum + p.amount, 0);
  const totalRefunded = patientPayments
    .filter((p) => p.isRefund)
    .reduce((sum, p) => sum + p.amount, 0);
  const totalPaid = Math.max(0, grossPaid - totalRefunded);

  // Sort fees chronologically (by date ascending, then ID)
  const sortedFees = [...patientFees].sort((a, b) => {
    const dComp = (a.date || "").localeCompare(b.date || "");
    if (dComp !== 0) return dComp;
    return (a._id || "").localeCompare(b._id || "");
  });

  let remainingPayment = totalPaid;

  for (const fee of sortedFees) {
    const net = Math.max(0, fee.netAmount);
    if (net === 0) {
      result.set(fee._id, { status: "paid", allocatedAmount: 0, balanceDue: 0 });
      continue;
    }

    if (remainingPayment >= net) {
      result.set(fee._id, { status: "paid", allocatedAmount: net, balanceDue: 0 });
      remainingPayment -= net;
    } else if (remainingPayment > 0) {
      result.set(fee._id, {
        status: "partial",
        allocatedAmount: remainingPayment,
        balanceDue: net - remainingPayment,
      });
      remainingPayment = 0;
    } else {
      result.set(fee._id, { status: "unpaid", allocatedAmount: 0, balanceDue: net });
    }
  }

  return result;
}

/**
 * Calculates unified financial summary for a patient or overall clinic fees/payments.
 */
export function calculateFinancialSummary(
  fees: FeeItem[],
  payments: PaymentTransaction[],
  patientId?: string
): PatientFinancialSummary {
  const pFees = patientId ? fees.filter((f) => f.patientId === patientId) : fees;
  const pPayments = patientId ? payments.filter((p) => p.patientId === patientId) : payments;

  let gross = 0;
  let discount = 0;
  let billed = 0;
  for (const f of pFees) {
    gross += f.amount || 0;
    discount += f.discount || 0;
    billed += f.netAmount ?? Math.max(0, (f.amount || 0) - (f.discount || 0));
  }

  let paid = 0;
  let refunded = 0;
  for (const p of pPayments) {
    if (p.isRefund) {
      refunded += p.amount || 0;
    } else {
      paid += p.amount || 0;
    }
  }

  const netPaid = Math.max(0, paid - refunded);
  const due = Math.max(0, billed - netPaid);
  const advance = Math.max(0, netPaid - billed);

  return {
    gross,
    discount,
    billed,
    paid,
    refunded,
    netPaid,
    due,
    advance,
    isSettled: due <= 0,
  };
}

/**
 * Builds an O(N) lookup map of patientId -> { due, advance }.
 * Eliminates O(patients * (fees + payments)) filtering in sort and render loops.
 */
export function buildPatientBalanceMap(
  patients: Patient[],
  fees: FeeItem[],
  payments: PaymentTransaction[]
): Map<string, PatientBalance> {
  const billedMap = new Map<string, number>();
  for (const f of fees) {
    const prev = billedMap.get(f.patientId) || 0;
    billedMap.set(f.patientId, prev + (f.netAmount ?? Math.max(0, (f.amount || 0) - (f.discount || 0))));
  }

  const paidMap = new Map<string, number>();
  for (const p of payments) {
    const prev = paidMap.get(p.patientId) || 0;
    if (p.isRefund) {
      paidMap.set(p.patientId, Math.max(0, prev - (p.amount || 0)));
    } else {
      paidMap.set(p.patientId, prev + (p.amount || 0));
    }
  }

  const result = new Map<string, PatientBalance>();
  for (const pat of patients) {
    const billed = billedMap.get(pat._id) || 0;
    const paid = paidMap.get(pat._id) || 0;
    const due = Math.max(0, billed - paid);
    const advance = Math.max(0, paid - billed);
    result.set(pat._id, { due, advance });
  }

  return result;
}

/**
 * Clinic-aware currency formatter (defaults to GBP).
 */
export function formatCurrency(amount: number, currency?: string | null): string {
  return formatMoney(amount, currency);
}

/**
 * Legacy helper preserved for backwards compatibility.
 */
export function formatINR(amount: number): string {
  return formatMoney(amount, "INR");
}

export function getOutstandingPatientBalances(patients: Patient[], fees: FeeItem[], payments: PaymentTransaction[]) {
  const billed = new Map<string, number>();
  const paid = new Map<string, number>();

  for (const { patientId, netAmount } of fees) {
    billed.set(patientId, (billed.get(patientId) ?? 0) + netAmount);
  }
  for (const { patientId, amount, isRefund } of payments) {
    paid.set(patientId, (paid.get(patientId) ?? 0) + (isRefund ? -amount : amount));
  }

  return patients.flatMap((patient) => {
    const balance = Number(((billed.get(patient._id) ?? 0) - (paid.get(patient._id) ?? 0)).toFixed(2));
    return balance > 0 ? [{ patient, balance }] : [];
  });
}

