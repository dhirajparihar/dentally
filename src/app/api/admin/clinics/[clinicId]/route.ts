import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isSuperAdminUser } from "@/lib/adminAuth";
import { getAdminClinicDetail } from "@/lib/db/adminRepository";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ clinicId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !isSuperAdminUser(session)) {
      return NextResponse.json(
        { error: "Forbidden: Superadmin credentials required to access platform operations." },
        { status: 403 }
      );
    }

    const { clinicId } = await context.params;
    const detail = await getAdminClinicDetail(clinicId);
    if (!detail) {
      return NextResponse.json({ error: "Clinic not found." }, { status: 404 });
    }

    return NextResponse.json(detail, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error: any) {
    console.error("[Admin Clinic Detail API] Failed to fetch clinic detail:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to load clinic details" },
      { status: 500 }
    );
  }
}
