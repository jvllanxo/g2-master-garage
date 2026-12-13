import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Db, SqlValue } from "../db/types";

const MIGRATIONS_DIR = join(import.meta.dirname, "..", "..", "src-tauri", "migrations");

/** Migration files in the order the app runs them (0001_..., 0002_...). */
export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((f) => /^\d{4}_.*\.sql$/.test(f))
    .sort();
}

/**
 * In-memory database with all migrations applied, each in its own transaction
 * like the Tauri SQL plugin does. Used by tests only.
 */
export function createTestDb(): { db: Db; raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = ON");
  for (const file of migrationFiles()) {
    const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
    raw.exec("BEGIN");
    try {
      raw.exec(sql);
      raw.exec("COMMIT");
    } catch (error) {
      raw.exec("ROLLBACK");
      throw new Error(`Migration ${file} failed: ${String(error)}`, { cause: error });
    }
  }
  const db: Db = {
    select<T>(sql: string, params: readonly SqlValue[] = []): Promise<T[]> {
      return Promise.resolve(raw.prepare(sql).all(namedParams(sql, params)) as T[]);
    },
    execute(sql: string, params: readonly SqlValue[] = []): Promise<void> {
      raw.prepare(sql).run(namedParams(sql, params));
      return Promise.resolve();
    },
  };
  return { db, raw };
}

/** node:sqlite binds $1, $2 ... as named parameters, so map the array to { $1: ..., $2: ... }. */
function namedParams(sql: string, params: readonly SqlValue[]): Record<string, SqlValue> {
  const named: Record<string, SqlValue> = {};
  for (const match of sql.matchAll(/\$(\d+)/g)) {
    const key = `$${match[1] ?? ""}`;
    const value = params[Number(match[1]) - 1];
    if (value === undefined) throw new Error(`Missing value for ${key}`);
    named[key] = value;
  }
  return named;
}
