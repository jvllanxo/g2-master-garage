-- G2 Garage – migration 0002: stock KuKirin G2 Master seed data
--
-- Rules for this file:
--   * Every value is verify_state = 'to_verify' and names its source.
--   * Nothing is guessed. A slot with unknown specs simply has no spec rows yet.
--   * Seed IDs are readable fixed strings; IDs created by the app later are UUIDs.
--
-- Sources:
--   [brief]   Julian's project brief (2026-12-13)
--   [product] https://www.kukirin.it.com/en/products/kukirin-g2-master (read 2026-12-13, no model year stated)
--   [compare] https://kukirin.it.com/en/blogs/news-kukirin-official-website/kukirin-g2-series-comparison-g2-g2-pro-g2-max-and-g2-master
--             (read 2026-12-13, no model year stated)

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
INSERT INTO app_setting (key, value) VALUES
    ('language', 'de'),
    ('theme', 'dark'),
    ('units', 'metric'),
    ('currency', 'EUR');

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
INSERT INTO category (id, parent_id, key, name_en, name_de, sort_order) VALUES
    ('cat-motor',            NULL, 'motor',            'Hub motor',          'Nabenmotor',            10),
    ('cat-hall-sensor',      NULL, 'hall_sensor',      'Hall sensors',       'Hall-Sensoren',         11),
    ('cat-phase-wire',       NULL, 'phase_wire',       'Phase wires',        'Phasenkabel',           12),
    ('cat-axle',             NULL, 'axle',             'Axle',               'Achse',                 13),
    ('cat-bearing',          NULL, 'bearing',          'Bearing',            'Lager',                 14),
    ('cat-switch',           NULL, 'switch',           'Switch',             'Schalter',              15),
    ('cat-battery-pack',     NULL, 'battery_pack',     'Battery pack',       'Akkupack',              20),
    ('cat-cell',             NULL, 'cell',             'Battery cell',       'Akkuzelle',             21),
    ('cat-bms',              NULL, 'bms',              'BMS',                'BMS',                   22),
    ('cat-charger',          NULL, 'charger',          'Charger',            'Ladegerät',             23),
    ('cat-charge-port',      NULL, 'charge_port',      'Charge port',        'Ladebuchse',            24),
    ('cat-controller',       NULL, 'controller',       'Motor controller',   'Motorcontroller',       30),
    ('cat-harness',          NULL, 'harness',          'Wiring harness',     'Kabelbaum',             31),
    ('cat-cable',            NULL, 'cable',            'Cable',              'Kabel',                 32),
    ('cat-light',            NULL, 'light',            'Light',              'Licht',                 33),
    ('cat-horn',             NULL, 'horn',             'Horn',               'Hupe',                  34),
    ('cat-display',          NULL, 'display',          'Display',            'Display',               40),
    ('cat-throttle',         NULL, 'throttle',         'Throttle',           'Gashebel',              41),
    ('cat-brake-lever',      NULL, 'brake_lever',      'Brake lever',        'Bremshebel',            42),
    ('cat-tire',             NULL, 'tire',             'Tire',               'Reifen',                50),
    ('cat-brake-rotor',      NULL, 'brake_rotor',      'Brake rotor',        'Bremsscheibe',          60),
    ('cat-brake-caliper',    NULL, 'brake_caliper',    'Brake caliper',      'Bremssattel',           61),
    ('cat-brake-pad',        NULL, 'brake_pad',        'Brake pads',         'Bremsbeläge',           62),
    ('cat-shock',            NULL, 'shock',            'Shock absorber',     'Stoßdämpfer',           70),
    ('cat-frame',            NULL, 'frame',            'Frame',              'Rahmen',                80),
    ('cat-stem',             NULL, 'stem',             'Stem',               'Lenkstange',            81),
    ('cat-folding',          NULL, 'folding_mechanism','Folding mechanism',  'Klappmechanismus',      82),
    ('cat-deck',             NULL, 'deck',             'Deck',               'Trittbrett',            83),
    ('cat-fender',           NULL, 'fender',           'Fender',             'Schutzblech',           84),
    ('cat-fastener',         NULL, 'fastener',         'Screws and bolts',   'Schrauben',             85);

