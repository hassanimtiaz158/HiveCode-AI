import { useEffect } from "react";
import { KeyRound, Shield, Trash2, User } from "lucide-react";
import { Link } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatShortDate } from "../components/ui/StatusBadge";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";
import { getUserRole } from "../utils/roles";

export function AccountSettings() {
  const user = useAuth((state) => state.user);
  const sessions = useWorkspace((state) => state.sessions);
  const loadSessions = useWorkspace((state) => state.loadSessions);
  const revokeSession = useWorkspace((state) => state.revokeSession);
  const plans = useWorkspace((state) => state.plans);
  const subscription = useWorkspace((state) => state.subscription);
  const loadSubscriptionData = useWorkspace((state) => state.loadSubscriptionData);

  const role = getUserRole(user);

  useEffect(() => {
    loadSessions().catch(() => {});
    if (role === "user") {
      loadSubscriptionData().catch(() => {});
    }
  }, [role, loadSessions, loadSubscriptionData]);

  const activePlan = plans.find((p) => p.id === subscription.plan_id) || plans[0] || { name: "Free Starter" };

  return (
    <AppLayout
      subtitle="Manage your profile, role permissions, and active refresh token sessions."
      title="Account & Security Sessions"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Card */}
        <section className="rounded-2xl border border-white/10 bg-navy-900/70 p-6 shadow-card space-y-4">
          <div className="flex items-center gap-3 border-b border-white/10 pb-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-indigo/20 text-brand-cyan">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                {user?.full_name || "Account Holder"}
              </h2>
              <p className="text-xs text-slate-400">{user?.email || "Authenticated session"}</p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <dt className="text-slate-400">Assigned RBAC Role</dt>
              <dd className="mt-1">
                <StatusBadge status={role} />
              </dd>
            </div>
            {role === "user" && (
              <div>
                <dt className="text-slate-400">Subscription Plan</dt>
                <dd className="mt-1 font-semibold text-white">
                  {activePlan.name}{" "}
                  <Link className="btn-link ml-1 text-xs" to="/subscription">
                    Change
                  </Link>
                </dd>
              </div>
            )}
          </dl>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs text-slate-400">
            Access is strictly isolated by your account role (<code className="text-brand-cyan">{role}</code>).
            To inspect another role's workspace, sign out and log in with that role's credentials.
          </div>
        </section>

        {/* Refresh Token Sessions Card */}
        <section className="rounded-2xl border border-white/10 bg-navy-900/70 p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-brand-cyan" />
              <h2 className="text-base font-bold text-white">
                Active Sessions (refresh_tokens)
              </h2>
            </div>
            <Shield className="h-4 w-4 text-emerald-400" />
          </div>

          <div className="space-y-3">
            {sessions.map((s) => (
              <div
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs"
                key={s.id}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-white">{s.device}</p>
                    {s.current && <StatusBadge label="Current" status="active" />}
                    {s.revoked_at && <StatusBadge label="Revoked" status="canceled" />}
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Family: {s.family_id} • {s.ip_hint}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Expires {formatShortDate(s.expires_at)}
                  </p>
                </div>

                {!s.revoked_at && !s.current && (
                  <button
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-rose-300 hover:bg-rose-500/10"
                    onClick={() => revokeSession(s.id)}
                    type="button"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
