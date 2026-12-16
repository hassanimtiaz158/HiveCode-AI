import { create } from "zustand";
import { listSessions, revokeUserSession } from "../services/authService";
import {
  acceptDeploymentQuote,
  assignDeveloperToDeployment,
  checkoutSubscription,
  confirmDeploymentLive,
  createDeploymentRequest as createDeploymentApi,
  getAdminOverview,
  getDeploymentDetail,
  getLedgerData,
  getMyDeveloperProfile,
  getMySubscription,
  listDeployments,
  listDevelopers,
  listPlans,
  markPayoutPaid as markPayoutPaidApi,
  postDeploymentLiveUrl,
  postWorkroomMessage,
  rejectDeploymentQuote,
  submitDeploymentQuote,
  updateMyDeveloperProfile,
} from "../services/marketplaceService";
import {
  createProject as createProjectApi,
  getProjectDetail,
  listProjects,
  rollbackVersion as rollbackVersionApi,
} from "../services/projectService";

const DEFAULT_SUBSCRIPTION = {
  id: null,
  plan_id: "free_tier",
  status: "active",
  current_period_start: new Date().toISOString(),
  current_period_end: new Date(Date.now() + 30 * 86400000).toISOString(),
};

const DEFAULT_USAGE = {
  tokens_consumed: 0,
  generations_count: 0,
  edits_count: 0,
};

function upsertById(list, item) {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [item, ...list];
  const next = [...list];
  next[idx] = item;
  return next;
}

