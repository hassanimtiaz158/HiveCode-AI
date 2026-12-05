import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { PublicLayout } from "../components/site/PublicLayout";

const TIERS = [
  {
    name: "Starter",
    badge: "Free while in beta",
    price: "$0",
    cadence: "to get started",
    description: "Everything you need to turn your first idea into a verified preview.",
    features: [
      "Up to 2 active website projects",
      "100,000 AI tokens / month",
      "10 surgical voice or text edits",
      "Version history and rollback",
      "File explorer & live preview",
    ],
    cta: "Create your free account",
    to: "/signup",
    footnote: "No credit card required.",
    featured: true,
  },
  {
    name: "Pro Merchant",
    badge: "Most Popular",
    price: "$29",
    cadence: "per month",
    description: "Expanded build capacity for growing businesses and regular site updates.",
    features: [
      "Up to 10 active website projects",
      "1,000,000 AI tokens / month",
      "100 surgical voice edits / month",
      "Priority GitHub MCP sync",
      "Human Developer deployment marketplace",
    ],
    cta: "Get started with Pro",
    to: "/signup",
    footnote: "Select plan & pay after sign in.",
    featured: false,
  },
  {
    name: "Agency Scale",
    badge: "Teams",
    price: "$79",
    cadence: "per month",
    description: "High-volume generation pipelines, audit logs, and dedicated launch rooms.",
    features: [
      "Up to 50 active website projects",
      "5,000,000 AI tokens / month",
      "500 surgical edits / month",
      "Dedicated escrow workrooms",
      "Double-entry ledger & CSV exports",
    ],
    cta: "Start Agency plan",
    to: "/signup",
    footnote: "Cancel or switch anytime.",
    featured: false,
  },
];

export function Pricing() {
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
          {TIERS.map((tier) => (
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
