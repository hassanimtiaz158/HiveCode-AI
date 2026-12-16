import { useEffect, useState } from "react";
import {
  Activity,
  ExternalLink,
  FileCode2,
  GitBranch,
  History,
  Mic,
  Plus,
  Rocket,
  Search,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatShortDate } from "../components/ui/StatusBadge";
import { useWorkspace } from "../store/workspace";

export function ProjectsList() {
  const navigate = useNavigate();
  const projects = useWorkspace((state) => state.projects);
  const plans = useWorkspace((state) => state.plans);
  const subscription = useWorkspace((state) => state.subscription);
  const deploymentRequests = useWorkspace((state) => state.deploymentRequests);
  const createProject = useWorkspace((state) => state.createProject);
  const setActiveProjectId = useWorkspace((state) => state.setActiveProjectId);
  const loadProjects = useWorkspace((state) => state.loadProjects);
  const loadDeployments = useWorkspace((state) => state.loadDeployments);
  const loadSubscriptionData = useWorkspace((state) => state.loadSubscriptionData);

  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [stackProfile, setStackProfile] = useState("vite-react-tailwind");
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadProjects().catch(() => {});
    loadDeployments().catch(() => {});
    loadSubscriptionData().catch(() => {});
  }, [loadProjects, loadDeployments, loadSubscriptionData]);

  const activePlan = plans.find((p) => p.id === subscription?.plan_id) || plans[0] || {
    id: "free_tier",
    name: "Free Starter",
    max_projects: 2,
  };
  const atLimit = projects.length >= activePlan.max_projects;

  const filtered = projects.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.github_repo.toLowerCase().includes(q) ||
      p.stack_profile.toLowerCase().includes(q)
    );
  });

  async function handleCreate(event) {
    event.preventDefault();
    if (!name.trim() || isCreating) return;
    setCreateError("");
    setIsCreating(true);
    try {
      const created = await createProject({ name, description, stack_profile: stackProfile });
      setModalOpen(false);
      setName("");
      setDescription("");
      navigate(`/projects/${created.id}/versions`);
    } catch (err) {
      setCreateError(err?.detail || err?.message || "Failed to create project.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <AppLayout
      actions={
        <button
          className="btn-primary w-auto px-5 text-sm"
          onClick={() => setModalOpen(true)}
          type="button"
        >
          <Plus className="h-4 w-4" /> New Project
        </button>
      }
      subtitle="All AI-generated websites owned by your account, with GitHub repositories, version status, and deployment shortcuts."
      title="My Projects"
    >
      {/* Quota & Search Bar */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-navy-900/60 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            aria-label="Search projects"
            className="auth-field pl-10"
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project name, repo, or stack..."
            value={query}
          />
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-400">
            Plan quota:{" "}
            <strong className="text-white">
              {projects.length} / {activePlan.max_projects} projects
            </strong>{" "}
            ({activePlan.name})
          </span>
          {atLimit && (
            <Link className="btn-link text-xs" to="/subscription">
              Upgrade Plan
            </Link>
          )}
        </div>
      </div>

      {/* Projects Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-navy-900/50 p-12 text-center">
          <p className="text-base font-semibold text-white">No projects match your filter</p>
          <p className="mt-1 text-sm text-slate-400">
            Clear your search or create a new voice-to-website project.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((project) => {
            const latestVersion = project.versions.find((v) => v.n === project.current_version) ||
              project.versions.at(-1);
            const latestDeploy = deploymentRequests.find((d) => d.project_id === project.id);

            return (
              <article
                className="flex flex-col justify-between rounded-3xl border border-white/10 bg-navy-900/70 p-6 shadow-card transition hover:border-brand-indigo/40"
                key={project.id}
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-white">{project.name}</h2>
                      <p className="mt-1 text-xs font-mono text-slate-400">
                        {project.github_repo}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={latestVersion?.status || "draft"} />
                      {latestDeploy && <StatusBadge status={latestDeploy.status} />}
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {project.description}
                  </p>

                  <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-3 text-xs">
                    <div>
                      <dt className="text-slate-500">Current Version</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-brand-cyan">
                        v{project.current_version} ({project.versions.length} total)
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Req. Spec</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-white">
                        req-v{project.current_req_version}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Stack</dt>
                      <dd className="mt-0.5 truncate font-mono text-slate-200">
                        {project.stack_profile}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-5 border-t border-white/10 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>Updated {formatShortDate(project.updated_at)}</span>
                    {project.live_url && (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <ExternalLink className="h-3 w-3" /> {project.live_url}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <Link
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-white transition hover:bg-white/10"
                      onClick={() => setActiveProjectId(project.id)}
                      to="/dashboard"
                    >
                      <Mic className="h-3.5 w-3.5 text-brand-cyan" /> AI Studio
                    </Link>
                    <Link
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-white transition hover:bg-white/10"
                      to={`/projects/${project.id}/versions`}
                    >
                      <History className="h-3.5 w-3.5 text-brand-violet" /> Versions
                    </Link>
                    <Link
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-white transition hover:bg-white/10"
                      to={`/projects/${project.id}/versions/${project.current_version}/files`}
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-amber-300" /> Files
                    </Link>
                    <Link
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-white transition hover:bg-white/10"
                      to={`/projects/${project.id}/insights`}
                    >
                      <Activity className="h-3.5 w-3.5 text-emerald-300" /> Specs & Logs
                    </Link>
                    <Link
                      className="col-span-2 inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-brand-indigo/25 border border-brand-indigo/40 px-3 text-xs font-semibold text-white transition hover:bg-brand-indigo/40 sm:col-span-2"
                      to={`/deploy/request?projectId=${project.id}&version=${project.current_version}`}
                    >
                      <Rocket className="h-3.5 w-3.5 text-brand-cyan" /> Request Deployment
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg animate-fade-rise rounded-3xl border border-white/15 bg-navy-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <GitBranch className="h-5 w-5 text-brand-cyan" />
                <h2 className="text-lg font-bold text-white">Create New Project</h2>
              </div>
              <button
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                onClick={() => setModalOpen(false)}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleCreate}>
              {createError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                  {createError}
                </div>
              )}
              <div>
                <label className="auth-label" htmlFor="new-project-name">
                  Project Name
                </label>
                <input
                  className="auth-field"
                  id="new-project-name"
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Karachi Leather Studio"
                  required
                  value={name}
                />
              </div>

              <div>
                <label className="auth-label" htmlFor="new-project-stack">
                  Stack Profile
                </label>
                <select
                  className="auth-field"
                  id="new-project-stack"
                  onChange={(e) => setStackProfile(e.target.value)}
                  value={stackProfile}
                >
                  <option value="vite-react-tailwind">vite-react-tailwind (Default)</option>
                  <option value="nextjs-tailwind">nextjs-tailwind</option>
                </select>
              </div>

              <div>
                <label className="auth-label" htmlFor="new-project-desc">
                  Initial Brief / Description
                </label>
                <textarea
                  className="auth-field min-h-[96px]"
                  id="new-project-desc"
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the business, pages, and color palette..."
                  value={description}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5"
                  onClick={() => setModalOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button className="btn-primary w-auto px-5 text-sm" type="submit">
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
