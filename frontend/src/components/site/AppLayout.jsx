import { useEffect, useState } from "react";
import {
  BookOpenCheck,
  Briefcase,
  CreditCard,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Rocket,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../store/auth";
import { useWorkspace } from "../../store/workspace";
import { getDefaultHomeForRole, getUserRole } from "../../utils/roles";
import { StatusBadge } from "../ui/StatusBadge";

const ROLE_NAV_GROUPS = {
  user: [
    {
      label: "Build & Plan",
      items: [
        { label: "Subscription & Plans", to: "/subscription", icon: CreditCard },
        { label: "All Projects", to: "/projects", icon: FolderKanban },
        { label: "AI Voice Studio", to: "/dashboard", icon: LayoutDashboard },
      ],
    },
    {
      label: "Deployment Marketplace",
      items: [
        { label: "Developers", to: "/developers", icon: Users },
        { label: "Request Deployment", to: "/deploy/request", icon: Rocket },
        { label: "My Deployments", to: "/deployments", icon: Briefcase },
      ],
    },
    {
      label: "Settings",
      items: [{ label: "Account & Sessions", to: "/account", icon: UserCog }],
    },
  ],
  developer: [
    {
      label: "Developer Workspace",
      items: [
        { label: "Developer Portal", to: "/developer-portal", icon: Briefcase },
        { label: "Assigned Workrooms", to: "/deployments", icon: Rocket },
      ],
    },
    {
      label: "Settings",
      items: [{ label: "Account & Sessions", to: "/account", icon: UserCog }],
    },
  ],
  admin: [
    {
      label: "Platform Operations",
      items: [
        { label: "Admin Console", to: "/admin", icon: ShieldCheck },
        { label: "All Deployments", to: "/deployments", icon: Briefcase },
        { label: "Ledger & Payouts", to: "/ledger", icon: BookOpenCheck },
        { label: "Developers Directory", to: "/developers", icon: Users },
      ],
    },
    {
      label: "Settings",
      items: [{ label: "Account & Sessions", to: "/account", icon: UserCog }],
    },
  ],
};

const ROLE_LABELS = {
  user: "Shop Owner",
  developer: "Developer",
  admin: "Admin",
};

function navItemClass({ isActive }) {
  return [
    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
    isActive
      ? "bg-brand-indigo/20 text-white border border-brand-indigo/40 shadow-sm"
      : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 border border-transparent",
  ].join(" ");
}

export function AppLayout({ children, title, subtitle, actions }) {
  const user = useAuth((state) => state.user);
  const logout = useAuth((state) => state.logout);
  const navigate = useNavigate();

  const plans = useWorkspace((state) => state.plans);
  const subscription = useWorkspace((state) => state.subscription);
  const usageCounter = useWorkspace((state) => state.usageCounter);
  const loadSubscriptionData = useWorkspace((state) => state.loadSubscriptionData);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const role = getUserRole(user);

  useEffect(() => {
    if (user?.id && role === "user" && plans.length === 0) {
      loadSubscriptionData().catch(() => {});
    }
  }, [user?.id, role, plans.length, loadSubscriptionData]);
  const navGroups = ROLE_NAV_GROUPS[role] || ROLE_NAV_GROUPS.user;
  const roleHome = getDefaultHomeForRole(role);
  const displayName = user?.full_name?.trim() || "User";

  const currentPlan = plans.find((p) => p.id === subscription.plan_id) || plans[0];
  const tokenPct = Math.min(
    100,
    Math.round((usageCounter.tokens_consumed / (currentPlan?.monthly_token_quota || 1)) * 100),
  );

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  }

  function renderSidebarContent(onNavigate) {
    return (
      <div className="flex h-full flex-col justify-between gap-6">
        <div className="space-y-6">
          <Link className="flex items-center gap-2.5 px-2" onClick={onNavigate} to={roleHome}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient shadow-glow">
              <Mic className="h-5 w-5 text-white" />
            </span>
            <div>
              <p className="text-sm font-semibold text-white">HiveCode AI</p>
              <p className="text-[11px] text-slate-400">{ROLE_LABELS[role]} Workspace</p>
            </div>
          </Link>

          <nav aria-label="Workspace" className="space-y-5">
            {navGroups.map((group) => (
              <div key={group.label}>
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        className={navItemClass}
                        key={item.to}
                        onClick={onNavigate}
                        to={item.to}
                      >
                        <Icon className="h-4 w-4 shrink-0 text-brand-cyan" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        {role === "user" && (
          <Link
            className="block rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-brand-indigo/40"
            onClick={onNavigate}
            to="/subscription"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">{currentPlan?.name}</span>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                {subscription.status}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              {usageCounter.tokens_consumed.toLocaleString()} /{" "}
              {currentPlan?.monthly_token_quota.toLocaleString()} tokens ({tokenPct}%)
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-brand-gradient transition-all"
                style={{ width: `${tokenPct}%` }}
              />
            </div>
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-navy-950 text-slate-200">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-brand-violet/15 blur-3xl" />
        <div className="absolute -right-32 top-24 h-[26rem] w-[26rem] rounded-full bg-brand-blue/15 blur-3xl" />
      </div>

      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-navy-900/70 p-4 backdrop-blur-xl lg:block">
          {renderSidebarContent(undefined)}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              aria-hidden="true"
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-white/10 bg-navy-900 p-5">
              <button
                aria-label="Close navigation"
                className="mb-4 ml-auto inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-300"
                onClick={() => setMobileNavOpen(false)}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
              {renderSidebarContent(() => setMobileNavOpen(false))}
            </aside>
          </div>
        ) : null}

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-white/10 bg-navy-950/85 px-4 py-3 backdrop-blur-xl sm:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  aria-label="Open navigation"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-slate-200 hover:bg-white/5 lg:hidden"
                  onClick={() => setMobileNavOpen(true)}
                  type="button"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="flex items-center gap-2">
                  <StatusBadge label={ROLE_LABELS[role]} status={role} />
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                <span className="max-w-[10rem] truncate text-xs text-slate-400 sm:max-w-xs sm:text-sm">
                  <span className="hidden sm:inline">Signed in as </span>
                  <span className="font-medium text-slate-200">{displayName}</span>
                </span>
                <button
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-white/10 px-3 text-xs font-semibold text-slate-200 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                  disabled={isLoggingOut}
                  onClick={handleLogout}
                  type="button"
                >
                  <LogOut className="h-4 w-4" />
                  {isLoggingOut ? "Signing out..." : "Log out"}
                </button>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
            {(title || actions) && (
              <div className="mb-6 flex flex-col justify-between gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end">
                <div>
                  {title && <h1 className="text-2xl font-bold text-white sm:text-3xl">{title}</h1>}
                  {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
              </div>
            )}
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
