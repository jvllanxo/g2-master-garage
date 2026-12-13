import type {
  BuildNodeRow,
  BuildRow,
  Db,
  PartRow,
  SpecDefinitionRow,
  SpecRow,
  VehicleRow,
  VerifyState,
} from "./types";
import type { SpecValue } from "../domain/specs";

/** All repository functions take a Db, so they run the same in the app and in tests. */

export async function getSetting(db: Db, key: string): Promise<string | null> {
  const rows = await db.select<{ value: string }>("SELECT value FROM app_setting WHERE key = $1", [
    key,
  ]);
  return rows[0]?.value ?? null;
}

export async function setSetting(db: Db, key: string, value: string): Promise<void> {
  await db.execute(
    `INSERT INTO app_setting (key, value) VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value,
       updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`,
    [key, value],
  );
}

export async function listVehicles(db: Db): Promise<VehicleRow[]> {
  return db.select<VehicleRow>(
    `SELECT v.id, v.nickname, v.vehicle_model_id, m.manufacturer, m.name AS model_name, m.model_year
     FROM vehicle v JOIN vehicle_model m ON m.id = v.vehicle_model_id
     ORDER BY v.created_at, v.id`,
  );
}

export async function listBuilds(db: Db, vehicleId: string): Promise<BuildRow[]> {
  return db.select<BuildRow>(
    `SELECT id, vehicle_id, name, is_stock, legal_status, legal_note
     FROM build WHERE vehicle_id = $1 AND archived = 0
     ORDER BY is_stock DESC, created_at, name`,
    [vehicleId],
  );
}

export async function loadBuildNodes(db: Db, buildId: string): Promise<BuildNodeRow[]> {
  return db.select<BuildNodeRow>(
    `SELECT n.id, n.parent_id, n.slot_key, n.kind, n.name, n.part_id, n.status, n.quantity,
            n.sort_order, p.name AS part_name, c.key AS category_key,
            (SELECT COUNT(*) FROM part_spec s WHERE s.part_id = n.part_id) AS spec_count,
            (SELECT COUNT(*) FROM part_spec s
              WHERE s.part_id = n.part_id AND s.verify_state = 'to_verify') AS to_verify_count
     FROM build_node n
     LEFT JOIN part p ON p.id = n.part_id
     LEFT JOIN category c ON c.id = p.category_id
     WHERE n.build_id = $1`,
    [buildId],
  );
}

export async function loadPart(db: Db, partId: string): Promise<PartRow | null> {
  const rows = await db.select<PartRow>(
    `SELECT p.id, p.name, p.manufacturer, p.part_number, p.description, p.is_stock, p.notes,
            c.key AS category_key, c.name_en AS category_name_en, c.name_de AS category_name_de
     FROM part p JOIN category c ON c.id = p.category_id
     WHERE p.id = $1`,
    [partId],
  );
  return rows[0] ?? null;
}

const SPEC_COLUMNS = `d.key AS spec_key, d.label_en, d.label_de, d.unit, d.value_type,
  d.help_en, d.help_de, s.num_value, s.text_value, s.verify_state, s.source`;

export async function loadPartSpecs(db: Db, partId: string): Promise<SpecRow[]> {
  return db.select<SpecRow>(
    `SELECT ${SPEC_COLUMNS}
     FROM part_spec s JOIN spec_definition d ON d.key = s.spec_key
     WHERE s.part_id = $1
     ORDER BY d.label_en`,
    [partId],
  );
}

export async function loadVehicleModelSpecs(db: Db, vehicleModelId: string): Promise<SpecRow[]> {
  return db.select<SpecRow>(
    `SELECT ${SPEC_COLUMNS}
     FROM vehicle_model_spec s JOIN spec_definition d ON d.key = s.spec_key
     WHERE s.vehicle_model_id = $1
     ORDER BY d.label_en`,
    [vehicleModelId],
  );
}

export async function listSpecDefinitions(db: Db): Promise<SpecDefinitionRow[]> {
  return db.select<SpecDefinitionRow>(
    "SELECT key, label_en, label_de, unit, value_type FROM spec_definition ORDER BY label_en",
  );
}

/**
 * Creates or updates one spec value of a part. Any edit by the user resets the
 * value to "to_verify" unless the caller explicitly marks it verified.
 */
export async function savePartSpec(
  db: Db,
  partId: string,
  specKey: string,
  value: SpecValue,
  verifyState: VerifyState,
  source: string | null,
): Promise<void> {
  await db.execute(
    `INSERT INTO part_spec (part_id, spec_key, num_value, text_value, verify_state, source)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (part_id, spec_key) DO UPDATE SET
       num_value = excluded.num_value, text_value = excluded.text_value,
       verify_state = excluded.verify_state, source = excluded.source`,
    [partId, specKey, value.num_value, value.text_value, verifyState, source],
  );
  await touchPart(db, partId);
}

export async function setPartSpecVerifyState(
  db: Db,
  partId: string,
  specKey: string,
  verifyState: VerifyState,
): Promise<void> {
  await db.execute("UPDATE part_spec SET verify_state = $1 WHERE part_id = $2 AND spec_key = $3", [
    verifyState,
    partId,
    specKey,
  ]);
  await touchPart(db, partId);
}

export async function deletePartSpec(db: Db, partId: string, specKey: string): Promise<void> {
  await db.execute("DELETE FROM part_spec WHERE part_id = $1 AND spec_key = $2", [partId, specKey]);
  await touchPart(db, partId);
}

async function touchPart(db: Db, partId: string): Promise<void> {
  await db.execute(
    "UPDATE part SET updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = $1",
    [partId],
  );
}
