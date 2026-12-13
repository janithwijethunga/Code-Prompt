import type { ButtonHTMLAttributes, ComponentType, ReactNode } from "react";
import { Spinner, type IconProps } from "@/app/components/icons";

// Shared building blocks, so every section looks and behaves the same.

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

// ------------------------------------------------------------------ Hues

/** Colors for steps, tags and icon chips. Full class names, so Tailwind finds them. */
export type Hue = "violet" | "sky" | "pink" | "emerald" | "amber" | "cyan" | "orange";

export const HUES: Record<Hue, { chip: string; text: string; dot: string; solid: string }> = {
  violet: {
    chip: "bg-violet-500/12 text-violet-300 ring-violet-400/25",
    text: "text-violet-300",
    dot: "bg-violet-400",
    solid: "bg-violet-500 text-white shadow-[0_0_16px_-2px_rgb(139_92_246/0.7)]",
  },
  sky: {
    chip: "bg-sky-500/12 text-sky-300 ring-sky-400/25",
    text: "text-sky-300",
    dot: "bg-sky-400",
    solid: "bg-sky-500 text-white shadow-[0_0_16px_-2px_rgb(14_165_233/0.7)]",
  },
  pink: {
    chip: "bg-pink-500/12 text-pink-300 ring-pink-400/25",
    text: "text-pink-300",
    dot: "bg-pink-400",
    solid: "bg-pink-500 text-white shadow-[0_0_16px_-2px_rgb(236_72_153/0.7)]",
  },
  emerald: {
    chip: "bg-emerald-500/12 text-emerald-300 ring-emerald-400/25",
    text: "text-emerald-300",
    dot: "bg-emerald-400",
    solid: "bg-emerald-500 text-white shadow-[0_0_16px_-2px_rgb(16_185_129/0.7)]",
  },
  amber: {
    chip: "bg-amber-500/12 text-amber-300 ring-amber-400/25",
    text: "text-amber-300",
    dot: "bg-amber-400",
    solid: "bg-amber-500 text-white shadow-[0_0_16px_-2px_rgb(245_158_11/0.7)]",
  },
  cyan: {
    chip: "bg-cyan-500/12 text-cyan-300 ring-cyan-400/25",
    text: "text-cyan-300",
    dot: "bg-cyan-400",
    solid: "bg-cyan-500 text-white shadow-[0_0_16px_-2px_rgb(6_182_212/0.7)]",
  },
  orange: {
    chip: "bg-orange-500/12 text-orange-300 ring-orange-400/25",
    text: "text-orange-300",
    dot: "bg-orange-400",
    solid: "bg-orange-500 text-white shadow-[0_0_16px_-2px_rgb(249_115_22/0.7)]",
  },
};

/** Each step of the flow keeps its own color everywhere it appears. */
export const STEP_HUES: Hue[] = ["violet", "sky", "pink", "emerald"];

const TAG_HUES: Hue[] = ["violet", "sky", "pink", "emerald", "amber", "cyan", "orange"];

/** A stable color for a label, so the same tag always gets the same color. */
export function hueFor(text: string): Hue {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return TAG_HUES[h % TAG_HUES.length];
}

// ------------------------------------------------------------------ Button

type Variant = "primary" | "secondary" | "ghost" | "accent";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-brand text-white hover:brightness-115 shadow-[0_1px_0_0_rgb(255_255_255/0.25)_inset,0_6px_20px_-6px_rgb(192_38_211/0.6)]",
  accent:
    "bg-brand text-white hover:brightness-115 shadow-[0_1px_0_0_rgb(255_255_255/0.25)_inset,0_8px_28px_-6px_rgb(219_39_119/0.65)]",
  secondary: "bg-white/[0.04] text-ink border border-line-strong hover:bg-white/[0.07] hover:border-white/20",
  ghost: "text-ink-2 hover:text-ink hover:bg-white/[0.05]",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-2.5 text-xs gap-1.5 rounded-lg",
  md: "h-9 px-3.5 text-sm gap-2 rounded-lg",
  lg: "h-11 px-5 text-sm gap-2 rounded-xl",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ComponentType<IconProps>;
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const iconSize = size === "sm" ? 14 : 16;
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        "inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap select-none",
        "transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.98]",
        "disabled:pointer-events-none disabled:opacity-45",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {loading ? <Spinner size={iconSize} /> : Icon ? <Icon size={iconSize} /> : null}
      {children}
    </button>
  );
}

// ------------------------------------------------------------------ Card

