import { useEffect, useState } from "react";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Lock,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatCents, formatShortDate } from "../components/ui/StatusBadge";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";
import { getUserRole } from "../utils/roles";

const LIFECYCLE_STEPS = [
  { key: "pending_assignment", label: "Pending Assignment" },
  { key: "assigned", label: "Developer Assigned" },
  { key: "quoted", label: "Quote Submitted" },
  { key: "in_progress", label: "Escrow Held / Building" },
  { key: "live_confirmed", label: "Live Confirmed" },
];

export function DeploymentWorkroom() {
  const { requestId } = useParams();
  const user = useAuth((state) => state.user);
  const role = getUserRole(user);

  const deploymentRequests = useWorkspace((state) => state.deploymentRequests);
  const developers = useWorkspace((state) => state.developers);
  const loadDeploymentDetail = useWorkspace((state) => state.loadDeploymentDetail);
  const loadDevelopers = useWorkspace((state) => state.loadDevelopers);
  const applyRealtimeDeployment = useWorkspace((state) => state.applyRealtimeDeployment);
  const appendRealtimeWorkroomMessage = useWorkspace((state) => state.appendRealtimeWorkroomMessage);
  const sendWorkroomMessage = useWorkspace((state) => state.sendWorkroomMessage);
  const assignDeveloper = useWorkspace((state) => state.assignDeveloper);
  const submitQuote = useWorkspace((state) => state.submitQuote);
  const acceptAndPayQuote = useWorkspace((state) => state.acceptAndPayQuote);
  const rejectQuote = useWorkspace((state) => state.rejectQuote);
  const markDeploymentLive = useWorkspace((state) => state.markDeploymentLive);
  const confirmLiveDeployment = useWorkspace((state) => state.confirmLiveDeployment);

  const req = deploymentRequests.find((r) => r.id === requestId);
  const [loading, setLoading] = useState(!req);
  const [actionError, setActionError] = useState("");
  const [chatText, setChatText] = useState("");
  const [quoteDollars, setQuoteDollars] = useState("45");
  const [quoteDeliverables, setQuoteDeliverables] = useState(
    "Production build, DNS A/CNAME bindings, SSL cert, and post-launch QA.",
  );
  const [liveUrlInput, setLiveUrlInput] = useState("");
  const [payModalQuote, setPayModalQuote] = useState(null);
  const [gatewayMethod, setGatewayMethod] = useState("Safepay Card");

  useEffect(() => {
    if (!requestId) return;
    setLoading(true);
    loadDeploymentDetail(requestId)
      .then((dep) => {
        if (dep?.target_domain && !liveUrlInput) {
          setLiveUrlInput(`https://${dep.target_domain}`);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    if (role === "admin" || role === "user") {
      loadDevelopers().catch(() => {});
    }
  }, [requestId, role, loadDeploymentDetail, loadDevelopers]);

  // Real-time WebSocket updates for shared workroom chat & ticket transitions
  useEffect(() => {
    if (!requestId) return undefined;
    let socket = null;
    try {
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      socket = new WebSocket(`${wsProtocol}//${window.location.host}/api/v1/deployments/${requestId}/ws`);
      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === "workroom_message" && data.message) {
            appendRealtimeWorkroomMessage(requestId, data.message);
          } else if (data.event === "deployment_updated" && data.deployment) {
            applyRealtimeDeployment(data.deployment);
          }
        } catch {
          // ignore malformed event
        }
      };
    } catch {
      // fallback to manual refresh if WS blocked
    }
    return () => {
      if (socket) socket.close();
    };
  }, [requestId, appendRealtimeWorkroomMessage, applyRealtimeDeployment]);

  if (loading && !req) {
    return (
      <AppLayout title="Loading Deployment Workroom...">
        <p className="text-sm text-slate-400">Connecting to workroom and loading messages...</p>
      </AppLayout>
    );
  }

  if (!req) {
    return (
      <AppLayout title="Deployment Request Not Found">
        <Link className="btn-link" to="/deployments">
          Back to Deployments
        </Link>
      </AppLayout>
    );
  }

  const assignedDev = req.assigned_developer;
  const activeQuote = req.quotes?.find((q) => q.status === "submitted") || req.quotes?.at(-1);
  const payment = req.payment;
  const currentStepIdx = LIFECYCLE_STEPS.findIndex((s) => s.key === req.status);

  async function handleSendChat(event) {
    event.preventDefault();
    if (!chatText.trim()) return;
    setActionError("");
    try {
      await sendWorkroomMessage(req.id, { text: chatText });
      setChatText("");
    } catch (err) {
      setActionError(err?.detail || err?.message || "Failed to send message.");
    }
  }

  async function handleSubmitQuote(event) {
    event.preventDefault();
    setActionError("");
    const cents = Math.max(500, Math.round(Number(quoteDollars || 45) * 100));
    try {
      await submitQuote(req.id, {
        amountCents: cents,
        deliverables: quoteDeliverables,
        estimatedHours: 4,
      });
    } catch (err) {
      setActionError(err?.detail || err?.message || "Failed to submit quote.");
    }
  }

  async function handlePayEscrow(event) {
    event.preventDefault();
    if (!payModalQuote) return;
    setActionError("");
    try {
      await acceptAndPayQuote(req.id, payModalQuote.id, gatewayMethod);
      setPayModalQuote(null);
    } catch (err) {
      setActionError(err?.detail || err?.message || "Payment failed.");
    }
  }

  return (
    <AppLayout
      actions={
        <Link
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 px-3.5 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
          to="/deployments"
        >
          <ArrowLeft className="h-4 w-4" /> All Deployments
        </Link>
      }
      subtitle={`Ticket ${req.id.slice(0, 8)} • Workroom ${req.chat_room_id.slice(0, 8)} • Target: ${req.target_domain} (${req.hosting_provider})`}
      title={`${req.project_name} (v${req.version_n}) — Deployment Workroom`}
    >
      {actionError && (
        <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
          {actionError}
        </div>
      )}

      {/* Lifecycle Stepper */}
      <section className="mb-6 rounded-2xl border border-white/10 bg-navy-900/70 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-cyan">
            Deployment State Machine
          </span>
          <StatusBadge status={req.status} />
        </div>
        <div className="grid gap-2 sm:grid-cols-5">
          {LIFECYCLE_STEPS.map((step, idx) => {
            const reached = currentStepIdx >= idx;
            const current = req.status === step.key;
            return (
              <div
                className={`rounded-xl border p-3 text-xs transition ${
                  current
                    ? "border-brand-cyan bg-brand-cyan/10 text-white shadow-glow"
                    : reached
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                    : "border-white/10 bg-white/[0.02] text-slate-500"
                }`}
                key={step.key}
              >
                <p className="font-mono text-[10px]">Step {idx + 1}</p>
                <p className="mt-0.5 font-semibold">{step.label}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Workroom Chat */}
        <section className="flex flex-col rounded-3xl border border-white/10 bg-navy-900/75 p-5 shadow-card lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-base font-bold text-white">Dedicated Workroom Chat</h2>
              <p className="font-mono text-[11px] text-slate-400">
                Room ID: {req.chat_room_id.slice(0, 8)} • Signed in as {role.toUpperCase()}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:underline"
                to={`/projects/${req.project_id}/insights`}
              >
                <Activity className="h-3.5 w-3.5" /> Project Workflow & Chat
              </Link>
              <Link
                className="btn-link text-xs"
                to={`/projects/${req.project_id}/versions/${req.version_n}/files`}
              >
                Inspect v{req.version_n} Files
              </Link>
            </div>
          </div>

          <div className="my-4 max-h-[360px] flex-1 space-y-3 overflow-y-auto pr-1">
            {(req.workroom_messages || []).map((m) => (
              <div
                className={`rounded-2xl border p-3.5 text-sm ${
                  m.sender_role === "system"
                    ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-200"
                    : m.sender_role === "developer"
                    ? "border-brand-violet/30 bg-brand-violet/10 text-slate-100"
                    : "border-white/10 bg-white/[0.03] text-slate-100"
                }`}
                key={m.id}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    {m.sender_name}{" "}
                    <span className="ml-1 font-mono text-[10px] uppercase text-brand-cyan">
                      [{m.sender_role}]
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatShortDate(m.created_at)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed sm:text-sm">{m.text}</p>
              </div>
            ))}
          </div>

          <form className="flex gap-2 border-t border-white/10 pt-3" onSubmit={handleSendChat}>
            <input
              aria-label="Workroom message"
              className="auth-field flex-1"
              onChange={(e) => setChatText(e.target.value)}
              placeholder={`Message in workroom as ${role}...`}
              value={chatText}
            />
            <button
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-brand-indigo px-4 text-xs font-semibold text-white hover:bg-indigo-500"
              type="submit"
            >
              <Send className="h-4 w-4" /> Send
            </button>
          </form>
        </section>

        {/* Right: Role-Scoped Deployment Controls */}
        <aside className="space-y-5 lg:col-span-5">
          {/* Developer Assignment & Scoped GitHub Access Card */}
          <div className="rounded-3xl border border-white/10 bg-navy-900/75 p-5 shadow-card">
            <h2 className="text-sm font-bold uppercase tracking-wider text-brand-cyan">
              {role === "developer" ? "Scoped GitHub Repository Access" : "Assigned Deployment Engineer"}
            </h2>

            {assignedDev ? (
              <div className="mt-3 space-y-2.5 text-xs">
                <p className="text-base font-bold text-white">{assignedDev.full_name}</p>
                <p className="text-slate-400">{assignedDev.title}</p>
                {(role === "developer" || role === "admin") && (
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-navy-950 p-3 font-mono text-[11px] text-emerald-300">
                    <KeyRound className="h-4 w-4 shrink-0 text-brand-cyan" />
                    <span className="truncate">
                      {req.scoped_github_token_hint || "Token active for assigned repo"}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-slate-400">
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>{req.notes}</span>
                </div>
              </div>
            ) : role === "admin" || role === "user" ? (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-amber-300">
                  {role === "admin" ? "Admin Action:" : "Select & Assign:"} Assign a registered developer to share this workroom, chat history, and project workflow:
                </p>
                {developers.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No active verified developer accounts found yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {developers.map((dev) => (
                      <button
                        className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-xs text-white hover:border-brand-indigo"
                        key={dev.id}
                        onClick={async () => {
                          setActionError("");
                          try {
                            await assignDeveloper(req.id, dev.id);
                          } catch (err) {
                            setActionError(err?.detail || err?.message || "Failed to assign developer.");
                          }
                        }}
                        type="button"
                      >
                        <div>
                          <p className="font-semibold text-white">{dev.full_name}</p>
                          <p className="text-[11px] text-slate-400">{dev.developer_profile?.title || dev.email}</p>
                        </div>
                        <span className="text-brand-cyan font-semibold">Assign →</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs text-amber-300">
                Awaiting assignment of a registered deployment engineer.
              </p>
            )}
          </div>

          {/* Quotes & Escrow Card */}
          <div className="rounded-3xl border border-white/10 bg-navy-900/75 p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-brand-cyan">
                Quote & Escrow Settlement
              </h2>
              {payment && <StatusBadge label={`Escrow ${payment.status}`} status={payment.status} />}
            </div>

            {activeQuote ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold text-white">
                    {formatCents(activeQuote.amount_cents, activeQuote.currency)}
                  </span>
                  <StatusBadge status={activeQuote.status} />
                </div>
                <p className="text-xs text-slate-300">{activeQuote.deliverables}</p>
                <p className="text-[11px] text-slate-400">
                  Split on settlement: 80% Developer (
                  {formatCents(Math.round(activeQuote.amount_cents * 0.8))}) • 20% Platform Fee (
                  {formatCents(Math.round(activeQuote.amount_cents * 0.2))})
                </p>

                {role === "user" &&
                  activeQuote.status === "submitted" &&
                  req.status === "quoted" && (
                    <div className="flex gap-2 pt-2">
                      <button
                        className="btn-primary text-xs"
                        onClick={() => setPayModalQuote(activeQuote)}
                        type="button"
                      >
                        <CreditCard className="h-4 w-4" /> Accept & Pay Escrow
                      </button>
                      <button
                        className="rounded-xl border border-rose-500/30 px-3 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                        onClick={() => rejectQuote(req.id, activeQuote.id)}
                        type="button"
                      >
                        Reject
                      </button>
                    </div>
                  )}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Waiting for the assigned developer to submit a deployment quote.
              </p>
            )}

            {/* Developer-Only Action: Submit Quote */}
            {role === "developer" &&
              (req.status === "assigned" || req.status === "quoted") && (
                <form
                  className="space-y-3 border-t border-white/10 pt-4"
                  onSubmit={handleSubmitQuote}
                >
                  <p className="text-xs font-semibold text-white">
                    Submit Fixed Deployment Quote
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      aria-label="Quote amount USD"
                      className="auth-field col-span-1 text-xs"
                      min="5"
                      onChange={(e) => setQuoteDollars(e.target.value)}
                      type="number"
                      value={quoteDollars}
                    />
                    <input
                      aria-label="Quote deliverables"
                      className="auth-field col-span-2 text-xs"
                      onChange={(e) => setQuoteDeliverables(e.target.value)}
                      value={quoteDeliverables}
                    />
                  </div>
                  <button
                    className="inline-flex min-h-[38px] w-full items-center justify-center rounded-xl border border-brand-violet/40 bg-brand-violet/20 text-xs font-semibold text-white hover:bg-brand-violet/30"
                    type="submit"
                  >
                    Submit ${quoteDollars} USD Quote
                  </button>
                </form>
              )}

            {/* In Progress -> Developer posts URL, User confirms live */}
            {req.status === "in_progress" && (
              <div className="space-y-3 border-t border-white/10 pt-4">
                {role === "developer" && (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-white" htmlFor="live-url-input">
                      Submit Live Production URL
                    </label>
                    <div className="flex gap-2">
                      <input
                        className="auth-field flex-1 text-xs"
                        id="live-url-input"
                        onChange={(e) => setLiveUrlInput(e.target.value)}
                        value={liveUrlInput || `https://${req.target_domain}`}
                      />
                      <button
                        className="rounded-xl border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-white hover:bg-white/10"
                        onClick={() =>
                          markDeploymentLive(req.id, liveUrlInput || `https://${req.target_domain}`)
                        }
                        type="button"
                      >
                        Post URL
                      </button>
                    </div>
                  </div>
                )}

                {req.live_url && (
                  <p className="flex items-center gap-1.5 text-xs text-emerald-300">
                    <Globe className="h-3.5 w-3.5" /> Submitted Live URL: {req.live_url}
                  </p>
                )}

                {role === "user" && (
                  <button
                    className="btn-primary text-xs"
                    onClick={() => confirmLiveDeployment(req.id)}
                    type="button"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve Live Site & Release Escrow
                  </button>
                )}
              </div>
            )}

            {req.status === "live_confirmed" && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200 space-y-2">
                <p className="font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Site Live & Escrow Settled
                </p>
                <p className="inline-flex items-center gap-1 text-white">
                  <ExternalLink className="h-3.5 w-3.5" /> {req.live_url}
                </p>
                {role === "admin" && (
                  <div>
                    <Link className="btn-link text-xs" to="/ledger">
                      Inspect Ledger Entries →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Escrow Payment Modal (Client Only) */}
      {payModalQuote && role === "user" ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md animate-fade-rise rounded-3xl border border-white/15 bg-navy-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-lg font-bold text-white">Pay into Escrow Holding</h2>
              <button
                aria-label="Close payment modal"
                className="rounded-lg p-1 text-slate-400 hover:text-white"
                onClick={() => setPayModalQuote(null)}
                type="button"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form className="mt-4 space-y-4" onSubmit={handlePayEscrow}>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-xs text-slate-400">Escrow Deposit Amount</p>
                <p className="mt-1 text-2xl font-bold text-white">
                  {formatCents(payModalQuote.amount_cents, payModalQuote.currency)}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Funds are held safely in escrow until you confirm the live site.
                </p>
              </div>

              <div>
                <label className="auth-label" htmlFor="escrow-gateway">
                  Payment Method
                </label>
                <select
                  className="auth-field"
                  id="escrow-gateway"
                  onChange={(e) => setGatewayMethod(e.target.value)}
                  value={gatewayMethod}
                >
                  <option value="Safepay Card">Safepay Sandbox (Visa / Mastercard)</option>
                  <option value="JazzCash Wallet">JazzCash Mobile Account</option>
                  <option value="Easypaisa Wallet">Easypaisa Mobile Wallet</option>
                  <option value="1Link IBFT">1Link / Bank IBFT</option>
                </select>
              </div>

              <button className="btn-primary" type="submit">
                <Lock className="h-4 w-4" /> Confirm {formatCents(payModalQuote.amount_cents)} Escrow Deposit
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </AppLayout>
  );
}
