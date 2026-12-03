export interface AdminSessionLike {
  user?: {
    email?: string | null;
    role?: unknown;
    isSuperAdmin?: unknown;
  } | null;
}

export function isSuperAdminUser(session: AdminSessionLike | null | undefined): boolean {
  if (!session?.user?.email) return false;
  const userEmail = session.user.email.toLowerCase().trim();
  const adminEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  return (
    adminEmails.includes(userEmail) ||
    session.user.role === "superadmin" ||
    Boolean(session.user.isSuperAdmin)
  );
}
