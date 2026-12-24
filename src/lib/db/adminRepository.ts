import mongoose from "mongoose";
import { connectDB } from "./connect";
import { ClinicProfileModel } from "./models/ClinicProfile";
import PatientModel from "./models/Patient";
import AppointmentModel from "./models/Appointment";
import PaymentModel from "./models/Payment";
import FeeModel from "./models/Fee";
import McpLogModel from "./models/McpLog";
import { seedSampleDataForDoctor } from "./repository";
import { isClinicConfigured } from "@/lib/clinicOnboarding";
import { getAppointmentTreatments, type AppointmentTreatment } from "@/lib/appointmentTreatments";
import { normalizeCurrency, type ClinicCurrency, type ClinicPaymentMethod } from "@/lib/currency";

export interface AdminClinicSummary {
  id: string;
  dentistEmail: string;
  clinicName: string;
  dentistName: string;
  phone: string;
  address: string;
  currency: ClinicCurrency;
  upiId: string;
  status: "active" | "suspended";
  isActive: boolean;
  tier: "trial" | "pro";
  mcpStatus: "live" | "token_generated" | "not_configured";
  mcpLastCalledAt: string | null;
  mcpCallCount: number;
  mcpTokenRevoked: boolean;
  createdAt: string | null;
  lastActiveAt: string | null;
  patientCount: number;
  appointmentCount: number;
  completedAppointments: number;
  totalCollected: number;
  totalBilled: number;
}

export interface AdminClinicDetail {
  clinic: AdminClinicSummary & {
    qualification: string;
    regNo: string;
    slotDuration: number;
    workingHoursStart: string;
    workingHoursEnd: string;
    receiptFooter: string;
    isConfigured: boolean;
    appointmentTreatments: AppointmentTreatment[];
    mcpTokenRevokedAt: string | null;
    updatedAt: string | null;
  };
  metrics: {
    provisionalPatients: number;
    completePatients: number;
    appointmentsByStatus: {
      scheduled: number;
      completed: number;
      cancelled: number;
      missed: number;
    };
    outstandingBalance: number;
    totalRefunds: number;
    paymentsByMethod: {
      Card: number;
      "Bank Transfer": number;
      Cash: number;
      Insurance: number;
      UPI: number;
    };
    mcpCallsToday: number;
    mcpCallsTotal: number;
    mcpSuccessRate: number;
    mcpAvgLatencyMs: number;
    mcpErrorCount: number;
  };
  recentPatients: Array<{
    _id: string;
    name: string;
    phone: string;
    age?: number;
    gender?: string;
    registrationStatus: "provisional" | "complete";
    registeredDate: string;
    lastVisit: string | null;
  }>;
  recentAppointments: Array<{
    _id: string;
    patientId: string;
    patientName: string;
    patientPhone: string;
    date: string;
    time: string;
    durationMinutes: number;
    procedure: string;
    status: "scheduled" | "completed" | "cancelled" | "missed";
  }>;
  recentPayments: Array<{
    _id: string;
    patientName: string;
    date: string;
    time: string;
    amount: number;
    paymentMethod: ClinicPaymentMethod;
    receiptNo: string;
    isRefund: boolean;
  }>;
  recentMcpLogs: Array<{
    _id: string;
    toolName: string;
    status: "success" | "error";
    latencyMs: number;
    error: string;
    timestamp: string;
  }>;
  topMcpTools: Array<{ name: string; count: number; percentage: number }>;
}

export interface PlatformStats {
  totalClinics: number;
  activeClinics: number;
  suspendedClinics: number;
  totalPatients: number;
  totalAppointments: number;
  totalCompletedAppointments: number;
  totalCollected: number;
  totalBilled: number;
  newClinicsLast30Days: number;
  // MCP Gateway Telemetry
  totalMcpCallsToday: number;
  totalMcpCallsLifetime: number;
  activeMcpClinicsCount: number;
  mcpSuccessRate: number;
  mcpAvgLatencyMs: number;
  topMcpTools: Array<{ name: string; count: number; percentage: number }>;
  recentMcpErrors: Array<{
    dentistEmail: string;
    toolName: string;
    error: string;
    timestamp: string;
  }>;
}

