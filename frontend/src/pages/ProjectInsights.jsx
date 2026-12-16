import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Cpu, FileText, GitCompare, MessageSquare, Volume2, XCircle } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatShortDate } from "../components/ui/StatusBadge";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";
import { getUserRole } from "../utils/roles";

const TABS = [
  { id: "messages", label: "Messages & Voice", icon: MessageSquare },
  { id: "requirements", label: "Requirements & Diffs", icon: FileText },
  { id: "decisions", label: "AI Decisions", icon: GitCompare },
  { id: "runs", label: "Agent Runs & Cost", icon: Cpu },
];

export function ProjectInsights() {
  const { projectId } = useParams();
  const user = useAuth((state) => state.user);
  const role = getUserRole(user);
  const projects = useWorkspace((state) => state.projects);
  const loadProjectDetail = useWorkspace((state) => state.loadProjectDetail);
  const project = projects.find((p) => p.id === projectId);
  const [tab, setTab] = useState("messages");
  const [loading, setLoading] = useState(!project);

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);
    loadProjectDetail(projectId)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [projectId, loadProjectDetail]);

  if (loading && !project) {
    return (
      <AppLayout title="Loading Project Insights...">
        <p className="text-sm text-slate-400">Fetching project chat, specs, and logs...</p>
      </AppLayout>
    );
  }

  if (!project) {
    return (
      <AppLayout title="Project Not Found">
        <Link className="btn-link" to={role === "developer" ? "/deployments" : "/projects"}>
          {role === "developer" ? "Back to Workrooms" : "Back to Projects"}
        </Link>
      </AppLayout>
    );
  }

  const allRuns = project.versions.flatMap((v) =>
    (v.runs || []).map((r) => ({ ...r, version_n: v.n })),
  );

  return (
    <AppLayout
      actions={
        <Link
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
          to={`/projects/${project.id}/versions`}
        >
          <ArrowLeft className="h-4 w-4" /> Back to Versions
        </Link>
      }
      subtitle="Traceability across voice transcripts (messages), JSONB requirements specs, architectural decisions, and LangGraph agent runs."
      title={`${project.name} — Specs, Decisions & Agent Logs`}
    >
      {/* Tab Bar */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-white/10 pb-4">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-brand-indigo text-white shadow-glow"
                  : "border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10"
              }`}
              key={t.id}
              onClick={() => setTab(t.id)}
              type="button"
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "messages" && (
        <div className="space-y-3">
          {project.messages.map((msg) => (
            <article
              className="rounded-2xl border border-white/10 bg-navy-900/70 p-4"
              key={msg.id}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge status={msg.role} />
                  <span className="rounded border border-white/10 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                    kind: {msg.kind}
                  </span>
                </div>
                <span className="text-xs text-slate-500">{formatShortDate(msg.created_at)}</span>
              </div>
              <p className="mt-2.5 text-sm text-slate-200">{msg.content}</p>
              {msg.audio_s3_key && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-brand-cyan/30 bg-brand-cyan/10 px-3 py-1.5 text-xs text-brand-cyan">
                  <Volume2 className="h-3.5 w-3.5" />
                  <span className="font-mono">{msg.audio_s3_key}</span>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === "requirements" && (
        <div className="space-y-4">
          {project.requirements.map((req) => (
            <article
              className="rounded-2xl border border-white/10 bg-navy-900/70 p-5"
              key={req.id}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-brand-indigo/20 px-2.5 py-1 font-mono text-xs font-bold text-white">
                    req v{req.n}
                  </span>
                  <StatusBadge label={req.confirmed_at ? "confirmed" : "pending"} status={req.confirmed_at ? "verified" : "draft"} />
                </div>
                <span className="text-xs text-slate-400">
                  Confirmed {formatShortDate(req.confirmed_at)}
                </span>
              </div>

              {req.diff && (
                <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs">
                  <p className="font-semibold text-amber-300">Diff vs v{req.n - 1}:</p>
                  <p className="mt-1 text-slate-300">Added: {req.diff.added?.join(", ")}</p>
                  <p className="text-slate-400">Modified: {req.diff.modified?.join(", ")}</p>
                </div>
              )}

              <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-navy-950 p-4 font-mono text-xs text-slate-300">
                {JSON.stringify(req.data, null, 2)}
              </pre>
            </article>
          ))}
        </div>
      )}

      {tab === "decisions" && (
        <div className="grid gap-4 md:grid-cols-2">
          {project.decisions.map((dec) => (
            <article
              className="rounded-2xl border border-white/10 bg-navy-900/70 p-5"
              key={dec.id}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-white">{dec.topic}</h3>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[11px] text-brand-cyan">
                  source: {dec.source}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium text-indigo-300">{dec.choice}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{dec.reason}</p>
            </article>
          ))}
        </div>
      )}

      {tab === "runs" && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-navy-900/70">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-white/[0.03] uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Version</th>
                <th className="px-4 py-3">Agent Node</th>
                <th className="px-4 py-3">Tokens In</th>
                <th className="px-4 py-3">Tokens Out</th>
                <th className="px-4 py-3">Cost (USD)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Trace ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {allRuns.map((run) => (
                <tr className="hover:bg-white/[0.02]" key={run.id}>
                  <td className="px-4 py-3 font-mono text-brand-cyan">v{run.version_n}</td>
                  <td className="px-4 py-3 font-semibold text-white">{run.agent}</td>
                  <td className="px-4 py-3 font-mono text-slate-300">{run.tokens_in.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono text-slate-300">{run.tokens_out.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono text-emerald-300">${run.cost_usd}</td>
                  <td className="px-4 py-3">
                    {run.ok ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> OK
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-400">
                        <XCircle className="h-3.5 w-3.5" /> Failed
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-400">{run.trace_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppLayout>
  );
}
