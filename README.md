# G2 Garage

A Windows desktop app for planning upgrades to a KuKirin G2 Master electric scooter: parts tree, builds,
compatibility checks, schematics, costs and maintenance. It runs fully offline.

**Phase 1 (this version):** project setup, SQLite schema and migrations, the stock G2 Master data, and the
parts tree UI.

> Every stock value is marked **"to verify"** and names its source. Specs differ between model years and
> sellers, so nothing is treated as fact until you confirm it.

## Tech stack

| Part        | Choice                                                     |
| ----------- | ---------------------------------------------------------- |
| Desktop app | Tauri 2 (Rust), uses the WebView2 that ships with Windows  |
| UI          | React 19 + TypeScript (strict) + Vite, Tailwind CSS 4      |
| State       | Zustand                                                    |
| Languages   | i18next, German (default) and English                      |
| Database    | SQLite through `tauri-plugin-sql`, numbered SQL migrations |
| Tests       | Vitest; database tests use Node's built-in `node:sqlite`   |
| Quality     | ESLint (typescript-eslint strict, type-checked), Prettier  |

## Setup on Windows 10/11

You need these once. Check each in **PowerShell**; install whatever is missing.

| Tool                                                                 | Check           | Install                                                                                            |
| -------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------- |
| [Node.js](https://nodejs.org/) 22.13 or newer (LTS)                  | `node -v`       | `winget install OpenJS.NodeJS.LTS`                                                                 |
| [Rust](https://rustup.rs/) (stable, MSVC)                            | `rustc -V`      | `winget install Rustlang.Rustup`                                                                   |
| Visual Studio Build Tools, workload "Desktop development with C++"   | -               | `winget install Microsoft.VisualStudio.2022.BuildTools` then add the C++ workload in the installer |
| WebView2 Runtime (preinstalled on Windows 11 and current Windows 10) | -               | `winget install Microsoft.EdgeWebView2Runtime`                                                     |
| Git                                                                  | `git --version` | `winget install Git.Git`                                                                           |

Open a new terminal after installing so the `PATH` updates. The official checklist is at
<https://tauri.app/start/prerequisites/>.

## Run it

```powershell
git clone https://github.com/jvllanxo/g2-master-garage.git
cd g2-master-garage
npm install
npm run tauri dev
```

The first start compiles the Rust side and takes a few minutes; later starts are fast. The app window
opens with the stock G2 Master loaded.

## Scripts

| Command               | What it does                                          |
| --------------------- | ----------------------------------------------------- |
| `npm run tauri dev`   | Starts the desktop app with hot reload                |
| `npm run tauri build` | Builds the Windows installer (`.msi` and NSIS `.exe`) |
| `npm test`            | Runs all unit and database tests once                 |
| `npm run test:watch`  | Re-runs tests on every change                         |
| `npm run typecheck`   | TypeScript check                                      |
| `npm run lint`        | ESLint                                                |
| `npm run format`      | Formats all files with Prettier                       |

The installer ends up in `src-tauri\target\release\bundle\`.

## 3D view

The centre of the window shows a 3D model of the G2 Master (`src/features/viewer/`). The outer shape comes
from Julian's STL, lightly smoothed and reduced to 400k triangles by `scripts/prepare_model.py` into a
compact binary file (`public/models/g2-master.bin`), then scaled to the official length of 1260 mm.

- The STL is one single surface. `stlSegments.ts` splits its triangles into parts-tree slots (wheels,
  hubs, brake discs, calipers, springs, stem, deck, lights, ...) using axle positions and boxes. Triangles
  on a border are subdivided so the borders stay clean (`meshBin.ts`). The split is still approximate.
- The STL shows no rear coil spring; the block between the swing-arm plates is used for the rear shock and
  marked "estimated".
- Click a part in 3D to select it in the tree; selecting a tree entry highlights it in blue (a whole system
  such as "Bremsen" highlights all its parts). Parts whose status is not "stock" show in orange.
- Buttons: camera presets (3D, side, front, rear, top) and **X-ray**, which makes the frame, deck, fenders
  and hub shells see-through to show the battery, controllers and wiring.
- Colours, logos, reflectors and the orange springs come from photos of the real scooter:
  `scripts/bake_photo_colors.py` lines up a side photo with the model (outline match) and projects it
  onto the left side, a blurred copy onto the springs and swing arms on the right side (the photo would
  be mirrored there), and a top photo onto the deck plate. Result: `public/models/g2-master.bin` (G2M2
  with photo coordinates) and `public/models/g2-master-photo.webp` (texture). Faces the photos do not
  see (front, back, underside) keep the plain material colour.
- **Your local model:** if `%APPDATA%\dev.g2garage.desktop\models\g2-master.glb` exists, the app shows
  that model instead (read by the Rust command `read_local_model`). For the browser preview put a copy in
  `public\local-models\g2-master.glb`. Both are ignored by git and the build removes `local-models` from
  `dist`, because that model may only be used on your PC. Its parts are matched to the parts tree by node
  name (`glbSlots.ts`).
- **Logo light:** the "Logo-Licht" button makes the KuKirin logo on both deck sides glow purple; the
  setting is remembered.
- Internal parts (cells, BMS, controllers, wiring, bearings, pads, horn, drive switch) and the charger are
  drawn in code and are **illustrative**, not measured.
- After scaling by length the STL is about 3 % taller and 18 % wider than the official 595 x 1315 mm, see
  `src/features/viewer/dimensions.ts`.
- Browser preview without the database: `npm run dev`, then open `http://localhost:1420/?preview3d`
  (options: `&view=side`, `&xray`, `&select=brakes`).

## Where the data lives

The database is `g2garage.db` in `%APPDATA%\dev.g2garage.desktop\`. To start fresh, close the app and
delete that file; the migrations recreate it with the stock data on the next start. Photos and datasheets
will be stored as files next to it (later phases).

## Project structure

```text
src-tauri/
  migrations/          numbered SQL migrations, run once each on startup
    0001_init.sql        schema (vehicles, parts, specs, builds, tree, history)
    0002_seed_stock_g2_master.sql   stock G2 Master data, all "to verify"
  src/lib.rs           registers the SQL plugin and the migrations
src/
  db/                  Db interface, Tauri adapter, repository queries
  domain/              pure logic without React or Tauri (fully unit tested)
  components/          React UI: top bar, parts tree, details panel
  i18n/                German and English texts
  store/               Zustand store and a small async query hook
  test/                test helper: in-memory SQLite with all migrations
```

## Data model in short

- **vehicle_model** (KuKirin G2 Master 2024/2025/2026) → **vehicle** (your scooter) → **build** (Stock, later
  your own builds).
- Each build has its own **component tree** (`build_node`). Every node has a stable `slot_key` such as
  `drivetrain.rear_motor.hub_motor`, so swapping a part changes only `part_id`, and comparing builds just
  matches slot keys.
- **Specs** are rows (`part_spec`), not columns, so a motor and a tire can have completely different specs.
  Each value has its own `verify_state` and `source`.
- IDs are text. Seed data uses readable IDs; anything created later uses UUIDs.
- Money will be stored as integer cents.

## Migration rules

1. Never edit a migration that has been released. Add a new file `000N_description.sql` instead.
2. Register the new file in `src-tauri/src/lib.rs`.
3. `npm test` applies all migrations to an in-memory database and checks the seed data.

## Safety and legal note

The stock G2 Master is not road-legal in Germany under the eKFV. Builds in this app are marked
"private ground only" by default. Battery and high-current work is dangerous; later phases show risks and
warnings, not build instructions.