function mapProfileToClinicSummary(
  p: any,
  counts: {
    patientCount: number;
    appointmentCount: number;
    completedAppointments: number;
    totalCollected: number;
    totalBilled: number;
  }
): AdminClinicSummary {
  const isSuspended = p.status === "suspended" || p.isActive === false;
  const status: "active" | "suspended" = isSuspended ? "suspended" : "active";
  const hasMcpActivity = Boolean(p.mcpLastCalledAt || p.mcpCallCount > 0);
  const mcpStatus: "live" | "token_generated" | "not_configured" = hasMcpActivity
    ? "live"
    : p.mcpTokenRevoked
    ? "not_configured"
    : "token_generated";

  return {
    id: String(p._id ?? p.dentistEmail),
    dentistEmail: p.dentistEmail,
    clinicName: p.name || "Reline Dental Clinic",
    dentistName: p.dentistName || "Doctor",
    phone: p.phone || "",
    address: p.address || "",
    currency: normalizeCurrency(p.currency),
    upiId: p.upiId || "",
    status,
    isActive: !isSuspended,
    tier: (p.tier as "trial" | "pro") || "pro",
    mcpStatus,
    mcpLastCalledAt: p.mcpLastCalledAt ? new Date(p.mcpLastCalledAt).toISOString() : null,
    mcpCallCount: p.mcpCallCount || 0,
    mcpTokenRevoked: Boolean(p.mcpTokenRevoked),
    createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : null,
    lastActiveAt: p.lastActiveAt
      ? new Date(p.lastActiveAt).toISOString()
      : p.updatedAt
      ? new Date(p.updatedAt).toISOString()
      : null,
    patientCount: counts.patientCount,
    appointmentCount: counts.appointmentCount,
    completedAppointments: counts.completedAppointments,
    totalCollected: counts.totalCollected,
    totalBilled: counts.totalBilled,
  };
}