const CARD_GLOW: Record<Hue, string> = {
  violet: "from-transparent via-violet-400/60 to-transparent",
  sky: "from-transparent via-sky-400/60 to-transparent",
  pink: "from-transparent via-pink-400/60 to-transparent",
  emerald: "from-transparent via-emerald-400/60 to-transparent",
  amber: "from-transparent via-amber-400/60 to-transparent",
  cyan: "from-transparent via-cyan-400/60 to-transparent",
  orange: "from-transparent via-orange-400/60 to-transparent",
};

export function Card({
  as: Tag = "section",
  className,
  children,
  id,
  hue,
}: {
  as?: "section" | "div";
  className?: string;
  children: ReactNode;
  id?: string;
  /** Adds a thin colored light along the top edge. */
  hue?: Hue;
}) {
  return (
    <Tag
      id={id}
      className={cx(
        "relative scroll-mt-24 rounded-2xl border border-line bg-surface",
        "shadow-[0_1px_0_0_rgb(255_255_255/0.03)_inset,0_8px_24px_-12px_rgb(0_0_0/0.6)]",
        className
      )}
    >
      {hue && (
        <span
          aria-hidden="true"
          className={cx("pointer-events-none absolute inset-x-8 -top-px h-px bg-gradient-to-r", CARD_GLOW[hue])}
        />
      )}
      {children}
    </Tag>
  );
}

/** Card title row: optional step number, title, description and actions on the right. */
export function CardHeader({
  step,
  title,
  titleId,
  htmlFor,
  description,
  actions,
  className,
}: {
  step?: number;
  title: string;
  /** id for the heading, to label the section with aria-labelledby */
  titleId?: string;
  /** Renders the title as a <label> for this control. */
  htmlFor?: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const titleClass = "text-[15px] font-semibold tracking-tight text-ink";
  return (
    <div className={cx("flex flex-wrap items-start justify-between gap-x-4 gap-y-3", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {step !== undefined && (
          <span
            className={cx(
              "mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-semibold ring-1 ring-inset",
              HUES[STEP_HUES[(step - 1) % STEP_HUES.length]].chip
            )}
          >
            {step}
          </span>
        )}
        <div className="min-w-0">
          {htmlFor ? (
            <label id={titleId} htmlFor={htmlFor} className={cx("block", titleClass)}>
              {title}
            </label>
          ) : (
            <h2 id={titleId} className={titleClass}>
              {title}
            </h2>
          )}
          {description && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ Badge

type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | Hue;

const BADGE_TONES: Record<Tone, string> = {
  neutral: "bg-white/[0.04] text-ink-2 ring-line-strong",
  accent: HUES.violet.chip,
  success: HUES.emerald.chip,
  warning: HUES.amber.chip,
  danger: "bg-red-500/12 text-red-300 ring-red-400/25",
  violet: HUES.violet.chip,
  sky: HUES.sky.chip,
  pink: HUES.pink.chip,
  emerald: HUES.emerald.chip,
  amber: HUES.amber.chip,
  cyan: HUES.cyan.chip,
  orange: HUES.orange.chip,
};

export function Badge({
  tone = "neutral",
  mono = false,
  className,
  title,
  children,
}: {
  tone?: Tone;
  mono?: boolean;
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className={cx(
        "inline-flex max-w-full items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        mono && "font-mono",
        BADGE_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

// ------------------------------------------------------------------ Callout

const CALLOUT_TONES: Record<"accent" | "success" | "warning" | "info", string> = {
  accent: "border-accent/20 bg-accent/[0.06] text-indigo-100",
  info: "border-sky-400/20 bg-sky-400/[0.06] text-sky-100",
  success: "border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-100",
  warning: "border-amber-400/20 bg-amber-400/[0.06] text-amber-100",
};

export function Callout({
  tone,
  icon: Icon,
  children,
  className,
}: {
  tone: keyof typeof CALLOUT_TONES;
  icon?: ComponentType<IconProps>;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] leading-relaxed", CALLOUT_TONES[tone], className)}>
      {Icon && <Icon size={15} className="mt-[3px] shrink-0 opacity-80" />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

// ------------------------------------------------------------------ Switch

export function Switch({
  checked,
  onChange,
  labelledBy,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  labelledBy: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-50",
        checked ? "border-transparent bg-brand" : "border-line-strong bg-white/[0.06]"
      )}
    >
      <span
        className={cx(
          "inline-block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-[18px]" : "translate-x-[3px]"
        )}
      />
    </button>
  );
}
