import { useEffect, useState } from "react";
import { ArrowRight, Briefcase, DollarSign, KeyRound, MessageSquare, Save } from "lucide-react";
import { Link } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatCents, formatShortDate } from "../components/ui/StatusBadge";
import { useWorkspace } from "../store/workspace";

export function DeveloperPortal() {
  const deploymentRequests = useWorkspace((state) => state.deploymentRequests);
  const payouts = useWorkspace((state) => state.payouts);
  const myDeveloperProfile = useWorkspace((state) => state.myDeveloperProfile);
  const loadDeployments = useWorkspace((state) => state.loadDeployments);
  const loadLedgerData = useWorkspace((state) => state.loadLedgerData);
  const loadMyDeveloperProfile = useWorkspace((state) => state.loadMyDeveloperProfile);
  const saveMyDeveloperProfile = useWorkspace((state) => state.saveMyDeveloperProfile);

  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [quoteDollars, setQuoteDollars] = useState("45");
  const [bio, setBio] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    loadDeployments().catch(() => {});
    loadLedgerData().catch(() => {});
    loadMyDeveloperProfile()
      .then((dev) => {
        if (dev?.developer_profile) {
          const p = dev.developer_profile;
          setTitle(p.title || "");
          setLocation(p.location || "");
          setSkillsText((p.skills || []).join(", "));
          setQuoteDollars(String(Math.round((p.typical_quote_cents || 4500) / 100)));
          setBio(p.bio || "");
        }
      })
      .catch(() => {});
  }, [loadDeployments, loadLedgerData, loadMyDeveloperProfile]);

  const totalEarnedCents = payouts.reduce((sum, p) => sum + p.total_cents, 0);

  async function handleSaveProfile(event) {
    event.preventDefault();
    setSavedMsg("");
    await saveMyDeveloperProfile({
      title,
      location,
      bio,
      skills: skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      typical_quote_cents: Math.max(500, Math.round(Number(quoteDollars || 45) * 100)),
    });
    setSavedMsg("Marketplace profile updated.");
  }

  return (
    <AppLayout
      actions={
        <Link className="btn-primary w-auto px-5 text-sm" to="/deployments">
          View Assigned Workrooms
        </Link>
      }
      subtitle="Your assigned deployment tickets, client project workflows, workroom chats, quote submissions, and monthly earnings."
      title="Developer Portal"
    >
      <section className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <p className="text-xs text-slate-400">Your Assigned Tickets</p>
          <p className="mt-1 text-2xl font-bold text-white">{deploymentRequests.length}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <p className="text-xs text-slate-400">Logged Monthly Earnings</p>
          <p className="mt-1 text-2xl font-bold text-brand-cyan">
            {formatCents(totalEarnedCents)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <p className="text-xs text-slate-400">Net Developer Share</p>
          <p className="mt-1 text-2xl font-bold text-emerald-300">80% per Confirmed Launch</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-8">
          <h2 className="text-base font-bold text-white">Assigned Deployment Queue</h2>
          {deploymentRequests.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-navy-900/60 p-8 text-center text-sm text-slate-400">
              No deployment tickets are assigned to your account right now.
            </div>
          ) : (
            deploymentRequests.map((req) => (
              <article
                className="rounded-2xl border border-white/10 bg-navy-900/70 p-5 space-y-3"
                key={req.id}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-brand-cyan" />
                    <span className="font-bold text-white">{req.project_name}</span>
                    <span className="font-mono text-xs text-slate-400">v{req.version_n}</span>
                  </div>
                  <StatusBadge status={req.status} />
                </div>

                <p className="text-xs text-slate-300">
                  Client: <strong className="text-white">{req.requester_name || "Project Owner"}</strong> •
                  Target Domain: <span className="text-brand-cyan">{req.target_domain}</span> •{" "}
                  Hosting: <span className="text-slate-200">{req.hosting_provider}</span>
                </p>

                {req.notes && (
                  <p className="text-xs text-slate-400">
                    Notes: {req.notes}
                  </p>
                )}

                {req.workroom_messages?.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-cyan">
                      Workroom Chat ({req.workroom_messages.length} messages)
                    </p>
                    {req.workroom_messages.slice(-3).map((m) => (
                      <p className="truncate text-xs text-slate-300" key={m.id}>
                        <span className="font-semibold text-white">{m.sender_name}:</span> {m.text}
                      </p>
                    ))}
                  </div>
                )}

                {req.scoped_github_token_hint && (
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-navy-950 px-3 py-2 font-mono text-[11px] text-emerald-300">
                    <KeyRound className="h-3.5 w-3.5 shrink-0" />
                    <span>{req.scoped_github_token_hint}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <span className="text-xs text-slate-500">
                    Updated {formatShortDate(req.updated_at)}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                      to={`/projects/${req.project_id}/versions/${req.version_n}/files`}
                    >
                      v{req.version_n} Files
                    </Link>
                    <Link
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white hover:bg-white/10"
                      to={`/projects/${req.project_id}/insights`}
                    >
                      Project Workflow & Chat
                    </Link>
                    <Link
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-indigo px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                      to={`/deployments/${req.id}`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Open Workroom & Quote{" "}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>

        <aside className="space-y-6 lg:col-span-4">
          {/* Developer Public Marketplace Profile Editor */}
          <form
            className="space-y-3 rounded-2xl border border-white/10 bg-navy-900/70 p-4"
            onSubmit={handleSaveProfile}
          >
            <h2 className="text-base font-bold text-white">Marketplace Profile</h2>
            {myDeveloperProfile && (
              <p className="text-[11px] text-slate-400">
                Listed publicly to website owners requesting deployment.
              </p>
            )}
            <div>
              <label className="auth-label" htmlFor="dev-title">Specialty Title</label>
              <input
                className="auth-field py-2 text-xs"
                id="dev-title"
                onChange={(e) => setTitle(e.target.value)}
                value={title}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="auth-label" htmlFor="dev-location">Location</label>
                <input
                  className="auth-field py-2 text-xs"
                  id="dev-location"
                  onChange={(e) => setLocation(e.target.value)}
                  value={location}
                />
              </div>
              <div>
                <label className="auth-label" htmlFor="dev-quote">Typical Quote ($)</label>
                <input
                  className="auth-field py-2 text-xs"
                  id="dev-quote"
                  min="5"
                  onChange={(e) => setQuoteDollars(e.target.value)}
                  type="number"
                  value={quoteDollars}
                />
              </div>
            </div>
            <div>
              <label className="auth-label" htmlFor="dev-skills">Skills (comma-separated)</label>
              <input
                className="auth-field py-2 text-xs"
                id="dev-skills"
                onChange={(e) => setSkillsText(e.target.value)}
                value={skillsText}
              />
            </div>
            <div>
              <label className="auth-label" htmlFor="dev-bio">Short Bio</label>
              <textarea
                className="auth-field min-h-[70px] py-2 text-xs"
                id="dev-bio"
                onChange={(e) => setBio(e.target.value)}
                value={bio}
              />
            </div>
            {savedMsg && <p className="text-xs text-emerald-300">{savedMsg}</p>}
            <button className="btn-primary py-2 text-xs" type="submit">
              <Save className="h-3.5 w-3.5" /> Save Profile
            </button>
          </form>

          <div>
            <h2 className="mb-3 text-base font-bold text-white">My Monthly Payouts</h2>
            <div className="space-y-3 rounded-2xl border border-white/10 bg-navy-900/70 p-4">
              {payouts.length === 0 ? (
                <p className="text-xs text-slate-400">No payouts recorded yet.</p>
              ) : (
                payouts.map((po) => (
                  <div
                    className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs"
                    key={po.id}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{po.developer_name}</span>
                      <StatusBadge status={po.status} />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-slate-400">
                      <span>Month: {po.period_month}</span>
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                        <DollarSign className="h-3.5 w-3.5" />
                        {formatCents(po.total_cents)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </AppLayout>
  );
}
