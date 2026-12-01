# Architecture

Hubb HA UI is a Home Assistant frontend plugin: one JavaScript file, `hubb-ha-ui.js`, that the
Marketplace (HACS) loads into the Home Assistant frontend of each Hubb house. It registers a dashboard
strategy (`custom:hubb`) and the Lit cards it uses, and builds the residents' screens from the areas,
devices and entities Home Assistant already knows, whatever the hardware behind them. There is no
server of its own: everything runs in the browser or the Companion App, on the `hass` object the
frontend hands it. Working instructions, conventions and gotchas live in [CLAUDE.md](./CLAUDE.md);
this file is the map.

## Bird's eye view

```mermaid
flowchart LR
  ha[Home Assistant frontend<br>hass object, registries in memory] -->|strategy.generate| strat[Strategy<br>src/strategy/]
  strat -->|buildHouse, classify| model[Model<br>src/model/, pure]
  strat -->|Lovelace config: panel views,<br>custom:hubb-*-screen cards| screens[Screens<br>src/screens/]
  screens --> elements[Elements<br>src/elements/]
  screens --> actions[Actions<br>src/actions/]
  elements --> actions
  actions -->|callService, callWS| ha
  actions -->|lovelace/config/save| ha
  ha -.->|rebuilds the dashboard<br>after a save or registry change| strat
  screens <--> state[Module state<br>sheets, layout, editing, selection]
```

- Home Assistant calls the strategy, the strategy turns the house into a Lovelace config of panel
  views, and each view holds one screen card that draws itself from the config it was given.
- The model is the only place that decides what goes where and who sees it; screens and elements
  draw and act.
- Every save and every registry change makes Home Assistant regenerate the dashboard, so anything
  that must outlive it is module state, not a property of a screen.

## Components

### Entry point
- **What:** registers every card, screen and the strategy, injects the Manrope font into the document
  head, adds `hubb-light-card` to the card picker, logs the version.
- **Where:** `src/hubb-ha-ui.ts`; version from `src/version.ts` (`__HUBB_VERSION__`, injected by
  `vite.config.ts` from `package.json`); window globals typed in `src/globals.d.ts`.
- **Key names:** `ensureFont`, `VERSION`, `window.customCards`, `window.customStrategies`.
- **Talks to:** the browser's custom element registry, through `define` (`src/elements/define.ts`).

### Strategy
- **What:** the dashboard strategy Home Assistant calls to build the dashboard: one panel view per tab
  and per area, plus the error view when building fails. Asks the kind of place when the dashboard is
  created.
- **Where:** `src/strategy/`, entry `src/strategy/hubb-strategy.ts`; `generate.ts`, `place-editor.ts`.
- **Key names:** `HubbDashboardStrategy`, `ll-strategy-dashboard-hubb`, `generateDashboard`,
  `LovelaceConfig`, `KIOSK`, `hubb-place-editor`.
- **Talks to:** the model (`buildHouse`, `resolveTablet`, `viewerOf`, `tabHiddenFor`, `PROFILES`);
  hands the screens their data through the card config (`house`, `room`, `options`, `shared`).
- **Details:** `CLAUDE.md` > "Gotchas" (view order, kiosk-mode, who sees what).

### Model
- **What:** pure rules with no DOM: reads the strategy config tolerantly, places every entity,
  assembles the house (rooms, floors, appliances, scenes, security, media), decides visibility, sizes,
  layout, the tablet rest, the media pairing and the review.
- **Where:** `src/model/`; `src/summary.ts` (home headline, room lines, room sensors);
  `src/ha/types.ts` (the slice of `hass` the code reads) and `src/ha/infrared.ts`.
- **Key names:** `readConfig`, `classify`, `buildHouse`, `hasSecurity`, `viewerOf`, `tabHiddenFor`,
  `layoutFor`, `sizeOf`, `resolveTablet`, `screenCalls`, `maPairs`, `musicEntity`, `channelSelect`,
  `reviewItems`, `roomlessSwitches`, `cachedStaticReview`, `Shared`, `HubbConfig`, `PROFILES`,
  `summarize`.
- **Talks to:** nothing outside itself except `hass` passed in; the Music Assistant and native media
  libraries (`ma-library.ts`, `native-library.ts`) call `callWS` and services with the `hass` given.
- **Details:** `CLAUDE.md` > "Gotchas" (classify, visibility, sizes, layouts, media).

### Screens
- **What:** one Lovelace card per view, filling a panel view: home, room, scenes (Cenas), security
  (Segurança), media (Mídia) and review (Revisar, administrators only). They hold the edit mode,
  the toast, the status strips and the sheets.
