import { CheckIcon } from "@/app/components/icons";
import { HUES, STEP_HUES, cx } from "@/app/components/ui";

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
  const progress = current === -1 ? 100 : (current / steps.length) * 100;

  return (
    <nav aria-label="Progress" className="space-y-3">
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.05]" aria-hidden="true">
        <div
          className="bg-brand h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
      <ol className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        {steps.map((step, i) => {
          const isCurrent = i === current;
          const hue = HUES[STEP_HUES[i % STEP_HUES.length]];
          return (
            <li key={step.target}>
              <button
                type="button"
                disabled={!step.available}
                aria-current={isCurrent ? "step" : undefined}
                onClick={() =>
                  document.getElementById(step.target)?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className={cx(
                  "group flex w-full items-center gap-2.5 rounded-lg py-1 text-left text-[13px] transition-colors disabled:cursor-default",
                  step.done ? "text-ink-2 enabled:hover:text-ink" : isCurrent ? "text-ink" : "text-ink-3"
                )}
              >
                <span
                  className={cx(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold transition-all",
                    step.done
                      ? hue.solid
                      : isCurrent
                        ? cx(hue.chip, "ring-1 ring-inset")
                        : "border border-line-strong text-ink-3"
                  )}
                >
                  {step.done ? <CheckIcon size={11} strokeWidth={3} /> : i + 1}
                </span>
                <span className="truncate">{step.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
