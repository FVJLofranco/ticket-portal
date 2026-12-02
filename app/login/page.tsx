"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { api, apiError } from "@/lib/api";
import { ThemeToggle } from "@/components/theme-toggle";

type Step = "email" | "otp";

export default function LoginPage() {
  const search = useSearchParams();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [entryNo, setEntryNo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const requestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim()) return setError("Email address is required.");
    try {
      setSubmitting(true);
      setError(null);
      const res = await api.post("/otp-generation", { EmailAddress: email.trim() });
      if (!res.data?.success) return setError("Could not send the verification code.");
      setEntryNo(res.data.entryNo);
      setOtp("");
      setInfo("Verification code sent.");
      setStep("otp");
    } catch (err) {
      setError(apiError(err, "Could not send the verification code."));
    } finally {
      setSubmitting(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) return setError("Enter the 6-digit code sent to your email.");
    if (!entryNo) return setError("Your verification session expired. Please request a new code.");
    try {
      setSubmitting(true);
      setError(null);
      const res = await api.post("/otp-validation", {
        EmailAddress: email.trim(),
        EntryNo: entryNo,
        OTP: otp,
      });
      if (!res.data?.success) return setError("Invalid or expired code.");

      // Only follow same-site callback paths
      const callback = new URLSearchParams(window.location.search).get("callbackUrl");
      const target =
        callback && callback.startsWith("/") && !callback.startsWith("//") ? callback : "/dashboard";
      window.location.assign(target);
    } catch (err) {
      setError(apiError(err, "Invalid or expired code."));
    } finally {
      setSubmitting(false);
    }
  };

  const microsoftError = search.get("error")
    ? "This Microsoft account is not set up for Cloud Ticket, or the user is inactive. Ask your administrator to add your email."
    : null;

  const signInWithMicrosoft = () => {
    const callback = search.get("callbackUrl");
    signIn("azure-ad", {
      callbackUrl: callback && callback.startsWith("/") && !callback.startsWith("//") ? callback : "/dashboard",
    });
  };

  const inputClass =
    "w-full rounded-lg border border-line bg-bg px-4 py-2.5 text-sm shadow-card outline-none focus:border-gold focus:ring-2 focus:ring-gold/30 disabled:opacity-60";
  const primaryClass =
    "w-full rounded-lg bg-btn px-4 py-2.5 text-sm font-semibold text-btn-fg shadow-card hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="flex w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-card shadow-card">
        {/* Brand panel */}
        <div className="hero hidden w-[42%] flex-col justify-between p-8 pb-10 md:flex">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Cloudsteps" className="h-10 w-auto" />
            <span className="text-2xl font-light opacity-40">/</span>
            <span className="text-lg font-semibold tracking-tight">Cloud Ticket</span>
          </div>
          <div>
            <h2 className="text-3xl font-semibold leading-tight tracking-tight">Support, tracked from request to resolution.</h2>
            <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--hero-muted)" }}>
              Raise a ticket, follow its progress and chat with the person resolving it, all in one place.
            </p>
          </div>
        </div>

        {/* Form panel */}
        <section className="flex w-full flex-col justify-center p-8 md:p-10">
          <div className="mx-auto w-full max-w-sm md:mx-0">
            <div className="mb-6 flex items-center gap-2 md:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="Cloudsteps" className="h-9 w-auto" />
              <span className="text-muted">/</span>
              <span className="font-semibold">Cloud Ticket</span>
            </div>

        <h1 className="text-2xl font-bold tracking-tight">
          {step === "email" ? "Welcome back" : "Check your email"}
        </h1>
        <p className="mt-1 mb-6 text-sm text-muted">
          {step === "email" ? "Sign in to submit and follow your tickets." : `Enter the 6-digit code we sent to ${email}`}
        </p>

        {(error ?? (step === "email" ? microsoftError : null)) && (
          <p className="mb-4 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">{error ?? microsoftError}</p>
        )}
        {!error && info && step === "otp" && (
          <p className="mb-4 rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600 dark:text-emerald-300">{info}</p>
        )}

        {step === "email" ? (
          <form onSubmit={requestOtp} className="space-y-4">
            <button
              type="button"
              onClick={signInWithMicrosoft}
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-bg px-4 py-2.5 text-sm font-medium shadow-card hover:bg-hover disabled:opacity-60"
            >
              <svg className="shrink-0" width="18" height="18" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <rect x="1" y="1" width="9" height="9" fill="#F25022" />
                <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
                <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
                <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
              </svg>
              Continue with Microsoft
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-line" />
              <span className="text-xs font-medium text-muted">or</span>
              <div className="h-px flex-1 bg-line" />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-medium uppercase tracking-wider text-muted">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                className={inputClass}
              />
            </div>
            <button type="submit" disabled={submitting} className={primaryClass}>
              {submitting ? "Sending code…" : "Continue"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="otp" className="text-xs font-medium uppercase tracking-wider text-muted">
                Verification code
              </label>
              <input
                id="otp"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                autoComplete="one-time-code"
                placeholder="******"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                disabled={submitting}
                className={`${inputClass} text-center font-mono text-lg tracking-[0.4em]`}
              />
            </div>
            <button type="submit" disabled={submitting || otp.length !== 6} className={primaryClass}>
              {submitting ? "Verifying…" : "Verify & sign in"}
            </button>
            <div className="flex items-center justify-between pt-1 text-xs font-semibold">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setStep("email");
                  setOtp("");
                  setEntryNo(null);
                  setError(null);
                }}
                className="text-muted hover:text-fg disabled:opacity-40"
              >
                ← Use a different email
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => requestOtp()}
                className="text-accent hover:opacity-80 disabled:opacity-40"
              >
                Resend code
              </button>
            </div>
          </form>
        )}
          </div>
        </section>
      </div>
    </main>
  );
}
