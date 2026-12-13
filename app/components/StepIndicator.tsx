export interface Step {
  /** id of the section to scroll to */
  target: string;
  label: string;
  done: boolean;
  /** false when the section isn't on the page yet */
  available: boolean;
}

/** Shows how far along the post is. Each finished or available step jumps to its section. */
export function StepIndicator({ steps }: { steps: Step[] }) {
  const current = steps.findIndex((s) => !s.done);

  return (
    <nav aria-label="Progress">
      <ol className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {steps.map((step, i) => {
          const isCurrent = i === current;
          const tone = step.done
            ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
            : isCurrent
              ? "border-cyan-400 bg-[#182238] text-white"
              : "border-gray-800 bg-[#0F1422] text-gray-500";
          return (
            <li key={step.target}>
              <button
                type="button"
                disabled={!step.available}
                aria-current={isCurrent ? "step" : undefined}
                onClick={() =>
                  document.getElementById(step.target)?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className={`w-full flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-all enabled:cursor-pointer enabled:hover:border-cyan-300 disabled:cursor-default ${tone}`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    step.done ? "bg-emerald-500 text-black" : isCurrent ? "bg-cyan-400 text-black" : "bg-gray-800"
                  }`}
                >
                  {step.done ? "✓" : i + 1}
                </span>
                {step.label}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
