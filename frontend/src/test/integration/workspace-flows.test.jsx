import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWorkspace } from "../../store/workspace";
import { renderApp } from "../helpers/renderApp";

const CLIENT_USER = {
  id: "usr-tariq-001",
  email: "tariq.khan@example.com",
  full_name: "Tariq Khan",
  role: "user",
};

const DEVELOPER_USER = {
  id: "dev-real-001",
  email: "real.dev@example.com",
  full_name: "Real Dev",
  role: "developer",
};

const ADMIN_USER = {
  id: "adm-super-005",
  email: "admin@voicetoai.com",
  full_name: "Super Admin",
  role: "admin",
};

const SAMPLE_PLANS = [
  {
    id: "free_tier",
    name: "Free Starter",
    tagline: "Start free",
    badge: "Free Forever",
    monthly_token_quota: 100000,
    max_projects: 2,
    max_edits_per_month: 10,
    price_cents: 0,
    features: ["Up to 2 active website projects"],
  },
  {
    id: "pro_tier",
    name: "Pro Merchant",
    tagline: "Grow faster",
    badge: "Most Popular",
    monthly_token_quota: 1000000,
    max_projects: 10,
    max_edits_per_month: 100,
    price_cents: 2900,
    features: ["Up to 10 active website projects"],
  },
];

const SAMPLE_PROJECT = {
  id: "proj-bakery-001",
  owner_id: "usr-tariq-001",
  name: "Lahore Artisanal Bakery",
  description: "Sourdough & custom cake storefront.",
  stack_profile: "vite-react-tailwind",
  current_version: 2,
  current_req_version: 1,
  github_repo: "hivecode-sites/lahore-artisanal-bakery",
  live_url: null,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-04T10:00:00Z",
  messages: [{ id: "m1", role: "user", kind: "chat", content: "Build bakery site", created_at: "2026-12-01T10:00:00Z" }],
  requirements: [{ id: "r1", n: 1, confirmed_at: "2026-12-01T10:01:00Z", data: { business_name: "Lahore Artisanal Bakery" } }],
  decisions: [{ id: "d1", topic: "Stack", choice: "vite-react-tailwind", reason: "Default", source: "user" }],
  versions: [
    {
      id: "ver-2",
      project_id: "proj-bakery-001",
      n: 2,
      parent_n: 1,
      requirements_n: 1,
      commit_sha: "abcdef1234567890",
      summary: "Verified v2 build",
      status: "verified",
      preview_url: "/previews/proj-bakery-001/v2/",
      created_at: "2026-12-04T10:00:00Z",
      runs: [],
      files: [
        {
          id: "f1",
          path: "data/site.json",
          role: "content",
          summary: "Site content JSON",
          exports: ["default"],
          imports: [],
          content_hash: "abc123",
          embedding_indexed: false,
          content: '{"brand":"Lahore Artisanal Bakery"}',
        },
      ],
    },
  ],
};

const SAMPLE_DEVELOPERS = [
  {
    id: "dev-real-001",
    email: "real.dev@example.com",
    full_name: "Real Dev",
    role: "developer",
    is_active: true,
    is_verified: true,
    developer_profile: {
      title: "Cloudflare & Vercel Specialist",
      location: "Lahore, PK",
      bio: "Registered real developer",
      skills: ["Vercel", "Cloudflare Pages"],
      avg_turnaround: "4 hours",
      typical_quote_cents: 4500,
      availability: "Available Now",
      rating: 5.0,
      completed_deployments: 3,
    },
  },
];

const SAMPLE_DEPLOYMENT = {
  id: "dep-req-901",
  project_id: "proj-bakery-001",
  project_name: "Lahore Artisanal Bakery",
  github_repo: "hivecode-sites/lahore-artisanal-bakery",
  version_id: "ver-2",
  version_n: 2,
  requester_id: "usr-tariq-001",
  requester_name: "Tariq Khan",
  status: "assigned",
  assigned_developer_id: "dev-real-001",
  assigned_developer: { id: "dev-real-001", full_name: "Real Dev", email: "real.dev@example.com", title: "Cloudflare & Vercel Specialist" },
  chat_room_id: "room-901",
  target_domain: "lahorebakery.pk",
  hosting_provider: "Vercel",
  notes: "Setup custom domain and SSL",
  live_url: null,
  scoped_github_token_hint: "ghs_ro_test (Read-only, 4h TTL)",
  created_at: "2026-12-04T12:00:00Z",
  updated_at: "2026-12-04T12:00:00Z",
  quotes: [],
  payment: null,
  workroom_messages: [
    {
      id: "wm-1",
      sender_name: "Tariq Khan",
      sender_role: "user",
      text: "Please deploy v2",
      created_at: "2026-12-04T12:00:00Z",
    },
  ],
};

