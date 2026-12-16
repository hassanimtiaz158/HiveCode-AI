import { useEffect, useState } from "react";
import { ArrowLeft, Globe, Rocket, Shield, UserCheck } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatCents } from "../components/ui/StatusBadge";
import { useWorkspace } from "../store/workspace";

export function RequestDeployment() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const projects = useWorkspace((state) => state.projects);
  const developers = useWorkspace((state) => state.developers);
  const loadProjects = useWorkspace((state) => state.loadProjects);
  const loadDevelopers = useWorkspace((state) => state.loadDevelopers);
  const createDeploymentRequest = useWorkspace((state) => state.createDeploymentRequest);

  const [projectId, setProjectId] = useState(searchParams.get("projectId") || "");
  const [versionId, setVersionId] = useState("");
  const [developerId, setDeveloperId] = useState(searchParams.get("developerId") || "");
  const [targetDomain, setTargetDomain] = useState("mybusiness.pk");
  const [hostingProvider, setHostingProvider] = useState("Vercel");
  const [notes, setNotes] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadProjects().catch(() => {});
    loadDevelopers().catch(() => {});
  }, [loadProjects, loadDevelopers]);

  useEffect(() => {
    if (projects.length === 0) return;
    const requestedPid = searchParams.get("projectId");
    const chosen = projects.find((p) => p.id === (projectId || requestedPid)) || projects[0];
    if (chosen && chosen.id !== projectId) {
      setProjectId(chosen.id);
    }
    const requestedVerN = Number(searchParams.get("version"));
    const ver =
      chosen?.versions?.find((v) => v.n === requestedVerN) ||
      chosen?.versions?.find((v) => v.status === "verified") ||
      chosen?.versions?.at(-1);
    if (ver && (!versionId || !chosen?.versions?.some((v) => v.id === versionId))) {
      setVersionId(ver.id);
    }
  }, [projects, projectId, versionId, searchParams]);

  const activeProject = projects.find((p) => p.id === projectId) || projects[0];
  const verifiedVersions = (activeProject?.versions || []).filter(
    (v) => v.status === "verified",
  );
  const selectedDeveloper = developers.find((d) => d.id === developerId);

  function handleProjectChange(nextId) {
    setProjectId(nextId);
    const nextProj = projects.find((p) => p.id === nextId);
    const nextVer =
      nextProj?.versions?.find((v) => v.status === "verified") || nextProj?.versions?.at(-1);
    setVersionId(nextVer?.id || "");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!projectId || isSubmitting) return;
    setSubmitError("");
    setIsSubmitting(true);
    try {
      const created = await createDeploymentRequest({
        projectId,
        versionId: versionId || null,
        developerId: developerId || null,
        targetDomain,
        hostingProvider,
        notes,
      });
      navigate(`/deployments/${created.id}`);
    } catch (err) {
      setSubmitError(err?.detail || err?.message || "Failed to create deployment request.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppLayout
      actions={
        <Link
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
          to="/deployments"
        >
          <ArrowLeft className="h-4 w-4" /> View All Deployments
        </Link>
      }
      subtitle="Create a Human-in-the-Loop deployment ticket for a verified version, assign or request a real registered developer, and open an escrow workroom."
      title="Request Live Deployment"
    >
      <div className="grid gap-6 lg:grid-cols-5">
        <form
          className="space-y-5 rounded-3xl border border-white/10 bg-navy-900/75 p-6 shadow-card lg:col-span-3"
          onSubmit={handleSubmit}
        >
          {submitError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              {submitError}
            </div>
          )}

          <div>
            <label className="auth-label" htmlFor="deploy-project">
              1. Select Project
            </label>
            <select
              className="auth-field"
              id="deploy-project"
              onChange={(e) => handleProjectChange(e.target.value)}
              required
              value={projectId}
            >
              {projects.length === 0 ? (
                <option value="">No projects found — generate one in AI Studio first</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.github_repo})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="auth-label" htmlFor="deploy-version">
              2. Select Verified Version
            </label>
            <select
              className="auth-field font-mono"
              id="deploy-version"
              onChange={(e) => setVersionId(e.target.value)}
              required
              value={versionId}
            >
              {(verifiedVersions.length > 0 ? verifiedVersions : activeProject?.versions || []).length === 0 ? (
                <option value="">No generated versions yet — run AI Studio build first</option>
              ) : (
                (verifiedVersions.length > 0 ? verifiedVersions : activeProject?.versions || []).map(
                  (v) => (
                    <option key={v.id} value={v.id}>
                      v{v.n} — {v.commit_sha.slice(0, 8)} ({v.status})
                    </option>
                  ),
                )
              )}
            </select>
          </div>

          <div>
            <label className="auth-label" htmlFor="deploy-developer">
              3. Preferred Deployment Engineer (Registered Developers)
            </label>
            <select
              className="auth-field"
              id="deploy-developer"
              onChange={(e) => setDeveloperId(e.target.value)}
              value={developerId}
            >
              <option value="">Assign later in Workroom or Admin Queue (pending_assignment)</option>
              {developers.map((dev) => (
                <option key={dev.id} value={dev.id}>
                  {dev.full_name} — {dev.developer_profile?.title} (Avg{" "}
                  {formatCents(dev.developer_profile?.typical_quote_cents)})
                </option>
              ))}
            </select>
            {!developerId && developers.length > 0 && (
              <p className="mt-1.5 text-xs text-amber-300">
                Select a developer above now to notify them immediately, or assign one directly inside the Workroom after creating the ticket.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="auth-label" htmlFor="deploy-domain">
                4. Target Custom Domain
              </label>
              <input
                className="auth-field"
                id="deploy-domain"
                onChange={(e) => setTargetDomain(e.target.value)}
                placeholder="e.g. lahorebakery.pk"
                required
                value={targetDomain}
              />
            </div>

            <div>
              <label className="auth-label" htmlFor="deploy-hosting">
                Hosting Provider
              </label>
              <select
                className="auth-field"
                id="deploy-hosting"
                onChange={(e) => setHostingProvider(e.target.value)}
                value={hostingProvider}
              >
                <option value="Vercel">Vercel</option>
                <option value="Cloudflare Pages">Cloudflare Pages</option>
                <option value="Netlify">Netlify</option>
                <option value="AWS S3 + CloudFront">AWS S3 + CloudFront</option>
              </select>
            </div>
          </div>

          <div>
            <label className="auth-label" htmlFor="deploy-notes">
              5. DNS, SSL & Deployment Instructions
            </label>
            <textarea
              className="auth-field min-h-[100px]"
              id="deploy-notes"
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Include registrar details (e.g. PKNIC, GoDaddy, Namecheap), custom email MX records, or analytics requirements..."
              value={notes}
            />
          </div>

          <button className="btn-primary" disabled={isSubmitting || !projectId || !versionId} type="submit">
            <Rocket className="h-4 w-4" />
            {isSubmitting ? "Submitting..." : "Submit Deployment Request & Open Workroom"}
          </button>
        </form>

        <aside className="space-y-4 rounded-3xl border border-white/10 bg-navy-900/60 p-6 shadow-card lg:col-span-2">
          <h2 className="text-lg font-semibold text-white">How Escrow Deployment Works</h2>

          <ol className="space-y-3 text-xs text-slate-300">
            <li className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="font-semibold text-white">1. Ticket & Scoped GitHub Access</p>
              <p className="mt-1 text-slate-400">
                Assigned engineer receives access to inspect{" "}
                <span className="font-mono text-brand-cyan">{activeProject?.github_repo || "your repository"}</span>{" "}
                and your project workflow.
              </p>
            </li>
            <li className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="font-semibold text-white">2. Fixed Quote in Workroom</p>
              <p className="mt-1 text-slate-400">
                Discuss DNS/domain details in a live workroom chat and review the engineer's quote.
              </p>
            </li>
            <li className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="font-semibold text-white">3. Escrow Held Until Live Confirmation</p>
              <p className="mt-1 text-slate-400">
                Payment is held safely in <code className="text-brand-cyan">escrow_holding</code>{" "}
                and only released (80% developer / 20% fee) once you approve the live URL.
              </p>
            </li>
          </ol>

          {selectedDeveloper && (
            <div className="rounded-2xl border border-brand-indigo/40 bg-brand-indigo/10 p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-cyan">
                  <UserCheck className="h-4 w-4" /> Selected Engineer
                </span>
                <StatusBadge label="Direct Assign" status="assigned" />
              </div>
              <p className="mt-2 text-sm font-bold text-white">{selectedDeveloper.full_name}</p>
              <p className="text-xs text-slate-300">
                {selectedDeveloper.developer_profile?.title}
              </p>
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs text-slate-400">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Only verified versions with passing Playwright checks should be deployed to production.
            </span>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs text-slate-400">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />
            <span>
              Want to compare engineers first?{" "}
              <Link className="btn-link" to="/developers">
                Browse Developers Directory
              </Link>
            </span>
          </div>
        </aside>
      </div>
    </AppLayout>
  );
}
