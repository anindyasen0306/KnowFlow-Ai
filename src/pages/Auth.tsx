import { ThemeToggle } from "../components/common/ThemeToggle";
import { Navigate } from "react-router-dom";

import { useEffect, useState } from "react";
import type { SyntheticEvent } from "react";
import {
  Workflow,
  Mail,
  LockKeyhole,
  UserRound,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
} from "lucide-react";

import { authClient } from "../lib/neon";

type Mode = "login" | "signup" | "verify";

type User = {
  name: string;
  email: string;
};

export function Auth() {
  const [mode, setMode] = useState<Mode>("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const { data } = await authClient.getSession();

        if (active && data?.user?.emailVerified) {
          setUser({
            name: data.user.name,
            email: data.user.email,
          });
        }
      } catch {
        if (active) {
          setError("Unable to check your session.");
        }
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, []);

  function changeMode(nextMode: Mode) {
    setMode(nextMode);
    setError("");
    setMessage("");
    setPassword("");
    setOtp("");
    setShowPassword(false);
  }

  async function loadVerifiedSession() {
    const { data, error: sessionError } = await authClient.getSession();

    if (sessionError) {
      throw new Error(sessionError.message || "Unable to retrieve session.");
    }

    if (!data?.user?.emailVerified) {
      return false;
    }

    setUser({
      name: data.user.name,
      email: data.user.email,
    });

    setPassword("");
    setOtp("");

    return true;
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");
    setMessage("");

    const cleanEmail = email.trim();

    try {
      if (mode === "signup") {
        if (!name.trim()) {
          throw new Error("Please enter your full name.");
        }

        if (password.length < 8) {
          throw new Error("Password must contain at least 8 characters.");
        }

        const result = await authClient.signUp.email({
          name: name.trim(),
          email: cleanEmail,
          password,
        });

        if (result.error) {
          throw new Error(result.error.message || "Registration failed.");
        }

        changeMode("verify");

        setMessage(
          "Account created. Check your email for the verification code.",
        );
      } else if (mode === "verify") {
        if (!/^\d{6}$/.test(otp.trim())) {
          throw new Error("Please enter a valid 6-digit verification code.");
        }

        const result = await authClient.emailOtp.verifyEmail({
          email: cleanEmail,
          otp: otp.trim(),
        });

        if (result.error) {
          throw new Error(result.error.message || "Verification failed.");
        }

        setOtp("");

        const authenticated = await loadVerifiedSession();

        if (!authenticated) {
          changeMode("login");

          setMessage("Email verified successfully. You can now sign in.");
        }
      } else {
        const result = await authClient.signIn.email({
          email: cleanEmail,
          password,
        });

        if (result.error) {
          const errorMessage = result.error.message || "Login failed.";

          if (
            result.error.code === "EMAIL_NOT_VERIFIED" ||
            /email.*not.*verified/i.test(errorMessage)
          ) {
            changeMode("verify");

            setMessage(
              "Please verify your email before signing in. Request a new code if needed.",
            );

            return;
          }

          throw new Error(errorMessage);
        }

        const authenticated = await loadVerifiedSession();

        if (!authenticated) {
          changeMode("verify");

          setMessage("Please complete email verification.");

          return;
        }
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function resendCode() {
    if (loading) return;

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "email-verification",
      });

      if (result.error) {
        throw new Error(result.error.message || "Unable to resend code.");
      }

      setMessage("A new verification code has been sent.");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to resend verification code.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (user) return <Navigate replace to="/dashboard" />;
  const title =
    mode === "signup"
      ? "Create your account"
      : mode === "verify"
        ? "Verify your email"
        : "Welcome back";

  const description =
    mode === "signup"
      ? "Create an account to access your knowledge workspace."
      : mode === "verify"
        ? "Enter the verification code sent to your email."
        : "Sign in to access your personal workspace.";

  const inputClass =
    "w-full rounded-lg border border-gray-200 bg-white " +
    "py-3 pl-11 pr-4 text-sm outline-none transition-colors " +
    "focus:border-[var(--accent)] focus:ring-2 " +
    "focus:ring-emerald-100 disabled:bg-gray-50";

  const buttonClass =
    "flex w-full items-center justify-center gap-2 " +
    "rounded-lg bg-[#008563] px-4 py-3 text-sm " +
    "font-semibold text-white transition-colors " +
    "hover:bg-[#006f53] disabled:cursor-not-allowed " +
    "disabled:opacity-60";

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--canvas)]">
        <div className="flex items-center gap-3 text-[var(--body-text)]">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
          Checking your session...
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--canvas)] px-5 pt-20 pb-10">
      <div className="absolute top-4 right-4 sm:right-6">
        <ThemeToggle />
      </div>
      <section className="w-full max-w-md">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#008563] text-white">
            <Workflow size={23} />
          </div>

          <span className="text-2xl font-bold text-[var(--heading)]">
            KnowFlow <span className="text-[var(--accent)]">AI</span>
          </span>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {message && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-800"
            >
              {message}
            </div>
          )}

          <div className="mb-7">
            <h1 className="text-2xl font-bold text-[var(--heading)]">
              {title}
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              {description}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="name"
                  className="mb-2 block text-sm font-medium text-[var(--body-text)]"
                >
                  Full name
                </label>

                <div className="relative">
                  <UserRound
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    autoComplete="name"
                    disabled={loading}
                    required
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-[var(--body-text)]"
              >
                Email address
              </label>

              <div className="relative">
                <Mail
                  size={17}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  disabled={loading}
                  required
                  className={inputClass}
                />
              </div>
            </div>

            {mode !== "verify" ? (
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-medium text-[var(--body-text)]"
                >
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    minLength={mode === "signup" ? 8 : undefined}
                    disabled={loading}
                    required
                    className={`${inputClass} pr-12`}
                  />

                  <button
                    type="button"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {mode === "signup" && (
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    Use at least 8 characters.
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label
                  htmlFor="otp"
                  className="mb-2 block text-sm font-medium text-[var(--body-text)]"
                >
                  Verification code
                </label>

                <input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  disabled={loading}
                  required
                  className="w-full rounded-lg border border-gray-200 px-4 py-4 text-center text-xl tracking-[0.4em] outline-none focus:border-[var(--accent)]"
                />
              </div>
            )}

            <button type="submit" disabled={loading} className={buttonClass}>
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  {mode === "signup"
                    ? "Create account"
                    : mode === "verify"
                      ? "Verify email"
                      : "Sign in"}

                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 space-y-4 text-center text-sm">
            {mode === "login" ? (
              <>
                <p className="text-[var(--muted)]">
                  Don't have an account?{" "}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => changeMode("signup")}
                    className="font-semibold text-[var(--accent)]"
                  >
                    Sign up
                  </button>
                </p>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => changeMode("verify")}
                  className="text-[var(--accent)]"
                >
                  Verify your email
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={() => changeMode("login")}
                className="font-medium text-[var(--accent)]"
              >
                Back to sign in
              </button>
            )}

            {mode === "verify" && (
              <button
                type="button"
                disabled={loading || !email.trim()}
                onClick={() => void resendCode()}
                className="block w-full font-medium text-[var(--accent)] disabled:opacity-50"
              >
                Resend verification code
              </button>
            )}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[var(--muted)]">
          KnowFlow AI · Document Intelligence Platform
        </p>
      </section>
    </main>
  );
}
