import { useEffect } from "react";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { PublicLayout } from "../components/site/PublicLayout";
import { formatCents } from "../components/ui/StatusBadge";
import { useWorkspace } from "../store/workspace";

const DEFAULT_TIERS = [
  {
    id: "free_tier",
    name: "Free Starter",
    badge: "Free Forever",
    price_cents: 0,
    tagline: "Everything you need to turn your first idea into a verified preview.",
    features: [
      "Up to 2 active website projects",
      "100,000 AI tokens / month",
      "10 surgical voice or text edits",
      "Version history and rollback",
      "File explorer & live preview",
    ],
  },
  {
    id: "pro_tier",
    name: "Pro Merchant",
    badge: "Most Popular",
    price_cents: 2900,
    tagline: "Expanded build capacity for growing businesses and regular site updates.",
    features: [
      "Up to 10 active website projects",
      "1,000,000 AI tokens / month",
      "100 surgical voice edits / month",
      "Priority GitHub MCP sync",
      "Human Developer deployment marketplace",
    ],
  },
  {
    id: "agency_tier",
    name: "Agency Scale",
    badge: "Scale",
    price_cents: 7900,
    tagline: "High-volume generation pipelines, audit logs, and dedicated launch rooms.",
    features: [
      "Up to 50 active website projects",
      "5,000,000 AI tokens / month",
      "500 surgical edits / month",
      "Dedicated escrow workrooms",
      "Double-entry ledger & CSV exports",
    ],
  },
];

export function Pricing() {
  const plans = useWorkspace((state) => state.plans);
  const loadPlans = useWorkspace((state) => state.loadPlans);

  useEffect(() => {
    if (plans.length === 0) {
      loadPlans().catch(() => {});
    }
  }, [plans.length, loadPlans]);

  const displayPlans = plans.length > 0 ? plans : DEFAULT_TIERS;
  const tiers = displayPlans.map((p, idx) => ({
    name: p.name,
    badge: p.badge || (idx === 0 ? "Free" : idx === 1 ? "Most Popular" : "Scale"),
    price: p.price_cents === 0 ? "$0" : formatCents(p.price_cents).replace(".00", ""),
    cadence: p.price_cents === 0 ? "to get started" : "per month",
    description: p.tagline || "",
    features: p.features || [],
    cta: p.price_cents === 0 ? "Create your free account" : `Get started with ${p.name}`,
    to: "/signup",
    footnote: p.price_cents === 0 ? "No credit card required." : "Select plan & pay after sign in.",
    featured: p.id === "pro_tier" || idx === 0,
  }));

  return (
    <PublicLayout>
      <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <section className="animate-fade-rise mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-wider text-brand-cyan">
            Pricing
          </span>
          <h1 className="mt-5 text-3xl font-bold leading-tight text-white sm:text-5xl">
            Simple pricing.{" "}
            <span className="bg-brand-gradient bg-clip-text text-transparent">Start free.</span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-300">
            Create an account to select your subscription plan, manage monthly AI token quotas, and
            request live human-assisted deployments.
          </p>
        </section>

        <section className="mt-12 grid gap-6 lg:grid-cols-3">
          {tiers.map((tier) => (
            <div
              className={`relative flex flex-col justify-between overflow-hidden rounded-3xl border p-7 shadow-card sm:p-8 ${
                tier.featured
                  ? "border-brand-indigo/50 bg-navy-900/90 shadow-glow"
                  : "border-white/10 bg-navy-900/70"
              }`}
              key={tier.name}
            >
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-wider text-brand-cyan">
                  <Sparkles className="h-3.5 w-3.5" /> {tier.badge}
                </span>
                <h2 className="mt-4 text-2xl font-semibold text-white">{tier.name}</h2>
                <p className="mt-1.5 text-sm text-slate-400">{tier.description}</p>
                <p className="mt-6 flex items-baseline gap-1.5">
                  <span className="text-4xl font-bold text-white">{tier.price}</span>
                  <span className="text-sm text-slate-400">{tier.cadence}</span>
                </p>

                <ul className="mt-6 space-y-3">
                  {tier.features.map((feature) => (
                    <li className="flex items-start gap-2.5 text-sm text-slate-300" key={feature}>
                      <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                <Link className="btn-primary" to={tier.to}>
                  {tier.cta} <ArrowRight className="h-4 w-4" />
                </Link>
                <p className="mt-3 text-center text-xs text-slate-500">{tier.footnote}</p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </PublicLayout>
  );
}