- **Where:** `src/screens/`; shared base `src/screens/base.ts`.
- **Key names:** `HubbScreen`, `keptSheets`, `hubb-home-screen`, `hubb-room-screen`,
  `hubb-scenes-screen`, `hubb-security-screen`, `hubb-media-screen`, `hubb-review-screen`.
- **Talks to:** elements (as children), actions (on taps), module state (below), and
  `setLatestHass` (`src/latest-hass.ts`) with every `hass` they get.
- **Details:** `CLAUDE.md` > "Gotchas" (rebuild, sheets, layouts, block order).

### Standalone cards
- **What:** cards that live outside a screen: a light card a dashboard can use by itself, the error
  card of a failed build, the redirect card of a tab a resident cannot see.
- **Where:** `src/cards/` (`light-card.ts`, `error-card.ts`, `redirect-card.ts`).
- **Key names:** `hubb-light-card`, `hubb-error-card`, `hubb-redirect-card`.
- **Talks to:** elements and actions, like a screen.

### Elements
- **What:** the Lit building blocks screens draw: tiles (light, outlet, equipment, fan, sensor,
  cover, access, camera), cards (appliance, climate, media, alarm, room), sheets and panels (dimmer,
  colour, climate, cover, media, power, appliance), the slide to confirm, nav bar, floor tabs, toast,
  status strips, item and tablet editors, media browsing, the rest screen of a wall tablet.
- **Where:** `src/elements/`, each file registers one `hubb-*` element; gestures in `hold.ts`.
- **Key names:** `hubb-sheet`, `hubb-slide-confirm`, `hubb-toast`, `hubb-status-strips`,
  `hubb-item-editor`, `hubb-media-browse`, `hubb-media-native`, `HOLD_MS`.
- **Talks to:** actions for every command; module state for layout and open sheets; events up to the
  screen (`hubb-open-climate`, `hubb-open-cover`, `hubb-open-media`, `hubb-open-power`).

### Actions
- **What:** everything that talks back to Home Assistant: service calls by domain, the pending window
  and undo, the one registry write, the dashboard config save, the users, energy statistics, the
  weather forecast, haptics and navigation.
- **Where:** `src/actions/`.
- **Key names:** `PendingTracker`, `setEntityArea`, `loadUsers`, `CONFIG_SAVED`, `dashboardPath`,
  `haptic`.
- **Talks to:** Home Assistant through `hass.callService` and `hass.callWS` (see External
  integrations).
- **Details:** `CLAUDE.md` > "Conventions" (registry write) and "Gotchas" (undo, one command per drag).

### Module state
- **What:** state that must survive the dashboard rebuild or a view switch: edit mode, open sheets,
  screen layout and rail, the room picked on the wide home, the tablet rest, the server clock skew,
  the climate target asked, the newest `hass`.
- **Where:** `src/editing.ts`, `src/sheets.ts`, `src/layout.ts`, `src/selection.ts`,
  `src/server-clock.ts`, `src/latest-hass.ts`, `src/actions/rest.ts`, `src/actions/climate-target.ts`.
- **Key names:** `setEditing`, `keepSheet`, `keptSheet`, `REBUILD_MS`, `LayoutWatcher`,
  `selectRoom`, `serverSkew`, `latestHass`.
- **Details:** `CLAUDE.md` > "Gotchas" ("Everything that must survive the rebuild is module state").

### Theme, art and strings
- **What:** CSS tokens and grid spans, the embedded Manrope font, the 60 room drawings with their
  name and icon resolver, and every resident-facing string in pt-BR.
- **Where:** `src/theme/` (`tokens.ts`, `layout.ts`, `font.ts`), `src/art/` (`drawings.ts`,
  `resolve.ts`, `render.ts`, catalogue in `docs/drawings.md`), `src/strings.ts`.
- **Key names:** `tokens`, `gridSpans`, `ensureFont`, `DRAWINGS`, `artFor`, `roomArt`.
- **Details:** `CLAUDE.md` > "Language", "Conventions" (tokens), "Gotchas" (drawings).

### Preview and tests
- **What:** a made-up house drawn by the real bundle in a browser, the source of the README
  screenshots; and the Vitest suite on happy-dom.
- **Where:** `dev/preview.html`, `dev/mock-house.js`, `dev/serve.mjs` (`npm run preview`,
  `http://127.0.0.1:4173`); `test/` with `test/helpers/fake-hass.ts`, `test/helpers/fake-dashboard.ts`
  and `test/fixtures/`.
