use tauri_plugin_sql::{Migration, MigrationKind};

/// Database file name. tauri-plugin-sql stores it in the app config folder,
/// on Windows: %APPDATA%\dev.g2garage.desktop\g2garage.db
pub const DB_URL: &str = "sqlite:g2garage.db";

/// All schema migrations, in order. Rules:
/// - never edit a migration that has already shipped; add a new one instead
/// - each migration runs once, inside a transaction, and is recorded in _sqlx_migrations
fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "init",
            sql: include_str!("../migrations/0001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "seed_stock_g2_master",
            sql: include_str!("../migrations/0002_seed_stock_g2_master.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DB_URL, migrations())
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
