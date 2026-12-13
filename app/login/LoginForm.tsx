"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AlertIcon, ArrowRightIcon, EyeIcon, EyeOffIcon, LockIcon } from "@/app/components/icons";
import { Button, cx } from "@/app/components/ui";
import { postJson } from "@/lib/apiClient";
import { errorMessage } from "@/lib/errors";
import { safeNextPath } from "@/lib/session";

export function LoginForm() {
  const next = safeNextPath(useSearchParams().get("next"));
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await postJson<{ ok: true }>("/api/login", { password });
      // Full navigation, so the proxy sees the new session cookie.
      window.location.assign(next);
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="password" className="text-[13px] font-medium text-ink-2">
          Password
        </label>
        <div className="relative">
          <LockIcon size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError(null);
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
            placeholder="Enter your password"
            className={cx(
              "field h-11 pr-11 pl-9",
              error && "border-red-400/50 focus:border-red-400/60 focus:shadow-[0_0_0_3px_rgb(248_113_113/0.15)]"
            )}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-white/[0.05] hover:text-ink"
          >
            {showPassword ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
          </button>
        </div>
      </div>

      {error && (
        <p id="login-error" role="alert" className="flex items-center gap-2 text-[13px] text-red-300 animate-fade-in">
          <AlertIcon size={14} className="shrink-0" />
          {error}
        </p>
      )}

      <Button type="submit" variant="primary" size="lg" loading={submitting} disabled={!password} className="w-full">
        {submitting ? "Signing in" : "Continue"}
        {!submitting && <ArrowRightIcon size={15} />}
      </Button>
    </form>
  );
}