-- ---------------------------------------------------------------------------
-- Spec definitions
-- ---------------------------------------------------------------------------
INSERT INTO spec_definition (key, label_en, label_de, unit, value_type, help_en, help_de) VALUES
    ('nominal_voltage_v',      'Nominal voltage',         'Nennspannung',             'V',    'number', 'Average voltage during discharge.', 'Mittlere Spannung beim Entladen.'),
    ('full_voltage_v',         'Full-charge voltage',     'Ladeschlussspannung',      'V',    'number', 'Pack voltage when fully charged (series cells × 4.2 V for Li-ion).', 'Akkuspannung bei voller Ladung (Zellen in Reihe × 4,2 V bei Li-Ion).'),
    ('series_cells',           'Cells in series (S)',     'Zellen in Reihe (S)',      NULL,   'number', 'Number of cell groups in series; sets the voltage.', 'Anzahl der Zellgruppen in Reihe; bestimmt die Spannung.'),
    ('parallel_cells',         'Cells in parallel (P)',   'Zellen parallel (P)',      NULL,   'number', 'Cells per group; sets capacity and max current.', 'Zellen pro Gruppe; bestimmt Kapazität und maximalen Strom.'),
    ('capacity_ah',            'Capacity',                'Kapazität',                'Ah',   'number', NULL, NULL),
    ('energy_wh',              'Energy',                  'Energie',                  'Wh',   'number', 'Voltage × capacity.', 'Spannung × Kapazität.'),
    ('cell_format',            'Cell format',             'Zellformat',               NULL,   'text',   NULL, NULL),
    ('chemistry',              'Chemistry',               'Zellchemie',               NULL,   'text',   NULL, NULL),
    ('max_continuous_current_a','Max continuous current', 'Max. Dauerstrom',          'A',    'number', NULL, NULL),
    ('peak_current_a',         'Peak current',            'Spitzenstrom',             'A',    'number', NULL, NULL),
    ('motor_type',             'Motor type',              'Motortyp',                 NULL,   'text',   NULL, NULL),
    ('rated_power_w',          'Rated power',             'Nennleistung',             'W',    'number', 'Power the part can deliver continuously.', 'Dauerhaft lieferbare Leistung.'),
    ('peak_power_w',           'Peak power',              'Spitzenleistung',          'W',    'number', 'Short-term maximum power.', 'Kurzzeitige Maximalleistung.'),
    ('kv_rpm_per_v',           'KV (rpm per volt)',       'KV (U/min pro Volt)',      'rpm/V','number', 'Unloaded speed per volt; used for top-speed estimates.', 'Leerlaufdrehzahl pro Volt; für die Höchstgeschwindigkeits-Schätzung.'),
    ('output_voltage_v',       'Output voltage',          'Ausgangsspannung',         'V',    'number', NULL, NULL),
    ('output_current_a',       'Output current',          'Ausgangsstrom',            'A',    'number', NULL, NULL),
    ('input_voltage',          'Input voltage',           'Eingangsspannung',         NULL,   'text',   NULL, NULL),
    ('connector_type',         'Connector type',          'Steckertyp',               NULL,   'text',   NULL, NULL),
    ('tire_size_in',           'Tire size',               'Reifengröße',              'in',   'number', NULL, NULL),
    ('tire_type',              'Tire type',               'Reifentyp',                NULL,   'text',   NULL, NULL),
    ('rotor_diameter_mm',      'Rotor diameter',          'Scheibendurchmesser',      'mm',   'number', NULL, NULL),
    ('mount_type',             'Mount type',              'Aufnahme',                 NULL,   'text',   NULL, NULL),
    ('brake_type',             'Brake type',              'Bremsentyp',               NULL,   'text',   NULL, NULL),
    ('suspension_type',        'Suspension type',         'Federungstyp',             NULL,   'text',   NULL, NULL),
    ('axle_width_mm',          'Axle width',              'Achsbreite',               'mm',   'number', NULL, NULL),
    ('wire_gauge_awg',         'Wire gauge',              'Kabelquerschnitt',         'AWG',  'number', NULL, NULL),
    ('length_mm',              'Length',                  'Länge',                    'mm',   'number', 'Bounding box, used for the fit check.', 'Hüllmaß, für die Passprüfung.'),
    ('width_mm',               'Width',                   'Breite',                   'mm',   'number', 'Bounding box, used for the fit check.', 'Hüllmaß, für die Passprüfung.'),
    ('height_mm',              'Height',                  'Höhe',                     'mm',   'number', 'Bounding box, used for the fit check.', 'Hüllmaß, für die Passprüfung.'),
    ('weight_g',               'Weight',                  'Gewicht',                  'g',    'number', NULL, NULL),
    ('top_speed_kmh',          'Top speed',               'Höchstgeschwindigkeit',    'km/h', 'number', NULL, NULL),
    ('range_km',               'Range',                   'Reichweite',               'km',   'number', NULL, NULL),
    ('vehicle_weight_kg',      'Vehicle weight',          'Fahrzeuggewicht',          'kg',   'number', NULL, NULL),
    ('max_load_kg',            'Max load',                'Max. Zuladung',            'kg',   'number', NULL, NULL),
    ('ip_rating',              'Water protection',        'Wasserschutz',             NULL,   'text',   NULL, NULL),
    ('speed_levels',           'Speed levels',            'Geschwindigkeitsstufen',   NULL,   'number', NULL, NULL),
    ('drive_modes',            'Drive modes',             'Antriebsmodi',             NULL,   'text',   NULL, NULL),
    ('electronic_brake',       'Electronic brake',        'Elektronische Bremse',     NULL,   'bool',   NULL, NULL);

