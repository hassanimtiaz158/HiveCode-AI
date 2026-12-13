import { create } from "zustand";
import {
  INITIAL_DEPLOYMENT_REQUESTS,
  INITIAL_LEDGER_ENTRIES,
  INITIAL_PAYMENTS,
  INITIAL_PAYOUTS,
  INITIAL_PAYOUT_PERIODS,
  INITIAL_PROJECTS,
  INITIAL_SESSIONS,
  INITIAL_SUBSCRIPTION,
  INITIAL_USAGE_COUNTER,
  PLANS,
  SEED_USERS,
} from "../data/mockWorkspace";

export const useWorkspace = create((set, get) => ({
  plans: PLANS,
  subscription: INITIAL_SUBSCRIPTION,
  usageCounter: INITIAL_USAGE_COUNTER,
  selectedCheckoutPlanId: "pro_tier",
  users: SEED_USERS,
  sessions: INITIAL_SESSIONS,
  projects: INITIAL_PROJECTS,
  activeProjectId: INITIAL_PROJECTS[0].id,
  deploymentRequests: INITIAL_DEPLOYMENT_REQUESTS,
  payments: INITIAL_PAYMENTS,
  ledgerEntries: INITIAL_LEDGER_ENTRIES,
  payoutPeriods: INITIAL_PAYOUT_PERIODS,
  payouts: INITIAL_PAYOUTS,

  setActiveProjectId: (activeProjectId) => set({ activeProjectId }),
  selectPlanForCheckout: (planId) => set({ selectedCheckoutPlanId: planId }),

  completeSubscriptionCheckout: ({ planId }) =>
    set((state) => {
      const now = new Date();
      const nextMonth = new Date(now.getTime() + 30 * 86400000);
      return {
        selectedCheckoutPlanId: planId,
        subscription: {
          ...state.subscription,
          plan_id: planId,
          status: "active",
          current_period_start: now.toISOString(),
          current_period_end: nextMonth.toISOString(),
        },
      };
    }),

  createProject: ({ name, description, stack_profile = "vite-react-tailwind" }) => {
    const id = `proj-${Date.now().toString(36)}`;
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const now = new Date().toISOString();
    const newProject = {
      id,
      owner_id: "usr-tariq-001",
      name: name.trim(),
      description: description?.trim() || "New voice-to-website project awaiting initial AI generation.",
      stack_profile,
      current_version: 1,
      current_req_version: 1,
      github_repo: `hivecode-sites/${slug || id}`,
      live_url: null,
      created_at: now,
      updated_at: now,
      messages: [
        {
          id: `msg-${Date.now()}`,
          project_id: id,
          role: "user",
          kind: "chat",
          content: description?.trim() || `Create a website for ${name.trim()}`,
          audio_s3_key: null,
          created_at: now,
        },
      ],
      requirements: [
        {
          id: `req-${Date.now()}`,
          project_id: id,
          n: 1,
          trigger_message_id: null,
          confirmed_at: now,
          diff: null,
          data: {
            business_name: name.trim(),
            business_type: "Custom Web Project",
            palette: { primary: "#6366f1", secondary: "#22d3ee", background: "#05071a" },
            pages: ["Home", "Features", "Contact"],
            features: ["Responsive Layout", "AI Copywriting"],
          },
        },
      ],
      decisions: [
        {
          id: `dec-${Date.now()}`,
          project_id: id,
          topic: "Frontend Stack",
          choice: stack_profile,
          reason: "Selected during project creation.",
          source: "user",
          message_id: null,
          created_at: now,
        },
      ],
      versions: [
        {
          id: `ver-${Date.now()}`,
          project_id: id,
          n: 1,
          parent_n: null,
          requirements_n: 1,
          trigger_message_id: null,
          commit_sha: Math.random().toString(16).slice(2, 10) + "a4b90e12c3",
          summary: "Initial project scaffold generated and ready for customization.",
          status: "verified",
          created_at: now,
          runs: [
            {
              id: `run-${Date.now()}`,
              agent: "Planner",
              tokens_in: 840,
              tokens_out: 410,
              cost_usd: "0.003600",
              ok: true,
              trace_id: `lf-tr-${Date.now().toString().slice(-5)}`,
            },
          ],
          files: [
            {
              id: `file-${Date.now()}-1`,
              path: "data/site.json",
              role: "content",
              summary: `Initial content configuration for ${name.trim()}.`,
              exports: ["default"],
              imports: [],
              content_hash: "c1d2e3f4a5b600112233445566778899",
              embedding_indexed: true,
              content: JSON.stringify(
                { brandName: name.trim(), description: description || "Built with HiveCode AI" },
                null,
                2,
              ),
            },
            {
              id: `file-${Date.now()}-2`,
              path: "src/App.tsx",
              role: "page",
              summary: "Main landing page component.",
              exports: ["default"],
              imports: ["../data/site.json"],
              content_hash: "f9e8d7c6b5a499887766554433221100",
              embedding_indexed: true,
              content: `import site from "../data/site.json";\n\nexport default function App() {\n  return <main className="p-10"><h1>{site.brandName}</h1><p>{site.description}</p></main>;\n}`,
            },
          ],
        },
      ],
    };

    set((state) => ({
      projects: [newProject, ...state.projects],
      activeProjectId: id,
      usageCounter: {
        ...state.usageCounter,
        generations_count: state.usageCounter.generations_count + 1,
      },
    }));
    return newProject;
  },

  rollbackVersion: (projectId, targetVersionN) =>
    set((state) => {
      const now = new Date().toISOString();
      return {
        projects: state.projects.map((p) => {
          if (p.id !== projectId) return p;
          const target = p.versions.find((v) => v.n === targetVersionN);
          if (!target) return p;
          const nextN = Math.max(...p.versions.map((v) => v.n)) + 1;
          const newVersion = {
            ...target,
            id: `ver-${Date.now()}`,
            n: nextN,
            parent_n: p.current_version,
            commit_sha: Math.random().toString(16).slice(2, 10) + "rb01a2b3",
            summary: `Rolled back to v${targetVersionN} snapshot (${target.commit_sha.slice(0, 7)}).`,
            status: "verified",
            created_at: now,
          };
          return {
            ...p,
            current_version: nextN,
            updated_at: now,
            versions: [
              ...p.versions.map((v) =>
                v.n === p.current_version && v.n !== targetVersionN
                  ? { ...v, status: "rolled_back" }
                  : v,
              ),
              newVersion,
            ],
          };
        }),
      };
    }),

  createDeploymentRequest: ({
    projectId,
    versionId,
    developerId,
    targetDomain,
    hostingProvider,
    notes,
  }) => {
    const state = get();
    const project = state.projects.find((p) => p.id === projectId);
    const version = project?.versions.find((v) => v.id === versionId) || project?.versions.at(-1);
    const now = new Date().toISOString();
    const assigned = Boolean(developerId);
    const id = `dep-req-${Math.floor(910 + Math.random() * 89)}`;
    const newReq = {
      id,
      project_id: project?.id || projectId,
      project_name: project?.name || "Website Project",
      version_id: version?.id || versionId,
      version_n: version?.n || 1,
      status: assigned ? "assigned" : "pending_assignment",
      assigned_developer_id: developerId || null,
      chat_room_id: `room-${Date.now().toString().slice(-4)}`,
      target_domain: targetDomain?.trim() || "custom-domain.pk",
      hosting_provider: hostingProvider || "Vercel",
      notes: notes?.trim() || "Please configure custom domain, SSL certificate, and production build.",
      live_url: null,
      scoped_github_token_hint: assigned ? "ghs_ro_7kL1...p3M9 (Read-only, 4h TTL)" : null,
      created_at: now,
      updated_at: now,
      quotes: [],
      workroom_messages: [
        {
          id: `wm-${Date.now()}`,
          sender_name: "Tariq Khan",
          sender_role: "user",
          text: `Requested deployment for ${project?.name || "project"} v${version?.n || 1} on ${targetDomain || "custom domain"}.`,
          created_at: now,
        },
      ],
    };

    set((prev) => ({
      deploymentRequests: [newReq, ...prev.deploymentRequests],
    }));
    return newReq;
  },

  assignDeveloper: (requestId, developerId) =>
    set((state) => {
      const dev = state.users.find((u) => u.id === developerId);
      const now = new Date().toISOString();
      return {
        deploymentRequests: state.deploymentRequests.map((req) => {
          if (req.id !== requestId) return req;
          return {
            ...req,
            assigned_developer_id: developerId,
            status: "assigned",
            scoped_github_token_hint: "ghs_ro_4xQ8...m2V7 (Read-only, 4h TTL)",
            updated_at: now,
            workroom_messages: [
              ...req.workroom_messages,
              {
                id: `wm-${Date.now()}`,
                sender_name: "Platform Admin",
                sender_role: "admin",
                text: `Assigned ${dev?.full_name || "Developer"} to this ticket and issued a 4-hour read-only GitHub token.`,
                created_at: now,
              },
            ],
          };
        }),
      };
    }),

  submitQuote: (requestId, { amountCents, deliverables, estimatedHours }) =>
    set((state) => {
      const now = new Date().toISOString();
      const newQuote = {
        id: `quote-${Date.now().toString().slice(-4)}`,
        request_id: requestId,
        amount_cents: amountCents,
        currency: "USD",
        status: "submitted",
        deliverables: deliverables || "Production deployment, custom domain DNS & SSL setup.",
        estimated_hours: estimatedHours || 4,
        created_at: now,
      };
      return {
        deploymentRequests: state.deploymentRequests.map((req) => {
          if (req.id !== requestId) return req;
          const dev = state.users.find((u) => u.id === req.assigned_developer_id);
          return {
            ...req,
            status: "quoted",
            updated_at: now,
            quotes: [
              ...req.quotes.map((q) => (q.status === "submitted" ? { ...q, status: "expired" } : q)),
              newQuote,
            ],
            workroom_messages: [
              ...req.workroom_messages,
              {
                id: `wm-${Date.now()}`,
                sender_name: dev?.full_name || "Developer",
                sender_role: "developer",
                text: `Submitted a quote for $${(amountCents / 100).toFixed(2)} USD: ${newQuote.deliverables}`,
                created_at: now,
              },
            ],
          };
        }),
      };
    }),

  acceptAndPayQuote: (requestId, quoteId, gatewayMethod = "Safepay Card") =>
    set((state) => {
      const req = state.deploymentRequests.find((r) => r.id === requestId);
      const quote = req?.quotes.find((q) => q.id === quoteId);
      if (!req || !quote) return {};

      const now = new Date().toISOString();
      const paymentId = `pay-${Date.now().toString().slice(-4)}`;
      const gatewayRef = `${gatewayMethod.toUpperCase().replace(/\s+/g, "-")}-${Date.now().toString().slice(-6)}`;

      const payment = {
        id: paymentId,
        quote_id: quote.id,
        request_id: req.id,
        amount_cents: quote.amount_cents,
        gateway_ref: gatewayRef,
        status: "held",
        created_at: now,
      };

      const escrowEntries = [
        {
          id: `le-${Date.now()}-1`,
          payment_id: paymentId,
          account_type: "user_escrow",
          entity_id: "usr-tariq-001",
          debit_cents: quote.amount_cents,
          credit_cents: 0,
          reference_memo: `Escrow deposit via ${gatewayMethod} for ${req.id} (${req.project_name})`,
          created_at: now,
        },
        {
          id: `le-${Date.now()}-2`,
          payment_id: paymentId,
          account_type: "escrow_holding",
          entity_id: "platform-system",
          debit_cents: 0,
          credit_cents: quote.amount_cents,
          reference_memo: `Escrow holding for ${req.id} (${req.project_name})`,
          created_at: now,
        },
      ];

      return {
        payments: [payment, ...state.payments],
        ledgerEntries: [...state.ledgerEntries, ...escrowEntries],
        deploymentRequests: state.deploymentRequests.map((r) =>
          r.id !== requestId
            ? r
            : {
                ...r,
                status: "in_progress",
                updated_at: now,
                quotes: r.quotes.map((q) => (q.id === quoteId ? { ...q, status: "accepted" } : q)),
                workroom_messages: [
                  ...r.workroom_messages,
                  {
                    id: `wm-${Date.now()}`,
                    sender_name: "Escrow System",
                    sender_role: "system",
                    text: `Payment of $${(quote.amount_cents / 100).toFixed(2)} held in escrow (${gatewayRef}). Deployment is now in progress.`,
                    created_at: now,
                  },
                ],
              },
        ),
      };
    }),

  rejectQuote: (requestId, quoteId) =>
    set((state) => {
      const now = new Date().toISOString();
      return {
        deploymentRequests: state.deploymentRequests.map((r) =>
          r.id !== requestId
            ? r
            : {
                ...r,
                status: "assigned",
                updated_at: now,
                quotes: r.quotes.map((q) => (q.id === quoteId ? { ...q, status: "rejected" } : q)),
              },
        ),
      };
    }),

  markDeploymentLive: (requestId, liveUrl) =>
    set((state) => {
      const now = new Date().toISOString();
      return {
        deploymentRequests: state.deploymentRequests.map((r) => {
          if (r.id !== requestId) return r;
          const dev = state.users.find((u) => u.id === r.assigned_developer_id);
          return {
            ...r,
            live_url: liveUrl,
            updated_at: now,
            workroom_messages: [
              ...r.workroom_messages,
              {
                id: `wm-${Date.now()}`,
                sender_name: dev?.full_name || "Developer",
                sender_role: "developer",
                text: `Deployment complete! Live preview & SSL ready at ${liveUrl}. Please inspect and confirm.`,
                created_at: now,
              },
            ],
          };
        }),
      };
    }),

  confirmLiveDeployment: (requestId) =>
    set((state) => {
      const req = state.deploymentRequests.find((r) => r.id === requestId);
      const payment = state.payments.find((p) => p.request_id === requestId && p.status === "held");
      if (!req) return {};

      const now = new Date().toISOString();
      const amount = payment?.amount_cents || req.quotes.find((q) => q.status === "accepted")?.amount_cents || 4500;
      const commission = Math.round(amount * 0.2);
      const devNet = amount - commission;
      const paymentId = payment?.id || `pay-${Date.now().toString().slice(-4)}`;
      const dev = state.users.find((u) => u.id === req.assigned_developer_id);

      const settlementEntries = [
        {
          id: `le-${Date.now()}-s1`,
          payment_id: paymentId,
          account_type: "escrow_holding",
          entity_id: "platform-system",
          debit_cents: amount,
          credit_cents: 0,
          reference_memo: `Escrow released upon live confirmation (${req.id})`,
          created_at: now,
        },
        {
          id: `le-${Date.now()}-s2`,
          payment_id: paymentId,
          account_type: "platform_commission",
          entity_id: "platform-treasury",
          debit_cents: 0,
          credit_cents: commission,
          reference_memo: `20% platform commission on ${req.id}`,
          created_at: now,
        },
        {
          id: `le-${Date.now()}-s3`,
          payment_id: paymentId,
          account_type: "developer_payable",
          entity_id: req.assigned_developer_id || "dev-zainab-002",
          debit_cents: 0,
          credit_cents: devNet,
          reference_memo: `80% net developer earnings for ${dev?.full_name || "Developer"} (${req.id})`,
          created_at: now,
        },
      ];

      return {
        payments: state.payments.map((p) =>
          p.id === paymentId ? { ...p, status: "released" } : p,
        ),
        ledgerEntries: [...state.ledgerEntries, ...settlementEntries],
        projects: state.projects.map((p) =>
          p.id === req.project_id ? { ...p, live_url: req.live_url || `https://${req.target_domain}` } : p,
        ),
        deploymentRequests: state.deploymentRequests.map((r) =>
          r.id !== requestId
            ? r
            : {
                ...r,
                status: "live_confirmed",
                live_url: r.live_url || `https://${r.target_domain}`,
                updated_at: now,
                workroom_messages: [
                  ...r.workroom_messages,
                  {
                    id: `wm-${Date.now()}`,
                    sender_name: "Escrow System",
                    sender_role: "system",
                    text: `Client confirmed live site! Released $${(devNet / 100).toFixed(2)} to developer and $${(commission / 100).toFixed(2)} platform fee.`,
                    created_at: now,
                  },
                ],
              },
        ),
      };
    }),

  cancelDeploymentRequest: (requestId) =>
    set((state) => ({
      deploymentRequests: state.deploymentRequests.map((r) =>
        r.id === requestId ? { ...r, status: "canceled", updated_at: new Date().toISOString() } : r,
      ),
    })),

  sendWorkroomMessage: (requestId, { senderName, senderRole, text }) =>
    set((state) => {
      const trimmed = text.trim();
      if (!trimmed) return {};
      const now = new Date().toISOString();
      return {
        deploymentRequests: state.deploymentRequests.map((r) =>
          r.id !== requestId
            ? r
            : {
                ...r,
                updated_at: now,
                workroom_messages: [
                  ...r.workroom_messages,
                  {
                    id: `wm-${Date.now()}`,
                    sender_name: senderName,
                    sender_role: senderRole,
                    text: trimmed,
                    created_at: now,
                  },
                ],
              },
        ),
      };
    }),

  markPayoutPaid: (payoutId) =>
    set((state) => ({
      payouts: state.payouts.map((p) =>
        p.id === payoutId ? { ...p, status: "paid", paid_at: new Date().toISOString() } : p,
      ),
    })),

  revokeSession: (sessionId) =>
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === sessionId ? { ...s, revoked_at: new Date().toISOString() } : s,
      ),
    })),
}));
