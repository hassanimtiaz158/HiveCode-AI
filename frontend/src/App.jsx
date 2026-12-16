import { useEffect, useRef } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { RequireRole } from "./components/RequireRole";
import { About } from "./pages/About";
import { AccountSettings } from "./pages/AccountSettings";
import { AdminConsole } from "./pages/AdminConsole";
import { Dashboard } from "./pages/Dashboard";
import { DeploymentWorkroom } from "./pages/DeploymentWorkroom";
import { DeploymentsList } from "./pages/DeploymentsList";
import { DeveloperPortal } from "./pages/DeveloperPortal";
import { DevelopersDirectory } from "./pages/DevelopersDirectory";
import { ForgotPassword } from "./pages/ForgotPassword";
import { Landing } from "./pages/Landing";
import { LedgerAndPayouts } from "./pages/LedgerAndPayouts";
import { Login } from "./pages/Login";
import { Pricing } from "./pages/Pricing";
import { Privacy } from "./pages/Privacy";
import { ProjectInsights } from "./pages/ProjectInsights";
import { ProjectVersions } from "./pages/ProjectVersions";
import { ProjectsList } from "./pages/ProjectsList";
import { RequestDeployment } from "./pages/RequestDeployment";
import { Signup } from "./pages/Signup";
import { SubscriptionCheckout } from "./pages/SubscriptionCheckout";
import { SubscriptionPlans } from "./pages/SubscriptionPlans";
import { VerifyEmail } from "./pages/VerifyEmail";
import { VersionFiles } from "./pages/VersionFiles";
import { useAuth } from "./store/auth";

export default function App() {
  const status = useAuth((state) => state.status);
  const restore = useAuth((state) => state.restore);
  const restoreStarted = useRef(false);

  useEffect(() => {
    // StrictMode runs effects twice in development; the session probe must run once.
    if (status !== "idle" || restoreStarted.current) return;
    restoreStarted.current = true;
    restore();
  }, [restore, status]);

  return (
    <Routes>
      <Route element={<Landing />} path="/" />
      <Route element={<Landing />} path="/landing" />
      <Route element={<About />} path="/about" />
      <Route element={<Privacy />} path="/privacy" />
      <Route element={<Pricing />} path="/pricing" />

      {/* User (Shop Owner) Routes */}
      <Route
        element={<RequireRole allowedRoles={["user"]}><SubscriptionPlans /></RequireRole>}
        path="/subscription"
      />
      <Route
        element={<RequireRole allowedRoles={["user"]}><SubscriptionCheckout /></RequireRole>}
        path="/subscription/checkout"
      />
      <Route
        element={<RequireRole allowedRoles={["user"]}><ProjectsList /></RequireRole>}
        path="/projects"
      />
      <Route
        element={<RequireRole allowedRoles={["user"]}><Dashboard /></RequireRole>}
        path="/dashboard"
      />
      <Route
        element={<RequireRole allowedRoles={["user"]}><RequestDeployment /></RequireRole>}
        path="/deploy/request"
      />

      {/* Shared Project Inspection & Marketplace Routes (Scoped Inside Pages & Backend RBAC) */}
      <Route
        element={<RequireRole allowedRoles={["user", "developer", "admin"]}><ProjectVersions /></RequireRole>}
        path="/projects/:projectId/versions"
      />
      <Route
        element={<RequireRole allowedRoles={["user", "developer", "admin"]}><VersionFiles /></RequireRole>}
        path="/projects/:projectId/versions/:versionN/files"
      />
      <Route
        element={<RequireRole allowedRoles={["user", "developer", "admin"]}><ProjectInsights /></RequireRole>}
        path="/projects/:projectId/insights"
      />
      <Route
        element={<RequireRole allowedRoles={["user", "admin"]}><DevelopersDirectory /></RequireRole>}
        path="/developers"
      />
      <Route
        element={<RequireRole allowedRoles={["user", "developer", "admin"]}><DeploymentsList /></RequireRole>}
        path="/deployments"
      />
      <Route
        element={<RequireRole allowedRoles={["user", "developer", "admin"]}><DeploymentWorkroom /></RequireRole>}
        path="/deployments/:requestId"
      />

      {/* Developer-Only Routes */}
      <Route
        element={<RequireRole allowedRoles={["developer"]}><DeveloperPortal /></RequireRole>}
        path="/developer-portal"
      />

      {/* Admin-Only Routes */}
      <Route
        element={<RequireRole allowedRoles={["admin"]}><LedgerAndPayouts /></RequireRole>}
        path="/ledger"
      />
      <Route
        element={<RequireRole allowedRoles={["admin"]}><AdminConsole /></RequireRole>}
        path="/admin"
      />

      {/* Account & Sessions (All Authenticated Roles) */}
      <Route
        element={<RequireRole allowedRoles={["user", "developer", "admin"]}><AccountSettings /></RequireRole>}
        path="/account"
      />

      <Route element={<Login />} path="/login" />
      <Route element={<Signup />} path="/signup" />
      <Route element={<VerifyEmail />} path="/verify-email" />
      <Route element={<ForgotPassword />} path="/forgot-password" />
      <Route element={<Navigate replace to="/" />} path="*" />
    </Routes>
  );
}
