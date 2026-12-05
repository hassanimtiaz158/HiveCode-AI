import { ArrowRight, Briefcase, DollarSign, KeyRound, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatCents, formatShortDate } from "../components/ui/StatusBadge";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";

export function DeveloperPortal() {
  const user = useAuth((state) => state.user);
  const deploymentRequests = useWorkspace((state) => state.deploymentRequests);
  const payouts = useWorkspace((state) => state.payouts);
  const users = useWorkspace((state) => state.users);

  const matchedSeedDev = users.find(
    (u) =>
      u.role === "developer" &&
      (u.id === user?.id || u.email.toLowerCase() === String(user?.email || "").toLowerCase()),
  );

  const assignedTickets = matchedSeedDev
    ? deploymentRequests.filter((r) => r.assigned_developer_id === matchedSeedDev.id)
    : deploymentRequests.filter((r) => Boolean(r.assigned_developer_id));

  const devPayouts = matchedSeedDev
    ? payouts.filter((p) => p.developer_id === matchedSeedDev.id)
    : payouts;

  const totalEarnedCents = devPayouts.reduce((sum, p) => sum + p.total_cents, 0);

  return (
    <AppLayout
      actions={
        <Link className="btn-primary w-auto px-5 text-sm" to="/deployments">
          View Assigned Workrooms
        </Link>
      }
      subtitle="Your assigned deployment tickets, temporary 4-hour read-only GitHub tokens, quote submissions, and monthly earnings."
      title="Developer Portal"
    >
      <section className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <p className="text-xs text-slate-400">Your Assigned Tickets</p>
          <p className="mt-1 text-2xl font-bold text-white">{assignedTickets.length}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <p className="text-xs text-slate-400">Logged Monthly Earnings</p>
          <p className="mt-1 text-2xl font-bold text-brand-cyan">
            {formatCents(totalEarnedCents)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <p className="text-xs text-slate-400">Net Developer Share</p>
          <p className="mt-1 text-2xl font-bold text-emerald-300">80% per Confirmed Launch</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-8">
          <h2 className="text-base font-bold text-white">Assigned Deployment Queue</h2>
          {assignedTickets.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-navy-900/60 p-8 text-center text-sm text-slate-400">
              No deployment tickets are assigned to your account right now.
            </div>
          ) : (
            assignedTickets.map((req) => {
              const dev = users.find((u) => u.id === req.assigned_developer_id);
              return (
                <article
                  className="rounded-2xl border border-white/10 bg-navy-900/70 p-5 space-y-3"
                  key={req.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Briefcase className="h-4 w-4 text-brand-cyan" />
                      <span className="font-bold text-white">{req.project_name}</span>
                      <span className="font-mono text-xs text-slate-400">v{req.version_n}</span>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>

                  <p className="text-xs text-slate-300">
                    Engineer: <strong className="text-white">{dev?.full_name}</strong> • Target
                    Domain: <span className="text-brand-cyan">{req.target_domain}</span>
                  </p>

                  {req.scoped_github_token_hint && (
                    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-navy-950 px-3 py-2 font-mono text-[11px] text-emerald-300">
                      <KeyRound className="h-3.5 w-3.5 shrink-0" />
                      <span>{req.scoped_github_token_hint}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="text-xs text-slate-500">
                      Updated {formatShortDate(req.updated_at)}
                    </span>
                    <Link
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-indigo px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                      to={`/deployments/${req.id}`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Open Workroom & Quote{" "}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })
          )}
        </section>

        <aside className="space-y-4 lg:col-span-4">
          <h2 className="text-base font-bold text-white">My Monthly Payouts</h2>
          <div className="space-y-3 rounded-2xl border border-white/10 bg-navy-900/70 p-4">
            {devPayouts.map((po) => (
              <div
                className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs"
                key={po.id}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">{po.developer_name}</span>
                  <StatusBadge status={po.status} />
                </div>
                <div className="mt-2 flex items-center justify-between text-slate-400">
                  <span>Month: {po.period_month}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                    <DollarSign className="h-3.5 w-3.5" />
                    {formatCents(po.total_cents)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </AppLayout>
  );
}