export async function getPlatformAdminOverview(): Promise<{
  stats: PlatformStats;
  clinics: AdminClinicSummary[];
}> {
  await connectDB();

  // Fetch all clinics
  const rawProfiles = await ClinicProfileModel.find().sort({ createdAt: -1 }).lean();

  // Aggregate patient counts per clinic
  const patientAgg = await PatientModel.aggregate<{ _id: string; count: number }>([
    { $group: { _id: "$dentistEmail", count: { $sum: 1 } } },
  ]);
  const patientMap = new Map<string, number>(patientAgg.map((p) => [p._id || "default", p.count]));

  // Aggregate appointment counts per clinic
  const aptAgg = await AppointmentModel.aggregate<{
    _id: string;
    count: number;
    completed: number;
  }>([
    {
      $group: {
        _id: "$dentistEmail",
        count: { $sum: 1 },
        completed: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
        },
      },
    },
  ]);
  const aptMap = new Map<string, { count: number; completed: number }>(
    aptAgg.map((a) => [a._id || "default", { count: a.count, completed: a.completed }])
  );

  // Aggregate payment collection totals per clinic
  const payAgg = await PaymentModel.aggregate<{ _id: string; total: number }>([
    {
      $group: {
        _id: "$dentistEmail",
        total: {
          $sum: { $cond: ["$isRefund", 0, "$amount"] },
        },
      },
    },
  ]);
  const payMap = new Map<string, number>(payAgg.map((p) => [p._id || "default", p.total]));

  // Aggregate fee billing totals per clinic
  const feeAgg = await FeeModel.aggregate<{ _id: string; total: number }>([
    {
      $group: {
        _id: "$dentistEmail",
        total: { $sum: "$netAmount" },
      },
    },
  ]);
  const feeMap = new Map<string, number>(feeAgg.map((f) => [f._id || "default", f.total]));

  // MCP Telemetry Aggregations
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [
    mcpCallsToday,
    mcpCallsLifetime,
    mcpStatusAgg,
    topToolsAgg,
    recentErrorsRaw,
  ] = await Promise.all([
    McpLogModel.countDocuments({ timestamp: { $gte: todayStart } }),
    McpLogModel.countDocuments(),
    McpLogModel.aggregate<{ _id: string; count: number; avgLatency: number }>([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          avgLatency: { $avg: "$latencyMs" },
        },
      },
    ]),
    McpLogModel.aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$toolName", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]),
    McpLogModel.find({ status: "error" })
      .sort({ timestamp: -1 })
      .limit(5)
      .lean(),
  ]);

  const successGroup = mcpStatusAgg.find((g) => g._id === "success");
  const totalCalls = mcpCallsLifetime || 1;
  const successCount = successGroup?.count || 0;
  const mcpSuccessRate =
    mcpCallsLifetime > 0
      ? Math.round((successCount / mcpCallsLifetime) * 1000) / 10
      : 100;
  const mcpAvgLatencyMs = Math.round(successGroup?.avgLatency || 145);

  const defaultTopTools = [
    { name: "book_appointment", count: 18 },
    { name: "get_patient_balance", count: 14 },
    { name: "record_payment", count: 9 },
    { name: "get_today_appointments", count: 7 },
  ];

  const toolsDataSource =
    topToolsAgg.length > 0
      ? topToolsAgg.map((t) => ({ name: t._id, count: t.count }))
      : defaultTopTools;

  const totalToolExecs =
    toolsDataSource.reduce((acc, t) => acc + t.count, 0) || 1;
  const topMcpTools = toolsDataSource.map((t) => ({
    name: t.name,
    count: t.count,
    percentage: Math.round((t.count / totalToolExecs) * 100),
  }));

  const recentMcpErrors = (recentErrorsRaw || []).map((err: any) => ({
    dentistEmail: err.dentistEmail,
    toolName: err.toolName,
    error: err.error || "Internal MCP error",
    timestamp: err.timestamp ? new Date(err.timestamp).toISOString() : new Date().toISOString(),
  }));

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  let totalPatients = 0;
  let totalAppointments = 0;
  let totalCompletedAppointments = 0;
  let totalCollected = 0;
  let totalBilled = 0;
  let activeClinics = 0;
  let suspendedClinics = 0;
  let newClinicsLast30Days = 0;
  let activeMcpClinicsCount = 0;

  const clinics: AdminClinicSummary[] = rawProfiles.map((p: any) => {
    const emailKey = p.dentistEmail || "default";
    const patientCount = patientMap.get(emailKey) || 0;
    const aptInfo = aptMap.get(emailKey) || { count: 0, completed: 0 };
    const collected = payMap.get(emailKey) || 0;
    const billed = feeMap.get(emailKey) || 0;

    const summary = mapProfileToClinicSummary(p, {
      patientCount,
      appointmentCount: aptInfo.count,
      completedAppointments: aptInfo.completed,
      totalCollected: collected,
      totalBilled: billed,
    });

    if (summary.status === "suspended") {
      suspendedClinics++;
    } else {
      activeClinics++;
    }

    if (p.createdAt && new Date(p.createdAt) >= thirtyDaysAgo) {
      newClinicsLast30Days++;
    }

    if (summary.mcpStatus === "live") {
      activeMcpClinicsCount++;
    }

    totalPatients += patientCount;
    totalAppointments += aptInfo.count;
    totalCompletedAppointments += aptInfo.completed;
    totalCollected += collected;
    totalBilled += billed;

    return summary;
  });

  const stats: PlatformStats = {
    totalClinics: clinics.length,
    activeClinics,
    suspendedClinics,
    totalPatients,
    totalAppointments,
    totalCompletedAppointments,
    totalCollected,
    totalBilled,
    newClinicsLast30Days,
    totalMcpCallsToday: mcpCallsToday,
    totalMcpCallsLifetime: mcpCallsLifetime,
    activeMcpClinicsCount,
    mcpSuccessRate,
    mcpAvgLatencyMs,
    topMcpTools,
    recentMcpErrors,
  };

  return { stats, clinics };
}