-- ---------------------------------------------------------------------------
-- Vehicle models: 2026 (Julian's likely year), plus 2024 and 2025.
-- No source found states what differs between years, so all three get the
-- same to-verify specs.
-- ---------------------------------------------------------------------------
INSERT INTO vehicle_model (id, manufacturer, name, model_year, variant, notes) VALUES
    ('vm-g2master-2026', 'KuKirin', 'G2 Master', 2026, NULL, 'Likely model year of Julian''s scooter (to verify).'),
    ('vm-g2master-2025', 'KuKirin', 'G2 Master', 2025, NULL, 'Differences to other years unknown (to verify).'),
    ('vm-g2master-2024', 'KuKirin', 'G2 Master', 2024, NULL, 'Differences to other years unknown (to verify).');

INSERT INTO vehicle_model_spec (vehicle_model_id, spec_key, num_value, text_value, source) VALUES
    ('vm-g2master-2026', 'top_speed_kmh',     60,    NULL, '[brief] ~60 km/h; [product] 60 km/h dual drive level 3, 55 km/h single drive level 3'),
    ('vm-g2master-2026', 'speed_levels',      3,     NULL, '[brief]'),
    ('vm-g2master-2026', 'range_km',          70,    NULL, '[brief] up to ~70 km (claimed); [product] up to 70 km'),
    ('vm-g2master-2026', 'vehicle_weight_kg', 33.5,  NULL, '[product] and [compare] 33.5 kg; [brief] says sources differ, 33-41 kg'),
    ('vm-g2master-2026', 'max_load_kg',       120,   NULL, '[brief]; [product] 120 kg'),
    ('vm-g2master-2026', 'ip_rating',         NULL,  'IP54', '[brief]; not listed on [product]'),
    ('vm-g2master-2026', 'drive_modes',       NULL,  'Single / dual', '[brief]; [product]'),
    ('vm-g2master-2026', 'electronic_brake',  1,     NULL, '[brief]; [product]; [compare]');

INSERT INTO vehicle_model_spec (vehicle_model_id, spec_key, num_value, text_value, verify_state, source)
SELECT 'vm-g2master-2025', spec_key, num_value, text_value, 'to_verify', source || ' (copied from 2026 entry)'
FROM vehicle_model_spec WHERE vehicle_model_id = 'vm-g2master-2026';

INSERT INTO vehicle_model_spec (vehicle_model_id, spec_key, num_value, text_value, verify_state, source)
SELECT 'vm-g2master-2024', spec_key, num_value, text_value, 'to_verify', source || ' (copied from 2026 entry)'
FROM vehicle_model_spec WHERE vehicle_model_id = 'vm-g2master-2026';

-- Fit-check space: dimensions unknown until measured.
INSERT INTO vehicle_space (id, vehicle_model_id, key, name, source, notes) VALUES
    ('space-g2master-2026-deck', 'vm-g2master-2026', 'deck_compartment', 'Deck battery compartment', NULL, 'Inner L × W × H to be measured.');

-- ---------------------------------------------------------------------------
-- Julian's scooter
-- ---------------------------------------------------------------------------
INSERT INTO vehicle (id, vehicle_model_id, nickname) VALUES
    ('veh-g2master-main', 'vm-g2master-2026', 'Mein G2 Master');

-- ---------------------------------------------------------------------------
-- Stock parts (all is_stock = 1, linked to the 2026 model)
-- ---------------------------------------------------------------------------
INSERT INTO part (id, category_id, vehicle_model_id, name, manufacturer, is_stock) VALUES
    ('p-front-hub-motor',   'cat-motor',         'vm-g2master-2026', 'Stock front hub motor',          'KuKirin', 1),
    ('p-front-hall',        'cat-hall-sensor',   'vm-g2master-2026', 'Stock front motor hall sensors', NULL, 1),
    ('p-front-phase',       'cat-phase-wire',    'vm-g2master-2026', 'Stock front motor phase wires',  NULL, 1),
    ('p-front-axle',        'cat-axle',          'vm-g2master-2026', 'Stock front axle',               NULL, 1),
    ('p-front-bearings',    'cat-bearing',       'vm-g2master-2026', 'Stock front wheel bearings',     NULL, 1),
    ('p-rear-hub-motor',    'cat-motor',         'vm-g2master-2026', 'Stock rear hub motor',           'KuKirin', 1),
    ('p-rear-hall',         'cat-hall-sensor',   'vm-g2master-2026', 'Stock rear motor hall sensors',  NULL, 1),
    ('p-rear-phase',        'cat-phase-wire',    'vm-g2master-2026', 'Stock rear motor phase wires',   NULL, 1),
    ('p-rear-axle',         'cat-axle',          'vm-g2master-2026', 'Stock rear axle',                NULL, 1),
    ('p-rear-bearings',     'cat-bearing',       'vm-g2master-2026', 'Stock rear wheel bearings',      NULL, 1),
    ('p-drive-switch',      'cat-switch',        'vm-g2master-2026', 'Stock single/dual drive switch', NULL, 1),
    ('p-battery-pack',      'cat-battery-pack',  'vm-g2master-2026', 'Stock battery pack',             'KuKirin', 1),
    ('p-battery-cells',     'cat-cell',          'vm-g2master-2026', 'Stock battery cells',            NULL, 1),
    ('p-bms',               'cat-bms',           'vm-g2master-2026', 'Stock BMS',                      NULL, 1),
    ('p-charger',           'cat-charger',       'vm-g2master-2026', 'Stock charger',                  'KuKirin', 1),
    ('p-charge-port',       'cat-charge-port',   'vm-g2master-2026', 'Stock charge port',              NULL, 1),
    ('p-front-controller',  'cat-controller',    'vm-g2master-2026', 'Stock front controller',         NULL, 1),
    ('p-rear-controller',   'cat-controller',    'vm-g2master-2026', 'Stock rear controller',          NULL, 1),
    ('p-harness',           'cat-harness',       'vm-g2master-2026', 'Stock wiring harness',           NULL, 1),
    ('p-cables',            'cat-cable',         'vm-g2master-2026', 'Stock brake and control cables', NULL, 1),
    ('p-front-light',       'cat-light',         'vm-g2master-2026', 'Stock front light',              NULL, 1),
    ('p-rear-light',        'cat-light',         'vm-g2master-2026', 'Stock rear light',               NULL, 1),
    ('p-horn',              'cat-horn',          'vm-g2master-2026', 'Stock horn',                     NULL, 1),
    ('p-display',           'cat-display',       'vm-g2master-2026', 'Stock display',                  NULL, 1),
    ('p-throttle',          'cat-throttle',      'vm-g2master-2026', 'Stock throttle',                 NULL, 1),
    ('p-brake-lever-left',  'cat-brake-lever',   'vm-g2master-2026', 'Stock brake lever (left)',       NULL, 1),
    ('p-brake-lever-right', 'cat-brake-lever',   'vm-g2master-2026', 'Stock brake lever (right)',      NULL, 1),
    ('p-front-tire',        'cat-tire',          'vm-g2master-2026', 'Stock front tire',               NULL, 1),
    ('p-rear-tire',         'cat-tire',          'vm-g2master-2026', 'Stock rear tire',                NULL, 1),
    ('p-front-rotor',       'cat-brake-rotor',   'vm-g2master-2026', 'Stock front brake rotor',        NULL, 1),
    ('p-front-caliper',     'cat-brake-caliper', 'vm-g2master-2026', 'Stock front brake caliper',      NULL, 1),
    ('p-front-pads',        'cat-brake-pad',     'vm-g2master-2026', 'Stock front brake pads',         NULL, 1),
    ('p-rear-rotor',        'cat-brake-rotor',   'vm-g2master-2026', 'Stock rear brake rotor',         NULL, 1),
    ('p-rear-caliper',      'cat-brake-caliper', 'vm-g2master-2026', 'Stock rear brake caliper',       NULL, 1),
    ('p-rear-pads',         'cat-brake-pad',     'vm-g2master-2026', 'Stock rear brake pads',          NULL, 1),
    ('p-front-shock',       'cat-shock',         'vm-g2master-2026', 'Stock front shock absorber',     NULL, 1),
    ('p-rear-shock',        'cat-shock',         'vm-g2master-2026', 'Stock rear shock absorber',      NULL, 1),
    ('p-frame',             'cat-frame',         'vm-g2master-2026', 'Stock frame',                    'KuKirin', 1),
    ('p-stem',              'cat-stem',          'vm-g2master-2026', 'Stock stem',                     NULL, 1),
    ('p-folding',           'cat-folding',       'vm-g2master-2026', 'Stock folding lock',             NULL, 1),
    ('p-deck',              'cat-deck',          'vm-g2master-2026', 'Stock deck',                     NULL, 1),
    ('p-front-fender',      'cat-fender',        'vm-g2master-2026', 'Stock front fender',             NULL, 1),
    ('p-rear-fender',       'cat-fender',        'vm-g2master-2026', 'Stock rear fender',              NULL, 1),
    ('p-screws',            'cat-fastener',      'vm-g2master-2026', 'Stock screws and bolts',         NULL, 1);

INSERT INTO part_spec (part_id, spec_key, num_value, text_value, source) VALUES
    ('p-front-hub-motor', 'motor_type',        NULL,   'Brushless hub motor', '[brief]'),
    ('p-front-hub-motor', 'rated_power_w',     1000,   NULL, '[brief]; [product] 52V 1000W ×2'),
    ('p-front-hub-motor', 'peak_power_w',      1200,   NULL, '[compare] 1200 W peak each'),
    ('p-front-hub-motor', 'nominal_voltage_v', 52,     NULL, '[brief]; [product]'),
    ('p-rear-hub-motor',  'motor_type',        NULL,   'Brushless hub motor', '[brief]'),
    ('p-rear-hub-motor',  'rated_power_w',     1000,   NULL, '[brief]; [product] 52V 1000W ×2'),
    ('p-rear-hub-motor',  'peak_power_w',      1200,   NULL, '[compare] 1200 W peak each'),
    ('p-rear-hub-motor',  'nominal_voltage_v', 52,     NULL, '[brief]; [product]'),
    ('p-battery-pack',    'nominal_voltage_v', 52,     NULL, '[brief]; [product] overview says 52 V but its spec table says 48 V'),
    ('p-battery-pack',    'full_voltage_v',    58.8,   NULL, '[brief] ~58.8 V; matches [product] charger output 58.8 V'),
    ('p-battery-pack',    'series_cells',      14,     NULL, '[brief] "likely 14S"; 58.8 V / 4.2 V per cell = 14'),
    ('p-battery-pack',    'capacity_ah',       20.8,   NULL, '[brief]; [product]; [compare]'),
    ('p-battery-pack',    'energy_wh',         1081.6, NULL, '[product] 1081.6 Wh (= 52 V × 20.8 Ah)'),
    ('p-battery-cells',   'cell_format',       NULL,   '18650', '[brief]'),
    ('p-battery-cells',   'chemistry',         NULL,   'Li-ion', '[brief]'),
    ('p-charger',         'output_voltage_v',  58.8,   NULL, '[product]'),
    ('p-charger',         'output_current_a',  2,      NULL, '[product]'),
    ('p-charger',         'input_voltage',     NULL,   '100-240 V AC', '[product]'),
    ('p-front-tire',      'tire_size_in',      10,     NULL, '[brief]; [product]; [compare]'),
    ('p-front-tire',      'tire_type',         NULL,   'Pneumatic', '[compare] pneumatic; [brief] pneumatic or tubeless off-road'),
    ('p-rear-tire',       'tire_size_in',      10,     NULL, '[brief]; [product]; [compare]'),
    ('p-rear-tire',       'tire_type',         NULL,   'Pneumatic', '[compare] pneumatic; [brief] pneumatic or tubeless off-road'),
    ('p-front-rotor',     'brake_type',        NULL,   'Disc', '[brief]; [product]; [compare]'),
    ('p-rear-rotor',      'brake_type',        NULL,   'Disc', '[brief]; [product]; [compare]'),
    ('p-front-shock',     'suspension_type',   NULL,   'Hydraulic shock absorber', '[product]; [compare] hydraulic front and rear'),
    ('p-rear-shock',      'suspension_type',   NULL,   'Hydraulic shock absorber', '[product]; [compare] hydraulic front and rear');

-- ---------------------------------------------------------------------------
-- Stock build and its component tree
-- ---------------------------------------------------------------------------
INSERT INTO build (id, vehicle_id, name, description, is_stock, legal_status, legal_note) VALUES
    ('build-stock', 'veh-g2master-main', 'Stock', 'Factory configuration', 1, 'private_ground_only',
     'Stock G2 Master is not road-legal in Germany under the eKFV (per brief).');

-- Systems
INSERT INTO build_node (id, build_id, parent_id, slot_key, kind, name, sort_order) VALUES
    ('n-drivetrain', 'build-stock', NULL, 'drivetrain', 'system', 'Drivetrain',  10),
    ('n-energy',     'build-stock', NULL, 'energy',     'system', 'Energy',      20),
    ('n-electrics',  'build-stock', NULL, 'electrics',  'system', 'Electrics',   30),
    ('n-controls',   'build-stock', NULL, 'controls',   'system', 'Controls',    40),
    ('n-wheels',     'build-stock', NULL, 'wheels',     'system', 'Wheels',      50),
    ('n-brakes',     'build-stock', NULL, 'brakes',     'system', 'Brakes',      60),
    ('n-suspension', 'build-stock', NULL, 'suspension', 'system', 'Suspension',  70),
    ('n-chassis',    'build-stock', NULL, 'chassis',    'system', 'Chassis',     80);

-- Subsystems
INSERT INTO build_node (id, build_id, parent_id, slot_key, kind, name, sort_order) VALUES
    ('n-front-motor', 'build-stock', 'n-drivetrain', 'drivetrain.front_motor', 'subsystem', 'Front motor',    10),
    ('n-rear-motor',  'build-stock', 'n-drivetrain', 'drivetrain.rear_motor',  'subsystem', 'Rear motor',     20),
    ('n-battery',     'build-stock', 'n-energy',     'energy.battery',         'subsystem', 'Battery',        10),
    ('n-charging',    'build-stock', 'n-energy',     'energy.charging',        'subsystem', 'Charging',       20),
    ('n-controllers', 'build-stock', 'n-electrics',  'electrics.controllers',  'subsystem', 'Controllers',    10),
    ('n-lighting',    'build-stock', 'n-electrics',  'electrics.lighting',     'subsystem', 'Lights and horn',20),
    ('n-wiring',      'build-stock', 'n-electrics',  'electrics.wiring',       'subsystem', 'Wiring',         30),
    ('n-front-brake', 'build-stock', 'n-brakes',     'brakes.front',           'subsystem', 'Front brake',    10),
    ('n-rear-brake',  'build-stock', 'n-brakes',     'brakes.rear',            'subsystem', 'Rear brake',     20),
    ('n-stem-fold',   'build-stock', 'n-chassis',    'chassis.stem',           'subsystem', 'Stem and folding', 20),
    ('n-fenders',     'build-stock', 'n-chassis',    'chassis.fenders',        'subsystem', 'Fenders',        40);

-- Part slots
INSERT INTO build_node (id, build_id, parent_id, slot_key, kind, name, part_id, status, quantity, sort_order) VALUES
    ('n-front-hub',      'build-stock', 'n-front-motor', 'drivetrain.front_motor.hub_motor',   'part', 'Hub motor',       'p-front-hub-motor',  'stock', 1, 10),
    ('n-front-hall',     'build-stock', 'n-front-motor', 'drivetrain.front_motor.hall_sensors','part', 'Hall sensors',    'p-front-hall',       'stock', 1, 20),
    ('n-front-phase',    'build-stock', 'n-front-motor', 'drivetrain.front_motor.phase_wires', 'part', 'Phase wires',     'p-front-phase',      'stock', 1, 30),
    ('n-front-axle',     'build-stock', 'n-front-motor', 'drivetrain.front_motor.axle',        'part', 'Axle',            'p-front-axle',       'stock', 1, 40),
    ('n-front-bearings', 'build-stock', 'n-front-motor', 'drivetrain.front_motor.bearings',    'part', 'Bearings',        'p-front-bearings',   'stock', 1, 50),
    ('n-rear-hub',       'build-stock', 'n-rear-motor',  'drivetrain.rear_motor.hub_motor',    'part', 'Hub motor',       'p-rear-hub-motor',   'stock', 1, 10),
    ('n-rear-hall',      'build-stock', 'n-rear-motor',  'drivetrain.rear_motor.hall_sensors', 'part', 'Hall sensors',    'p-rear-hall',        'stock', 1, 20),
    ('n-rear-phase',     'build-stock', 'n-rear-motor',  'drivetrain.rear_motor.phase_wires',  'part', 'Phase wires',     'p-rear-phase',       'stock', 1, 30),
    ('n-rear-axle',      'build-stock', 'n-rear-motor',  'drivetrain.rear_motor.axle',         'part', 'Axle',            'p-rear-axle',        'stock', 1, 40),
    ('n-rear-bearings',  'build-stock', 'n-rear-motor',  'drivetrain.rear_motor.bearings',     'part', 'Bearings',        'p-rear-bearings',    'stock', 1, 50),
    ('n-drive-switch',   'build-stock', 'n-drivetrain',  'drivetrain.drive_mode_switch',       'part', 'Single/dual drive switch', 'p-drive-switch', 'stock', 1, 30),
    ('n-pack',           'build-stock', 'n-battery',     'energy.battery.pack',                'part', 'Battery pack',    'p-battery-pack',     'stock', 1, 10),
    ('n-cells',          'build-stock', 'n-battery',     'energy.battery.cells',               'part', 'Cells',           'p-battery-cells',    'stock', 1, 20),
    ('n-bms',            'build-stock', 'n-battery',     'energy.battery.bms',                 'part', 'BMS',             'p-bms',              'stock', 1, 30),
    ('n-charger',        'build-stock', 'n-charging',    'energy.charging.charger',            'part', 'Charger',         'p-charger',          'stock', 1, 10),
    ('n-charge-port',    'build-stock', 'n-charging',    'energy.charging.port',               'part', 'Charge port',     'p-charge-port',      'stock', 1, 20),
    ('n-front-ctrl',     'build-stock', 'n-controllers', 'electrics.controllers.front',        'part', 'Front controller','p-front-controller', 'stock', 1, 10),
    ('n-rear-ctrl',      'build-stock', 'n-controllers', 'electrics.controllers.rear',         'part', 'Rear controller', 'p-rear-controller',  'stock', 1, 20),
    ('n-front-light',    'build-stock', 'n-lighting',    'electrics.lighting.front_light',     'part', 'Front light',     'p-front-light',      'stock', 1, 10),
    ('n-rear-light',     'build-stock', 'n-lighting',    'electrics.lighting.rear_light',      'part', 'Rear light',      'p-rear-light',       'stock', 1, 20),
    ('n-horn',           'build-stock', 'n-lighting',    'electrics.lighting.horn',            'part', 'Horn',            'p-horn',             'stock', 1, 30),
    ('n-harness',        'build-stock', 'n-wiring',      'electrics.wiring.harness',           'part', 'Wiring harness',  'p-harness',          'stock', 1, 10),
    ('n-cables',         'build-stock', 'n-wiring',      'electrics.wiring.cables',            'part', 'Cables',          'p-cables',           'stock', 1, 20),
    ('n-display',        'build-stock', 'n-controls',    'controls.display',                   'part', 'Display',         'p-display',          'stock', 1, 10),
    ('n-throttle',       'build-stock', 'n-controls',    'controls.throttle',                  'part', 'Throttle',        'p-throttle',         'stock', 1, 20),
    ('n-lever-left',     'build-stock', 'n-controls',    'controls.brake_lever_left',          'part', 'Brake lever (left)',  'p-brake-lever-left',  'stock', 1, 30),
    ('n-lever-right',    'build-stock', 'n-controls',    'controls.brake_lever_right',         'part', 'Brake lever (right)', 'p-brake-lever-right', 'stock', 1, 40),
    ('n-front-tire',     'build-stock', 'n-wheels',      'wheels.front_tire',                  'part', 'Front tire',      'p-front-tire',       'stock', 1, 10),
    ('n-rear-tire',      'build-stock', 'n-wheels',      'wheels.rear_tire',                   'part', 'Rear tire',       'p-rear-tire',        'stock', 1, 20),
    ('n-front-rotor',    'build-stock', 'n-front-brake', 'brakes.front.rotor',                 'part', 'Rotor',           'p-front-rotor',      'stock', 1, 10),
    ('n-front-caliper',  'build-stock', 'n-front-brake', 'brakes.front.caliper',               'part', 'Caliper',         'p-front-caliper',    'stock', 1, 20),
    ('n-front-pads',     'build-stock', 'n-front-brake', 'brakes.front.pads',                  'part', 'Pads',            'p-front-pads',       'stock', 1, 30),
    ('n-rear-rotor',     'build-stock', 'n-rear-brake',  'brakes.rear.rotor',                  'part', 'Rotor',           'p-rear-rotor',       'stock', 1, 10),
    ('n-rear-caliper',   'build-stock', 'n-rear-brake',  'brakes.rear.caliper',                'part', 'Caliper',         'p-rear-caliper',     'stock', 1, 20),
    ('n-rear-pads',      'build-stock', 'n-rear-brake',  'brakes.rear.pads',                   'part', 'Pads',            'p-rear-pads',        'stock', 1, 30),
    ('n-front-shock',    'build-stock', 'n-suspension',  'suspension.front',                   'part', 'Front shock',     'p-front-shock',      'stock', 1, 10),
    ('n-rear-shock',     'build-stock', 'n-suspension',  'suspension.rear',                    'part', 'Rear shock',      'p-rear-shock',       'stock', 1, 20),
    ('n-frame',          'build-stock', 'n-chassis',     'chassis.frame',                      'part', 'Frame',           'p-frame',            'stock', 1, 10),
    ('n-stem',           'build-stock', 'n-stem-fold',   'chassis.stem.stem',                  'part', 'Stem',            'p-stem',             'stock', 1, 10),
    ('n-folding',        'build-stock', 'n-stem-fold',   'chassis.stem.folding_lock',          'part', 'Folding lock',    'p-folding',          'stock', 1, 20),
    ('n-deck',           'build-stock', 'n-chassis',     'chassis.deck',                       'part', 'Deck',            'p-deck',             'stock', 1, 30),
    ('n-front-fender',   'build-stock', 'n-fenders',     'chassis.fenders.front',              'part', 'Front fender',    'p-front-fender',     'stock', 1, 10),
    ('n-rear-fender',    'build-stock', 'n-fenders',     'chassis.fenders.rear',               'part', 'Rear fender',     'p-rear-fender',      'stock', 1, 20),
    ('n-screws',         'build-stock', 'n-chassis',     'chassis.screws',                     'part', 'Screws and bolts','p-screws',           'stock', 1, 50);
