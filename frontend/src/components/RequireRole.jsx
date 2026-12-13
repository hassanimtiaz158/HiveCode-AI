import { ShieldAlert } from "lucide-react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../store/auth";
import { getDefaultHomeForRole, getUserRole } from "../utils/roles";
import { AppLayout } from "./site/AppLayout";

export function RequireRole({ allowedRoles, children }) {
  const status = useAuth((state) => state.status);
  const user = useAuth((state) => state.user);
  const location = useLocation();

  if (status === "idle" || status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-navy-950 px-5 text-center">
        <p className="text-sm text-slate-300" role="status">
          Checking your session...
        </p>
      </main>
    );
  }

  if (!user) {
    return <Navigate replace state={{ from: location.pathname }} to="/login" />;
  }

  const role = getUserRole(user);
  if (!allowedRoles.includes(role)) {
    const home = getDefaultHomeForRole(role);
    return (
      <AppLayout
        subtitle="Your account role does not have permission to view this screen."
        title="Access Denied"
      >
        <div className="mx-auto max-w-lg rounded-3xl border border-rose-500/30 bg-rose-500/5 p-8 text-center shadow-card">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-white">403 — Restricted Area</h2>
          <p className="mt-2 text-sm text-slate-300">
            Signed in with role <code className="font-mono text-brand-cyan">{role}</code>. This
            section is only available to{" "}
            <code className="font-mono text-slate-200">{allowedRoles.join(", ")}</code> accounts.
          </p>
          <Link className="btn-primary mt-6 inline-flex w-auto px-6 text-sm" to={home}>
            Return to Your Workspace
          </Link>
        </div>
      </AppLayout>
    );
  }

  return children;
}
