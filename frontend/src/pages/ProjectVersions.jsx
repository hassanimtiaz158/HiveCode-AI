import { useState } from "react";
import {
  Activity,
  ArrowLeft,
  Cpu,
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
import { useWorkspace } from "../store/workspace";

export function ProjectVersions() {
  const { projectId } = useParams();
  const projects = useWorkspace((state) => state.projects);
  const rollbackVersion = useWorkspace((state) => state.rollbackVersion);

  const project = projects.find((p) => p.id === projectId) || projects[0];
  const [previewVersion, setPreviewVersion] = useState(null);

  if (!project) {
    return (
      <AppLayout title="Project Not Found">
        <Link className="btn-link" to="/projects">
          Return to Projects
        </Link>
      </AppLayout>
    );
  }

  const orderedVersions = [...project.versions].sort((a, b) => b.n - a.n);

  return (
    <AppLayout
      actions={
        <div className="flex flex-wrap gap-2">
          <Link
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
            to="/projects"
          >
            <ArrowLeft className="h-4 w-4" /> All Projects
          </Link>
          <Link
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
            to={`/projects/${project.id}/insights`}
          >
            <Activity className="h-4 w-4 text-emerald-300" /> Requirements & Runs
          </Link>
          <Link
            className="btn-primary w-auto px-4 text-xs"
            to={`/deploy/request?projectId=${project.id}&version=${project.current_version}`}
          >
            <Rocket className="h-4 w-4" /> Deploy Current (v{project.current_version})
          </Link>
        </div>
      }
      subtitle={`GitHub: ${project.github_repo} • Stack: ${project.stack_profile} • Active Version: v${project.current_version}`}
      title={`${project.name} — Version History`}
    >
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

                  {!isCurrent && (
                    <button
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
                      onClick={() => rollbackVersion(project.id, ver.n)}
                      type="button"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Rollback to v{ver.n}
                    </button>
                  )}

                  {ver.status === "verified" && (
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

      {/* Live Preview Modal */}
      {previewVersion ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-navy-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <p className="text-sm font-semibold text-white">
                  Sandbox Preview — {project.name} (v{previewVersion.n})
                </p>
                <p className="font-mono text-[11px] text-slate-400">
                  Commit {previewVersion.commit_sha.slice(0, 10)} • Status: {previewVersion.status}
                </p>
              </div>
              <button
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                onClick={() => setPreviewVersion(null)}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto bg-slate-100 p-6 text-slate-900">
              <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <span className="text-lg font-bold text-slate-900">{project.name}</span>
                  <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
                    Verified v{previewVersion.n}
                  </span>
                </div>
                <h2 className="mt-6 text-3xl font-bold text-slate-900">{project.name}</h2>
                <p className="mt-2 text-sm text-slate-600">{project.description}</p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {previewVersion.files.slice(0, 4).map((f) => (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3" key={f.id}>
                      <p className="font-mono text-xs font-semibold text-indigo-700">{f.path}</p>
                      <p className="mt-1 text-xs text-slate-600">{f.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
