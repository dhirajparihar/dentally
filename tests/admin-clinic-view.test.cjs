const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function load(file, dependencies = {}) {
  const filename = join(__dirname, "../src", file);
  const source = ts.transpile(readFileSync(filename, "utf8"), {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  });
  const mod = { exports: {} };
  new Function("require", "module", "exports", source)(
    (name) => dependencies[name] ?? require(name),
    mod,
    mod.exports
  );
  return mod.exports;
}

const adminAuth = load("lib/adminAuth.ts");
const currency = load("lib/currency.ts");
const onboarding = load("lib/clinicOnboarding.ts", { "@/lib/currency": currency });
const treatments = load("lib/appointmentTreatments.ts");

function chainQuery(result) {
  const query = {
    sort: () => query,
    limit: () => query,
    select: () => query,
    lean: async () => result,
    exec: async () => result,
  };
  return query;
}

function createRepoFixture() {
  const clinicDoc = {
    _id: "507f1f77bcf86cd799439011",
    dentistEmail: "dr.meera@example.test",
    name: "Meera Smile Studio",
    dentistName: "Meera Nair",
    qualification: "BDS, MDS (Prosthodontics)",
    regNo: "DCI-KA-9981",
    phone: "+91 98450 12345",
    address: "Indiranagar, Bengaluru",
    upiId: "meera@okicici",
    slotDuration: 30,
    workingHoursStart: "10:00 AM",
    workingHoursEnd: "07:30 PM",
    receiptFooter: "Thank you for visiting Meera Smile Studio.",
    isConfigured: true,
    status: "active",
    isActive: true,
    tier: "pro",
    mcpCallCount: 4,
    mcpLastCalledAt: new Date("2026-12-03T10:00:00Z"),
    createdAt: new Date("2026-11-01T08:00:00Z"),
    updatedAt: new Date("2026-12-03T10:00:00Z"),
    lastActiveAt: new Date("2026-12-03T10:00:00Z"),
  };

  const ClinicProfileModel = {
    find: () => chainQuery([clinicDoc]),
    findOne: (query) => {
      const matched =
        (query._id && String(clinicDoc._id) === String(query._id)) ||
        (query.dentistEmail && clinicDoc.dentistEmail === query.dentistEmail);
      return chainQuery(matched ? clinicDoc : null);
    },
  };

  const PatientModel = {
    aggregate: async () => [{ _id: clinicDoc.dentistEmail, count: 3 }],
    countDocuments: async (query) => (query.registrationStatus === "provisional" ? 1 : 3),
    find: () =>
      chainQuery([
        {
          _id: "pat-1",
          name: "Asha Verma",
          phone: "9845000001",
          age: 34,
          gender: "Female",
          registrationStatus: "complete",
          registeredDate: "2026-11-15",
          lastVisit: "2026-12-01",
        },
      ]),
  };

  const AppointmentModel = {
    aggregate: async (pipeline) => {
      if (pipeline[0]?.$match) {
        return [
          { _id: "scheduled", count: 2 },
          { _id: "completed", count: 3 },
          { _id: "missed", count: 1 },
        ];
      }
      return [{ _id: clinicDoc.dentistEmail, count: 6, completed: 3 }];
    },
    find: () =>
      chainQuery([
        {
          _id: "apt-1",
          patientId: "pat-1",
          patientName: "Asha Verma",
          patientPhone: "9845000001",
          date: "2026-12-04",
          time: "11:00 AM",
          durationMinutes: 30,
          procedure: "Consultation & Diagnostic X-Ray",
          status: "scheduled",
        },
      ]),
  };

  const FeeModel = {
    aggregate: async (pipeline) => {
      if (pipeline[0]?.$match) {
        return [{ _id: null, totalBilled: 8500 }];
      }
      return [{ _id: clinicDoc.dentistEmail, total: 8500 }];
    },
  };

  const PaymentModel = {
    aggregate: async (pipeline) => {
      if (pipeline[0]?.$match) {
        return [
          { _id: { method: "UPI", isRefund: false }, total: 5000 },
          { _id: { method: "Cash", isRefund: false }, total: 1500 },
          { _id: { method: "UPI", isRefund: true }, total: 500 },
        ];
      }
      return [{ _id: clinicDoc.dentistEmail, total: 6500 }];
    },
    find: () =>
      chainQuery([
        {
          _id: "pay-1",
          patientName: "Asha Verma",
          date: "2026-12-01",
          time: "11:30 AM",
          amount: 5000,
          paymentMethod: "UPI",
          receiptNo: "RCP-1001",
          isRefund: false,
        },
      ]),
  };

  const McpLogModel = {
    countDocuments: async () => 2,
    aggregate: async (pipeline) => {
      const groupId = pipeline.find((s) => s.$group)?.$group?._id;
      if (groupId === "$status") {
        return [
          { _id: "success", count: 3, avgLatency: 120 },
          { _id: "error", count: 1, avgLatency: 45 },
        ];
      }
      return [
        { _id: "book_appointment", count: 3 },
        { _id: "get_patient_details", count: 1 },
      ];
    },
    find: () =>
      chainQuery([
        {
          _id: "log-1",
          toolName: "book_appointment",
          status: "success",
          latencyMs: 118,
          error: "",
          timestamp: new Date("2026-12-03T10:00:00Z"),
        },
      ]),
  };

  const repo = load("lib/db/adminRepository.ts", {
    "./connect": { connectDB: async () => ({}) },
    "./models/ClinicProfile": { ClinicProfileModel },
    "./models/Patient": PatientModel,
    "./models/Appointment": AppointmentModel,
    "./models/Payment": PaymentModel,
    "./models/Fee": FeeModel,
    "./models/McpLog": McpLogModel,
    "./repository": { seedSampleDataForDoctor: async () => ({}) },
    "@/lib/clinicOnboarding": onboarding,
    "@/lib/appointmentTreatments": treatments,
    "@/lib/currency": currency,
  });

  let currentSession = { user: { email: "admin@example.test", role: "superadmin", isSuperAdmin: true } };
  const route = load("app/api/admin/clinics/[clinicId]/route.ts", {
    "next-auth": { getServerSession: async () => currentSession },
    "@/lib/auth": { authOptions: {} },
    "@/lib/adminAuth": adminAuth,
    "@/lib/db/adminRepository": repo,
  });

  return {
    clinicDoc,
    repo,
    setSession: (next) => {
      currentSession = next;
    },
    getDetail: (clinicId) =>
      route.GET({}, { params: Promise.resolve({ clinicId }) }),
  };
}

