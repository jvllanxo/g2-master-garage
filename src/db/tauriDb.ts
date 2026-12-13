import Database from "@tauri-apps/plugin-sql";
import type { Db, SqlValue } from "./types";

/** Must match DB_URL in src-tauri/src/lib.rs, where the migrations are registered. */
export const DB_URL = "sqlite:g2garage.db";

/**
 * Opens the app database. The Rust side runs pending migrations on load.
 * sqlx (used by the plugin) enables foreign keys on every pooled connection by
 * default; the PRAGMA here is a cheap extra safeguard.
 */
export async function openTauriDb(): Promise<Db> {
  const database = await Database.load(DB_URL);
  await database.execute("PRAGMA foreign_keys = ON");
  return {
    async select<T>(sql: string, params: readonly SqlValue[] = []): Promise<T[]> {
      return database.select<T[]>(sql, [...params]);
    },
    async execute(sql: string, params: readonly SqlValue[] = []): Promise<void> {
      await database.execute(sql, [...params]);
    },
  };
}