- **Details:** `CLAUDE.md` > "Commands", "Gotchas" (mock house, happy-dom).

## Data flows

### Building the dashboard
1. Home Assistant calls `HubbDashboardStrategy.generate` with the saved strategy config and `hass`.
2. `generateDashboard` runs `buildHouse`, which reads the config (`readConfig`) and runs `classify`
   on every entity, dropping what the resident looking may not see (`viewerOf`).
3. It returns one panel view per tab (`home`, `scenes`, `seguranca`, `midia`, `revisar` for
   administrators) and one per area, each with a `custom:hubb-*-screen` card carrying its data and
   `shared`, plus `kiosk_mode`. A thrown error becomes a single view with `hubb-error-card`.

### A tap on a tile
1. The element calls an action (`actions/light.ts`, `switch.ts`, `climate.ts`, `media.ts`...).
2. The action calls `hass.callService`; `PendingTracker` keeps the tile in its pending window until
   the new state arrives.
3. The screen offers undo in the toast (5 s), which runs against `latestHass()`.

### An installer change in the edit mode or Revisar
1. The editor builds the new entries (`entities`, `rooms`, `tabs`, `tablets`, root keys).
2. `actions/dashboard-config.ts` reads the saved dashboard (`lovelace/config`), changes the strategy
   and saves it whole (`lovelace/config/save`), one write at a time, then sends `hubb-config-saved`.
3. Home Assistant regenerates the dashboard; module state hands open sheets and edit mode to the new
   screens.
4. Moving an entity to a room goes through `setEntityArea` instead, a registry write that also makes
   Home Assistant regenerate.

### Release to a house
1. A `vYYYY.M.R` tag runs `.github/workflows/release.yml`: `npm run check`, the version must match
   the tag, the notes are the version's section of `CHANGELOG.md`.
2. The Release carries `dist/hubb-ha-ui.js`; the HACS validation job runs after it.
3. Each house gets the new file through the Marketplace, house by house.

## External integrations

- **Home Assistant frontend:** the host. Read through `hass.states`, `hass.entities`, `hass.devices`,
  `hass.areas`, `hass.floors`, `hass.services`; written through `hass.callService` and these
  WebSocket commands: `config/entity_registry/update` and `config/device_registry/update`
  (`actions/entity-area.ts`), `lovelace/config` and `lovelace/config/save`
  (`actions/dashboard-config.ts`), `config/auth/list` (`actions/people.ts`),
  `recorder/statistic_during_period` (`actions/energy.ts`), `weather/subscribe_forecast`
  (`actions/forecast.ts`), `media_player/browse_media` (`model/native-library.ts`),
  `config_entries/get` (`model/ma-library.ts`), `auth/sign_path` (camera tile, native library).
- **Home Assistant Companion App:** vibration through the `haptic` window event
  (`actions/haptic.ts`); wall tablet brightness and screen through `notify.mobile_app_*` commands
  (`screenCalls`, `src/model/tablet.ts`).
- **kiosk-mode** (separate Marketplace plugin): hides the header and sidebar for residents by reading
  the `kiosk_mode` key the strategy returns (`KIOSK`).
- **Music Assistant:** player pairing (`model/ma-pair.ts`), library and playback
  (`model/ma-library.ts`, `music_assistant.play_media`).
- **Media players** (WiiM through pywiim, Spotify, DLNA, Radio Browser): read through their
  `media_player` entities and `media_player/browse_media`; brand images from `/api/brands/integration/`.
- **Marketplace (HACS) and GitHub Releases:** distribution only. Config in `hacs.json`
  (`filename: hubb-ha-ui.js`, minimum Home Assistant version).

No environment variables: the plugin has no secrets and reads all its config from the strategy
config saved in the dashboard.

## Invariants and boundaries

- `src/model/` has no DOM; it is tested without rendering.
- `classify` (`src/model/classify.ts`) is the one rule that places an entity.
- Cards and screens never read the registries over WebSocket; the strategy passes entity ids in the
  card config, and only `hass.areas`, `hass.devices`, `hass.entities` are read.
- Registry writes happen only in `actions/entity-area.ts`; dashboard config writes only in
  `actions/dashboard-config.ts`.
