import { useState } from "react";
import { ArrowRight, ExternalLink, MessageSquare, Rocket } from "lucide-react";
import { Link } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatCents, formatShortDate } from "../components/ui/StatusBadge";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";
import { getUserRole } from "../utils/roles";

const STATUS_FILTERS = [
  "all",
  "pending_assignment",
  "assigned",
  "quoted",
  "in_progress",
  "live_confirmed",
  "canceled",
];

export function DeploymentsList() {
  const user = useAuth((state) => state.user);
  const role = getUserRole(user);

  const deploymentRequests = useWorkspace((state) => state.deploymentRequests);
  const users = useWorkspace((state) => state.users);
  const [statusFilter, setStatusFilter] = useState("all");

  const scopedRequests =
    role === "developer"
      ? deploymentRequests.filter((r) => {
          if (!r.assigned_developer_id) return false;
          const matchingDev = users.find((u) => u.id === r.assigned_developer_id);
          // Match by id or email if signed into a seeded developer account; otherwise show assigned tickets
          if (user?.id && users.some((u) => u.id === user.id && u.role === "developer")) {
            return r.assigned_developer_id === user.id;
          }
          if (user?.email && matchingDev) {
            return matchingDev.email.toLowerCase() === user.email.toLowerCase();
          }
          return true;
        })
      : deploymentRequests;

  const filtered = scopedRequests.filter(
    (r) => statusFilter === "all" || r.status === statusFilter,
  );

  const title =
    role === "developer"
      ? "Assigned Deployment Workrooms"
      : role === "admin"
      ? "All Platform Deployments"
      : "My Deployment Requests";

  return (
    <AppLayout
      actions={
        role === "user" ? (
          <Link className="btn-primary w-auto px-5 text-sm" to="/deploy/request">
            <Rocket className="h-4 w-4" /> Request New Deployment
          </Link>
        ) : null
      }
      subtitle={
        role === "developer"
          ? "Review your assigned deployment tickets, inspect code, submit quotes, and share live URLs."
          : "Track deployment tickets from assignment through quote approval, escrow holding, and live launch."
      }
      title={title}
    >
      <div className="mb-6 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((st) => (
          <button
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold uppercase transition ${
              statusFilter === st
                ? "bg-brand-indigo text-white"
                : "border border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
            }`}
            key={st}
            onClick={() => setStatusFilter(st)}
            type="button"
          >
            {st.replace(/_/g, " ")}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-navy-900/50 p-10 text-center text-sm text-slate-400">
          No deployment tickets match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const dev = users.find((u) => u.id === req.assigned_developer_id);
            const latestQuote = req.quotes?.at(-1);

            return (
              <article
                className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-navy-900/75 p-5 shadow-card md:flex-row md:items-center"
                key={req.id}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs text-slate-400">{req.id}</span>
                    <StatusBadge status={req.status} />
                    <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-xs text-brand-cyan">
                      v{req.version_n}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-white">{req.project_name}</h2>
                  <p className="text-xs text-slate-400">
                    Domain: <span className="text-slate-200">{req.target_domain}</span> • Hosting:{" "}
                    <span className="text-slate-200">{req.hosting_provider}</span> • Created{" "}
                    {formatShortDate(req.created_at)}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
                    <span>
                      Developer:{" "}
                      <strong className="text-white">
                        {dev ? dev.full_name : "Awaiting Admin Assignment"}
                      </strong>
                    </span>
                    {latestQuote && (
                      <span>
                        Quote:{" "}
                        <strong className="text-emerald-300">
                          {formatCents(latestQuote.amount_cents, latestQuote.currency)}
                        </strong>{" "}
                        ({latestQuote.status})
                      </span>
                    )}
                    {req.live_url && (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <ExternalLink className="h-3 w-3" /> {req.live_url}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <Link
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-brand-indigo px-4 text-xs font-semibold text-white transition hover:bg-indigo-500"
                    to={`/deployments/${req.id}`}
                  >
                    <MessageSquare className="h-4 w-4" />
                    Open Workroom
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppLayout>
  );
}
