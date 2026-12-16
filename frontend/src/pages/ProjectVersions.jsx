import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  Cpu,
  ExternalLink,
  Eye,
  FileCode2,
  GitCommitHorizontal,
  Rocket,
  RotateCcw,
  X,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatShortDate } from "../components/ui/StatusBadge";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";
import { getUserRole } from "../utils/roles";

export function ProjectVersions() {
  const { projectId } = useParams();
  const user = useAuth((state) => state.user);
  const role = getUserRole(user);

  const projects = useWorkspace((state) => state.projects);
  const loadProjectDetail = useWorkspace((state) => state.loadProjectDetail);
  const rollbackVersion = useWorkspace((state) => state.rollbackVersion);

  const project = projects.find((p) => p.id === projectId);
  const [previewVersion, setPreviewVersion] = useState(null);
  const [rollingBackN, setRollingBackN] = useState(null);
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
      <AppLayout title="Loading Project Versions...">
        <p className="text-sm text-slate-400">Fetching version history from backend...</p>
      </AppLayout>
    );
  }

  if (!project) {
    return (
      <AppLayout title="Project Not Found">
        <Link className="btn-link" to={role === "developer" ? "/deployments" : "/projects"}>
          {role === "developer" ? "Back to Workrooms" : "Return to Projects"}
        </Link>
      </AppLayout>
    );
  }

  const orderedVersions = [...(project.versions || [])].sort((a, b) => b.n - a.n);

  async function handleRollback(targetN) {
    setRollingBackN(targetN);
    try {
      await rollbackVersion(project.id, targetN);
    } finally {
      setRollingBackN(null);
    }
  }

  return (
    <AppLayout
      actions={
        <div className="flex flex-wrap gap-2">
          <Link
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
            to={role === "developer" ? "/deployments" : "/projects"}
          >
            <ArrowLeft className="h-4 w-4" /> {role === "developer" ? "Workrooms" : "All Projects"}
          </Link>
          <Link
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
            to={`/projects/${project.id}/insights`}
          >
            <Activity className="h-4 w-4 text-emerald-300" /> Requirements & Runs
          </Link>
          {role === "user" && project.current_version > 0 && (
            <Link
              className="btn-primary w-auto px-4 text-xs"
              to={`/deploy/request?projectId=${project.id}&version=${project.current_version}`}
            >
              <Rocket className="h-4 w-4" /> Deploy Current (v{project.current_version})
            </Link>
          )}
        </div>
      }
      subtitle={`GitHub: ${project.github_repo} • Stack: ${project.stack_profile} • Active Version: v${project.current_version}`}
      title={`${project.name} — Version History`}
    >
      {orderedVersions.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-navy-900/50 p-10 text-center">
          <p className="text-base font-semibold text-white">No generated versions yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Open AI Voice Studio to generate and verify v1 for this project.
          </p>
          {role === "user" && (
            <Link className="btn-primary mt-4 inline-flex w-auto px-5 text-xs" to="/dashboard">
              Open AI Voice Studio
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {orderedVersions.map((ver) => {
            const isCurrent = ver.n === project.current_version;
            const totalTokens = (ver.runs || []).reduce(
              (sum, r) => sum + (r.tokens_in || 0) + (r.tokens_out || 0),
              0,
            );
            const totalCost = (ver.runs || []).reduce(
              (sum, r) => sum + parseFloat(r.cost_usd || "0"),
              0,
            );

            return (
              <article
                className={`rounded-2xl border p-5 shadow-card transition ${
                  isCurrent
                    ? "border-brand-indigo/50 bg-navy-900/90"
                    : "border-white/10 bg-navy-900/60"
                }`}
                key={ver.id}
              >
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-lg bg-brand-indigo/20 px-2.5 py-1 font-mono text-sm font-bold text-white">
                        v{ver.n}
                      </span>
                      <StatusBadge status={ver.status} />
                      {isCurrent && (
                        <span className="rounded-full border border-brand-cyan/30 bg-brand-cyan/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-cyan">
                          HEAD / Active
                        </span>
                      )}
                      {ver.parent_n !== null && (
                        <span className="text-xs text-slate-400">
                          branched from <strong className="font-mono text-slate-200">v{ver.parent_n}</strong>
                        </span>
                      )}
                      <span className="text-xs text-slate-400">
                        Req spec: <strong className="font-mono text-slate-200">n={ver.requirements_n}</strong>
                      </span>
                    </div>

                    <p className="text-sm text-slate-200">{ver.summary}</p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <GitCommitHorizontal className="h-3.5 w-3.5 text-brand-cyan" />
                        {ver.commit_sha.slice(0, 12)}
                      </span>
                      <span>{ver.files?.length || 0} files tracked</span>
                      <span className="inline-flex items-center gap-1">
                        <Cpu className="h-3.5 w-3.5 text-brand-violet" />
                        {totalTokens.toLocaleString()} tokens (${totalCost.toFixed(4)})
                      </span>
                      <span>Created {formatShortDate(ver.created_at)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 text-xs font-semibold text-white transition hover:bg-white/10"
                      to={`/projects/${project.id}/versions/${ver.n}/files`}
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-amber-300" /> View Files ({ver.files?.length || 0})
                    </Link>

                    <button
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 text-xs font-semibold text-white transition hover:bg-white/10"
                      onClick={() => setPreviewVersion(ver)}
                      type="button"
                    >
                      <Eye className="h-3.5 w-3.5 text-brand-cyan" /> Live Preview
                    </button>

                    {!isCurrent && role !== "developer" && (
                      <button
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                        disabled={rollingBackN === ver.n}
                        onClick={() => handleRollback(ver.n)}
                        type="button"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {rollingBackN === ver.n ? "Rolling back..." : `Rollback to v${ver.n}`}
                      </button>
                    )}

                    {ver.status === "verified" && role === "user" && (
                      <Link
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
                        to={`/deploy/request?projectId=${project.id}&version=${ver.n}`}
                      >
                        <Rocket className="h-3.5 w-3.5" /> Request Deploy
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Live Preview Modal */}
      {previewVersion ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-navy-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <p className="text-sm font-semibold text-white">
                  Sandbox Preview — {project.name} (v{previewVersion.n})
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  Commit {previewVersion.commit_sha.slice(0, 10)} • Status: {previewVersion.status}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {previewVersion.preview_url && (
                  <a
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    href={previewVersion.preview_url}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open Full Tab
                  </a>
                )}
                <button
                  aria-label="Close preview"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  onClick={() => setPreviewVersion(null)}
                  type="button"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {previewVersion.preview_url ? (
              <div className="bg-white">
                <iframe
                  className="h-[72vh] w-full border-0"
                  src={previewVersion.preview_url}
                  title={`Live Preview v${previewVersion.n}`}
                />
              </div>
            ) : previewVersion.screenshot_url ? (
              <div className="overflow-y-auto bg-slate-950 p-4">
                <img
                  alt={`Playwright screenshot for v${previewVersion.n}`}
                  className="mx-auto rounded-xl border border-white/10"
                  src={previewVersion.screenshot_url}
                />
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-300">
                No compiled sandbox preview artifact was stored for v{previewVersion.n}. Open{" "}
                <Link
                  className="btn-link"
                  to={`/projects/${project.id}/versions/${previewVersion.n}/files`}
                >
                  View Files
                </Link>{" "}
                to inspect the source code.
              </div>
            )}
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