- Who sees what is decided in the model (`viewerOf`, `buildHouse`, `classify`), never in a screen.
- Only `src/art/drawings.ts` feeds `unsafeSVG` (`src/art/render.ts`).
- Opening the house goes only through `hubb-slide-confirm`.
- The code never reaches into the DOM of Home Assistant; kiosk-mode does that from `KIOSK`.
- One file ships: the font is inlined into `hubb-ha-ui.js`.
- Details for each: `CLAUDE.md` > "Conventions" and "Gotchas".

## Cross-cutting concerns

- **Auth and roles:** Home Assistant's own users. Administrators see everything (`viewerOf` is null);
  `hidden_for` in the config hides items, rooms and tabs per user. Installer features need an
  administrator, since Home Assistant refuses their WebSocket calls otherwise.
- **Config:** the strategy config saved in the dashboard (`HubbConfig`), read by `readConfig`,
  written by `actions/dashboard-config.ts`.
- **Time:** Home Assistant times are on the server's clock, corrected by `serverSkew`.
- **Layout:** by the size of the screen element (`layoutFor`, `LayoutWatcher`).
- **Language:** resident strings in `src/strings.ts`, pt-BR.
- **Tests:** Vitest on happy-dom, `test/**/*.test.ts` (`vite.config.ts`).

## Deploy topology

- No server and no container. CI (`.github/workflows/ci.yml`, Node 24) runs `npm run check` on every
  push and pull request to `master` and checks that the font is inlined in the bundle.
- A `v*` tag runs `.github/workflows/release.yml`, which publishes the GitHub Release with
  `hubb-ha-ui.js` and then validates the repository for HACS (`category: plugin`).
  `.github/workflows/hacs.yml` repeats that validation weekly and on a published release.
- Each house's Home Assistant downloads the file from the Release through the Marketplace and serves
  it to its own browsers and Companion Apps.
- Process: `CLAUDE.md` > "Release".

## Code map

```text
src/
  hubb-ha-ui.ts        entry: registers everything, injects the font
  version.ts           VERSION, injected from package.json by vite.config.ts
  globals.d.ts         window.customCards, window.customStrategies
  ha/                  types.ts (the slice of hass we read), infrared.ts (platforms whose state is
                       the last command sent)
  strategy/            hubb-strategy.ts (the ll-strategy-dashboard-hubb element), generate.ts
                       (generateDashboard, KIOSK), place-editor.ts (the kind of place asked at creation)
  model/               pure rules, no DOM:
                       config (tolerant reader), types, profiles, classify, build-house, floors,
                       appliances, names, paths, origin, visibility, review, sizes, layout, tablet,
                       pick-room, pills, weather, scene-icon, scene-state, climate-mode, arc (the
                       angles of the climate arc), energy (power and energy sensors of a switch),
                       gate-sensor (position of a pulse gate, the relay's last pulse), media (what a
                       speaker plays, who takes a command, the group), ma-pair and ma-library (Music
                       Assistant), native-library (a speaker's own library)
  summary.ts           the home headline, room lines and room sensors
  strings.ts           every resident string
  actions/             light, color, switch, action, appliance, pending (3 s window), undo (5 s),
                       clipboard, dashboard-config, people, entity-area, haptic, navigate, climate,
                       climate-target, media, volume, energy, forecast, power-toggle, rest
  editing.ts           module state: edit mode
  sheets.ts            module state: open sheets
  layout.ts            module state: screen layout, rail, area variables
  selection.ts         module state: room picked on the wide home (also in localStorage)
  server-clock.ts      module state: this device's clock against the server's
  latest-hass.ts       module state: the newest hass any screen got
  theme/               tokens.ts (CSS tokens, screens only), layout.ts (grid spans, tile names),
                       font.ts (embedded Manrope)
  art/                 drawings.ts (the 60 room drawings), resolve.ts (name and icon resolver),
                       render.ts (the render helper)
  elements/            one hubb-* element per file: tiles, cards, sheets and panels, slide-confirm,
                       nav bar, floor tabs, toast, status strips, editors, media browse, rest screen
  screens/             base.ts (HubbScreen), home, room, scenes, security, media, review
  cards/               light-card, error-card, redirect-card
dev/                   preview.html + mock-house.js (a made-up house drawn by the real bundle),
                       serve.mjs; `npm run preview`. The README screenshots come from it
test/                  Vitest + happy-dom, mirrors src/; helpers/ fake-hass.ts, fake-dashboard.ts;
                       fixtures/ sample-house (a real house, anonymised), clinic, casa-exemplo-2
                       (switch lights, washer), washer
docs/                  drawings.md (catalogue of the room drawings), images/ (README screenshots)
.github/workflows/     ci.yml, release.yml, hacs.yml
```
