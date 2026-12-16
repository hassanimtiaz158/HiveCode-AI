import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  FolderKanban,
  History,
  Loader2,
  MessageSquare,
  Rocket,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { ClarifierQuestionCard } from "../components/chat/ClarifierQuestionCard";
import { FileGenerationProgress } from "../components/chat/FileGenerationProgress";
import { VoiceIntakeCard } from "../components/landing/VoiceIntakeCard";
import { AppLayout } from "../components/site/AppLayout";
import { formatCents } from "../components/ui/StatusBadge";
import {
  invokeProjectGraph,
  resumeProjectGraph,
  submitClarifyAnswers,
} from "../services/projectService";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";

export function Dashboard() {
  const navigate = useNavigate();
  const user = useAuth((state) => state.user);
  const projects = useWorkspace((state) => state.projects);
  const activeProjectId = useWorkspace((state) => state.activeProjectId);
  const setActiveProjectId = useWorkspace((state) => state.setActiveProjectId);
  const loadProjects = useWorkspace((state) => state.loadProjects);
  const loadProjectDetail = useWorkspace((state) => state.loadProjectDetail);
  const createProject = useWorkspace((state) => state.createProject);
  const createDeploymentRequest = useWorkspace((state) => state.createDeploymentRequest);

  const [brief, setBrief] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState("clarifying");
  const [healingMessage, setHealingMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  // LangGraph Clarifier, Planner & In-Chat Deploy State
  const [questions, setQuestions] = useState([]);
  const [turn, setTurn] = useState(1);
  const [requirements, setRequirements] = useState(null);
  const [buildResult, setBuildResult] = useState(null);
  const [assistantAnswer, setAssistantAnswer] = useState("");
  const [deployOptions, setDeployOptions] = useState(null);
  const [selectedDevId, setSelectedDevId] = useState("");
  const [deployDomain, setDeployDomain] = useState("mybusiness.pk");
  const [isCreatingDeploy, setIsCreatingDeploy] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState(null);

  // Phase 10/12 Sequential Coder & Fixer Live Progress Tracking
  const [activeGeneratingPath, setActiveGeneratingPath] = useState("");
  const [completedFileCount, setCompletedFileCount] = useState(0);
  const [liveFiles, setLiveFiles] = useState([]);
  const [liveGeneratedFiles, setLiveGeneratedFiles] = useState({});
  const wsRef = useRef(null);

  const displayName = user?.full_name?.trim() || "User";
  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];
  const projectId = activeProject?.id || "";

  useEffect(() => {
    if (user?.id && projects.length === 0) {
      loadProjects().catch(() => {});
    }
  }, [user?.id, projects.length, loadProjects]);

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  async function ensureTargetProject(prompt) {
    if (activeProject?.id) return activeProject.id;
    const shortName = prompt.trim().slice(0, 40) || "New AI Website";
    const created = await createProject({
      name: shortName,
      description: prompt.trim(),
      stack_profile: "vite-react-tailwind",
    });
    return created.id;
  }

  async function handleConfirmBrief(prompt) {
    setBrief(prompt);
    setIsLoading(true);
    setLoadingStage("clarifying");
    setHealingMessage("");
    setErrorMessage("");
    setAssistantAnswer("");
    setQuestions([]);
    setRequirements(null);
    setBuildResult(null);
    setDeployOptions(null);

    try {
      const resolvedProjectId = await ensureTargetProject(prompt);
      const threadId = `proj_${resolvedProjectId}_${Date.now().toString(36)}`;
      setActiveThreadId(threadId);

      const res = await invokeProjectGraph(resolvedProjectId, prompt, threadId);
      const state = res.state || {};

      if (state.intent === "DEPLOY_REQUEST") {
        const opts = state.deploy_options || { developers: [] };
        setDeployOptions(opts);
        if (opts.developers?.length > 0) {
          setSelectedDevId(opts.developers[0].id);
        }
        const lastMsg = state.messages?.slice(-1)[0];
        setAssistantAnswer(lastMsg?.content || "Select a developer to deploy this project.");
      } else if (state.intent === "QUESTION") {
        const lastMsg = state.messages?.slice(-1)[0];
        setAssistantAnswer(lastMsg?.content || "Here is information regarding your query.");
      } else if (state.intent === "SMALL_EDIT") {
        const generatedCodeFiles = state.files || state.generated_files || {};
        setBuildResult({
          verified: state.verified,
          versionTag: state.version_tag || "v1",
          gitCommitSha: state.git_commit_sha || "main-commit",
          plan: state.plan,
          files: generatedCodeFiles,
          sandbox: state.build_result || null,
          quarantined: Boolean(state.quarantined),
        });
        await loadProjectDetail(resolvedProjectId).catch(() => {});
      } else if (state.clarification_questions?.length > 0) {
        setQuestions(state.clarification_questions);
        setTurn(state.clarification_turn || 1);
      } else if (state.requirements) {
        setRequirements(state.requirements);
      }
    } catch (err) {
      setErrorMessage(err?.detail || err?.message || "Failed to start project workflow.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSubmitAnswers(answers) {
    if (!projectId) return;
    setIsLoading(true);
    setLoadingStage("clarifying");
    setErrorMessage("");
    try {
      const res = await submitClarifyAnswers(projectId, answers, activeThreadId);
      const state = res.state || {};
      if (state.requirements) {
        setRequirements(state.requirements);
        setQuestions([]);
      } else if (state.clarification_questions?.length > 0) {
        setQuestions(state.clarification_questions);
        setTurn(state.clarification_turn || 2);
      }
    } catch (err) {
      setErrorMessage(err?.detail || err?.message || "Failed to submit answers.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleApproveRequirements() {
    if (!projectId) return;
    setIsLoading(true);
    setLoadingStage("architecting");
    setHealingMessage("");
    setErrorMessage("");
    setActiveGeneratingPath("data/site.json");
    setCompletedFileCount(0);

    setLiveFiles([
      { path: "data/site.json", role: "content", description: "Central copy and data repository" },
      { path: "src/components/Navbar.tsx", role: "component", description: "Responsive navigation header" },
      { path: "src/components/Hero.tsx", role: "component", description: "High-conversion hero section" },
      { path: "src/components/ProductCatalog.tsx", role: "component", description: "Interactive product and offerings grid" },
      { path: "src/components/Footer.tsx", role: "component", description: "Footer with contact and hours" },
      { path: "src/App.tsx", role: "page", description: "Root orchestrator component" },
    ]);

    try {
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsHost = window.location.host;
      const socket = new WebSocket(`${wsProtocol}//${wsHost}/api/v1/projects/${projectId}/graph/ws`);
      wsRef.current = socket;

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === "file_generation_started") {
            setActiveGeneratingPath(data.path);
          } else if (data.event === "file_generation_completed") {
            setCompletedFileCount((prev) => Math.max(prev + 1, data.index || 0));
          } else if (data.event === "fixer_patching_commenced") {
            setHealingMessage(data.message || `Auto-healing attempt ${data.attempt || 1}/3...`);
          } else if (data.event === "fixer_attempt_succeeded") {
            setHealingMessage(`Patched ${data.patched_files?.join(", ") || "files"} — re-verifying build...`);
          }
        } catch {
          // ignore parsing error
        }
      };
    } catch {
      // WebSocket optional fallback
    }

    try {
      const res = await resumeProjectGraph(projectId, true, activeThreadId);
      const state = res.state || {};
      const generatedCodeFiles = state.files || state.generated_files || {};

      setBuildResult({
        verified: state.verified,
        versionTag: state.version_tag || "v1",
        versionN: state.version_n || 1,
        gitCommitSha: state.git_commit_sha || "main-commit",
        plan: state.plan,
        files: generatedCodeFiles,
        sandbox: state.build_result || null,
        quarantined: Boolean(state.quarantined),
      });
      setCompletedFileCount(state.plan?.files?.length || 6);
      await loadProjectDetail(projectId).catch(() => {});
    } catch (err) {
      setErrorMessage(err?.detail || err?.message || "Failed to approve requirements.");
    } finally {
      setIsLoading(false);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    }
  }

  async function handleDispatchInChatDeploy(event) {
    event.preventDefault();
    if (!projectId) return;
    setIsCreatingDeploy(true);
    setErrorMessage("");
    try {
      const latestVer = activeProject?.versions?.at(-1);
      const created = await createDeploymentRequest({
        projectId,
        versionId: latestVer?.id || null,
        developerId: selectedDevId || null,
        targetDomain: deployDomain,
        hostingProvider: "Vercel",
        notes: brief,
      });
      navigate(`/deployments/${created.id}`);
    } catch (err) {
      setErrorMessage(err?.detail || err?.message || "Could not submit deployment request.");
    } finally {
      setIsCreatingDeploy(false);
    }
  }

  function handleReset() {
    setBrief("");
    setQuestions([]);
    setRequirements(null);
    setBuildResult(null);
    setAssistantAnswer("");
    setDeployOptions(null);
    setHealingMessage("");
    setErrorMessage("");
    setActiveGeneratingPath("");
    setCompletedFileCount(0);
    setLiveGeneratedFiles({});
    setActiveThreadId(null);
  }

  return (
    <AppLayout
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-white hover:bg-white/10"
            to="/projects"
          >
            <FolderKanban className="h-3.5 w-3.5 text-brand-cyan" /> All Projects
          </Link>
          {activeProject && (
            <>
              <Link
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-white hover:bg-white/10"
                to={`/projects/${activeProject.id}/versions`}
              >
                <History className="h-3.5 w-3.5 text-brand-violet" /> Versions (v{activeProject.current_version})
              </Link>
              <Link
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-semibold text-white hover:bg-white/10"
                to={`/projects/${activeProject.id}/versions/${Math.max(activeProject.current_version, 1)}/files`}
              >
                <FileCode2 className="h-3.5 w-3.5 text-amber-300" /> Files
              </Link>
              <Link
                className="btn-primary w-auto px-3.5 text-xs"
                to={`/deploy/request?projectId=${activeProject.id}&version=${activeProject.current_version}`}
              >
                <Rocket className="h-3.5 w-3.5" /> Request Deploy
              </Link>
            </>
          )}
        </div>
      }
      subtitle="Speak or type the website you want to build. Our AI clarifies specifications, runs sandbox & Playwright verification, and lets you deploy with real engineers."
      title={`Welcome, ${displayName}`}
    >
      <div className="mx-auto max-w-4xl">
        {/* Active Project Selector Strip */}
        <section className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-navy-900/70 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-cyan">
              <Sparkles className="h-3.5 w-3.5" /> AI Voice Studio
            </span>
            <span className="text-xs text-slate-400">Active Project:</span>
          </div>
          {projects.length > 0 ? (
            <select
              aria-label="Active project"
              className="auth-field min-h-[38px] py-1.5 text-xs sm:max-w-xs"
              onChange={(e) => setActiveProjectId(e.target.value)}
              value={activeProject?.id || ""}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (v{p.current_version})
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs text-slate-400">
              A new project will be created automatically when you confirm a brief.
            </span>
          )}
        </section>

        {errorMessage && (
          <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            {errorMessage}
          </div>
        )}

        {buildResult ? (
          <section className="animate-fade-rise rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-6 shadow-card backdrop-blur sm:p-8 text-center space-y-6">
            <div>
              <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${buildResult.quarantined ? "bg-rose-500/20 text-rose-400" : "bg-emerald-500/20 text-emerald-400"}`}>
                {buildResult.quarantined ? <ShieldAlert className="h-7 w-7" /> : <CheckCircle2 className="h-7 w-7" />}
              </div>
              <h2 className="mt-4 text-2xl font-bold text-white">
                {buildResult.quarantined ? "Build Quarantined — Verification Failed" : "Source Code Generated & Verified!"}
              </h2>
              <p className="mt-2 text-sm text-slate-400">
                Version {buildResult.versionTag} persisted. Git commit:{" "}
                <code className="text-emerald-300 font-mono text-xs">{buildResult.gitCommitSha}</code>.
              </p>
            </div>

            {buildResult.sandbox && (
              <div className="text-left rounded-2xl border border-white/10 bg-navy-950/70 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-brand-cyan">
                    Sandbox & Playwright Verification (Phase 11 & 12)
                  </span>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${buildResult.sandbox.tsc_passed ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>
                      TSC: {buildResult.sandbox.tsc_passed ? "Passed" : "Failed"}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${buildResult.sandbox.lint_passed ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>
                      Lint: {buildResult.sandbox.lint_passed ? "Passed" : "Failed"}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${buildResult.sandbox.build_passed ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>
                      Vite Build: {buildResult.sandbox.build_passed ? "Passed" : "Failed"}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 font-medium ${buildResult.sandbox.playwright_passed ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
                      Playwright: {buildResult.sandbox.playwright_passed ? "Passed" : "Skipped"}
                    </span>
                  </div>
                </div>

                {buildResult.sandbox.preview_url && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-300">Live Verified Preview</span>
                      <a
                        href={buildResult.sandbox.preview_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white transition"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open Live Full-Stack Preview</span>
                      </a>
                    </div>
                    <div className="overflow-hidden rounded-2xl border border-white/15 bg-white">
                      <iframe
                        title="Live Verified Website Preview"
                        src={buildResult.sandbox.preview_url}
                        className="h-[460px] w-full border-0"
                      />
                    </div>
                  </div>
                )}

                {buildResult.quarantined && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>Build quarantined after 3 self-healing attempts. Check raw error log below.</span>
                  </div>
                )}

                {buildResult.sandbox.raw_error_log && (
                  <pre className="max-h-40 overflow-auto rounded-lg border border-white/10 bg-slate-950 p-3 text-[11px] font-mono text-rose-300">
                    {buildResult.sandbox.raw_error_log}
                  </pre>
                )}
              </div>
            )}

            {buildResult.plan?.files && (
              <div className="text-left">
                <FileGenerationProgress
                  files={buildResult.plan.files}
                  completedCount={buildResult.plan.files.length}
                  totalCount={buildResult.plan.files.length}
                  generatedFiles={buildResult.files || {}}
                  isComplete={true}
                />
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-indigo-500"
                onClick={handleReset}
                type="button"
              >
                <ArrowLeft className="h-4 w-4" /> Build Another Website
              </button>
              {activeProject && (
                <Link
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                  to={`/deploy/request?projectId=${activeProject.id}&version=${activeProject.current_version}`}
                >
                  <Rocket className="h-4 w-4 text-brand-cyan" /> Request Live Deployment
                </Link>
              )}
            </div>
          </section>
        ) : brief ? (
          <div className="space-y-6">
            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="text-xs font-medium uppercase tracking-wider text-brand-cyan">Active Brief</span>
                <p className="mt-0.5 truncate text-sm font-medium text-white">"{brief}"</p>
              </div>
              <button
                onClick={handleReset}
                className="shrink-0 text-xs text-slate-400 hover:text-white transition flex items-center gap-1"
                type="button"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Start over
              </button>
            </section>

            {isLoading && (
              <div className="p-6 space-y-3">
                {loadingStage === "architecting" ? (
                  <>
                    <FileGenerationProgress
                      files={liveFiles}
                      activePath={activeGeneratingPath}
                      completedCount={completedFileCount}
                      totalCount={liveFiles.length}
                      generatedFiles={liveGeneratedFiles}
                      isComplete={false}
                    />
                    {healingMessage && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-200">
                        {healingMessage}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center p-8 text-slate-400 space-y-3">
                    <Loader2 className="h-8 w-8 animate-spin text-brand-cyan" />
                    <p className="text-sm">Orchestrating agents and generating requirements...</p>
                  </div>
                )}
              </div>
            )}

            {assistantAnswer && !isLoading && (
              <div className="rounded-2xl border border-white/10 bg-navy-900/80 p-5 text-sm text-slate-200">
                <span className="text-xs font-semibold uppercase text-brand-indigo">Assistant</span>
                <p className="mt-2 text-base">{assistantAnswer}</p>
              </div>
            )}

            {deployOptions && !isLoading && (
              <form
                className="rounded-2xl border border-brand-indigo/40 bg-navy-900/85 p-6 space-y-4"
                onSubmit={handleDispatchInChatDeploy}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <UserCheck className="h-4 w-4 text-brand-cyan" />
                  Dispatch Deployment Request to a Real Developer
                </div>
                {deployOptions.developers?.length > 0 ? (
                  <div>
                    <label className="auth-label" htmlFor="chat-deploy-dev">
                      Select Verified Developer
                    </label>
                    <select
                      className="auth-field"
                      id="chat-deploy-dev"
                      onChange={(e) => setSelectedDevId(e.target.value)}
                      value={selectedDevId}
                    >
                      <option value="">Auto-assign via Admin</option>
                      {deployOptions.developers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.full_name} — {d.title} ({formatCents(d.typical_quote_cents)})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <p className="text-xs text-amber-300">
                    No developer accounts are registered yet. Your ticket will be queued for admin assignment.
                  </p>
                )}

                <div>
                  <label className="auth-label" htmlFor="chat-deploy-domain">
                    Target Custom Domain
                  </label>
                  <input
                    className="auth-field"
                    id="chat-deploy-domain"
                    onChange={(e) => setDeployDomain(e.target.value)}
                    required
                    value={deployDomain}
                  />
                </div>

                <button className="btn-primary" disabled={isCreatingDeploy} type="submit">
                  <Rocket className="h-4 w-4" />
                  {isCreatingDeploy ? "Opening Workroom..." : "Send to Developer & Open Workroom"}
                </button>
              </form>
            )}

            {(questions.length > 0 || requirements) && !isLoading && (
              <ClarifierQuestionCard
                questions={questions}
                turn={turn}
                onSubmitAnswers={handleSubmitAnswers}
                requirements={requirements}
                onApproveRequirements={handleApproveRequirements}
                isSubmitting={isLoading}
              />
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <VoiceIntakeCard onConfirm={handleConfirmBrief} />

            {activeProject?.messages?.length > 0 && (
              <section className="rounded-2xl border border-white/10 bg-navy-900/60 p-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-cyan">
                    <MessageSquare className="h-3.5 w-3.5" /> Recent Project Workflow History ({activeProject.name})
                  </span>
                  <Link className="btn-link text-xs" to={`/projects/${activeProject.id}/insights`}>
                    Full Trace & Logs →
                  </Link>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {activeProject.messages.slice(-5).map((m) => (
                    <div
                      className="rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-2.5 text-xs text-slate-300"
                      key={m.id}
                    >
                      <span className="font-mono text-[10px] uppercase text-brand-cyan mr-2">
                        [{m.role}]
                      </span>
                      {m.content}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
