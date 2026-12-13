-- G2 Garage – migration 0001: initial schema (Phase 1)
-- Conventions:
--   * IDs are TEXT UUIDs (v4) generated in the app. They survive JSON export/import and build copies.
--   * Timestamps are ISO-8601 UTC TEXT, e.g. '2026-12-13T17:40:00Z'.
--   * Money is INTEGER cents plus a currency code (default EUR). Never floats for money.
--   * Lengths in mm, mass in g, voltage in V, current in A, power in W, capacity in Ah/Wh.
--   * Any spec value may be NULL (unknown). verify_state marks whether it was checked.
--   * Foreign keys must be switched on for every connection: PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- App settings (units, currency, language, data folder, theme)
-- ---------------------------------------------------------------------------
CREATE TABLE app_setting (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- ---------------------------------------------------------------------------
-- Vehicles (multi-vehicle ready)
--   vehicle_model = a product, e.g. KuKirin G2 Master 2025
--   vehicle       = one physical scooter the user owns
-- ---------------------------------------------------------------------------
CREATE TABLE vehicle_model (
    id           TEXT PRIMARY KEY,
    manufacturer TEXT NOT NULL,
    name         TEXT NOT NULL,
    model_year   INTEGER,                 -- NULL = unknown
    variant      TEXT,                    -- e.g. 'hydraulic suspension'
    notes        TEXT,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE vehicle (
    id               TEXT PRIMARY KEY,
    vehicle_model_id TEXT NOT NULL REFERENCES vehicle_model(id) ON DELETE RESTRICT,
    nickname         TEXT NOT NULL,
    serial_number    TEXT,
    purchase_date    TEXT,
    odometer_km      REAL CHECK (odometer_km IS NULL OR odometer_km >= 0),
    notes            TEXT,
    created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX idx_vehicle_model ON vehicle(vehicle_model_id);

-- Named spaces on a vehicle model, used by the fit check (e.g. deck battery compartment).
CREATE TABLE vehicle_space (
    id               TEXT PRIMARY KEY,
    vehicle_model_id TEXT NOT NULL REFERENCES vehicle_model(id) ON DELETE CASCADE,
    key              TEXT NOT NULL,       -- stable machine key, e.g. 'deck_compartment'
    name             TEXT NOT NULL,
    length_mm        REAL CHECK (length_mm IS NULL OR length_mm > 0),
    width_mm         REAL CHECK (width_mm  IS NULL OR width_mm  > 0),
    height_mm        REAL CHECK (height_mm IS NULL OR height_mm > 0),
    verify_state     TEXT NOT NULL DEFAULT 'to_verify'
                     CHECK (verify_state IN ('to_verify', 'verified')),
    source           TEXT,                -- where the measurement came from
    notes            TEXT,
    UNIQUE (vehicle_model_id, key)
);

-- ---------------------------------------------------------------------------
-- Parts library
-- ---------------------------------------------------------------------------
CREATE TABLE category (
    id         TEXT PRIMARY KEY,
    parent_id  TEXT REFERENCES category(id) ON DELETE RESTRICT,
    key        TEXT NOT NULL UNIQUE,      -- e.g. 'motor', 'controller', 'battery'
    name_en    TEXT NOT NULL,
    name_de    TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

-- Which specs exist, their unit and type. Keeps part_spec consistent and lets the UI
-- show labels, units and tooltips in both languages.
CREATE TABLE spec_definition (
    key        TEXT PRIMARY KEY,          -- e.g. 'nominal_voltage_v'
    label_en   TEXT NOT NULL,
    label_de   TEXT NOT NULL,
    unit       TEXT,                      -- 'V', 'A', 'W', 'mm', 'g', 'Ah', 'Wh', 'in', NULL for text
    value_type TEXT NOT NULL CHECK (value_type IN ('number', 'text', 'bool')),
    help_en    TEXT,
    help_de    TEXT
);

CREATE TABLE part (
    id               TEXT PRIMARY KEY,
    category_id      TEXT NOT NULL REFERENCES category(id) ON DELETE RESTRICT,
    vehicle_model_id TEXT REFERENCES vehicle_model(id) ON DELETE SET NULL, -- set for stock parts
    name             TEXT NOT NULL,
    manufacturer     TEXT,
    part_number      TEXT,
    description      TEXT,
    is_stock         INTEGER NOT NULL DEFAULT 0 CHECK (is_stock IN (0, 1)),
    is_favorite      INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
    notes            TEXT,
    created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX idx_part_category ON part(category_id);
CREATE INDEX idx_part_model    ON part(vehicle_model_id);

-- One row per spec per part. Bounding box (length_mm, width_mm, height_mm) and weight_g
-- are specs too, so they carry the same verify flag as everything else.
CREATE TABLE part_spec (
    part_id      TEXT NOT NULL REFERENCES part(id) ON DELETE CASCADE,
    spec_key     TEXT NOT NULL REFERENCES spec_definition(key) ON DELETE RESTRICT,
    num_value    REAL,                    -- for value_type number / bool (0/1)
    text_value   TEXT,                    -- for value_type text
    verify_state TEXT NOT NULL DEFAULT 'to_verify'
                 CHECK (verify_state IN ('to_verify', 'verified')),
    source       TEXT,                    -- e.g. 'seller page', 'measured', 'user brief'
    PRIMARY KEY (part_id, spec_key),
    CHECK (num_value IS NULL OR text_value IS NULL)
);
CREATE INDEX idx_part_spec_key ON part_spec(spec_key);

-- Whole-vehicle specs (top speed, range, weight, max load, IP rating), same shape as part_spec.
CREATE TABLE vehicle_model_spec (
    vehicle_model_id TEXT NOT NULL REFERENCES vehicle_model(id) ON DELETE CASCADE,
    spec_key         TEXT NOT NULL REFERENCES spec_definition(key) ON DELETE RESTRICT,
    num_value        REAL,
    text_value       TEXT,
    verify_state     TEXT NOT NULL DEFAULT 'to_verify'
                     CHECK (verify_state IN ('to_verify', 'verified')),
    source           TEXT,
    PRIMARY KEY (vehicle_model_id, spec_key),
    CHECK (num_value IS NULL OR text_value IS NULL)
);

CREATE TABLE part_tag (
    part_id TEXT NOT NULL REFERENCES part(id) ON DELETE CASCADE,
    tag     TEXT NOT NULL,
    PRIMARY KEY (part_id, tag)
);

-- Shops and price history
CREATE TABLE shop (
    id                     TEXT PRIMARY KEY,
    name                   TEXT NOT NULL UNIQUE,
    url                    TEXT,
    default_shipping_cents INTEGER CHECK (default_shipping_cents IS NULL OR default_shipping_cents >= 0),
    currency               TEXT NOT NULL DEFAULT 'EUR',
    notes                  TEXT
);

CREATE TABLE part_offer (
    id          TEXT PRIMARY KEY,
    part_id     TEXT NOT NULL REFERENCES part(id) ON DELETE CASCADE,
    shop_id     TEXT REFERENCES shop(id) ON DELETE SET NULL,
    url         TEXT,
    price_cents INTEGER CHECK (price_cents IS NULL OR price_cents >= 0),
    currency    TEXT NOT NULL DEFAULT 'EUR',
    observed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    notes       TEXT
);
CREATE INDEX idx_part_offer_part ON part_offer(part_id, observed_at);

-- Files (photos, datasheets) live in the data folder; only the relative path is stored.
CREATE TABLE attachment (
    id         TEXT PRIMARY KEY,
    kind       TEXT NOT NULL CHECK (kind IN ('photo', 'datasheet', 'model3d', 'other')),
    rel_path   TEXT NOT NULL UNIQUE,      -- relative to the data folder
    sha256     TEXT,
    mime_type  TEXT,
    caption    TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE part_attachment (
    part_id       TEXT NOT NULL REFERENCES part(id) ON DELETE CASCADE,
    attachment_id TEXT NOT NULL REFERENCES attachment(id) ON DELETE CASCADE,
    PRIMARY KEY (part_id, attachment_id)
);

-- ---------------------------------------------------------------------------
-- Builds and the component tree
--   Each build has its own tree. A node is a system, subsystem or part slot.
--   slot_key is stable across builds (e.g. 'drivetrain.rear_motor'), so the diff
--   against stock and the compare view match nodes by slot_key.
-- ---------------------------------------------------------------------------
CREATE TABLE build (
    id                 TEXT PRIMARY KEY,
    vehicle_id         TEXT NOT NULL REFERENCES vehicle(id) ON DELETE CASCADE,
    name               TEXT NOT NULL,
    description        TEXT,
    based_on_build_id  TEXT REFERENCES build(id) ON DELETE SET NULL,
    is_stock           INTEGER NOT NULL DEFAULT 0 CHECK (is_stock IN (0, 1)),
    legal_status       TEXT NOT NULL DEFAULT 'private_ground_only'
                       CHECK (legal_status IN ('road_legal', 'private_ground_only', 'unknown')),
    legal_note         TEXT,
    savings_goal_cents INTEGER CHECK (savings_goal_cents IS NULL OR savings_goal_cents >= 0),
    archived           INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
    created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    UNIQUE (vehicle_id, name)
);
-- At most one stock build per vehicle.
CREATE UNIQUE INDEX idx_build_one_stock ON build(vehicle_id) WHERE is_stock = 1;

CREATE TABLE build_node (
    id         TEXT PRIMARY KEY,
    build_id   TEXT NOT NULL REFERENCES build(id) ON DELETE CASCADE,
    parent_id  TEXT REFERENCES build_node(id) ON DELETE CASCADE,
    slot_key   TEXT NOT NULL,
    kind       TEXT NOT NULL CHECK (kind IN ('system', 'subsystem', 'part')),
    name       TEXT NOT NULL,
    part_id    TEXT REFERENCES part(id) ON DELETE RESTRICT, -- NULL for system/subsystem or empty slot
    status     TEXT CHECK (status IS NULL OR status IN ('stock', 'planned', 'ordered', 'installed', 'removed')),
    quantity   INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
    sort_order INTEGER NOT NULL DEFAULT 0,
    mesh_key   TEXT,                      -- links to a 3D mesh group later (Phase 5)
    notes      TEXT,
    UNIQUE (build_id, slot_key),
    CHECK (kind = 'part' OR part_id IS NULL)
);
CREATE INDEX idx_build_node_parent ON build_node(build_id, parent_id, sort_order);
CREATE INDEX idx_build_node_part   ON build_node(part_id);

-- Version history: a full JSON snapshot of the build tree per saved revision.
CREATE TABLE build_revision (
    id            TEXT PRIMARY KEY,
    build_id      TEXT NOT NULL REFERENCES build(id) ON DELETE CASCADE,
    rev_no        INTEGER NOT NULL CHECK (rev_no >= 1),
    message       TEXT,
    snapshot_json TEXT NOT NULL CHECK (json_valid(snapshot_json)),
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    UNIQUE (build_id, rev_no)
);