test("admin clinic detail endpoint enforces superadmin authorization", async () => {
  const app = createRepoFixture();
  app.setSession(null);
  assert.equal((await app.getDetail(app.clinicDoc._id)).status, 403);

  app.setSession({ user: { email: "dentist@example.test", role: "dentist", isSuperAdmin: false } });
  assert.equal((await app.getDetail(app.clinicDoc._id)).status, 403);
});

test("admin clinic detail endpoint returns 404 when clinic is missing", async () => {
  const app = createRepoFixture();
  const response = await app.getDetail("507f1f77bcf86cd799439099");
  assert.equal(response.status, 404);
});

test("admin clinic detail returns profile, clinical, billing, and MCP telemetry by id or email", async () => {
  const app = createRepoFixture();
  const overview = await app.repo.getPlatformAdminOverview();
  assert.equal(overview.clinics[0].id, app.clinicDoc._id);

  for (const identifier of [app.clinicDoc._id, encodeURIComponent(app.clinicDoc.dentistEmail)]) {
    const response = await app.getDetail(identifier);
    assert.equal(response.status, 200);
    const body = await response.json();

    assert.equal(body.clinic.id, app.clinicDoc._id);
    assert.equal(body.clinic.clinicName, "Meera Smile Studio");
    assert.equal(body.clinic.upiId, "meera@okicici");
    assert.equal(body.clinic.isConfigured, true);
    assert.equal(body.clinic.patientCount, 3);
    assert.equal(body.clinic.appointmentCount, 6);
    assert.equal(body.clinic.totalBilled, 8500);
    assert.equal(body.clinic.totalCollected, 6500);

    assert.equal(body.metrics.provisionalPatients, 1);
    assert.equal(body.metrics.completePatients, 2);
    assert.equal(body.metrics.totalRefunds, 500);
    assert.equal(body.metrics.outstandingBalance, 2500);
    assert.equal(body.metrics.paymentsByMethod.UPI, 5000);
    assert.equal(body.metrics.paymentsByMethod.Cash, 1500);
    assert.equal(body.metrics.mcpCallsTotal, 4);
    assert.equal(body.metrics.mcpErrorCount, 1);
    assert.equal(body.metrics.mcpSuccessRate, 75);

    assert.equal(body.recentPatients.length, 1);
    assert.equal(body.recentAppointments.length, 1);
    assert.equal(body.recentPayments.length, 1);
    assert.equal(body.recentMcpLogs.length, 1);
    assert.equal(body.topMcpTools[0].name, "book_appointment");
  }
});