export const useWorkspace = create((set, get) => ({
  plans: [],
  subscription: DEFAULT_SUBSCRIPTION,
  usageCounter: DEFAULT_USAGE,
  selectedCheckoutPlanId: "pro_tier",

  developers: [],
  users: [],
  adminRuns: [],
  sessions: [],
  projects: [],
  activeProjectId: null,
  deploymentRequests: [],
  payments: [],
  ledgerEntries: [],
  payoutPeriods: [],
  payouts: [],
  myDeveloperProfile: null,

  loading: {
    projects: false,
    developers: false,
    deployments: false,
    subscription: false,
    ledger: false,
    admin: false,
    sessions: false,
  },

  setActiveProjectId: (activeProjectId) => set({ activeProjectId }),
  selectPlanForCheckout: (planId) => set({ selectedCheckoutPlanId: planId }),

  resetWorkspace: () =>
    set({
      subscription: DEFAULT_SUBSCRIPTION,
      usageCounter: DEFAULT_USAGE,
      developers: [],
      users: [],
      adminRuns: [],
      sessions: [],
      projects: [],
      activeProjectId: null,
      deploymentRequests: [],
      payments: [],
      ledgerEntries: [],
      payoutPeriods: [],
      payouts: [],
      myDeveloperProfile: null,
    }),

  loadPlans: async () => {
    const res = await listPlans();
    const plans = res.plans || [];
    set({ plans });
    return plans;
  },

  loadSubscriptionData: async () => {
    set((s) => ({ loading: { ...s.loading, subscription: true } }));
    try {
      const [plansRes, subRes] = await Promise.all([listPlans(), getMySubscription()]);
      set({
        plans: plansRes.plans || [],
        subscription: subRes.subscription || DEFAULT_SUBSCRIPTION,
        usageCounter: subRes.usage_counter || DEFAULT_USAGE,
      });
      return subRes;
    } finally {
      set((s) => ({ loading: { ...s.loading, subscription: false } }));
    }
  },

  completeSubscriptionCheckout: async ({ planId, paymentMethod = "card" }) => {
    const res = await checkoutSubscription(planId, paymentMethod);
    set({
      selectedCheckoutPlanId: planId,
      subscription: res.subscription || DEFAULT_SUBSCRIPTION,
    });
    return res;
  },

  loadProjects: async () => {
    set((s) => ({ loading: { ...s.loading, projects: true } }));
    try {
      const res = await listProjects();
      const projects = res.projects || [];
      set((s) => ({
        projects,
        activeProjectId:
          projects.some((p) => p.id === s.activeProjectId)
            ? s.activeProjectId
            : projects[0]?.id || null,
      }));
      return projects;
    } finally {
      set((s) => ({ loading: { ...s.loading, projects: false } }));
    }
  },

  loadProjectDetail: async (projectId) => {
    const res = await getProjectDetail(projectId);
    const project = res.project;
    if (project) {
      set((s) => ({ projects: upsertById(s.projects, project) }));
    }
    return project;
  },

  createProject: async ({ name, description, stack_profile = "vite-react-tailwind" }) => {
    const res = await createProjectApi({ name, description, stack_profile });
    const created = res.project;
    set((s) => ({
      projects: [created, ...s.projects],
      activeProjectId: created.id,
    }));
    return created;
  },

  rollbackVersion: async (projectId, targetVersionN) => {
    const res = await rollbackVersionApi(projectId, targetVersionN);
    const updated = res.project;
    if (updated) {
      set((s) => ({ projects: upsertById(s.projects, updated) }));
    }
    return updated;
  },

  loadDevelopers: async () => {
    set((s) => ({ loading: { ...s.loading, developers: true } }));
    try {
      const res = await listDevelopers();
      const developers = res.developers || [];
      set({ developers });
      return developers;
    } finally {
      set((s) => ({ loading: { ...s.loading, developers: false } }));
    }
  },

  loadMyDeveloperProfile: async () => {
    const res = await getMyDeveloperProfile();
    set({ myDeveloperProfile: res.developer || null });
    return res.developer;
  },

  saveMyDeveloperProfile: async (payload) => {
    const res = await updateMyDeveloperProfile(payload);
    set({ myDeveloperProfile: res.developer || null });
    return res.developer;
  },

  loadDeployments: async () => {
    set((s) => ({ loading: { ...s.loading, deployments: true } }));
    try {
      const res = await listDeployments();
      const deploymentRequests = res.deployments || [];
      set({ deploymentRequests });
      return deploymentRequests;
    } finally {
      set((s) => ({ loading: { ...s.loading, deployments: false } }));
    }
  },

  loadDeploymentDetail: async (requestId) => {
    const res = await getDeploymentDetail(requestId);
    const dep = res.deployment;
    if (dep) {
      set((s) => ({ deploymentRequests: upsertById(s.deploymentRequests, dep) }));
    }
    return dep;
  },

  applyRealtimeDeployment: (dep) => {
    if (!dep?.id) return;
    set((s) => ({ deploymentRequests: upsertById(s.deploymentRequests, dep) }));
  },

  appendRealtimeWorkroomMessage: (requestId, message) => {
    if (!requestId || !message?.id) return;
    set((s) => ({
      deploymentRequests: s.deploymentRequests.map((req) => {
        if (req.id !== requestId) return req;
        const exists = (req.workroom_messages || []).some((m) => m.id === message.id);
        if (exists) return req;
        return {
          ...req,
          workroom_messages: [...(req.workroom_messages || []), message],
        };
      }),
    }));
  },

  createDeploymentRequest: async ({
    projectId,
    versionId,
    developerId,
    targetDomain,
    hostingProvider,
    notes,
  }) => {
    const res = await createDeploymentApi({
      project_id: projectId,
      version_id: versionId || null,
      developer_id: developerId || null,
      target_domain: targetDomain,
      hosting_provider: hostingProvider,
      notes,
    });
    const created = res.deployment;
    set((s) => ({
      deploymentRequests: [created, ...s.deploymentRequests],
    }));
    return created;
  },

  assignDeveloper: async (requestId, developerId) => {
    const res = await assignDeveloperToDeployment(requestId, developerId);
    const updated = res.deployment;
    if (updated) {
      set((s) => ({ deploymentRequests: upsertById(s.deploymentRequests, updated) }));
    }
    return updated;
  },

  sendWorkroomMessage: async (requestId, { text }) => {
    const trimmed = String(text || "").trim();
    if (!trimmed) return null;
    const res = await postWorkroomMessage(requestId, trimmed);
    const msg = res.message;
    if (msg) {
      get().appendRealtimeWorkroomMessage(requestId, msg);
    }
    return msg;
  },

  submitQuote: async (requestId, { amountCents, deliverables, estimatedHours = 4 }) => {
    const res = await submitDeploymentQuote(requestId, {
      amount_cents: amountCents,
      deliverables,
      estimated_hours: estimatedHours,
    });
    const updated = res.deployment;
    if (updated) {
      set((s) => ({ deploymentRequests: upsertById(s.deploymentRequests, updated) }));
    }
    return updated;
  },

  acceptAndPayQuote: async (requestId, quoteId, gatewayMethod = "Safepay Card") => {
    const res = await acceptDeploymentQuote(requestId, quoteId, gatewayMethod);
    const updated = res.deployment;
    if (updated) {
      set((s) => ({ deploymentRequests: upsertById(s.deploymentRequests, updated) }));
    }
    return updated;
  },

  rejectQuote: async (requestId, quoteId) => {
    const res = await rejectDeploymentQuote(requestId, quoteId);
    const updated = res.deployment;
    if (updated) {
      set((s) => ({ deploymentRequests: upsertById(s.deploymentRequests, updated) }));
    }
    return updated;
  },

  markDeploymentLive: async (requestId, liveUrl) => {
    const res = await postDeploymentLiveUrl(requestId, liveUrl);
    const updated = res.deployment;
    if (updated) {
      set((s) => ({ deploymentRequests: upsertById(s.deploymentRequests, updated) }));
    }
    return updated;
  },

  confirmLiveDeployment: async (requestId) => {
    const res = await confirmDeploymentLive(requestId);
    const updated = res.deployment;
    if (updated) {
      set((s) => ({ deploymentRequests: upsertById(s.deploymentRequests, updated) }));
    }
    return updated;
  },

  loadLedgerData: async () => {
    set((s) => ({ loading: { ...s.loading, ledger: true } }));
    try {
      const res = await getLedgerData();
      set({
        ledgerEntries: res.ledger_entries || [],
        payments: res.payments || [],
        payoutPeriods: res.payout_periods || [],
        payouts: res.payouts || [],
      });
      return res;
    } finally {
      set((s) => ({ loading: { ...s.loading, ledger: false } }));
    }
  },

  markPayoutPaid: async (payoutId) => {
    const res = await markPayoutPaidApi(payoutId);
    set((s) => ({
      payouts: s.payouts.map((p) =>
        p.id === payoutId ? { ...p, status: "paid", paid_at: res.paid_at } : p,
      ),
    }));
    return res;
  },

  loadAdminOverview: async () => {
    set((s) => ({ loading: { ...s.loading, admin: true } }));
    try {
      const [overview, devsRes, depsRes] = await Promise.all([
        getAdminOverview(),
        listDevelopers(),
        listDeployments(),
      ]);
      set({
        users: overview.users || [],
        plans: overview.plans || [],
        adminRuns: overview.runs || [],
        developers: devsRes.developers || [],
        deploymentRequests: depsRes.deployments || [],
      });
      return overview;
    } finally {
      set((s) => ({ loading: { ...s.loading, admin: false } }));
    }
  },

  loadSessions: async () => {
    set((s) => ({ loading: { ...s.loading, sessions: true } }));
    try {
      const res = await listSessions();
      const sessions = res.sessions || [];
      set({ sessions });
      return sessions;
    } finally {
      set((s) => ({ loading: { ...s.loading, sessions: false } }));
    }
  },

  revokeSession: async (sessionId) => {
    const res = await revokeUserSession(sessionId);
    set((s) => ({
      sessions: s.sessions.map((item) =>
        item.id === sessionId ? { ...item, revoked_at: res.revoked_at } : item,
      ),
    }));
    return res;
  },
}));
