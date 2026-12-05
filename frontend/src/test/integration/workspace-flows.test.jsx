import { cleanup, fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../helpers/renderApp";

const CLIENT_USER = {
  id: "usr-tariq-001",
  email: "tariq.khan@example.com",
  full_name: "Tariq Khan",
  role: "user",
};

const DEVELOPER_USER = {
  id: "dev-zainab-002",
  email: "zainab.ahmed@example.com",
  full_name: "Zainab Ahmed",
  role: "developer",
};

const ADMIN_USER = {
  id: "adm-super-005",
  email: "admin@voicetoai.com",
  full_name: "Super Admin",
  role: "admin",
};

describe("database-aligned workspace flows & RBAC separation", () => {
  it("shows subscriptions and opens payment options for a user, hiding developer/admin navigation", async () => {
    renderApp({ route: "/subscription", user: CLIENT_USER });

    expect(screen.getByRole("heading", { name: /subscriptions & quotas/i })).toBeTruthy();
    expect(screen.getAllByText(/free starter/i).length).toBeGreaterThan(0);

    // Separation of concerns: user must not see Developer Portal, Admin Console, or Ledger links
    expect(screen.queryByRole("link", { name: /developer portal/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /admin console/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /ledger & payouts/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /select pro merchant/i }));

    await screen.findByRole("heading", { name: /subscription payment options/i });
    expect(screen.getByText(/order summary/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /pay \$29\.00 & activate pro merchant/i }));

    await screen.findByRole("heading", { name: /pro merchant activated!/i });
  });

  it("navigates projects -> versions -> version files for a user", async () => {
    renderApp({ route: "/projects", user: CLIENT_USER });

    expect(screen.getByRole("heading", { name: /my projects/i })).toBeTruthy();
    expect(screen.getByText("Lahore Artisanal Bakery")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("link", { name: /versions/i })[0]);
    await screen.findByRole("heading", { name: /lahore artisanal bakery — version history/i });

    fireEvent.click(screen.getAllByRole("link", { name: /view files/i })[0]);
    await screen.findByRole("heading", { name: /version v2 files/i });
    expect(screen.getAllByText("data/site.json").length).toBeGreaterThan(0);
  });

  it("supports user developers marketplace -> request deployment -> workroom (without developer controls)", async () => {
    renderApp({ route: "/developers", user: CLIENT_USER });

    expect(screen.getByRole("heading", { name: /deployment engineers marketplace/i })).toBeTruthy();
    expect(screen.getByText("Zainab Ahmed")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("link", { name: /request deployment/i })[0]);
    await screen.findByRole("heading", { name: /request live deployment/i });

    fireEvent.click(
      screen.getByRole("button", { name: /submit deployment request & open workroom/i }),
    );
    await screen.findByRole("heading", { name: /deployment workroom/i });
    expect(screen.getByText(/dedicated workroom chat/i)).toBeTruthy();
    // User must not see developer quote submission controls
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

  it("scopes developer workspace strictly to developer tools and blocks user/admin screens", () => {
    renderApp({ route: "/developer-portal", user: DEVELOPER_USER });
    expect(screen.getByRole("heading", { name: /developer portal/i })).toBeTruthy();

    // Developer must not see user or admin navigation
    expect(screen.queryByRole("link", { name: /subscription & plans/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /all projects/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /ai voice studio/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /admin console/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /ledger & payouts/i })).toBeNull();
    cleanup();

    // Developer sees developer quote form inside workroom, not client payment button
    renderApp({ route: "/deployments/dep-req-901", user: DEVELOPER_USER });
    expect(screen.getByText(/submit fixed deployment quote/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /accept & pay escrow/i })).toBeNull();
    cleanup();

    // Developer blocked from user subscription & admin routes
    renderApp({ route: "/subscription", user: DEVELOPER_USER });
    expect(screen.getByRole("heading", { name: /403 — restricted area/i })).toBeTruthy();
    cleanup();

    renderApp({ route: "/admin", user: DEVELOPER_USER });
    expect(screen.getByRole("heading", { name: /403 — restricted area/i })).toBeTruthy();
  });

  it("scopes admin console and double-entry ledger to admin role", () => {
    renderApp({ route: "/ledger", user: ADMIN_USER });
    expect(screen.getByRole("heading", { name: /double-entry ledger & payouts/i })).toBeTruthy();
    expect(screen.getByText("BALANCED")).toBeTruthy();
    cleanup();

    renderApp({ route: "/admin", user: ADMIN_USER });
    expect(screen.getByRole("heading", { name: /admin operations console/i })).toBeTruthy();
    cleanup();

    renderApp({ route: "/account", user: ADMIN_USER });
    expect(screen.getByRole("heading", { name: /account & security sessions/i })).toBeTruthy();
    cleanup();

    // Admin does not access user-only subscription screen
    renderApp({ route: "/subscription", user: ADMIN_USER });
    expect(screen.getByRole("heading", { name: /403 — restricted area/i })).toBeTruthy();
  });
});
