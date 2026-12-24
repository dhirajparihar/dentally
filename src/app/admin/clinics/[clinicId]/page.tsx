"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  CreditCard,
  Key,
  Mail,
  MapPin,
  Phone,
  Power,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import {
  ClinicActionDialog,
  type AdminClinicAction,
} from "@/components/admin/ClinicActionDialog";
import {
  formatAdminDate,
  formatAdminDateTime,
  formatAdminMoney,
} from "@/components/admin/adminFormatters";
import { getClinicPaymentMethods, getCurrencyConfig } from "@/lib/currency";
import type { AdminClinicDetail } from "@/lib/db/adminRepository";

type DetailTab = "overview" | "clinical" | "billing" | "mcp";

export default function AdminClinicDetailPage() {
  const { clinicId } = useParams<{ clinicId: string }>();
  const router = useRouter();

  const [detail, setDetail] = useState<AdminClinicDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [confirmAction, setConfirmAction] = useState<AdminClinicAction | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [isUpdatingTier, setIsUpdatingTier] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const showFeedback = (type: "success" | "error", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadClinicDetail = useCallback(async () => {
    if (!clinicId) return;
    setIsLoading(true);
    setError(null);
    setNotFound(false);

    try {
      const res = await fetch(`/api/admin/clinics/${encodeURIComponent(clinicId)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.status === 404) {
        setNotFound(true);
        setDetail(null);
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || "Failed to load clinic details");
      }
      setDetail(data);
    } catch (err: any) {
      setError(err?.message || "Failed to load clinic details");
    } finally {
      setIsLoading(false);
    }
  }, [clinicId]);

  useEffect(() => {
    loadClinicDetail();
  }, [loadClinicDetail]);

  const handleConfirmAction = async () => {
    if (!confirmAction || !detail) return;
    const { clinic } = detail;
    setIsMutating(true);

    try {
      let payload: Record<string, unknown>;
      if (confirmAction === "suspend" || confirmAction === "reactivate") {
        payload = {
          action: "toggle_status",
          dentistEmail: clinic.dentistEmail,
          status: confirmAction === "suspend" ? "suspended" : "active",
        };
      } else if (confirmAction === "revoke") {
        payload = {
          action: "revoke_mcp_token",
          dentistEmail: clinic.dentistEmail,
        };
      } else if (confirmAction === "seed") {
        payload = {
          action: "seed_sample_data",
          dentistEmail: clinic.dentistEmail,
          doctorName: clinic.dentistName,
        };
      } else {
        payload = {
          action: "delete_clinic",
          dentistEmail: clinic.dentistEmail,
        };
      }

      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      setConfirmAction(null);

      if (confirmAction === "delete") {
        router.push("/admin");
        return;
      }

      await loadClinicDetail();

      if (confirmAction === "suspend") {
        showFeedback("success", `Clinic "${clinic.clinicName}" is now suspended.`);
      } else if (confirmAction === "reactivate") {
        showFeedback("success", `Clinic "${clinic.clinicName}" is now active.`);
      } else if (confirmAction === "revoke") {
        showFeedback("success", `MCP bearer token revoked for "${clinic.clinicName}".`);
      } else if (confirmAction === "seed") {
        showFeedback("success", `Sample clinical data loaded for "${clinic.clinicName}".`);
      }
    } catch (err: any) {
      showFeedback("error", err?.message || "Failed to execute action");
    } finally {
      setIsMutating(false);
    }
  };

  const handleToggleTier = async () => {
    if (!detail) return;
    const nextTier = detail.clinic.tier === "pro" ? "trial" : "pro";
    setIsUpdatingTier(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_tier",
          dentistEmail: detail.clinic.dentistEmail,
          tier: nextTier,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update tier");

      await loadClinicDetail();
      showFeedback("success", `Plan tier updated to ${nextTier.toUpperCase()}.`);
    } catch (err: any) {
      showFeedback("error", err?.message || "Failed to update plan tier");
    } finally {
      setIsUpdatingTier(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading clinic details">
        <div className="h-28 bg-white rounded-3xl border border-[#E4E9F0]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-28 bg-white rounded-3xl border border-[#E4E9F0]" />
          ))}
        </div>
        <div className="h-80 bg-white rounded-3xl border border-[#E4E9F0]" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="bg-white rounded-3xl border border-[#E4E9F0] p-8 text-center space-y-4 shadow-xs">
        <Building2 className="w-10 h-10 text-[#8291A7] mx-auto opacity-60" />
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[#111C3A]">Clinic not found</h2>
          <p className="text-xs text-[#64748B]">
            This tenant clinic record does not exist or may have been removed.
          </p>
        </div>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0089A8] hover:bg-[#00738E] text-white text-xs font-semibold transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Clinics</span>
        </Link>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="bg-white rounded-3xl border border-rose-200 p-8 text-center space-y-3 shadow-xs">
        <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
        <h2 className="font-bold text-base text-[#111C3A]">Unable to Load Clinic Details</h2>
        <p className="text-xs text-[#64748B] font-mono">{error || "Unknown error"}</p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Link
            href="/admin"
            className="px-4 py-2 rounded-xl bg-[#FAFBFC] hover:bg-[#EDF7FA] border border-[#E4E9F0] text-[#111C3A] text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Clinics</span>
          </Link>
          <button
            type="button"
            onClick={loadClinicDetail}
            className="px-4 py-2 rounded-xl bg-[#0089A8] hover:bg-[#00738E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  const {
    clinic,
    metrics,
    recentPatients,
    recentAppointments,
    recentPayments,
    recentMcpLogs,
    topMcpTools,
  } = detail;

  const initials = clinic.dentistName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "CL";

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ================= BREADCRUMB & CLINIC HERO ================= */}
      <section className="bg-white rounded-3xl border border-[#E4E9F0] p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#52627A] hover:text-[#0089A8] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Tenant Clinics</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadClinicDetail}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAFBFC] hover:bg-[#EDF7FA] border border-[#E4E9F0] text-[#111C3A] font-semibold text-xs transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#0089A8]" />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              disabled={isUpdatingTier}
              onClick={handleToggleTier}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAFBFC] hover:bg-[#EDF7FA] border border-[#E4E9F0] text-[#111C3A] font-semibold text-xs transition-colors disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#0089A8]" />
              <span>{clinic.tier === "pro" ? "Switch to Trial" : "Upgrade to Pro"}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction("seed")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDF7FA] hover:bg-[#DFF3FC] border border-[#CDEBF2] text-[#00738E] font-semibold text-xs transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Seed Demo Data</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction("revoke")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 font-semibold text-xs transition-colors"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Revoke MCP Key</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setConfirmAction(clinic.status === "active" ? "suspend" : "reactivate")
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold text-xs transition-colors ${
                clinic.status === "active"
                  ? "bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700"
                  : "bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700"
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{clinic.status === "active" ? "Suspend" : "Reactivate"}</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmAction("delete")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 font-semibold text-xs transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-[#E4E9F0]">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#EDF7FA] text-[#0089A8] border border-[#CDEBF2] flex items-center justify-center font-bold text-sm shrink-0">
              {initials}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111C3A]">
                  {clinic.clinicName}
                </h2>
                {clinic.status === "active" ? (
                  <span className="status-pill scheduled text-[11px] py-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    Active
                  </span>
                ) : (
                  <span className="status-pill cancelled text-[11px] py-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                    Suspended
                  </span>
                )}
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono border ${
                    clinic.tier === "pro"
                      ? "bg-teal-50 text-teal-800 border-teal-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  {clinic.tier.toUpperCase()}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                    clinic.isConfigured
                      ? "bg-[#E6F6F3] text-[#167D69] border-[#BDEADA]"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {clinic.isConfigured ? "Onboarding Complete" : "Setup Pending"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52627A]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#111C3A]">
                  <Stethoscope className="w-3.5 h-3.5 text-[#0089A8]" />
                  Dr. {clinic.dentistName}
                </span>
                <span>{clinic.qualification}</span>
                {clinic.regNo && (
                  <span className="font-mono text-[11px] text-[#64748B]">
                    Reg: {clinic.regNo}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B] font-mono">
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3 h-3 text-[#0089A8]" />
                  {clinic.dentistEmail}
                </span>
                {clinic.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3 text-[#8291A7]" />
                    {clinic.phone}
                  </span>
                )}
                <span>Joined {formatAdminDate(clinic.createdAt)}</span>
                <span>Last active {formatAdminDateTime(clinic.lastActiveAt)}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-[#E6F6F3] border-[#BDEADA] text-[#167D69]"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ================= CLINIC PULSE METRICS ================= */}
      <section
        aria-label="Clinic summary metrics"
        className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 xl:grid-cols-4 sm:gap-4"
      >
        <div className="overview-metric" data-tone="blue">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#52627A]">Registered Patients</span>
            <span className="overview-metric-icon w-8 h-8 rounded-xl flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#111C3A]">
            {clinic.patientCount}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            {metrics.completePatients} complete &middot; {metrics.provisionalPatients} provisional
          </p>
        </div>

        <div className="overview-metric" data-tone="teal">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#52627A]">Appointments</span>
            <span className="overview-metric-icon w-8 h-8 rounded-xl flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#111C3A]">
            {clinic.appointmentCount}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            {metrics.appointmentsByStatus.scheduled} scheduled &middot;{" "}
            {metrics.appointmentsByStatus.completed} completed
          </p>
        </div>

        <div className="overview-metric" data-tone="green">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#52627A]">Revenue Collected</span>
            <span className="overview-metric-icon w-8 h-8 rounded-xl flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#111C3A]">
            {formatAdminMoney(clinic.totalCollected, clinic.currency)}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            Billed {formatAdminMoney(clinic.totalBilled, clinic.currency)} &middot; Due {formatAdminMoney(metrics.outstandingBalance, clinic.currency)}
          </p>
        </div>

        <div className="overview-metric" data-tone="rose">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#52627A]">MCP Gateway Calls</span>
            <span className="overview-metric-icon w-8 h-8 rounded-xl flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#111C3A]">
            {clinic.mcpCallCount}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">
            {metrics.mcpCallsToday} today &middot; {metrics.mcpSuccessRate}% success
          </p>
        </div>
      </section>

      {/* ================= TABS ================= */}
      <div className="flex overflow-x-auto border-b border-[#E4E9F0] gap-2" role="tablist" aria-label="Clinic details sections">
        {(
          [
            { id: "overview", label: "Profile & Settings", icon: Building2 },
            {
              id: "clinical",
              label: `Patients & Visits (${clinic.patientCount})`,
              icon: Users,
            },
            {
              id: "billing",
              label: `Billing & Payments (${recentPayments.length})`,
              icon: CreditCard,
            },
            {
              id: "mcp",
              label: `MCP Activity (${metrics.mcpCallsTotal})`,
              icon: Cpu,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 px-4 text-xs font-semibold flex items-center gap-2 border-b-2 whitespace-nowrap transition-colors ${
                isSelected
                  ? "border-[#0089A8] text-[#0089A8]"
                  : "border-transparent text-[#64748B] hover:text-[#111C3A]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: PROFILE & SETTINGS ================= */}
      {activeTab === "overview" && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Clinic Profile & Operatory Info */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E4E9F0]">
              <Building2 className="w-4 h-4 text-[#0089A8]" />
              <h3 className="font-bold text-sm text-[#111C3A]">Clinic Profile &amp; Operatory Configuration</h3>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#FAFBFC] border border-[#E4E9F0]">
                <dt className="text-[#64748B] font-medium flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0089A8]" />
                  Clinic Address
                </dt>
                <dd className="mt-1 font-semibold text-[#111C3A]">
                  {clinic.address || "Not specified"}
                </dd>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAFBFC] border border-[#E4E9F0]">
                <dt className="text-[#64748B] font-medium flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-[#0089A8]" />
                  {getCurrencyConfig(clinic.currency).supportsUpi ? "Chairside UPI ID" : "Billing Currency"}
                </dt>
                <dd className="mt-1 font-mono font-semibold text-[#111C3A]">
                  {getCurrencyConfig(clinic.currency).supportsUpi
                    ? clinic.upiId || "Not configured"
                    : getCurrencyConfig(clinic.currency).label}
                </dd>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAFBFC] border border-[#E4E9F0]">
                <dt className="text-[#64748B] font-medium flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0089A8]" />
                  Working Hours &amp; Slot Duration
                </dt>
                <dd className="mt-1 font-mono font-semibold text-[#111C3A]">
                  {clinic.workingHoursStart} – {clinic.workingHoursEnd} ({clinic.slotDuration} min slots)
                </dd>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FAFBFC] border border-[#E4E9F0]">
                <dt className="text-[#64748B] font-medium flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0089A8]" />
                  {getCurrencyConfig(clinic.currency).regLabel}
                </dt>
                <dd className="mt-1 font-mono font-semibold text-[#111C3A]">
                  {clinic.regNo || "Not provided"}
                </dd>
              </div>

              <div className="sm:col-span-2 p-3.5 rounded-2xl bg-[#FAFBFC] border border-[#E4E9F0]">
                <dt className="text-[#64748B] font-medium flex items-center gap-1.5">
                  <Receipt className="w-3.5 h-3.5 text-[#0089A8]" />
                  Receipt Footer Note
                </dt>
                <dd className="mt-1 text-[#111C3A] italic">
                  &ldquo;{clinic.receiptFooter}&rdquo;
                </dd>
              </div>
            </dl>

            {/* Configured Treatments */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs uppercase tracking-wider text-[#52627A]">
                  Configured Appointment Treatments ({clinic.appointmentTreatments.length})
                </h4>
              </div>
              {clinic.appointmentTreatments.length === 0 ? (
                <p className="text-xs text-[#64748B]">No custom treatments configured.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {clinic.appointmentTreatments.map((t) => (
                    <div
                      key={t.name}
                      className="p-3 rounded-xl bg-[#FAFBFC] border border-[#E4E9F0] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#111C3A] truncate">{t.name}</div>
                        <div className="text-[11px] text-[#64748B] font-mono">
                          {t.duration} mins
                        </div>
                      </div>
                      <span className="font-mono font-bold text-[#0089A8] shrink-0">
                        {typeof t.charge === "number" ? formatAdminMoney(t.charge, clinic.currency) : "Custom"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Operatory Outcome Breakdown & Tenant Metadata */}
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E4E9F0]">
                <Activity className="w-4 h-4 text-[#0089A8]" />
                <h3 className="font-bold text-sm text-[#111C3A]">Appointment Outcomes</h3>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFBFC] border border-[#E4E9F0]">
                  <span className="text-[#52627A]">Scheduled</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {metrics.appointmentsByStatus.scheduled}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFBFC] border border-[#E4E9F0]">
                  <span className="text-[#52627A]">Completed</span>
                  <span className="font-mono font-bold text-[#0089A8]">
                    {metrics.appointmentsByStatus.completed}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFBFC] border border-[#E4E9F0]">
                  <span className="text-[#52627A]">Missed</span>
                  <span className="font-mono font-bold text-amber-700">
                    {metrics.appointmentsByStatus.missed}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFBFC] border border-[#E4E9F0]">
                  <span className="text-[#52627A]">Cancelled</span>
                  <span className="font-mono font-bold text-rose-700">
                    {metrics.appointmentsByStatus.cancelled}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#E4E9F0]">
                <Cpu className="w-4 h-4 text-[#0089A8]" />
                <h3 className="font-bold text-sm text-[#111C3A]">Tenant Record Metadata</h3>
              </div>
              <div className="space-y-2 font-mono text-[11px] text-[#52627A]">
                <div className="flex justify-between gap-2">
                  <span>Tenant ID:</span>
                  <span className="text-[#111C3A] truncate">{clinic.id}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Created:</span>
                  <span className="text-[#111C3A]">{formatAdminDateTime(clinic.createdAt)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Updated:</span>
                  <span className="text-[#111C3A]">{formatAdminDateTime(clinic.updatedAt)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>MCP Token:</span>
                  <span
                    className={
                      clinic.mcpTokenRevoked
                        ? "text-rose-700 font-bold"
                        : clinic.mcpStatus === "live"
                        ? "text-emerald-700 font-bold"
                        : "text-[#111C3A]"
                    }
                  >
                    {clinic.mcpTokenRevoked
                      ? "Revoked"
                      : clinic.mcpStatus === "live"
                      ? "Live Connected"
                      : "Token Issued"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================= TAB 2: PATIENTS & VISITS ================= */}
      {activeTab === "clinical" && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Patients */}
          <div className="bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E9F0]">
              <h3 className="font-bold text-sm text-[#111C3A] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0089A8]" />
                Recent Patients
              </h3>
              <span className="text-[11px] font-mono text-[#64748B]">
                Showing latest {recentPatients.length} of {clinic.patientCount}
              </span>
            </div>

            {recentPatients.length === 0 ? (
              <div className="workspace-empty">
                <Users className="w-6 h-6 text-[#8291A7] mb-2 opacity-60" />
                <p className="font-semibold text-[#111C3A]">No patients registered yet</p>
                <p className="text-xs text-[#64748B] mt-1">
                  Patients added via the clinic dashboard or ChatGPT MCP will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E4E9F0]">
                {recentPatients.map((patient) => (
                  <div key={patient._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#111C3A] truncate">{patient.name}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            patient.registrationStatus === "provisional"
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-[#E6F6F3] text-[#167D69] border border-[#BDEADA]"
                          }`}
                        >
                          {patient.registrationStatus === "provisional" ? "Provisional" : "Complete"}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] font-mono mt-0.5">
                        {patient.phone}
                        {patient.age ? ` • ${patient.age}y` : ""}
                        {patient.gender ? ` ${patient.gender}` : ""}
                      </div>
                    </div>
                    <div className="text-right text-[11px] font-mono text-[#64748B] shrink-0">
                      <div>Reg: {patient.registeredDate || "—"}</div>
                      {patient.lastVisit && <div>Last: {patient.lastVisit}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Appointments */}
          <div className="bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E9F0]">
              <h3 className="font-bold text-sm text-[#111C3A] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0089A8]" />
                Recent Appointments
              </h3>
              <span className="text-[11px] font-mono text-[#64748B]">
                Showing latest {recentAppointments.length} of {clinic.appointmentCount}
              </span>
            </div>

            {recentAppointments.length === 0 ? (
              <div className="workspace-empty">
                <Calendar className="w-6 h-6 text-[#8291A7] mb-2 opacity-60" />
                <p className="font-semibold text-[#111C3A]">No appointments tracked yet</p>
                <p className="text-xs text-[#64748B] mt-1">
                  Appointments booked by this clinic will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E4E9F0]">
                {recentAppointments.map((apt) => (
                  <div key={apt._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-[#111C3A] truncate">
                        {apt.patientName}
                      </div>
                      <div className="text-[11px] text-[#52627A] truncate">
                        {apt.procedure} ({apt.durationMinutes} min)
                      </div>
                      <div className="text-[11px] text-[#64748B] font-mono mt-0.5">
                        {apt.date} &middot; {apt.time}
                      </div>
                    </div>
                    <span className={`status-pill ${apt.status} text-[10px] py-1 shrink-0`}>
                      {apt.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ================= TAB 3: BILLING & PAYMENTS ================= */}
      {activeTab === "billing" && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white border border-[#E4E9F0] shadow-xs">
              <span className="text-[11px] font-mono text-[#64748B] block">Total Billed (Net Fees)</span>
              <span className="text-xl font-bold font-mono text-[#111C3A] mt-1 block">
                {formatAdminMoney(clinic.totalBilled, clinic.currency)}
              </span>
            </div>
            <div className="p-5 rounded-3xl bg-white border border-[#E4E9F0] shadow-xs">
              <span className="text-[11px] font-mono text-[#64748B] block">Gross Collected</span>
              <span className="text-xl font-bold font-mono text-emerald-700 mt-1 block">
                {formatAdminMoney(clinic.totalCollected, clinic.currency)}
              </span>
            </div>
            <div className="p-5 rounded-3xl bg-white border border-[#E4E9F0] shadow-xs">
              <span className="text-[11px] font-mono text-[#64748B] block">Refunds Issued</span>
              <span className="text-xl font-bold font-mono text-amber-700 mt-1 block">
                {formatAdminMoney(metrics.totalRefunds, clinic.currency)}
              </span>
            </div>
            <div className="p-5 rounded-3xl bg-white border border-[#E4E9F0] shadow-xs">
              <span className="text-[11px] font-mono text-[#64748B] block">Outstanding Balance</span>
              <span className="text-xl font-bold font-mono text-rose-700 mt-1 block">
                {formatAdminMoney(metrics.outstandingBalance, clinic.currency)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-xs space-y-4">
              <h3 className="font-bold text-sm text-[#111C3A] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#0089A8]" />
                Collection by Payment Method
              </h3>
              <div className="space-y-2.5 text-xs">
                {getClinicPaymentMethods(clinic.currency).map((method) => (
                  <div
                    key={method}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#FAFBFC] border border-[#E4E9F0]"
                  >
                    <span className="font-semibold text-[#52627A]">{method}</span>
                    <span className="font-mono font-bold text-[#111C3A]">
                      {formatAdminMoney(metrics.paymentsByMethod[method] ?? 0, clinic.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E4E9F0]">
                <h3 className="font-bold text-sm text-[#111C3A] flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#0089A8]" />
                  Recent Payment Transactions
                </h3>
                <span className="text-[11px] font-mono text-[#64748B]">
                  Latest {recentPayments.length}
                </span>
              </div>

              {recentPayments.length === 0 ? (
                <div className="workspace-empty">
                  <Receipt className="w-6 h-6 text-[#8291A7] mb-2 opacity-60" />
                  <p className="font-semibold text-[#111C3A]">No payments recorded yet</p>
                  <p className="text-xs text-[#64748B] mt-1">
                    Receipts and refunds recorded for this clinic will appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E4E9F0]">
                  {recentPayments.map((pay) => (
                    <div key={pay._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#111C3A] truncate">
                            {pay.patientName}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#EDF7FA] text-[#00738E] border border-[#CDEBF2]">
                            {pay.paymentMethod}
                          </span>
                          {pay.isRefund && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                              Refund
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#64748B] font-mono mt-0.5">
                          Receipt {pay.receiptNo} &middot; {pay.date} {pay.time}
                        </div>
                      </div>
                      <span
                        className={`font-mono font-bold text-sm shrink-0 ${
                          pay.isRefund ? "text-rose-700" : "text-emerald-700"
                        }`}
                      >
                        {pay.isRefund
                          ? `-${formatAdminMoney(pay.amount, clinic.currency)}`
                          : formatAdminMoney(pay.amount, clinic.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ================= TAB 4: MCP ACTIVITY ================= */}
      {activeTab === "mcp" && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white border border-[#E4E9F0] shadow-xs">
              <span className="text-[11px] font-mono text-[#64748B] block">Token Status</span>
              <span className="text-base font-bold text-[#111C3A] mt-1 block">
                {clinic.mcpTokenRevoked
                  ? "Revoked"
                  : clinic.mcpStatus === "live"
                  ? "Live Connected"
                  : "Token Issued, Idle"}
              </span>
              <span className="text-[10px] text-[#64748B] font-mono">
                {clinic.mcpTokenRevokedAt
                  ? `Revoked ${formatAdminDateTime(clinic.mcpTokenRevokedAt)}`
                  : clinic.mcpLastCalledAt
                  ? `Last call ${formatAdminDateTime(clinic.mcpLastCalledAt)}`
                  : "No calls yet"}
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-[#E4E9F0] shadow-xs">
              <span className="text-[11px] font-mono text-[#64748B] block">Logged MCP Calls</span>
              <span className="text-2xl font-bold font-mono text-[#111C3A] mt-1 block">
                {metrics.mcpCallsTotal}
              </span>
              <span className="text-[10px] text-[#64748B] font-mono">
                {metrics.mcpCallsToday} today (30-day log retention)
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-[#E4E9F0] shadow-xs">
              <span className="text-[11px] font-mono text-[#64748B] block">Success Rate</span>
              <span className="text-2xl font-bold font-mono text-emerald-700 mt-1 block">
                {metrics.mcpSuccessRate}%
              </span>
              <span className="text-[10px] text-[#64748B] font-mono">
                {metrics.mcpErrorCount} logged errors
              </span>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-[#E4E9F0] shadow-xs">
              <span className="text-[11px] font-mono text-[#64748B] block">Avg Latency</span>
              <span className="text-2xl font-bold font-mono text-[#0089A8] mt-1 block">
                {metrics.mcpAvgLatencyMs}ms
              </span>
              <span className="text-[10px] text-[#64748B] font-mono">
                Successful tool execution avg
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-xs space-y-4">
              <h3 className="font-bold text-sm text-[#111C3A] flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#0089A8]" />
                Top Tools Invoked
              </h3>

              {topMcpTools.length === 0 ? (
                <p className="text-xs text-[#64748B]">No MCP tool invocations logged yet.</p>
              ) : (
                <div className="space-y-3">
                  {topMcpTools.map((tool) => (
                    <div key={tool.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[#111C3A] font-semibold truncate">{tool.name}</span>
                        <span className="text-[#0089A8] font-bold shrink-0">
                          {tool.count} ({tool.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-[#FAFBFC] border border-[#E4E9F0] overflow-hidden">
                        <div
                          className="h-full bg-[#0089A8] rounded-full"
                          style={{ width: `${Math.max(8, tool.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-2 bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E4E9F0]">
                <h3 className="font-bold text-sm text-[#111C3A] flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#0089A8]" />
                  Recent MCP Gateway Logs
                </h3>
                <span className="text-[11px] font-mono text-[#64748B]">
                  Latest {recentMcpLogs.length}
                </span>
              </div>

              {recentMcpLogs.length === 0 ? (
                <div className="workspace-empty">
                  <Cpu className="w-6 h-6 text-[#8291A7] mb-2 opacity-60" />
                  <p className="font-semibold text-[#111C3A]">No MCP gateway traffic yet</p>
                  <p className="text-xs text-[#64748B] mt-1">
                    Tool calls from this clinic&apos;s ChatGPT integration will appear here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E4E9F0]">
                  {recentMcpLogs.map((log) => (
                    <div key={log._id} className="py-3 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-[#111C3A] truncate">
                            {log.toolName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                              log.status === "success"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            {log.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] font-mono text-[#64748B] shrink-0">
                          <span>{log.latencyMs}ms</span>
                          <span>{formatAdminDateTime(log.timestamp)}</span>
                        </div>
                      </div>
                      {log.error && (
                        <p className="text-[11px] font-mono text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200">
                          {log.error}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {confirmAction && (
        <ClinicActionDialog
          key={`${confirmAction}:${clinic.dentistEmail}`}
          action={confirmAction}
          clinic={clinic}
          isExecuting={isMutating}
          onConfirm={handleConfirmAction}
          onClose={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}
