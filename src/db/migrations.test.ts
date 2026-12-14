import { describe, expect, it } from "vitest";
import { buildTree, type TreeNode } from "../domain/tree";
import { createTestDb, migrationFiles } from "../test/nodeSqliteDb";
import {
  getSetting,
  listBuilds,
  listVehicles,
  loadBuildNodes,
  loadPartSpecs,
  loadVehicleModelSpecs,
  savePartSpec,
  setPartSpecVerifyState,
  setSetting,
} from "./repo";

describe("migrations", () => {
  it("are numbered without gaps", () => {
    const numbers = migrationFiles().map((f) => Number(f.slice(0, 4)));
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
  });

  it("apply cleanly with foreign keys on and no violations", () => {
    const { raw } = createTestDb();
    expect(raw.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(raw.prepare("PRAGMA integrity_check").get()).toEqual({ integrity_check: "ok" });
  });
});

describe("stock G2 Master seed", () => {
  it("has 2024, 2025 and 2026 models with identical to-verify vehicle specs", async () => {
    const { raw } = createTestDb();
    const models = raw
      .prepare("SELECT id, model_year FROM vehicle_model ORDER BY model_year")
      .all() as { id: string; model_year: number }[];
    expect(models.map((m) => m.model_year)).toEqual([2024, 2025, 2026]);

    const { db } = createTestDb();
    const specsPerModel = await Promise.all(models.map((m) => loadVehicleModelSpecs(db, m.id)));
    const keys = specsPerModel.map((specs) => specs.map((s) => s.spec_key).join(","));
    expect(new Set(keys).size).toBe(1);
    expect(specsPerModel[0]?.length).toBeGreaterThan(0);
  });

  it("marks every seeded value 'to_verify' and names a source", () => {
    const { raw } = createTestDb();
    for (const table of ["part_spec", "vehicle_model_spec"]) {
      const bad = raw
        .prepare(
          `SELECT * FROM ${table} WHERE verify_state <> 'to_verify' OR source IS NULL OR trim(source) = ''`,
        )
        .all();
      expect(bad, table).toEqual([]);
    }
  });

  it("stores values in the column that matches the spec type", () => {
    const { raw } = createTestDb();
    const mismatched = raw
      .prepare(
        `SELECT s.part_id, s.spec_key FROM part_spec s JOIN spec_definition d ON d.key = s.spec_key
         WHERE (d.value_type = 'text' AND s.num_value IS NOT NULL)
            OR (d.value_type IN ('number', 'bool') AND s.text_value IS NOT NULL)
            OR (d.value_type = 'bool' AND s.num_value NOT IN (0, 1))`,
      )
      .all();
    expect(mismatched).toEqual([]);
  });

  it("keeps battery numbers consistent: Wh = V × Ah and full voltage = 14 × 4.2 V", async () => {
    const { db } = createTestDb();
    const specs = await loadPartSpecs(db, "p-battery-pack");
    const get = (k: string) => specs.find((s) => s.spec_key === k)?.num_value;
    expect(get("energy_wh")).toBeCloseTo(
      (get("nominal_voltage_v") ?? 0) * (get("capacity_ah") ?? 0),
      6,
    );
    expect(get("full_voltage_v")).toBeCloseTo((get("series_cells") ?? 0) * 4.2, 6);
  });

  it("builds a valid stock tree with 8 systems and every stock part used once", async () => {
    const { db, raw } = createTestDb();
    const [vehicle] = await listVehicles(db);
    expect(vehicle?.model_year).toBe(2026);
    const builds = await listBuilds(db, vehicle?.id ?? "");
    expect(builds.map((b) => b.name)).toEqual(["Stock"]);

    const rows = await loadBuildNodes(db, builds[0]?.id ?? "");
    const tree = buildTree(rows);
    expect(tree.map((n) => n.row.slot_key)).toEqual([
      "drivetrain",
      "energy",
      "electrics",
      "controls",
      "wheels",
      "brakes",
      "suspension",
      "chassis",
    ]);

    const usedParts = rows.flatMap((r) => (r.part_id ? [r.part_id] : []));
    expect(new Set(usedParts).size).toBe(usedParts.length);
    const stockParts = raw.prepare("SELECT id FROM part WHERE is_stock = 1").all() as {
      id: string;
    }[];
    expect(new Set(usedParts)).toEqual(new Set(stockParts.map((p) => p.id)));
  });

  it("uses slot keys that extend their parent's slot key", async () => {
    const { db } = createTestDb();
    const tree = buildTree(await loadBuildNodes(db, "build-stock"));
    const check = (node: TreeNode) => {
      for (const child of node.children) {
        expect(child.row.slot_key.startsWith(`${node.row.slot_key}.`), child.row.slot_key).toBe(
          true,
        );
        check(child);
      }
    };
    tree.forEach(check);
  });

  it("starts in German", async () => {
    const { db } = createTestDb();
    expect(await getSetting(db, "language")).toBe("de");
  });
});

describe("repository writes", () => {
  it("upserts a spec, then marks it verified", async () => {
    const { db } = createTestDb();
    await savePartSpec(
      db,
      "p-front-rotor",
      "rotor_diameter_mm",
      { num_value: 140, text_value: null },
      "to_verify",
      "measured",
    );
    let rotor = (await loadPartSpecs(db, "p-front-rotor")).find(
      (s) => s.spec_key === "rotor_diameter_mm",
    );
    expect(rotor).toMatchObject({ num_value: 140, verify_state: "to_verify", source: "measured" });

    await savePartSpec(
      db,
      "p-front-rotor",
      "rotor_diameter_mm",
      { num_value: 160, text_value: null },
      "to_verify",
      "measured",
    );
    await setPartSpecVerifyState(db, "p-front-rotor", "rotor_diameter_mm", "verified");
    rotor = (await loadPartSpecs(db, "p-front-rotor")).find(
      (s) => s.spec_key === "rotor_diameter_mm",
    );
    expect(rotor).toMatchObject({ num_value: 160, verify_state: "verified" });
  });

  it("rejects specs that are not defined", async () => {
    const { db } = createTestDb();
    await expect(
      savePartSpec(
        db,
        "p-front-rotor",
        "made_up_spec",
        { num_value: 1, text_value: null },
        "to_verify",
        null,
      ),
    ).rejects.toThrow(/FOREIGN KEY/);
  });

  it("updates settings", async () => {
    const { db } = createTestDb();
    await setSetting(db, "language", "en");
    expect(await getSetting(db, "language")).toBe("en");
  });
});

describe("stock controller label (0003)", () => {
  it("adds the label values to the stock controller, all to verify", async () => {
    const { db } = createTestDb();
    const specs = await loadPartSpecs(db, "p-front-controller");
    const byKey = new Map(specs.map((s) => [s.spec_key, s]));
    expect(byKey.get("nominal_voltage_v")?.num_value).toBe(52);
    expect(byKey.get("rated_current_a")?.num_value).toBe(25);
    expect(byKey.get("motor_channels")?.num_value).toBe(2);
    expect(byKey.get("cutoff_voltage_v")?.num_value).toBe(41);
    expect(specs.every((s) => s.verify_state === "to_verify")).toBe(true);
  });
});
