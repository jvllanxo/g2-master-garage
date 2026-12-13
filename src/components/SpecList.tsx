import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { SpecDefinitionRow, SpecRow } from "../db/types";
import { formatSpecValue, parseSpecInput, specToInput } from "../domain/specs";
import { currentLocale } from "../i18n";
import { VerifyBadge } from "./VerifyBadge";

export interface SpecEditActions {
  save: (
    spec: Pick<SpecRow, "spec_key" | "value_type">,
    input: string,
    source: string,
  ) => Promise<string | null>;
  toggleVerify: (spec: SpecRow) => Promise<void>;
  remove: (spec: SpecRow) => Promise<void>;
  add: (definition: SpecDefinitionRow) => Promise<void>;
}

interface Props {
  specs: readonly SpecRow[];
  /** Without actions the list is read-only. */
  actions?: SpecEditActions;
  definitions?: readonly SpecDefinitionRow[];
}

export function SpecList({ specs, actions, definitions = [] }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const [editing, setEditing] = useState<string | null>(null);
  const unused = definitions.filter((d) => !specs.some((s) => s.spec_key === d.key));

  return (
    <div>
      {specs.length === 0 ? (
        <p className="text-sm text-zinc-500">{t("details.noSpecs")}</p>
      ) : (
        <ul className="divide-y divide-zinc-800">
          {specs.map((spec) =>
            editing === spec.spec_key && actions ? (
              <SpecEditor
                key={spec.spec_key}
                spec={spec}
                onDone={() => {
                  setEditing(null);
                }}
                save={actions.save}
              />
            ) : (
              <li key={spec.spec_key} className="py-2 text-sm">
                <div className="flex items-center gap-2">
                  <span
                    className="text-zinc-400"
                    title={(locale === "de" ? spec.help_de : spec.help_en) ?? undefined}
                  >
                    {locale === "de" ? spec.label_de : spec.label_en}
                  </span>
                  <span className="ml-auto font-mono">
                    {formatSpecValue(spec.value_type, spec, spec.unit, locale) ?? (
                      <span className="italic text-zinc-500">{t("details.unknown")}</span>
                    )}
                  </span>
                  <VerifyBadge
                    state={spec.verify_state}
                    {...(actions ? { onToggle: () => void actions.toggleVerify(spec) } : {})}
                  />
                </div>
                {spec.source && (
                  <p className="mt-0.5 text-xs text-zinc-500">
                    {t("details.source")}: {spec.source}
                  </p>
                )}
                {actions && (
                  <div className="mt-1 flex gap-3 text-xs">
                    <button
                      type="button"
                      className="text-sky-400 hover:underline"
                      onClick={() => {
                        setEditing(spec.spec_key);
                      }}
                    >
                      {t("details.edit")}
                    </button>
                    <button
                      type="button"
                      className="text-zinc-500 hover:text-red-400 hover:underline"
                      onClick={() => void actions.remove(spec)}
                    >
                      {t("details.delete")}
                    </button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}

      {actions && unused.length > 0 && (
        <select
          className="mt-3 w-full rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-sm"
          value=""
          aria-label={t("details.addSpec")}
          onChange={(e) => {
            const def = unused.find((d) => d.key === e.target.value);
            if (def) {
              void actions.add(def).then(() => {
                setEditing(def.key);
              });
            }
          }}
        >
          <option value="">+ {t("details.addSpec")}</option>
          {unused.map((d) => (
            <option key={d.key} value={d.key}>
              {(locale === "de" ? d.label_de : d.label_en) + (d.unit ? ` (${d.unit})` : "")}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

interface EditorProps {
  spec: SpecRow;
  onDone: () => void;
  save: SpecEditActions["save"];
}

function SpecEditor({ spec, onDone, save }: EditorProps) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const [input, setInput] = useState(specToInput(spec.value_type, spec, locale));
  const [source, setSource] = useState(spec.source ?? "");
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const parsed = parseSpecInput(spec.value_type, input);
    if (!parsed.ok) {
      setError(t(`details.error.${parsed.error}`));
      return;
    }
    const failure = await save(spec, input, source);
    if (failure) setError(failure);
    else onDone();
  };

  return (
    <li className="space-y-2 py-2 text-sm">
      <div className="text-zinc-400">
        {locale === "de" ? spec.label_de : spec.label_en}
        {spec.unit ? ` (${spec.unit})` : ""}
      </div>
      <input
        autoFocus
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") void submit();
          if (e.key === "Escape") onDone();
        }}
        className="w-full rounded border border-zinc-700 bg-zinc-800 px-2 py-1 font-mono"
      />
      <input
        value={source}
        onChange={(e) => {
          setSource(e.target.value);
        }}
        placeholder={t("details.sourcePlaceholder")}
        className="w-full rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs"
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void submit()}
          className="rounded bg-sky-700 px-2 py-1 text-xs hover:bg-sky-600"
        >
          {t("details.save")}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="rounded px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800"
        >
          {t("details.cancel")}
        </button>
      </div>
    </li>
  );
}
