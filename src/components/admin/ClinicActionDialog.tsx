"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Key,
  Power,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import type { AdminClinicSummary } from "@/lib/db/adminRepository";

export type AdminClinicAction = "suspend" | "reactivate" | "revoke" | "seed" | "delete";

interface ClinicActionDialogProps {
  action: AdminClinicAction;
  clinic: Pick<
    AdminClinicSummary,
    "clinicName" | "dentistEmail" | "dentistName" | "patientCount" | "appointmentCount"
  >;
  isExecuting: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

export function ClinicActionDialog({
  action,
  clinic,
  isExecuting,
  onConfirm,
  onClose,
}: ClinicActionDialogProps) {
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");

  const isDeleteAllowed =
    deleteConfirmInput.trim().toUpperCase() === "DELETE" ||
    deleteConfirmInput.trim() === clinic.dentistEmail;

  const isConfirmDisabled = isExecuting || (action === "delete" && !isDeleteAllowed);

  return (
    <WorkspaceDialog
      label="Confirm tenant action"
      onDismiss={() => {
        if (!isExecuting) onClose();
      }}
      dismissOnBackdrop
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E4E9F0] space-y-5 animate-in fade-in zoom-in-95 my-auto text-[#111C3A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`p-3 rounded-2xl shrink-0 ${
              action === "suspend" || action === "delete"
                ? "bg-rose-100 text-rose-700"
                : action === "reactivate"
                ? "bg-emerald-100 text-emerald-700"
                : action === "revoke"
                ? "bg-amber-100 text-amber-700"
                : "bg-[#EDF7FA] text-[#0089A8]"
            }`}
          >
            {action === "suspend" && <Power className="w-5 h-5" />}
            {action === "reactivate" && <CheckCircle2 className="w-5 h-5" />}
            {action === "revoke" && <Key className="w-5 h-5" />}
            {action === "seed" && <Sparkles className="w-5 h-5" />}
            {action === "delete" && <Trash2 className="w-5 h-5" />}
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-base text-[#111C3A]">
              {action === "suspend" && "Engage AI Kill Switch?"}
              {action === "reactivate" && "Reactivate Clinic Tenant?"}
              {action === "revoke" && "Revoke MCP Bearer Token?"}
              {action === "seed" && "Pre-seed Realistic Demo Data?"}
              {action === "delete" && "Permanently Purge Tenant?"}
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5 font-mono truncate">
              {clinic.clinicName} &bull; {clinic.dentistEmail}
            </p>
          </div>

          <button
            type="button"
            disabled={isExecuting}
            onClick={onClose}
            aria-label="Close modal"
            className="text-[#8291A7] hover:text-[#111C3A] p-1 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-xs text-[#52627A] space-y-3 leading-relaxed">
          {action === "suspend" && (
            <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/60 text-rose-900 space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5 text-rose-900">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                Immediate Kill Switch Impact:
              </div>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-rose-800">
                <li>Incoming tool calls from their connected ChatGPT will be rejected (403 Forbidden).</li>
                <li>The doctor will be immediately blocked from logging into the clinic dashboard.</li>
              </ul>
            </div>
          )}

          {action === "reactivate" && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/60 text-emerald-900 space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5 text-emerald-900">
                <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                Restoration Details:
              </div>
              <p className="text-[11px] text-emerald-800">
                The doctor will regain full access to their dashboard, and incoming ChatGPT MCP calls with a valid bearer token will be accepted again.
              </p>
            </div>
          )}

          {action === "revoke" && (
            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/60 text-amber-900 space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5 text-amber-900">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                Token Invalidation Impact:
              </div>
              <p className="text-[11px] text-amber-800">
                Their currently configured ChatGPT custom GPT will lose authorization immediately. The doctor must visit their dashboard to generate and copy a fresh key into ChatGPT.
              </p>
            </div>
          )}

          {action === "seed" && (
            <div className="p-3.5 rounded-2xl bg-[#EDF7FA] border border-[#CDEBF2] text-[#005B70] space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5 text-[#0089A8]">
                <Sparkles className="w-3.5 h-3.5 text-[#0089A8] shrink-0" />
                Sample Data Population:
              </div>
              <p className="text-[11px] text-[#005B70]">
                Populates realistic patients, appointments, and billing fee records for Dr. {clinic.dentistName}. Existing records are preserved.
              </p>
            </div>
          )}

          {action === "delete" && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/60 text-rose-900 space-y-1.5">
                <div className="font-semibold flex items-center gap-1.5 text-rose-900">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                  Irreversible Tenant Deletion:
                </div>
                <p className="text-[11px] text-rose-800">
                  This permanently purges all records for this clinic ({clinic.patientCount} patients, {clinic.appointmentCount} visits), clinic profile settings, and MCP keys.
                </p>
              </div>

              <div>
                <label htmlFor="admin-type" className="block text-xs font-semibold text-[#111C3A] mb-1">
                  Type <span className="font-mono text-rose-700 font-bold">DELETE</span> to confirm:
                </label>
                <input
                  id="admin-type"
                  type="text"
                  autoFocus
                  value={deleteConfirmInput}
                  onChange={(e) => setDeleteConfirmInput(e.target.value)}
                  placeholder="Type DELETE"
                  className="w-full p-2.5 rounded-xl border border-[#E4E9F0] bg-[#FAFBFC] outline-none focus:border-rose-600 font-mono text-xs"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E4E9F0]">
          <button
            type="button"
            disabled={isExecuting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748B] hover:bg-[#FAFBFC] transition-colors"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isConfirmDisabled}
            onClick={() => void onConfirm()}
            className={`px-5 py-2 rounded-xl text-xs font-semibold text-white shadow-xs transition-all flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${
              action === "suspend" || action === "delete"
                ? "bg-rose-600 hover:bg-rose-700"
                : action === "reactivate"
                ? "bg-emerald-600 hover:bg-emerald-700"
                : action === "revoke"
                ? "bg-amber-600 hover:bg-amber-700"
                : "bg-[#0089A8] hover:bg-[#00738E]"
            }`}
          >
            {isExecuting ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Executing...</span>
              </>
            ) : (
              <>
                {action === "suspend" && "Confirm Kill Switch"}
                {action === "reactivate" && "Confirm Reactivation"}
                {action === "revoke" && "Confirm Invalidation"}
                {action === "seed" && "Load Demo Records"}
                {action === "delete" && "Permanently Purge"}
              </>
            )}
          </button>
        </div>
      </div>
    </WorkspaceDialog>
  );
}
