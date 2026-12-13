import type { ReactNode } from "react";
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

const selectClass =
  "w-full bg-[#181F33] border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400";

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">
        {label}
      </label>
      {children}
    </div>
  );
}

/** Who the posts are for, what they cover and how they look. Saved in this browser. */
export function GenerationSettings({ settings, onChange }: Props) {
  const set = (patch: Partial<GenerationOptions>) => onChange({ ...settings, ...patch });

  return (
    <section className="bg-[#0F1422] p-5 rounded-xl border border-gray-800">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h2 className="text-sm font-semibold text-cyan-400 uppercase tracking-wide">Post settings</h2>
        <p className="text-[11px] text-gray-500">Used for every idea and post. Saved in this browser.</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Field id="set-audience" label="Audience">
          <select
            id="set-audience"
            className={selectClass}
            value={settings.audience}
            onChange={(e) => set({ audience: e.target.value as AudienceId })}
          >
            {Object.entries(AUDIENCES).map(([id, a]) => (
              <option key={id} value={id}>
                {a.label}
              </option>
            ))}
          </select>
        </Field>

        <Field id="set-pillar" label="Topic focus">
          <select
            id="set-pillar"
            className={selectClass}
            value={settings.pillar ?? ""}
            onChange={(e) => set({ pillar: (e.target.value || undefined) as PillarId | undefined })}
          >
            <option value="">Mix of everything</option>
            {Object.entries(PILLARS).map(([id, p]) => (
              <option key={id} value={id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>

        <Field id="set-format" label="Format">
          <select
            id="set-format"
            className={selectClass}
            value={settings.formatId ?? ""}
            onChange={(e) => set({ formatId: e.target.value || undefined })}
          >
            <option value="">Best for the topic</option>
            {POST_FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </Field>

        <Field id="set-tone" label="Tone">
          <select
            id="set-tone"
            className={selectClass}
            value={settings.tone}
            onChange={(e) => set({ tone: e.target.value as ToneId })}
          >
            {Object.entries(TONES).map(([id, t]) => (
              <option key={id} value={id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>

        <Field id="set-image" label="Image">
          <select
            id="set-image"
            className={selectClass}
            value={settings.imageStyle}
            onChange={(e) => set({ imageStyle: e.target.value as ImageStyleId })}
          >
            <option value="card">Cheatsheet card</option>
            <option value="person">My photo + headline</option>
          </select>
        </Field>
      </div>
    </section>
  );
}
