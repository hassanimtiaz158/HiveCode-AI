import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  FileCode2,
  FolderKanban,
  History,
  Loader2,
  Rocket,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ClarifierQuestionCard } from "../components/chat/ClarifierQuestionCard";
import { FileGenerationProgress } from "../components/chat/FileGenerationProgress";
import { VoiceIntakeCard } from "../components/landing/VoiceIntakeCard";
import { AppLayout } from "../components/site/AppLayout";
import {
  invokeProjectGraph,
  resumeProjectGraph,
  submitClarifyAnswers,
} from "../services/projectService";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";

export function Dashboard() {
  const user = useAuth((state) => state.user);
  const projects = useWorkspace((state) => state.projects);
  const activeProjectId = useWorkspace((state) => state.activeProjectId);
  const setActiveProjectId = useWorkspace((state) => state.setActiveProjectId);

  const [brief, setBrief] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState("clarifying");
  const [errorMessage, setErrorMessage] = useState("");

  // LangGraph Clarifier & Planner State
  const [questions, setQuestions] = useState([]);
  const [turn, setTurn] = useState(1);
  const [requirements, setRequirements] = useState(null);
  const [buildResult, setBuildResult] = useState(null);
  const [assistantAnswer, setAssistantAnswer] = useState("");

  // Phase 10 Sequential Coder Live Progress Tracking
  const [activeGeneratingPath, setActiveGeneratingPath] = useState("");
  const [completedFileCount, setCompletedFileCount] = useState(0);
  const [liveFiles, setLiveFiles] = useState([]);
  const [liveGeneratedFiles, setLiveGeneratedFiles] = useState({});
  const wsRef = useRef(null);

  const displayName = user?.full_name?.trim() || "User";
  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];
  const projectId = activeProject?.id || user?.id || "demo-project-id";

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  async function handleConfirmBrief(prompt) {
    setBrief(prompt);
    setIsLoading(true);
    setLoadingStage("clarifying");
    setErrorMessage("");
    setAssistantAnswer("");
    setQuestions([]);
    setRequirements(null);
    setBuildResult(null);

    try {
      const res = await invokeProjectGraph(projectId, prompt);
      const state = res.state || {};

      if (state.intent === "QUESTION") {
        const lastMsg = state.messages?.slice(-1)[0];
        setAssistantAnswer(lastMsg?.content || "Here is information regarding your query.");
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
    setIsLoading(true);
    setLoadingStage("clarifying");
    setErrorMessage("");
    try {
      const res = await submitClarifyAnswers(projectId, answers);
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
    setIsLoading(true);
    setLoadingStage("architecting");
    setErrorMessage("");
    setActiveGeneratingPath("data/site.json");
    setCompletedFileCount(0);

    // Default expected file tree during generation
    setLiveFiles([
      { path: "data/site.json", role: "content", description: "Central copy and data repository" },
      { path: "src/components/Navbar.tsx", role: "component", description: "Responsive navigation header" },
      { path: "src/components/Hero.tsx", role: "component", description: "High-conversion hero section" },
      { path: "src/components/ProductCatalog.tsx", role: "component", description: "Interactive product and offerings grid" },
      { path: "src/components/Footer.tsx", role: "component", description: "Footer with contact and hours" },
      { path: "src/App.tsx", role: "page", description: "Root orchestrator component" },
    ]);

    // Connect WebSocket for live streaming events (Task 10.3)
    try {
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsHost = window.location.port === "5173" ? "localhost:8000" : window.location.host;
      const socket = new WebSocket(`${wsProtocol}//${wsHost}/api/v1/projects/${projectId}/graph/ws`);
      wsRef.current = socket;

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === "file_generation_started") {
            setActiveGeneratingPath(data.path);
          } else if (data.event === "file_generation_completed") {
            setCompletedFileCount((prev) => Math.max(prev + 1, data.index || 0));
          }
        } catch {
          // ignore parsing error
        }
      };
    } catch {
      // WebSocket optional fallback
    }

    try {
      const res = await resumeProjectGraph(projectId, true);
      const state = res.state || {};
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
      setCompletedFileCount(state.plan?.files?.length || 6);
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

  function handleReset() {
    setBrief("");
    setQuestions([]);
    setRequirements(null);
    setBuildResult(null);
    setAssistantAnswer("");
    setErrorMessage("");
    setActiveGeneratingPath("");
    setCompletedFileCount(0);
    setLiveGeneratedFiles({});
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
                to={`/projects/${activeProject.id}/versions/${activeProject.current_version}/files`}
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
      subtitle="Speak or type the website you want to build. Our AI clarifies specifications before generating verified source code."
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
        </section>

        {errorMessage && (
          <div className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
            {errorMessage}
          </div>
        )}

        {buildResult ? (
          <section className="animate-fade-rise rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-6 shadow-card backdrop-blur sm:p-8 text-center space-y-6">
            <div>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-white">Source Code Generated & Verified!</h2>
              <p className="mt-2 text-sm text-slate-400">
                Requirements version {buildResult.versionTag} confirmed. Git commit: <code className="text-emerald-300 font-mono text-xs">{buildResult.gitCommitSha}</code>.
              </p>
            </div>

            {buildResult.sandbox && (
              <div className="text-left rounded-2xl border border-white/10 bg-navy-950/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-brand-cyan">
                    E2B Sandbox Build Verification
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
                  </div>
                </div>

                {buildResult.sandbox.preview_url && (
                  <a
                    href={buildResult.sandbox.preview_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Live Full-Stack Preview</span>
                  </a>
                )}

                {buildResult.quarantined && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>Build quarantined after retries. Check raw error log below.</span>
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
              <div className="p-6">
                {loadingStage === "architecting" ? (
                  <FileGenerationProgress
                    files={liveFiles}
                    activePath={activeGeneratingPath}
                    completedCount={completedFileCount}
                    totalCount={liveFiles.length}
                    generatedFiles={liveGeneratedFiles}
                    isComplete={false}
                  />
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
                <span className="text-xs font-semibold uppercase text-brand-indigo">Answer</span>
                <p className="mt-2 text-base">{assistantAnswer}</p>
              </div>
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
          <VoiceIntakeCard onConfirm={handleConfirmBrief} />
        )}
      </div>
    </AppLayout>
  );
}
