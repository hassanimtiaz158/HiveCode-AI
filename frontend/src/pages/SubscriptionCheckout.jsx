import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { formatCents } from "../components/ui/StatusBadge";
import { useAuth } from "../store/auth";
import { useWorkspace } from "../store/workspace";

const PAYMENT_METHODS = [
  {
    id: "card",
    label: "Credit / Debit Card (Safepay)",
    subtitle: "Visa, Mastercard, UnionPay via 3D-Secure sandbox",
    icon: CreditCard,
  },
  {
    id: "jazzcash",
    label: "JazzCash Mobile Account",
    subtitle: "Instant MPIN authorization for Pakistani wallets",
    icon: Smartphone,
  },
  {
    id: "easypaisa",
    label: "Easypaisa Mobile Wallet",
    subtitle: "Pay directly with your registered mobile number",
    icon: Smartphone,
  },
  {
    id: "ibft",
    label: "1Link / Bank IBFT Transfer",
    subtitle: "Direct bank settlement with instant reference verification",
    icon: Building2,
  },
];

export function SubscriptionCheckout() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useAuth((state) => state.user);

  const plans = useWorkspace((state) => state.plans);
  const selectedCheckoutPlanId = useWorkspace((state) => state.selectedCheckoutPlanId);
  const completeSubscriptionCheckout = useWorkspace((state) => state.completeSubscriptionCheckout);
  const loadPlans = useWorkspace((state) => state.loadPlans);

  useEffect(() => {
    if (plans.length === 0) {
      loadPlans().catch(() => {});
    }
  }, [plans.length, loadPlans]);

  const requestedPlanId = searchParams.get("plan") || selectedCheckoutPlanId || "pro_tier";
  const selectedPlan = plans.find((p) => p.id === requestedPlanId) || plans[1] || plans[0] || {
    id: requestedPlanId,
    name: "Pro Merchant",
    tagline: "Expanded AI quotas",
    price_cents: 2900,
    monthly_token_quota: 1000000,
    max_projects: 10,
    max_edits_per_month: 100,
  };

  const [method, setMethod] = useState("card");
  const [cardName, setCardName] = useState(user?.full_name || "Account Holder");
  const [cardNumber, setCardNumber] = useState("4242 •••• •••• 4242");
  const [expiry, setExpiry] = useState("12/28");
  const [cvc, setCvc] = useState("424");
  const [walletPhone, setWalletPhone] = useState("03001234567");
  const [bankRef, setBankRef] = useState("IBFT-PK-992104");
  const [receipt, setReceipt] = useState(null);
  const [isPaying, setIsPaying] = useState(false);

  async function handleConfirmPayment(event) {
    event.preventDefault();
    if (isPaying) return;
    setIsPaying(true);
    try {
      await completeSubscriptionCheckout({ planId: selectedPlan.id, paymentMethod: method });
      setReceipt({
        txnId: `TXN-${Date.now().toString().slice(-6)}`,
        methodLabel: PAYMENT_METHODS.find((m) => m.id === method)?.label || method,
        amount: formatCents(selectedPlan.price_cents),
        planName: selectedPlan.name,
      });
    } finally {
      setIsPaying(false);
    }
  }

  return (
    <AppLayout
      actions={
        <Link
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
          to="/subscription"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Plans
        </Link>
      }
      subtitle="Complete your subscription payment to immediately unlock your updated monthly quotas."
      title="Subscription Payment Options"
    >
      {receipt ? (
        <section className="mx-auto max-w-2xl animate-fade-rise rounded-3xl border border-emerald-500/30 bg-emerald-500/5 p-8 text-center shadow-card">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-white">
            {receipt.planName} Activated!
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Payment of <span className="font-semibold text-white">{receipt.amount}</span> via{" "}
            {receipt.methodLabel} succeeded.
          </p>
          <p className="mt-1 font-mono text-xs text-emerald-300">
            Gateway Reference: {receipt.txnId}
          </p>

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              className="btn-primary sm:w-auto px-6"
              onClick={() => navigate("/projects")}
              type="button"
            >
              Open My Projects
            </button>
            <button
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] px-6 text-sm font-semibold text-white transition hover:bg-white/10"
              onClick={() => navigate("/dashboard")}
              type="button"
            >
              Launch AI Voice Studio
            </button>
          </div>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Payment Methods & Form */}
          <form
            className="space-y-6 rounded-3xl border border-white/10 bg-navy-900/75 p-6 shadow-card lg:col-span-3"
            onSubmit={handleConfirmPayment}
          >
            <div>
              <h2 className="text-lg font-semibold text-white">1. Choose Payment Option</h2>
              <p className="mt-1 text-xs text-slate-400">
                Sandbox payment gateway supporting international cards & local Pakistani rails.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {PAYMENT_METHODS.map((item) => {
                  const Icon = item.icon;
                  const active = method === item.id;
                  return (
                    <button
                      className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                        active
                          ? "border-brand-indigo bg-brand-indigo/15 text-white shadow-glow"
                          : "border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/20"
                      }`}
                      key={item.id}
                      onClick={() => setMethod(item.id)}
                      type="button"
                    >
                      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-cyan" />
                      <div>
                        <p className="text-sm font-semibold">{item.label}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{item.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/10 pt-5">
              <h2 className="text-lg font-semibold text-white">2. Payment Details</h2>

              {method === "card" ? (
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="auth-label" htmlFor="checkout-card-name">
                      Cardholder Name
                    </label>
                    <input
                      className="auth-field"
                      id="checkout-card-name"
                      onChange={(e) => setCardName(e.target.value)}
                      required
                      value={cardName}
                    />
                  </div>
                  <div>
                    <label className="auth-label" htmlFor="checkout-card-number">
                      Card Number
                    </label>
                    <input
                      className="auth-field font-mono"
                      id="checkout-card-number"
                      onChange={(e) => setCardNumber(e.target.value)}
                      required
                      value={cardNumber}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="auth-label" htmlFor="checkout-expiry">
                        Expiry Date
                      </label>
                      <input
                        className="auth-field font-mono"
                        id="checkout-expiry"
                        onChange={(e) => setExpiry(e.target.value)}
                        required
                        value={expiry}
                      />
                    </div>
                    <div>
                      <label className="auth-label" htmlFor="checkout-cvc">
                        CVC / CVV
                      </label>
                      <input
                        className="auth-field font-mono"
                        id="checkout-cvc"
                        onChange={(e) => setCvc(e.target.value)}
                        required
                        value={cvc}
                      />
                    </div>
                  </div>
                </div>
              ) : method === "ibft" ? (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-brand-cyan/30 bg-brand-cyan/5 p-4 text-xs text-slate-300">
                    Transfer <strong className="text-white">{formatCents(selectedPlan.price_cents)}</strong>{" "}
                    to <strong className="text-white">HiveCode Technologies (PK44 MEZN 0002 1801 0449 2210)</strong>{" "}
                    and confirm your IBFT reference ID below.
                  </div>
                  <div>
                    <label className="auth-label" htmlFor="checkout-ibft-ref">
                      IBFT / 1Link Reference ID
                    </label>
                    <input
                      className="auth-field font-mono"
                      id="checkout-ibft-ref"
                      onChange={(e) => setBankRef(e.target.value)}
                      required
                      value={bankRef}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="auth-label" htmlFor="checkout-wallet-phone">
                      {method === "jazzcash" ? "JazzCash" : "Easypaisa"} Mobile Number
                    </label>
                    <input
                      className="auth-field font-mono"
                      id="checkout-wallet-phone"
                      onChange={(e) => setWalletPhone(e.target.value)}
                      placeholder="03XX-XXXXXXX"
                      required
                      value={walletPhone}
                    />
                  </div>
                  <p className="text-xs text-slate-400">
                    An MPIN confirmation prompt will be simulated on submission.
                  </p>
                </div>
              )}
            </div>

            <button className="btn-primary" type="submit">
              <Lock className="h-4 w-4" />
              Pay {formatCents(selectedPlan.price_cents)} & Activate {selectedPlan.name}
            </button>
          </form>

          {/* Order Summary */}
          <aside className="space-y-4 rounded-3xl border border-white/10 bg-navy-900/60 p-6 shadow-card lg:col-span-2">
            <h2 className="text-lg font-semibold text-white">Order Summary</h2>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-cyan">
                Selected Plan
              </p>
              <p className="mt-1 text-xl font-bold text-white">{selectedPlan.name}</p>
              <p className="mt-1 text-xs text-slate-400">{selectedPlan.tagline}</p>

              <dl className="mt-4 space-y-2 border-t border-white/10 pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Monthly Token Quota</dt>
                  <dd className="font-medium text-white">
                    {selectedPlan.monthly_token_quota.toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Max Active Projects</dt>
                  <dd className="font-medium text-white">{selectedPlan.max_projects}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Surgical Edits / Month</dt>
                  <dd className="font-medium text-white">{selectedPlan.max_edits_per_month}</dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-sm font-medium text-slate-300">Total Due Today</span>
                <span className="text-2xl font-bold text-white">
                  {formatCents(selectedPlan.price_cents)}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs text-slate-400">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Sandbox billing simulation. Subscriptions immediately update your active plan
                record in the workspace state.
              </span>
            </div>
          </aside>
        </div>
      )}
    </AppLayout>
  );
}
