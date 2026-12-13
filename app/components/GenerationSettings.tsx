import type { ReactNode } from "react";
import { ChevronDownIcon, SlidersIcon } from "@/app/components/icons";
import {
  AUDIENCES,
  PILLARS,
  POST_FORMATS,
  TONES,
  type AudienceId,
  type GenerationOptions,
  type ImageStyleId,
  type PillarId,
  type ToneId,
} from "@/lib/contentRules";

interface Props {
  settings: GenerationOptions;
  onChange: (settings: GenerationOptions) => void;
}

function SelectField({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-ink-3">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="field h-9 cursor-pointer appearance-none truncate pr-8 pl-3"
        >
          {children}
        </select>
        <ChevronDownIcon
          size={14}
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-3"
        />
      </div>
    </div>
  );
}

/** Who the posts are for, what they cover and how they look. Saved in this browser. */
export function GenerationSettings({ settings, onChange }: Props) {
  const set = (patch: Partial<GenerationOptions>) => onChange({ ...settings, ...patch });

  return (
    <section
      aria-labelledby="settings-title"
      className="rounded-2xl border border-line bg-surface/60 p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="settings-title" className="flex items-center gap-2 text-[13px] font-medium text-ink">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/12 text-amber-300 ring-1 ring-amber-400/25 ring-inset">
            <SlidersIcon size={13} />
          </span>
          Post settings
        </h2>
        <p className="text-xs text-ink-3">Applies to every idea and post · saved in this browser</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <SelectField
          id="set-audience"
          label="Audience"
          value={settings.audience}
          onChange={(v) => set({ audience: v as AudienceId })}
        >
          {Object.entries(AUDIENCES).map(([id, a]) => (
            <option key={id} value={id}>
              {a.label}
            </option>
          ))}
        </SelectField>

        <SelectField
          id="set-pillar"
          label="Topic focus"
          value={settings.pillar ?? ""}
          onChange={(v) => set({ pillar: (v || undefined) as PillarId | undefined })}
        >
          <option value="">Mix of everything</option>
          {Object.entries(PILLARS).map(([id, p]) => (
            <option key={id} value={id}>
              {p.label}
            </option>
          ))}
        </SelectField>

        <SelectField
          id="set-format"
          label="Format"
          value={settings.formatId ?? ""}
          onChange={(v) => set({ formatId: v || undefined })}
        >
          <option value="">Best for the topic</option>
          {POST_FORMATS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </SelectField>

        <SelectField id="set-tone" label="Tone" value={settings.tone} onChange={(v) => set({ tone: v as ToneId })}>
          {Object.entries(TONES).map(([id, t]) => (
            <option key={id} value={id}>
              {t.label}
            </option>
          ))}
        </SelectField>

        <SelectField
          id="set-image"
          label="Image"
          value={settings.imageStyle}
          onChange={(v) => set({ imageStyle: v as ImageStyleId })}
        >
          <option value="card">Cheatsheet card</option>
          <option value="person">My photo + headline</option>
        </SelectField>
      </div>
    </section>
  );
}
