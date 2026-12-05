export function formatCents(cents, currency = "USD") {
  const dollars = (Number(cents || 0) / 100).toFixed(2);
  return currency === "USD" ? `$${dollars}` : `${dollars} ${currency}`;
}

export function formatShortDate(isoString) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return String(isoString);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const STATUS_STYLES = {
  // Versions
  verified: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  draft: "border-slate-400/30 bg-slate-500/10 text-slate-300",
  failed: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  rolled_back: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  // Subscriptions
  active: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  past_due: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  canceled: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  // Deployment requests
  pending_assignment: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  assigned: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  quoted: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  in_progress: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  live_confirmed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  // Quotes & Payments & Payouts
  submitted: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  accepted: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  rejected: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  expired: "border-slate-500/30 bg-slate-500/10 text-slate-400",
  held: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  released: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  refunded: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  pending: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  paid: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  open: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  processing: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  closed: "border-slate-500/30 bg-slate-500/10 text-slate-300",
  // File roles
  component: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  content: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  page: "border-purple-500/30 bg-purple-500/10 text-purple-300",
  style: "border-pink-500/30 bg-pink-500/10 text-pink-300",
  config: "border-slate-500/30 bg-slate-500/10 text-slate-300",
  api: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  // Roles
  user: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  developer: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  admin: "border-rose-500/30 bg-rose-500/10 text-rose-300",
};

export function StatusBadge({ status, label }) {
  const normalized = String(status || "").toLowerCase();
  const classes =
    STATUS_STYLES[normalized] || "border-white/15 bg-white/5 text-slate-300";
  const text = label || normalized.replace(/_/g, " ");

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${classes}`}
    >
      {text}
    </span>
  );
}
