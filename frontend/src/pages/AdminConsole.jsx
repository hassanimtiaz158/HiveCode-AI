import { useEffect } from "react";
import { Cpu, ShieldCheck, UserCheck, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatCents, formatShortDate } from "../components/ui/StatusBadge";
import { useWorkspace } from "../store/workspace";

export function AdminConsole() {
  const users = useWorkspace((state) => state.users);
  const developers = useWorkspace((state) => state.developers);
  const deploymentRequests = useWorkspace((state) => state.deploymentRequests);
  const adminRuns = useWorkspace((state) => state.adminRuns);
  const plans = useWorkspace((state) => state.plans);
  const assignDeveloper = useWorkspace((state) => state.assignDeveloper);
  const loadAdminOverview = useWorkspace((state) => state.loadAdminOverview);

  useEffect(() => {
    loadAdminOverview().catch(() => {});
  }, [loadAdminOverview]);

  const pendingTickets = deploymentRequests.filter((r) => r.status === "pending_assignment");
  const allRuns = adminRuns;

  return (
    <AppLayout
      actions={
        <Link className="btn-primary w-auto px-5 text-sm" to="/ledger">
          Inspect Double-Entry Ledger
        </Link>
      }
      subtitle="Platform supervisor operations: assign developers to incoming deployment tickets, inspect RBAC user accounts, and monitor LLM runs."
      title="Admin Operations Console"
    >
      {/* Top KPI Cards */}
      <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Accounts</span>
            <Users className="h-4 w-4 text-brand-cyan" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{users.length}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pending Assignments</span>
            <UserCheck className="h-4 w-4 text-amber-300" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-300">{pendingTickets.length}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Subscription Plans</span>
            <ShieldCheck className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{plans.length}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Logged Agent Runs</span>
            <Cpu className="h-4 w-4 text-brand-violet" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{allRuns.length}</p>
        </div>
      </section>

      {/* Pending Developer Assignments */}
      <section className="mb-8 rounded-2xl border border-white/10 bg-navy-900/70 p-5 shadow-card">
        <h2 className="mb-4 text-base font-bold text-white">
          Pending Deployment Ticket Assignments
        </h2>

        {pendingTickets.length === 0 ? (
          <p className="text-sm text-slate-400">
            All deployment tickets currently have assigned engineers.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingTickets.map((ticket) => (
              <div
                className="flex flex-col justify-between gap-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 md:flex-row md:items-center"
                key={ticket.id}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-slate-300">{ticket.id}</span>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <p className="mt-1 font-semibold text-white">
                    {ticket.project_name} (v{ticket.version_n}) → {ticket.target_domain}
                  </p>
                  <p className="text-xs text-slate-400">{ticket.notes}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {developers.map((dev) => (
                    <button
                      className="rounded-xl border border-brand-indigo/40 bg-brand-indigo/20 px-3 py-2 text-xs font-semibold text-white transition hover:bg-brand-indigo/40"
                      key={dev.id}
                      onClick={() => assignDeveloper(ticket.id, dev.id)}
                      type="button"
                    >
                      Assign {dev.full_name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Users & Plans Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-navy-900/70 p-5 shadow-card">
          <h2 className="mb-4 text-base font-bold text-white">Users & RBAC Roles</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400 uppercase">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Verified</th>
                  <th className="py-2">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-white">{u.full_name}</p>
                      <p className="text-[11px] text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={u.role} />
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge
                        label={u.is_verified ? "verified" : "unverified"}
                        status={u.is_verified ? "verified" : "draft"}
                      />
                    </td>
                    <td className="py-2.5 text-slate-400">{formatShortDate(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-navy-900/70 p-5 shadow-card">
          <h2 className="mb-4 text-base font-bold text-white">Configured Subscription Plans</h2>
          <div className="space-y-3">
            {plans.map((plan) => (
              <div
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs"
                key={plan.id}
              >
                <div>
                  <p className="font-bold text-white">
                    {plan.name}{" "}
                    <span className="font-mono text-[11px] text-brand-cyan">({plan.id})</span>
                  </p>
                  <p className="mt-0.5 text-slate-400">
                    {plan.monthly_token_quota.toLocaleString()} tokens • {plan.max_projects} projects •{" "}
                    {plan.max_edits_per_month} edits/mo
                  </p>
                </div>
                <span className="text-sm font-bold text-white">
                  {formatCents(plan.price_cents)}/mo
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
