import { KeyRound, Mail } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthAlert } from "../components/AuthAlert";
import { AuthButton } from "../components/AuthButton";
import { AuthInput } from "../components/AuthInput";
import { AuthLayout } from "../components/AuthLayout";
import { useAuthForm } from "../hooks/useAuthForm";
import {
  isAuthServiceUnavailable,
  isUnverifiedError,
  signIn,
  toAuthErrorMessage,
} from "../services/authService";
import { useAuth } from "../store/auth";
import { authenticateLocalUser } from "../utils/localAuthFallback";
import { getDefaultHomeForRole, getUserRole } from "../utils/roles";
import { validateEmail, validatePassword } from "../utils/validation";

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const setUser = useAuth((state) => state.setUser);
  const setPendingEmail = useAuth((state) => state.setPendingEmail);

  const {
    values,
    errors,
    alert,
    setValue,
    handleBlur,
    handleSubmit,
    formRef,
    isSubmitting,
    serverError,
  } = useAuthForm({
    initialValues: { email: location.state?.email || "", password: "", remember: true },
    validators: {
      email: (value) => validateEmail(String(value)),
      password: (value) => validatePassword(String(value)),
    },
    onSubmit: async (fields) => {
      const email = String(fields.email).trim().toLowerCase();
      const password = String(fields.password);
      let signedInUser;
      try {
        signedInUser = await signIn({
          email,
          password,
          remember: Boolean(fields.remember),
        });
        setUser(signedInUser);
      } catch (error) {
        // A 403 means the account exists but hasn't confirmed its email yet.
        if (isUnverifiedError(error)) {
          setPendingEmail(email);
          navigate("/verify-email", { replace: true });
          return;
        }
        // Until the auth API ships, authenticate against locally registered or seeded profiles.
        if (!isAuthServiceUnavailable(error)) throw error;
        try {
          signedInUser = authenticateLocalUser(email, password);
          setUser(signedInUser);
        } catch (localError) {
          if (isUnverifiedError(localError)) {
            setPendingEmail(email);
            navigate("/verify-email", { replace: true });
            return;
          }
          throw localError;
        }
      }
      const roleHome = getDefaultHomeForRole(getUserRole(signedInUser));
      navigate(location.state?.from || roleHome, { replace: true });
    },
  });

  return (
    <AuthLayout>
      <div className="animate-fade-rise rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-card backdrop-blur sm:p-8">
        <header className="mb-6">
          <h2 className="text-2xl font-semibold text-white sm:text-[26px]">Welcome back</h2>
          <p className="mt-1.5 text-sm text-slate-400">
            Sign in with your account credentials to open your role workspace.
          </p>
        </header>

        <form className="space-y-4" noValidate onSubmit={handleSubmit} ref={formRef}>
          {location.state?.infoMessage ? (
            <AuthAlert
              message={location.state.infoMessage}
              variant={location.state.variant || "error"}
            />
          ) : null}
          {alert ? <AuthAlert message={alert.message} variant={alert.variant} /> : null}
          {serverError ? (
            <AuthAlert message={toAuthErrorMessage(serverError)} variant="error" />
          ) : null}

          <AuthInput
            autoComplete="email"
            error={errors.email}
            icon={Mail}
            label="Email address"
            name="email"
            onBlur={() => handleBlur("email")}
            onChange={(event) => setValue("email", event.target.value)}
            placeholder="you@company.com"
            value={String(values.email)}
          />

          <AuthInput
            autoComplete="current-password"
            error={errors.password}
            icon={KeyRound}
            label="Password"
            name="password"
            onBlur={() => handleBlur("password")}
            onChange={(event) => setValue("password", event.target.value)}
            placeholder="Your password"
            type="password"
            value={String(values.password)}
          />

          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <button
              className="btn-link min-h-[44px] cursor-pointer text-sm"
              onClick={() => navigate("/forgot-password")}
              type="button"
            >
              Forgot password?
            </button>
          </div>

          <AuthButton loading={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Sign In"}
          </AuthButton>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          New here?{" "}
          <Link className="btn-link" to="/signup">
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
