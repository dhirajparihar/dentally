/**
 * Core clinical domain models, types, and clinic profile defaults.
 */

import { defaultAppointmentTreatments, type AppointmentTreatment } from "@/lib/appointmentTreatments";
import type { ClinicDateSchedule } from "@/lib/appointmentTime";
import { DEFAULT_CURRENCY, type ClinicCurrency, type ClinicPaymentMethod } from "@/lib/currency";

export interface Patient {
  _id: string;
  dentistEmail?: string;
  name: string;
  age?: number;
  gender?: "Male" | "Female" | "Other";
  registrationStatus?: "provisional" | "complete";
  phone: string;
  email: string;
  address?: string;
  medicalAlerts: string[];
  bloodGroup: string;
  registeredDate: string;
  lastVisit?: string;
  followUpDue?: string;
  notes: {
    id: string;
    date: string;
    text: string;
    doctor: string;
  }[];
  history: {
    date: string;
    procedure: string;
    tooth?: string;
    doctor: string;
    notes: string;
  }[];
}

export interface Appointment {
  _id: string;
  dentistEmail?: string;
  patientId: string;
  followUpOfAppointmentId?: string;
  rescheduledToAppointmentId?: string;
  patientName: string;
  patientPhone: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "10:30 AM"
  durationMinutes: number;
  procedure: string;
  status: "scheduled" | "completed" | "cancelled" | "missed";
  notes?: string;
}

export interface FeeItem {
  _id: string;
  dentistEmail?: string;
  patientId: string;
  patientName: string;
  date: string; // YYYY-MM-DD
  procedureName: string;
  tooth?: string;
  amount: number;
  discount: number; // in INR
  netAmount: number;
  status: "unpaid" | "partial" | "paid";
  notes?: string;
}

export interface PaymentTransaction {
  _id: string;
  dentistEmail?: string;
  feeId?: string;
  patientId: string;
  patientName: string;
  date: string; // YYYY-MM-DD
  time: string;
  amount: number;
  paymentMethod: ClinicPaymentMethod;
  notes?: string;
  receiptNo: string;
  isRefund?: boolean;
}

export interface ClinicProfile {
  name: string;
  dentistName: string;
  qualification: string;
  regNo: string;
  email: string;
  phone: string;
  address: string;
  currency?: ClinicCurrency;
  upiId: string;
  slotDuration: number;
  workingHoursStart: string;
  workingHoursEnd: string;
  dateSchedules?: ClinicDateSchedule[];
  receiptFooter: string;
  appointmentTreatments?: AppointmentTreatment[];
  isConfigured?: boolean;
  mcpServerUrl?: string;
  status?: "active" | "suspended";
  isActive?: boolean;
  lastActiveAt?: string | Date;
  mcpLastCalledAt?: string | Date;
  mcpCallCount?: number;
  mcpTokenRevokedAt?: string | Date;
  tier?: "trial" | "pro";
  createdAt?: string | Date;
}

export const clinicProfile: ClinicProfile = {
  name: "Reline Dental Clinic",
  dentistName: "Doctor",
  qualification: "BDS",
  regNo: "",
  email: "clinic@reline.me",
  phone: "+44 20 7946 0958",
  address: "Dental Practice",
  currency: DEFAULT_CURRENCY,
  upiId: "",
  slotDuration: 30,
  workingHoursStart: "09:00 AM",
  workingHoursEnd: "06:00 PM",
  appointmentTreatments: [...defaultAppointmentTreatments],
  receiptFooter: "Thank you for visiting our practice! For dental emergencies, please contact the clinic.",
  mcpServerUrl: "https://dentally.reline.me/api/mcp",
};

// Re-export fee settlements and financial calculations from centralized financials module
export { calculateFeeSettlements, type FeeSettlement } from "@/lib/financials";

// Re-export sample seed data from isolated seed module (keeps client bundles lean)
export {
  initialPatients,
  initialAppointments,
  initialFees,
  initialPayments,
} from "@/lib/db/seedData";
