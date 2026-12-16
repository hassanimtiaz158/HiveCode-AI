import { useEffect } from "react";
import { CheckCircle2, DollarSign, Scale } from "lucide-react";
import { AppLayout } from "../components/site/AppLayout";
import { StatusBadge, formatCents, formatShortDate } from "../components/ui/StatusBadge";
import { useWorkspace } from "../store/workspace";

export function LedgerAndPayouts() {
  const ledgerEntries = useWorkspace((state) => state.ledgerEntries);
  const payments = useWorkspace((state) => state.payments);
  const payoutPeriods = useWorkspace((state) => state.payoutPeriods);
  const payouts = useWorkspace((state) => state.payouts);
  const markPayoutPaid = useWorkspace((state) => state.markPayoutPaid);
  const loadLedgerData = useWorkspace((state) => state.loadLedgerData);

  useEffect(() => {
    loadLedgerData().catch(() => {});
  }, [loadLedgerData]);

  const totalDebits = ledgerEntries.reduce((sum, e) => sum + e.debit_cents, 0);
  const totalCredits = ledgerEntries.reduce((sum, e) => sum + e.credit_cents, 0);
  const isBalanced = totalDebits === totalCredits;

  const accountNet = (type) =>
    ledgerEntries
      .filter((e) => e.account_type === type)
      .reduce((sum, e) => sum + e.credit_cents - e.debit_cents, 0);

  const escrowHolding = accountNet("escrow_holding");
  const commissionRevenue = accountNet("platform_commission");
  const devPayable = accountNet("developer_payable");

  return (
    <AppLayout
      subtitle="Immutable double-entry bookkeeping across user_escrow, escrow_holding, platform_commission, developer_payable, and monthly payouts."
      title="Double-Entry Ledger & Payouts"
    >
      {/* Zero-Sum Invariant Banner & Account Summaries */}
      <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between text-xs text-emerald-300">
            <span>Zero-Sum Invariant</span>
            <Scale className="h-4 w-4" />
          </div>
          <p className="mt-2 text-lg font-bold text-white">
            {isBalanced ? "BALANCED" : "IMBALANCE"}
          </p>
          <p className="mt-1 font-mono text-[11px] text-emerald-300">
            Debits {formatCents(totalDebits)} = Credits {formatCents(totalCredits)}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <p className="text-xs text-slate-400">escrow_holding</p>
          <p className="mt-2 text-2xl font-bold text-brand-cyan">
            {formatCents(escrowHolding)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Funds currently held in escrow</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <p className="text-xs text-slate-400">platform_commission (20%)</p>
          <p className="mt-2 text-2xl font-bold text-emerald-300">
            {formatCents(commissionRevenue)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Net platform revenue earned</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-navy-900/70 p-4">
          <p className="text-xs text-slate-400">developer_payable (80%)</p>
          <p className="mt-2 text-2xl font-bold text-brand-violet">{formatCents(devPayable)}</p>
          <p className="mt-1 text-[11px] text-slate-500">Settled developer earnings</p>
        </div>
      </section>

      {/* Ledger Entries Table */}
      <section className="mb-8 rounded-2xl border border-white/10 bg-navy-900/70 p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-white">
            Ledger Entries ({ledgerEntries.length} rows)
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" /> Sum(Debits) == Sum(Credits)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-white/[0.03] uppercase text-slate-400">
              <tr>
                <th className="px-3 py-2.5">Payment</th>
                <th className="px-3 py-2.5">Account Type</th>
                <th className="px-3 py-2.5">Entity</th>
                <th className="px-3 py-2.5 text-right">Debit</th>
                <th className="px-3 py-2.5 text-right">Credit</th>
                <th className="px-3 py-2.5">Reference Memo</th>
                <th className="px-3 py-2.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {ledgerEntries.map((entry) => (
                <tr className="hover:bg-white/[0.02]" key={entry.id}>
                  <td className="px-3 py-2.5 font-mono text-slate-300">{entry.payment_id}</td>
                  <td className="px-3 py-2.5 font-mono text-brand-cyan">{entry.account_type}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-400">{entry.entity_id}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-rose-300">
                    {entry.debit_cents > 0 ? formatCents(entry.debit_cents) : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-emerald-300">
                    {entry.credit_cents > 0 ? formatCents(entry.credit_cents) : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-slate-300">{entry.reference_memo}</td>
                  <td className="px-3 py-2.5 text-slate-500">
                    {formatShortDate(entry.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payments & Monthly Payouts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-navy-900/70 p-5 shadow-card">
          <h2 className="mb-4 text-base font-bold text-white">Escrow Payments ({payments.length})</h2>
          <div className="space-y-3">
            {payments.map((pay) => (
              <div
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs"
                key={pay.id}
              >
                <div>
                  <p className="font-mono font-semibold text-white">{pay.gateway_ref}</p>
                  <p className="mt-0.5 text-slate-400">
                    Quote {pay.quote_id} • Ticket {pay.request_id}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-white">{formatCents(pay.amount_cents)}</p>
                  <StatusBadge status={pay.status} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-navy-900/70 p-5 shadow-card">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">Monthly Payouts & Periods</h2>
            <div className="flex gap-2">
              {payoutPeriods.map((pp) => (
                <span
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] font-mono text-slate-300"
                  key={pp.id}
                >
                  {pp.period_month} <StatusBadge status={pp.status} />
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {payouts.map((po) => (
              <div
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs"
                key={po.id}
              >
                <div>
                  <p className="font-semibold text-white">{po.developer_name}</p>
                  <p className="text-slate-400">Period {po.period_month} • 1Link / IBFT Batch</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-bold text-white">{formatCents(po.total_cents)}</p>
                    <StatusBadge status={po.status} />
                  </div>
                  {po.status === "pending" && (
                    <button
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                      onClick={() => markPayoutPaid(po.id)}
                      type="button"
                    >
                      <DollarSign className="h-3.5 w-3.5" /> Mark Paid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
