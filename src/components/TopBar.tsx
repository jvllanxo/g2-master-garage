import { useTranslation } from "react-i18next";
import type { BuildRow, VehicleRow } from "../db/types";
import { setSetting } from "../db/repo";
import { useAppStore, useDb } from "../store/appStore";

interface Props {
  vehicles: readonly VehicleRow[];
  builds: readonly BuildRow[];
  toVerifyTotal: number;
}

export function TopBar({ vehicles, builds, toVerifyTotal }: Props) {
  const { t, i18n } = useTranslation();
  const db = useDb();
  const { vehicleId, buildId, selectVehicle, selectBuild } = useAppStore();
  const build = builds.find((b) => b.id === buildId);

  const changeLanguage = (lng: "de" | "en") => {
    void i18n.changeLanguage(lng);
    void setSetting(db, "language", lng);
  };

  return (
    <header className="flex h-12 shrink-0 items-center gap-4 border-b border-zinc-800 bg-zinc-900 px-4">
      <span className="font-semibold tracking-wide">{t("app.title")}</span>

      <label className="flex items-center gap-2 text-sm text-zinc-400">
        {t("topbar.vehicle")}
        <select
          className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-zinc-100"
          value={vehicleId ?? ""}
          onChange={(e) => {
            selectVehicle(e.target.value);
          }}
        >
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.nickname} ({v.manufacturer} {v.model_name} {v.model_year ?? "?"})
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-2 text-sm text-zinc-400">
        {t("topbar.build")}
        <select
          className="rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-zinc-100"
          value={buildId ?? ""}
          onChange={(e) => {
            selectBuild(e.target.value);
          }}
        >
          {builds.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>

      {build && (
        <span
          className="rounded border border-zinc-700 px-2 py-0.5 text-xs text-zinc-300"
          title={build.legal_note ?? undefined}
        >
          {t(`topbar.legal.${build.legal_status}`)}
        </span>
      )}

      <div className="ml-auto flex items-center gap-3">
        {toVerifyTotal > 0 && (
          <span className="rounded border border-amber-700 bg-amber-950 px-2 py-0.5 text-xs text-amber-300">
            {t("topbar.toVerify", { count: toVerifyTotal })}
          </span>
        )}
        <div
          className="flex overflow-hidden rounded border border-zinc-700 text-xs"
          aria-label={t("topbar.language")}
        >
          {(["de", "en"] as const).map((lng) => (
            <button
              key={lng}
              type="button"
              onClick={() => {
                changeLanguage(lng);
              }}
              className={`px-2 py-1 uppercase ${i18n.language === lng ? "bg-zinc-700 text-white" : "text-zinc-400 hover:bg-zinc-800"}`}
            >
              {lng}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
