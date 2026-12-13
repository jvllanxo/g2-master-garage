/**
 * Minimal database interface used by all repository functions.
 * The app uses the Tauri SQL plugin (src/db/tauriDb.ts); tests use Node's
 * built-in SQLite (src/test/nodeSqliteDb.ts). Both run the same SQL.
 *
 * Placeholders are $1, $2, ... (SQLite numbered parameters).
 */
export type SqlValue = string | number | null;

export interface Db {
  select<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  execute(sql: string, params?: readonly SqlValue[]): Promise<void>;
}

export type VerifyState = "to_verify" | "verified";
export type NodeKind = "system" | "subsystem" | "part";
export type PartStatus = "stock" | "planned" | "ordered" | "installed" | "removed";
export type SpecValueType = "number" | "text" | "bool";

export interface BuildRow {
  id: string;
  vehicle_id: string;
  name: string;
  is_stock: number;
  legal_status: "road_legal" | "private_ground_only" | "unknown";
  legal_note: string | null;
}

export interface VehicleRow {
  id: string;
  nickname: string;
  vehicle_model_id: string;
  manufacturer: string;
  model_name: string;
  model_year: number | null;
}

export interface BuildNodeRow {
  id: string;
  parent_id: string | null;
  slot_key: string;
  kind: NodeKind;
  name: string;
  part_id: string | null;
  status: PartStatus | null;
  quantity: number;
  sort_order: number;
  part_name: string | null;
  category_key: string | null;
  spec_count: number;
  to_verify_count: number;
}

export interface PartRow {
  id: string;
  name: string;
  manufacturer: string | null;
  part_number: string | null;
  description: string | null;
  is_stock: number;
  notes: string | null;
  category_key: string;
  category_name_en: string;
  category_name_de: string;
}

export interface SpecRow {
  spec_key: string;
  label_en: string;
  label_de: string;
  unit: string | null;
  value_type: SpecValueType;
  help_en: string | null;
  help_de: string | null;
  num_value: number | null;
  text_value: string | null;
  verify_state: VerifyState;
  source: string | null;
}

export interface SpecDefinitionRow {
  key: string;
  label_en: string;
  label_de: string;
  unit: string | null;
  value_type: SpecValueType;
}
