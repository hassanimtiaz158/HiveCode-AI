import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Database,
  ExternalLink,
  Eye,
  FileCode2,
  FileJson,
  Rocket,
  Search,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";
import { getUserRole } from "../utils/roles";

export function VersionFiles() {
  const { projectId, versionN } = useParams();
  const navigate = useNavigate();
  const user = useAuth((state) => state.user);
  const role = getUserRole(user);
  const projects = useWorkspace((state) => state.projects);
  const loadProjectDetail = useWorkspace((state) => state.loadProjectDetail);

  const project = projects.find((p) => p.id === projectId);
  const requestedN = Number(versionN) || project?.current_version || 1;
  const version =
    project?.versions?.find((v) => v.n === requestedN) || project?.versions?.at(-1);

  const files = version?.files || [];
  const [selectedPath, setSelectedPath] = useState(files[0]?.path || "");
  const [roleFilter, setRoleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("code"); // "code" | "preview"
  const [copied, setCopied] = useState(false);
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
      <AppLayout title="Loading Version Files...">
        <p className="text-sm text-slate-400">Fetching tracked source files from backend...</p>
      </AppLayout>
    );
  }

  if (!project || !version) {
    return (
      <AppLayout title="Version Not Found">
        <Link className="btn-link" to={role === "developer" ? "/deployments" : "/projects"}>
          {role === "developer" ? "Back to Workrooms" : "Return to Projects"}
        </Link>
      </AppLayout>
    );
  }

  const filteredFiles = files.filter((f) => {
    const matchesRole = roleFilter === "all" || f.role === roleFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q || f.path.toLowerCase().includes(q) || f.summary.toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  const activeFile =
    files.find((f) => f.path === selectedPath) || filteredFiles[0] || files[0];

  async function handleCopy() {
    if (!activeFile?.content) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable in non-HTTPS contexts
    }
  }

  return (
    <AppLayout
      actions={
        role === "developer" ? (
          <Link
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
            to="/deployments"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Workrooms
          </Link>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
              to={`/projects/${project.id}/versions`}
            >
              <ArrowLeft className="h-4 w-4" /> All Versions
            </Link>
            <select
              aria-label="Switch version"
              className="auth-field min-h-[40px] w-auto py-1.5 text-xs font-mono"
              onChange={(e) =>
                navigate(`/projects/${project.id}/versions/${e.target.value}/files`)
              }
              value={version.n}
            >
              {[...project.versions]
                .sort((a, b) => b.n - a.n)
                .map((v) => (
                  <option key={v.id} value={v.n}>
                    v{v.n} ({v.status})
                  </option>
                ))}
            </select>
            {role === "user" && (
              <Link
                className="btn-primary w-auto px-4 text-xs"
                to={`/deploy/request?projectId=${project.id}&version=${version.n}`}
              >
                <Rocket className="h-4 w-4" /> Deploy v{version.n}
              </Link>
            )}
          </div>
        )
      }
      subtitle={`Commit ${version.commit_sha.slice(0, 12)} • ${files.length} indexed source files in version v${version.n}`}
      title={`${project.name} — Version v${version.n} Files`}
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: File Tree & Role Filter */}
        <aside className="space-y-4 rounded-2xl border border-white/10 bg-navy-900/70 p-4 lg:col-span-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Filter files"
              className="auth-field min-h-[38px] py-2 pl-9 text-xs"
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter files..."
              value={search}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["all", "content", "component", "page", "style", "config", "api"].map((role) => (
              <button
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold uppercase transition ${
                  roleFilter === role
                    ? "bg-brand-indigo text-white"
                    : "border border-white/10 bg-white/[0.02] text-slate-400 hover:text-white"
                }`}
                key={role}
                onClick={() => setRoleFilter(role)}
                type="button"
              >
                {role}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredFiles.map((file) => {
              const selected = activeFile?.path === file.path;
              return (
                <button
                  className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                    selected
                      ? "border-brand-cyan/50 bg-brand-cyan/10 text-white"
                      : "border-white/5 bg-white/[0.02] text-slate-300 hover:border-white/15"
                  }`}
                  key={file.id}
                  onClick={() => {
                    setSelectedPath(file.path);
                    setViewMode("code");
                  }}
                  type="button"
                >
                  {file.path.endsWith(".json") ? (
                    <FileJson className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  ) : (
                    <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-xs font-semibold">
                        {file.path}
                      </span>
                      <StatusBadge status={file.role} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                      {file.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right: Code Inspector & Visual Preview */}
        <section className="rounded-2xl border border-white/10 bg-navy-900/70 p-5 shadow-card lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <button
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  viewMode === "code"
                    ? "bg-brand-indigo text-white"
                    : "border border-white/10 text-slate-300 hover:bg-white/5"
                }`}
                onClick={() => setViewMode("code")}
                type="button"
              >
                <Code2 className="h-3.5 w-3.5" /> File Code & Manifest
              </button>
              <button
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  viewMode === "preview"
                    ? "bg-brand-indigo text-white"
                    : "border border-white/10 text-slate-300 hover:bg-white/5"
                }`}
                onClick={() => setViewMode("preview")}
                type="button"
              >
                <Eye className="h-3.5 w-3.5" /> Visual Site Preview
              </button>
            </div>

            {viewMode === "code" && activeFile && (
              <button
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
                onClick={handleCopy}
                type="button"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy Source"}
              </button>
            )}
          </div>

          {viewMode === "preview" ? (
            <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-navy-950 p-4">
              {version.preview_url ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">
                      Compiled Sandbox Preview (v{version.n})
                    </span>
                    <a
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      href={version.preview_url}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open in New Tab
                    </a>
                  </div>
                  <div className="overflow-hidden rounded-xl bg-white">
                    <iframe
                      className="h-[460px] w-full border-0"
                      src={version.preview_url}
                      title={`Preview v${version.n}`}
                    />
                  </div>
                </div>
              ) : version.screenshot_url ? (
                <img
                  alt={`Playwright screenshot v${version.n}`}
                  className="mx-auto rounded-xl border border-white/10"
                  src={version.screenshot_url}
                />
              ) : (
                <p className="p-6 text-center text-sm text-slate-400">
                  No compiled sandbox preview artifact is attached to v{version.n}. Inspect the source files in the code tab.
                </p>
              )}
            </div>
          ) : activeFile ? (
            <div className="mt-5 space-y-4">
              {/* Manifest Metadata from `files` table */}
              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-white">
                      {activeFile.path}
                    </span>
                    <StatusBadge status={activeFile.role} />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                    <Database className="h-3 w-3" />
                    {activeFile.embedding_indexed ? "pgvector 1536d Indexed" : "Pending Index"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-300">{activeFile.summary}</p>

                <div className="mt-3 grid gap-2 border-t border-white/10 pt-3 text-[11px] sm:grid-cols-3">
                  <div>
                    <span className="text-slate-500">Content Hash (SHA-256)</span>
                    <p className="truncate font-mono text-slate-300">{activeFile.content_hash}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Exports</span>
                    <p className="font-mono text-brand-cyan">
                      {activeFile.exports?.length ? activeFile.exports.join(", ") : "none"}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Imports</span>
                    <p className="truncate font-mono text-slate-300">
                      {activeFile.imports?.length ? activeFile.imports.join(", ") : "none"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Code Viewer */}
              <pre className="max-h-[440px] overflow-auto rounded-2xl border border-white/10 bg-navy-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
                {activeFile.content}
              </pre>
            </div>
          ) : null}
        </section>
      </div>
    </AppLayout>
  );
}
