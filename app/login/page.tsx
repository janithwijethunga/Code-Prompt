import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/app/login/LoginForm";
import { LogoMark } from "@/app/components/icons";

export const metadata: Metadata = {
  title: "Sign in · Code & Prompt Studio",
};

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen flex-1 items-center justify-center overflow-hidden px-5 py-16">
      {/* Backdrop: faint grid fading out from a soft glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)]" />
        <div className="absolute top-1/2 left-1/2 h-[380px] w-[380px] -translate-x-[85%] -translate-y-[75%] rounded-full bg-violet-600/25 blur-[110px]" />
        <div className="absolute top-1/2 left-1/2 h-[340px] w-[340px] -translate-x-[10%] -translate-y-[55%] rounded-full bg-pink-600/15 blur-[110px]" />
        <div className="absolute top-1/2 left-1/2 h-[320px] w-[320px] -translate-x-[45%] -translate-y-[5%] rounded-full bg-cyan-500/12 blur-[110px]" />
      </div>

      <div className="relative w-full max-w-[380px] animate-fade-in">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-white shadow-[0_10px_40px_-8px_rgb(192_38_211/0.7)]">
            <LogoMark size={22} strokeWidth={2} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Welcome <span className="text-brand">back</span>
          </h1>
          <p className="mt-1.5 text-sm text-ink-3">Sign in to Code &amp; Prompt Studio</p>
        </div>

        <div className="rounded-2xl border border-line bg-surface/80 p-6 shadow-[0_1px_0_0_rgb(255_255_255/0.04)_inset,0_24px_48px_-16px_rgb(0_0_0/0.7)] backdrop-blur-xl">
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>

        <p className="mt-6 text-center text-xs text-ink-3">Private workspace. Access is limited to the owner.</p>
      </div>
    </main>
  );
}