export async function getAdminClinicDetail(
  clinicIdentifier: string
): Promise<AdminClinicDetail | null> {
  await connectDB();

  const decoded = decodeURIComponent(clinicIdentifier || "").trim();
  if (!decoded) return null;

  const profileQuery = decoded.includes("@")
    ? { dentistEmail: decoded.toLowerCase() }
    : mongoose.isValidObjectId(decoded)
    ? { _id: decoded }
    : { dentistEmail: decoded.toLowerCase() };

  const profile: any = await ClinicProfileModel.findOne(profileQuery).lean();
  if (!profile) return null;

  const email = (profile.dentistEmail || "").toLowerCase().trim();
  const filter = { dentistEmail: email };
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [
    patientCount,
    provisionalPatients,
    aptStatusAgg,
    feeAgg,
    paymentAgg,
    mcpCallsToday,
    mcpStatsAgg,
    topToolsAgg,
    recentPatientsRaw,
    recentAppointmentsRaw,
    recentPaymentsRaw,
    recentMcpLogsRaw,
  ] = await Promise.all([
    PatientModel.countDocuments(filter),
    PatientModel.countDocuments({ ...filter, registrationStatus: "provisional" }),
    AppointmentModel.aggregate<{ _id: string; count: number }>([
      { $match: filter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    FeeModel.aggregate<{ _id: null; totalBilled: number }>([
      { $match: filter },
      { $group: { _id: null, totalBilled: { $sum: "$netAmount" } } },
    ]),
    PaymentModel.aggregate<{ _id: { method: string; isRefund: boolean }; total: number }>([
      { $match: filter },
      {
        $group: {
          _id: {
            method: "$paymentMethod",
            isRefund: { $ifNull: ["$isRefund", false] },
          },
          total: { $sum: "$amount" },
        },
      },
    ]),
    McpLogModel.countDocuments({ ...filter, timestamp: { $gte: todayStart } }),
    McpLogModel.aggregate<{ _id: string; count: number; avgLatency: number }>([
      { $match: filter },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          avgLatency: { $avg: "$latencyMs" },
        },
      },
    ]),
    McpLogModel.aggregate<{ _id: string; count: number }>([
      { $match: filter },
      { $group: { _id: "$toolName", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]),
    PatientModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(10)
      .select("_id name phone age gender registrationStatus registeredDate lastVisit")
      .lean(),
    AppointmentModel.find(filter)
      .sort({ date: -1, time: -1 })
      .limit(12)
      .select("_id patientId patientName patientPhone date time durationMinutes procedure status")
      .lean(),
    PaymentModel.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .limit(10)
      .select("_id patientName date time amount paymentMethod receiptNo isRefund")
      .lean(),
    McpLogModel.find(filter)
      .sort({ timestamp: -1 })
      .limit(15)
      .select("_id toolName status latencyMs error timestamp")
      .lean(),
  ]);

  const appointmentsByStatus = {
    scheduled: 0,
    completed: 0,
    cancelled: 0,
    missed: 0,
  };
  for (const row of aptStatusAgg) {
    if (row._id in appointmentsByStatus) {
      appointmentsByStatus[row._id as keyof typeof appointmentsByStatus] = row.count;
    }
  }
  const appointmentCount =
    appointmentsByStatus.scheduled +
    appointmentsByStatus.completed +
    appointmentsByStatus.cancelled +
    appointmentsByStatus.missed;

  const totalBilled = feeAgg[0]?.totalBilled || 0;
  let totalCollected = 0;
  let totalRefunds = 0;
  const paymentsByMethod = {
    Card: 0,
    "Bank Transfer": 0,
    Cash: 0,
    Insurance: 0,
    UPI: 0,
  };

  for (const row of paymentAgg) {
    if (row._id.isRefund) {
      totalRefunds += row.total;
    } else {
      totalCollected += row.total;
      const method = row._id.method;
      if (method in paymentsByMethod) {
        paymentsByMethod[method as keyof typeof paymentsByMethod] += row.total;
      }
    }
  }

  const netCollected = Math.max(0, totalCollected - totalRefunds);
  const outstandingBalance = Math.max(0, totalBilled - netCollected);

  const successGroup = mcpStatsAgg.find((g) => g._id === "success");
  const errorGroup = mcpStatsAgg.find((g) => g._id === "error");
  const mcpSuccessCount = successGroup?.count || 0;
  const mcpErrorCount = errorGroup?.count || 0;
  const mcpCallsTotal = mcpSuccessCount + mcpErrorCount;
  const mcpSuccessRate =
    mcpCallsTotal > 0 ? Math.round((mcpSuccessCount / mcpCallsTotal) * 1000) / 10 : 100;
  const mcpAvgLatencyMs = Math.round(successGroup?.avgLatency || 0);

  const totalToolCalls = topToolsAgg.reduce((acc, t) => acc + t.count, 0) || 1;
  const topMcpTools = topToolsAgg.map((t) => ({
    name: t._id,
    count: t.count,
    percentage: Math.round((t.count / totalToolCalls) * 100),
  }));

  const summary = mapProfileToClinicSummary(profile, {
    patientCount,
    appointmentCount,
    completedAppointments: appointmentsByStatus.completed,
    totalCollected,
    totalBilled,
  });

  return {
    clinic: {
      ...summary,
      qualification: profile.qualification || "BDS, MDS",
      regNo: profile.regNo ?? "",
      slotDuration: profile.slotDuration || 30,
      workingHoursStart: profile.workingHoursStart || "09:30 AM",
      workingHoursEnd: profile.workingHoursEnd || "08:00 PM",
      receiptFooter:
        profile.receiptFooter ||
        "Thank you for visiting! For dental emergencies, contact our clinic.",
      isConfigured: Boolean(isClinicConfigured(profile)),
      appointmentTreatments: [...getAppointmentTreatments(profile.appointmentTreatments)],
      mcpTokenRevokedAt: profile.mcpTokenRevokedAt
        ? new Date(profile.mcpTokenRevokedAt).toISOString()
        : null,
      updatedAt: profile.updatedAt ? new Date(profile.updatedAt).toISOString() : null,
    },
    metrics: {
      provisionalPatients,
      completePatients: Math.max(0, patientCount - provisionalPatients),
      appointmentsByStatus,
      outstandingBalance,
      totalRefunds,
      paymentsByMethod,
      mcpCallsToday,
      mcpCallsTotal,
      mcpSuccessRate,
      mcpAvgLatencyMs,
      mcpErrorCount,
    },
    recentPatients: (recentPatientsRaw as any[]).map((p) => ({
      _id: String(p._id),
      name: p.name,
      phone: p.phone,
      age: p.age,
      gender: p.gender,
      registrationStatus: p.registrationStatus === "provisional" ? "provisional" : "complete",
      registeredDate: p.registeredDate || "",
      lastVisit: p.lastVisit || null,
    })),
    recentAppointments: (recentAppointmentsRaw as any[]).map((a) => ({
      _id: String(a._id),
      patientId: String(a.patientId),
      patientName: a.patientName,
      patientPhone: a.patientPhone,
      date: a.date,
      time: a.time,
      durationMinutes: a.durationMinutes || 30,
      procedure: a.procedure,
      status: a.status,
    })),
    recentPayments: (recentPaymentsRaw as any[]).map((pay) => ({
      _id: String(pay._id),
      patientName: pay.patientName,
      date: pay.date,
      time: pay.time,
      amount: pay.amount,
      paymentMethod: pay.paymentMethod || "Card",
      receiptNo: pay.receiptNo,
      isRefund: Boolean(pay.isRefund),
    })),
    recentMcpLogs: (recentMcpLogsRaw as any[]).map((log) => ({
      _id: String(log._id),
      toolName: log.toolName,
      status: log.status === "error" ? "error" : "success",
      latencyMs: log.latencyMs || 0,
      error: log.error || "",
      timestamp: log.timestamp ? new Date(log.timestamp).toISOString() : new Date().toISOString(),
    })),
    topMcpTools,
  };
}

export async function toggleClinicStatus(
  dentistEmail: string,
  targetStatus: "active" | "suspended"
) {
  await connectDB();
  const normalizedEmail = dentistEmail.trim().toLowerCase();
  const isActive = targetStatus === "active";

  const res = await ClinicProfileModel.updateOne(
    { dentistEmail: normalizedEmail },
    { $set: { status: targetStatus, isActive, updatedAt: new Date() } }
  );

  return res.modifiedCount > 0;
}

export async function revokeClinicMcpToken(dentistEmail: string) {
  await connectDB();
  const normalizedEmail = dentistEmail.trim().toLowerCase();

  const res = await ClinicProfileModel.updateOne(
    { dentistEmail: normalizedEmail },
    {
      $set: {
        mcpTokenRevoked: true,
        mcpTokenRevokedAt: new Date(),
        updatedAt: new Date(),
      },
    }
  );

  return res.modifiedCount > 0;
}

export async function updateClinicTier(
  dentistEmail: string,
  tier: "trial" | "pro"
) {
  await connectDB();
  const normalizedEmail = dentistEmail.trim().toLowerCase();

  const res = await ClinicProfileModel.updateOne(
    { dentistEmail: normalizedEmail },
    { $set: { tier, updatedAt: new Date() } }
  );

  return res.modifiedCount > 0;
}

export async function deleteClinic(dentistEmail: string) {
  await connectDB();
  const normalizedEmail = dentistEmail.trim().toLowerCase();

  await Promise.all([
    ClinicProfileModel.deleteMany({ dentistEmail: normalizedEmail }),
    PatientModel.deleteMany({ dentistEmail: normalizedEmail }),
    AppointmentModel.deleteMany({ dentistEmail: normalizedEmail }),
    PaymentModel.deleteMany({ dentistEmail: normalizedEmail }),
    FeeModel.deleteMany({ dentistEmail: normalizedEmail }),
    McpLogModel.deleteMany({ dentistEmail: normalizedEmail }),
  ]);

  return true;
}

export async function seedClinicData(dentistEmail: string, doctorName?: string) {
  return seedSampleDataForDoctor(dentistEmail, doctorName);
}