function okJson(data, status = 200) {
  return Promise.resolve({
    ok: true,
    status,
    json: async () => data,
  });
}

beforeEach(() => {
  useWorkspace.getState().resetWorkspace();
  vi.spyOn(globalThis, "fetch").mockImplementation((url, init = {}) => {
    const path = String(url);
    const method = (init.method || "GET").toUpperCase();

    if (path === "/api/v1/plans") return okJson({ plans: SAMPLE_PLANS });
    if (path === "/api/v1/subscriptions/me") {
      return okJson({
        subscription: { id: "sub-1", plan_id: "free_tier", status: "active", current_period_start: "2026-12-01T00:00:00Z", current_period_end: "2026-12-31T00:00:00Z" },
        usage_counter: { tokens_consumed: 1000, generations_count: 1, edits_count: 0 },
      });
    }
    if (path === "/api/v1/subscriptions/checkout" && method === "POST") {
      return okJson({ subscription: { id: "sub-2", plan_id: "pro_tier", status: "active", current_period_start: "2026-12-01T00:00:00Z", current_period_end: "2026-12-31T00:00:00Z" } });
    }
    if (path === "/api/v1/projects") return okJson({ projects: [SAMPLE_PROJECT] });
    if (path === `/api/v1/projects/${SAMPLE_PROJECT.id}`) return okJson({ project: SAMPLE_PROJECT });
    if (path === "/api/v1/developers") return okJson({ developers: SAMPLE_DEVELOPERS });
    if (path === "/api/v1/developers/me") return okJson({ developer: SAMPLE_DEVELOPERS[0] });
    if (path === "/api/v1/deployments" && method === "GET") return okJson({ deployments: [SAMPLE_DEPLOYMENT] });
    if (path === "/api/v1/deployments" && method === "POST") return okJson({ deployment: SAMPLE_DEPLOYMENT }, 201);
    if (path === `/api/v1/deployments/${SAMPLE_DEPLOYMENT.id}`) return okJson({ deployment: SAMPLE_DEPLOYMENT });
    if (path === "/api/v1/ledger") {
      return okJson({
        ledger_entries: [
          { id: "l1", payment_id: "p1", account_type: "user_escrow", entity_id: "u1", debit_cents: 4500, credit_cents: 0, reference_memo: "Escrow", created_at: "2026-12-04T12:00:00Z" },
          { id: "l2", payment_id: "p1", account_type: "escrow_holding", entity_id: "plat", debit_cents: 0, credit_cents: 4500, reference_memo: "Hold", created_at: "2026-12-04T12:00:00Z" },
        ],
        payments: [],
        payout_periods: [],
        payouts: [],
      });
    }
    if (path === "/api/v1/admin/overview") {
      return okJson({ users: [CLIENT_USER, DEVELOPER_USER, ADMIN_USER], plans: SAMPLE_PLANS, runs: [] });
    }
    if (path === "/api/v1/auth/sessions") return okJson({ sessions: [] });
    return okJson({});
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("database-aligned workspace flows & RBAC separation", () => {
  it("shows subscriptions and opens payment options for a user, hiding developer/admin navigation", async () => {
    renderApp({ route: "/subscription", user: CLIENT_USER });

    expect(await screen.findByRole("heading", { name: /subscriptions & quotas/i })).toBeTruthy();
    expect((await screen.findAllByText(/free starter/i)).length).toBeGreaterThan(0);

    expect(screen.queryByRole("link", { name: /developer portal/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /admin console/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /ledger & payouts/i })).toBeNull();

    fireEvent.click(await screen.findByRole("button", { name: /select pro merchant/i }));

    await screen.findByRole("heading", { name: /subscription payment options/i });
    expect(screen.getByText(/order summary/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /pay \$29\.00 & activate pro merchant/i }));

    await screen.findByRole("heading", { name: /pro merchant activated!/i });
  });

  it("navigates projects -> versions -> version files for a user", async () => {
    renderApp({ route: "/projects", user: CLIENT_USER });

    expect(screen.getByRole("heading", { name: /my projects/i })).toBeTruthy();
    expect(await screen.findByText("Lahore Artisanal Bakery")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("link", { name: /versions/i })[0]);
    await screen.findByRole("heading", { name: /lahore artisanal bakery — version history/i });

    fireEvent.click(screen.getAllByRole("link", { name: /view files/i })[0]);
    await screen.findByRole("heading", { name: /version v2 files/i });
    expect(screen.getAllByText("data/site.json").length).toBeGreaterThan(0);
  });

  it("supports real registered developers marketplace -> request deployment -> workroom", async () => {
    renderApp({ route: "/developers", user: CLIENT_USER });

    expect(screen.getByRole("heading", { name: /deployment engineers marketplace/i })).toBeTruthy();
    expect(await screen.findByText("Real Dev")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("link", { name: /request deployment/i })[0]);
    await screen.findByRole("heading", { name: /request live deployment/i });

    fireEvent.click(
      await screen.findByRole("button", { name: /submit deployment request & open workroom/i }),
    );
    await screen.findByRole("heading", { name: /deployment workroom/i });
    expect(screen.getByText(/dedicated workroom chat/i)).toBeTruthy();
    expect(screen.queryByText(/submit fixed deployment quote/i)).toBeNull();
  });

  it("blocks user from accessing developer-portal, admin, and ledger routes", () => {
    renderApp({ route: "/developer-portal", user: CLIENT_USER });
    expect(screen.getByRole("heading", { name: /403 — restricted area/i })).toBeTruthy();
    cleanup();

    renderApp({ route: "/admin", user: CLIENT_USER });
    expect(screen.getByRole("heading", { name: /403 — restricted area/i })).toBeTruthy();
    cleanup();

    renderApp({ route: "/ledger", user: CLIENT_USER });
    expect(screen.getByRole("heading", { name: /403 — restricted area/i })).toBeTruthy();
  });

  it("scopes developer workspace strictly to developer tools and allows assigned workroom & project workflow", async () => {
    renderApp({ route: "/developer-portal", user: DEVELOPER_USER });
    expect(screen.getByRole("heading", { name: /developer portal/i })).toBeTruthy();
    expect(await screen.findByText("Lahore Artisanal Bakery")).toBeTruthy();

    expect(screen.queryByRole("link", { name: /subscription & plans/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /all projects/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /ai voice studio/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /admin console/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /ledger & payouts/i })).toBeNull();
    cleanup();

    renderApp({ route: "/deployments/dep-req-901", user: DEVELOPER_USER });
    expect(await screen.findByText(/submit fixed deployment quote/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /accept & pay escrow/i })).toBeNull();
    cleanup();

    renderApp({ route: "/subscription", user: DEVELOPER_USER });
    expect(screen.getByRole("heading", { name: /403 — restricted area/i })).toBeTruthy();
    cleanup();

    renderApp({ route: "/admin", user: DEVELOPER_USER });
    expect(screen.getByRole("heading", { name: /403 — restricted area/i })).toBeTruthy();
  });

  it("scopes admin console and double-entry ledger to admin role", async () => {
    renderApp({ route: "/ledger", user: ADMIN_USER });
    expect(screen.getByRole("heading", { name: /double-entry ledger & payouts/i })).toBeTruthy();
    expect(await screen.findByText("BALANCED")).toBeTruthy();
    cleanup();

    renderApp({ route: "/admin", user: ADMIN_USER });
    expect(screen.getByRole("heading", { name: /admin operations console/i })).toBeTruthy();
    cleanup();

    renderApp({ route: "/account", user: ADMIN_USER });
    expect(screen.getByRole("heading", { name: /account & security sessions/i })).toBeTruthy();
    cleanup();

    renderApp({ route: "/subscription", user: ADMIN_USER });
    expect(screen.getByRole("heading", { name: /403 — restricted area/i })).toBeTruthy();
  });
});
