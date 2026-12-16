import { useEffect } from "react";
import { ArrowRight, Check, CreditCard, FolderKanban, Sparkles, Zap } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatCents, formatShortDate } from "../components/ui/StatusBadge";
import { useWorkspace } from "../store/workspace";

export function SubscriptionPlans() {
  const navigate = useNavigate();
  const plans = useWorkspace((state) => state.plans);
  const subscription = useWorkspace((state) => state.subscription);
  const usageCounter = useWorkspace((state) => state.usageCounter);
  const projects = useWorkspace((state) => state.projects);
  const selectPlanForCheckout = useWorkspace((state) => state.selectPlanForCheckout);
  const completeSubscriptionCheckout = useWorkspace((state) => state.completeSubscriptionCheckout);
  const loadSubscriptionData = useWorkspace((state) => state.loadSubscriptionData);
  const loadProjects = useWorkspace((state) => state.loadProjects);

  useEffect(() => {
    loadSubscriptionData().catch(() => {});
    loadProjects().catch(() => {});
  }, [loadSubscriptionData, loadProjects]);

  const activePlan = plans.find((p) => p.id === subscription.plan_id) || plans[0] || {
    id: "free_tier",
    name: "Free Starter",
    monthly_token_quota: 100000,
    max_projects: 2,
    max_edits_per_month: 10,
    price_cents: 0,
    features: [],
  };

  const tokenPercent = Math.min(
    100,
    Math.round((usageCounter.tokens_consumed / Math.max(activePlan.monthly_token_quota, 1)) * 100),
  );
  const projectPercent = Math.min(
    100,
    Math.round((projects.length / Math.max(activePlan.max_projects, 1)) * 100),
  );
  const editPercent = Math.min(
    100,
    Math.round((usageCounter.edits_count / Math.max(activePlan.max_edits_per_month, 1)) * 100),
  );

  async function handleSelectPlan(plan) {
    selectPlanForCheckout(plan.id);
    if (plan.price_cents === 0) {
      await completeSubscriptionCheckout({ planId: plan.id });
      navigate("/projects");
      return;
    }
    navigate(`/subscription/checkout?plan=${plan.id}`);
  }

  return (
    <AppLayout
      actions={
        <Link
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 text-sm font-semibold text-white transition hover:bg-white/10"
          to="/projects"
        >
          <FolderKanban className="h-4 w-4 text-brand-cyan" />
          Go to My Projects
        </Link>
      }
      subtitle="Select or upgrade your subscription tier to unlock AI token quotas and project capacity."
      title="Subscriptions & Quotas"
    >
      {/* Current Subscription & Usage Counter Banner */}
      <section className="mb-8 rounded-2xl border border-white/10 bg-navy-900/70 p-6 shadow-card">
        <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-cyan">
                Active Subscription
              </span>
              <StatusBadge status={subscription.status} />
            </div>
            <h2 className="mt-1 text-xl font-bold text-white">{activePlan.name}</h2>
            <p className="text-xs text-slate-400">
              Billing cycle: {formatShortDate(subscription.current_period_start)} –{" "}
              {formatShortDate(subscription.current_period_end)}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-2xl font-bold text-white">
              {formatCents(activePlan.price_cents)}
              <span className="text-xs font-normal text-slate-400"> / month</span>
            </p>
            <p className="text-xs text-slate-400">
              {usageCounter.generations_count} full builds recorded this period
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Monthly AI Tokens</span>
              <span className="font-mono font-semibold text-brand-cyan">{tokenPercent}%</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-white">
              {usageCounter.tokens_consumed.toLocaleString()} /{" "}
              {activePlan.monthly_token_quota.toLocaleString()}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-brand-cyan"
                style={{ width: `${tokenPercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Active Projects</span>
              <span className="font-mono font-semibold text-brand-violet">{projectPercent}%</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-white">
              {projects.length} / {activePlan.max_projects} projects
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-brand-violet"
                style={{ width: `${projectPercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Surgical Voice Edits</span>
              <span className="font-mono font-semibold text-emerald-400">{editPercent}%</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-white">
              {usageCounter.edits_count} / {activePlan.max_edits_per_month} edits
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-emerald-400"
                style={{ width: `${editPercent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Plan Comparison Cards */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Choose a Plan</h2>
          <span className="text-xs text-slate-400">
            Selecting a paid plan opens the payment & checkout screen
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = plan.id === subscription.plan_id;
            const isPopular = plan.id === "pro_tier";

            return (
              <article
                className={`relative flex flex-col justify-between rounded-3xl border p-6 shadow-card transition ${
                  isPopular
                    ? "border-brand-indigo/60 bg-navy-900/90 shadow-glow"
                    : "border-white/10 bg-navy-900/60 hover:border-white/20"
                }`}
                key={plan.id}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-cyan">
                      {isPopular ? <Sparkles className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
                      {plan.badge}
                    </span>
                    {isCurrent && <StatusBadge label="Current Plan" status="active" />}
                  </div>

                  <h3 className="mt-4 text-xl font-bold text-white">{plan.name}</h3>
                  <p className="mt-1.5 min-h-[40px] text-sm text-slate-400">{plan.tagline}</p>

                  <div className="mt-5 flex items-baseline gap-1.5 border-b border-white/10 pb-5">
                    <span className="text-4xl font-bold text-white">
                      {formatCents(plan.price_cents)}
                    </span>
                    <span className="text-sm text-slate-400">/ month</span>
                  </div>

                  <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-3 text-center">
                    <div>
                      <dt className="text-[10px] uppercase text-slate-400">Tokens</dt>
                      <dd className="mt-0.5 text-xs font-semibold text-white">
                        {(plan.monthly_token_quota / 1000).toLocaleString()}k
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase text-slate-400">Projects</dt>
                      <dd className="mt-0.5 text-xs font-semibold text-white">
                        {plan.max_projects}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase text-slate-400">Edits/mo</dt>
                      <dd className="mt-0.5 text-xs font-semibold text-white">
                        {plan.max_edits_per_month}
                      </dd>
                    </div>
                  </dl>

                  <ul className="mt-5 space-y-2.5">
                    {plan.features.map((feat) => (
                      <li className="flex items-start gap-2.5 text-sm text-slate-300" key={feat}>
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-4">
                  <button
                    className={
                      isPopular
                        ? "btn-primary"
                        : "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-5 text-sm font-semibold text-white transition hover:bg-white/10"
                    }
                    onClick={() => handleSelectPlan(plan)}
                    type="button"
                  >
                    {plan.price_cents === 0 ? (
                      <>
                        {isCurrent ? "Continue with Free Starter" : "Switch to Free Starter"}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4" />
                        {isCurrent ? "Renew / Change Payment" : `Select ${plan.name}`}
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </AppLayout>
  );
}
