-- Stock controller: values read from the label and board of Julian's controller photos
-- (2026-12-13). The stock G2 Master controller is ONE dual-motor board (Lenzod,
-- "C version"): label "Current: 25A*2", separate plugs for rear drive (后驱) and front
-- drive (前驱). A seller page agrees: "52V 25A Dual-Motor Controller for Kukirin G2 Master"
-- (wee-bot.com). Everything stays 'to_verify' until Julian checks his own unit.
-- The rear-controller node is left as it is until Julian decides how the tree should look.

INSERT INTO spec_definition (key, label_en, label_de, unit, value_type, help_en, help_de) VALUES
    ('rated_current_a',  'Rated current (label)', 'Nennstrom (Etikett)', 'A',  'number', 'Current printed on the label, per motor channel.', 'Auf dem Etikett angegebener Strom, je Motorkanal.'),
    ('cutoff_voltage_v', 'Low-voltage cutoff',    'Abschaltspannung',    'V',  'number', 'Battery voltage at which the controller switches off.', 'Akkuspannung, bei der der Controller abschaltet.'),
    ('motor_channels',   'Motor channels',        'Motorkanäle',         NULL, 'number', 'How many motors one controller drives.', 'Wie viele Motoren ein Controller antreibt.'),
    ('model_code',       'Model code',            'Typbezeichnung',      NULL, 'text',   NULL, NULL),
    ('board_revision',   'Board revision',        'Platinen-Revision',   NULL, 'text',   NULL, NULL),
    ('firmware',         'Firmware',              'Firmware',            NULL, 'text',   NULL, NULL),
    ('production_date',  'Production date',       'Herstelldatum',       NULL, 'text',   NULL, NULL);

UPDATE part
   SET name         = 'Stock dual-motor controller (C version)',
       manufacturer = 'Lenzod',
       part_number  = 'C-LENZOD…-G2-Master-AT2-K1-V5',
       notes        = 'One board drives both motors (label 25A*2, plugs for rear and front drive). Middle of the model code is unreadable in the photo (to verify).',
       updated_at   = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
 WHERE id = 'p-front-controller';

INSERT INTO part_spec (part_id, spec_key, num_value, text_value, source) VALUES
    ('p-front-controller', 'nominal_voltage_v', 52,   NULL, '[photo] label "Voltage: DC52V"'),
    ('p-front-controller', 'rated_current_a',   25,   NULL, '[photo] label "Current: 25A*2" (25 A per motor); [seller] wee-bot.com 52V 25A dual-motor'),
    ('p-front-controller', 'motor_channels',    2,    NULL, '[photo] label "25A*2", plugs marked rear drive and front drive'),
    ('p-front-controller', 'cutoff_voltage_v',  41,   NULL, '[photo] label "OffVoltage: DC41V"'),
    ('p-front-controller', 'model_code',        NULL, 'C-LENZOD…-G2-Master-AT2-K1-V5', '[photo] label, middle part unreadable'),
    ('p-front-controller', 'board_revision',    NULL, 'PCB AT2-K1-PCB-V2, PCBA AT2-K1-PCBA-V7', '[photo] board print and capacitor sticker'),
    ('p-front-controller', 'firmware',          NULL, '1200nsPwmDead_90Aalway.hex', '[photo] board sticker'),
    ('p-front-controller', 'production_date',   NULL, '2025-01', '[photo] label "Date: 202501"'),
    ('p-front-controller', 'connector_type',    NULL, 'Battery: 1x blue EC5-style (BAT). Motors: 2x yellow 3-pin (type to verify). Signal: 2x12, 2x3 rear drive, 2x3 front drive, 2x4 lights', '[photo] top view of the board');
