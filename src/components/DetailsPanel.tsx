import { useTranslation } from "react-i18next";
import type { BuildNodeRow, SpecRow, VehicleRow } from "../db/types";
import {
  deletePartSpec,
  listSpecDefinitions,
  loadPart,
  loadPartSpecs,
  loadVehicleModelSpecs,
  savePartSpec,
  setPartSpecVerifyState,
} from "../db/repo";
import { parseSpecInput } from "../domain/specs";
import { currentLocale, nodeLabel } from "../i18n";
import { useAppStore, useDb } from "../store/appStore";
import { useQuery } from "../store/useQuery";
import { SpecList, type SpecEditActions } from "./SpecList";

interface Props {
  node: BuildNodeRow | null;
  vehicle: VehicleRow | null;
}

export function DetailsPanel({ node, vehicle }: Props) {
  const { t } = useTranslation();
  return (
    <aside className="flex w-96 shrink-0 flex-col overflow-y-auto border-l border-zinc-800 bg-zinc-900/60 p-4">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
        {t("details.title")}
      </h2>
      {node === null ? (
        vehicle && <VehicleDetails vehicle={vehicle} />
      ) : node.part_id === null ? (
        <>
          <h3 className="mb-2 text-lg font-semibold">{nodeLabel(node, currentLocale())}</h3>
          <p className="text-sm text-zinc-400">{t("details.noPart")}</p>
        </>
      ) : (
        <PartDetails node={node} partId={node.part_id} />
      )}
    </aside>
  );
}

function VehicleDetails({ vehicle }: { vehicle: VehicleRow }) {
  const { t } = useTranslation();
  const db = useDb();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const specs = useQuery(
    () => loadVehicleModelSpecs(db, vehicle.vehicle_model_id),
    [db, vehicle.vehicle_model_id, dataVersion],
  );
  return (
    <>
      <h3 className="text-lg font-semibold">{vehicle.nickname}</h3>
      <p className="mb-4 text-sm text-zinc-400">
        {vehicle.manufacturer} {vehicle.model_name} {vehicle.model_year ?? "?"}
      </p>
      <h4 className="mb-1 text-sm font-semibold">{t("details.vehicle")}</h4>
      {specs.status === "ok" && <SpecList specs={specs.data} />}
      {specs.status === "error" && <p className="text-sm text-red-400">{specs.error}</p>}
    </>
  );
}

function PartDetails({ node, partId }: { node: BuildNodeRow; partId: string }) {
  const { t } = useTranslation();
  const db = useDb();
  const locale = currentLocale();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const dataChanged = useAppStore((s) => s.dataChanged);

  const data = useQuery(async () => {
    const [part, specs, definitions] = await Promise.all([
      loadPart(db, partId),
      loadPartSpecs(db, partId),
      listSpecDefinitions(db),
    ]);
    return { part, specs, definitions };
  }, [db, partId, dataVersion]);

  if (data.status === "loading") return null;
  if (data.status === "error") return <p className="text-sm text-red-400">{data.error}</p>;
  const { part, specs, definitions } = data.data;
  if (!part) return null;

  const actions: SpecEditActions = {
    async save(spec, input, source) {
      const parsed = parseSpecInput(spec.value_type, input);
      if (!parsed.ok) return t(`details.error.${parsed.error}`);
      // Any edited value goes back to "to verify" until the user confirms it.
      await savePartSpec(
        db,
        partId,
        spec.spec_key,
        parsed.value,
        "to_verify",
        source.trim() || null,
      );
      dataChanged();
      return null;
    },
    async toggleVerify(spec: SpecRow) {
      await setPartSpecVerifyState(
        db,
        partId,
        spec.spec_key,
        spec.verify_state === "verified" ? "to_verify" : "verified",
      );
      dataChanged();
    },
    async remove(spec: SpecRow) {
      await deletePartSpec(db, partId, spec.spec_key);
      dataChanged();
    },
    async add(definition) {
      await savePartSpec(
        db,
        partId,
        definition.key,
        { num_value: null, text_value: null },
        "to_verify",
        null,
      );
      dataChanged();
    },
  };

  return (
    <>
      <h3 className="text-lg font-semibold">{nodeLabel(node, locale)}</h3>
      <p className="mb-4 text-sm text-zinc-400">{part.name}</p>
      <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-zinc-400">{t("details.category")}</dt>
        <dd>{locale === "de" ? part.category_name_de : part.category_name_en}</dd>
        <dt className="text-zinc-400">{t("details.manufacturer")}</dt>
        <dd>
          {part.manufacturer ?? (
            <span className="italic text-zinc-500">{t("details.unknown")}</span>
          )}
        </dd>
        <dt className="text-zinc-400">{t("details.partNumber")}</dt>
        <dd>
          {part.part_number ?? <span className="italic text-zinc-500">{t("details.unknown")}</span>}
        </dd>
        {node.status && (
          <>
            <dt className="text-zinc-400">{t("details.status")}</dt>
            <dd>{t(`status.${node.status}`)}</dd>
          </>
        )}
      </dl>
      <h4 className="mb-1 text-sm font-semibold">{t("details.specs")}</h4>
      <SpecList specs={specs} actions={actions} definitions={definitions} />
    </>
  );
}
