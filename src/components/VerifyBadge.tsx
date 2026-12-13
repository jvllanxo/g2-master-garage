import { useTranslation } from "react-i18next";
import type { VerifyState } from "../db/types";

interface Props {
  state: VerifyState;
  onToggle?: () => void;
}

export function VerifyBadge({ state, onToggle }: Props) {
  const { t } = useTranslation();
  const style =
    state === "verified"
      ? "border-emerald-700 bg-emerald-950 text-emerald-300"
      : "border-amber-700 bg-amber-950 text-amber-300";
  const label = t(state === "verified" ? "verify.verified" : "verify.to_verify");
  if (!onToggle) {
    return <span className={`rounded border px-1.5 py-0.5 text-xs ${style}`}>{label}</span>;
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      title={t("verify.toggleHint")}
      className={`rounded border px-1.5 py-0.5 text-xs hover:brightness-125 ${style}`}
    >
      {label}
    </button>
  );
}
