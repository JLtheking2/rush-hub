# Set Browser and print sheets

Read this when working on `/sets`, `/sets/print`, the `cards/sets/` → `public/sets/` pipeline.

## Pipeline

```
cards/sets/<SetId>/*.png + *.json + cover.png   ← local staging (all gitignored; cover.png is optional)
        │  npm run create:sets   (manual only - prestart / prebuild run phase B alone via --no-import)
        ▼
public/sets/<SetId>/cards/<slug>.png                  ← TRACKED source of truth
public/sets/<SetId>/manifest.json                     ← TRACKED: { slug: { number, name, quantity } }
public/sets/<SetId>/thumb/<slug>.webp                 ← 320 px wide, regenerated when stale
public/sets/<SetId>/cover.webp                        ← 400 px wide, from cover.png
        ▼
src/utils/setsData.ts   ← GENERATED; never hand-edit. Read via src/utils/sets.ts
```

`scripts/createSetsData.js` has two phases:

- **A — promote:** for each staging folder that has PNGs, copy the `.png` verbatim into `public/sets/<SetId>/cards/` (only when the staged file is newer), write `manifest.json` from each staged card's `.json` (number = `setId`, `name`, `quantity`), build `cover.webp` (from `cover.png`, or — when a set has none — from the first staged card by relative path across subfolders; regenerated every run), and prune files no longer staged. The card `.json` itself is **not** published — it embeds the base64 art (~1.6 MB each) and would dwarf everything else. A staging folder with **no** PNGs is left alone, so a fresh clone (empty staging) keeps the tracked `public/sets` untouched.
- **B — derive:** for every folder in `public/sets`, refresh stale thumbnails, read the set's `manifest.json` for each card's number, name and quantity, and write `setsData.ts`. Phase B is the only thing CI runs, so the manifest — not the gitignored staging — must carry that data.

**Publishing is manual.** Only an explicit `npm run create:sets` runs phase A. The `prestart` (so `npm run dev` / `start-dev.bat`) and `prebuild` hooks call the script with `--no-import`, which skips phase A — starting the dev server or building never publishes work-in-progress staging.

Rules:

- Any `.png` in staging other than the set-level `cover.png` is a card, **including in subfolders** (`PRS-02/Main/…`) — subfolders only organise staging; the published set is flat. Its **slug** is the whole basename (the subfolder is not part of it), ASCII-folded and lower-cased with hyphen runs collapsed (`001 - Smile World` → `001-smile-world`); duplicate slugs, also across subfolders, are skipped with a warning.
- The grid **number is `setId`** and the **name is `name`**, both come from the card `.json` via the manifest — the filename is only an identifier. A card with no manifest entry (no staged `.json`) gets number `''` and name = slug. An empty Set ID is fine; a missing name falls back to the slug with a warning.
- **`quantity`** (copies of the card in the set) is read from the `.json` into the manifest — an integer ≥ 1, else 1 (so cards saved before the field existed count once; no `.json` = 1). It is shown as ` ×N` after the name in the grid and viewer when > 1, and the set header adds `· N copies` when the total differs from the card count.
- **`errata`** (≥ 1) is copied from the `.json` into the manifest and `setsData.ts` only for errata cards (absent otherwise, so other sets' data is unchanged). `number` stays the plain `setId`; the grid/viewer show `formatSetId(number, errata)` (`M-110/E1`). `/sets?set=X&errata=1` and `/sets/print?set=X&errata=1` show/print only that wave (the toggle only appears when the set has errata cards; no filter = every card). Custom `?cards=` sheets ignore the filter. **Committing:** CI typechecks the tracked `setsData.ts`, so its `SetCard` interface must include `errata?: number` in the committed copy (see the skip-worktree note in CLAUDE.md).
- Sort: number prefix, then the number numerically (so `EN10` after `EN2`), then name.
- Set display names come from `SET_DISPLAY_NAMES` at the top of the script (default: the folder name). Add an entry for a new set.
- `.gitignore` keeps `cards/sets/**/*.png` and `*.json` (any depth, so subfolders like `PRS-02/Main/` are covered) out of git, set-level `cover.png` included, so staging (and any new local-only set) is never committed. PRS0/PRS1's `cover.png` stay tracked only because they were committed before this rule; ignore rules don't affect tracked files. `cards/sets/<Set>/cover.png` is optional and hand-supplied. Don't remove those rules.
- To change a published card, edit it in `cards/sets/` staging (the `.json` there is the source) and re-run `npm run create:sets`; `public/sets` has no card `.json` to edit in place.
- Re-runs are idempotent. Without `sharp` the script degrades to full-size images as thumbnails.

## Re-sorting a staged set (`npm run sort:set`)

`npm run sort:set -- cards/sets/<Set>/<Subfolder> [--apply] [--render-all] [--url <url>]` (`scripts/sortSet.js`). Without `--apply` it only **prints the proposed order** (changed rows marked `*`, old ID in brackets) and writes nothing.

- **Order:** Monsters, then Spells, then Traps. Monsters: Normal/Effect (interchangeable), Ritual, Fusion, Synchro, Xyz, Token, each by ascending Level. Spells/Traps by property icon (`none, continuous, counter, equip, field, quickPlay, ritual` — mirrors `spellTrapIconIds` in `card/types.ts`; keep in sync). Ties keep the current Set ID order, so re-runs are stable.
- **IDs:** the prefix and digit count are inferred from the existing Set IDs (`M-001`, `V-001`, `P-001`, `001`; min 3 digits) and renumbered 1..N. Mixed prefixes abort. Run it per subfolder (`Main`, `Vault`, `Pool`) so each keeps its own prefix. (The `V`/`P` prefixes are also what New uses to pick the deck; older sets still use `E-` for what is now Vault.)
- **`--apply`:** edits `setId` by regex on the raw text (the base64 art stays byte-identical), renames each `.json`/`.png` pair via a `_sorting_tmp/` folder (no collisions; an existing one means an interrupted run), then **un-publishes**: deletes `public/sets/<Set>/` if present and regenerates `setsData.ts` with `createSetsData.js --no-import`. Republishing stays the manual `npm run create:sets`. If the set was tracked in git, the deletion shows in `git status`. Finally it re-renders the changed cards through `renderCards.js` (dev server must be running; `--render-all` re-renders everything). If rendering fails the renumbering is kept; run `npm run render:cards -- <folder>`.
- Un-publishing removes the whole set (every subfolder), since `public/sets/<Set>` is flat.

## `/sets` page (`src/pages/sets/`)

`index.page.tsx` → `SetGrid` (set covers) → `CardGrid` (thumbnails at 421:614, name + Set ID caption) → `CardViewer` (full-size, prev/next arrows). `?set=<SetId>` selects a set. Styles in `styles.ts`. Corners stay square (rounded corners are deferred — see [`decisions.md`](decisions.md)). Verified: no horizontal scroll at 400 px.

## `/sets/print?set=<SetId>` (`print.page.tsx`, `printStyles.ts`)

- `?set=` sheets repeat each card **`quantity` times** (the toolbar count and sheet count follow the expanded list). Custom `?cards=` sheets ignore `quantity` — their `*<copies>` is explicit.
- Sheets of **9 cards, 3 × 3 on A4 portrait**; cells are **59 × 86 mm** (Yu-Gi-Oh! size). 177 × 258 mm leaves 16.5 mm side and 19.5 mm top/bottom margins, inside every consumer printer's unprintable area.
- Each cell is the card's full PNG with `object-fit: fill` (421:614 = 0.6857 vs 0.6860 — invisible, whereas `contain` would leave white slivers). Cut marks are a 0.25 mm `outline` on each cell (an outline takes no layout space, so seams line up and each cut is one line).
- `@page { size: A4 portrait; margin: 0 }`; header/footer are hidden in print; a `break-after: page` per sheet, none after the last, and the background wrapper's gradient/min-height is neutralised so there's no trailing blank page. `-webkit-print-color-adjust: exact` keeps the colours.
- A native 421 px image at 59 mm prints at ≈ 181 DPI — slightly soft. That follows from the native-export decision.
- **Custom sheets (bespoke print requests):** `?cards=<SetId>/<cardId>*<copies>,...` replaces the set's card list (copies defaults to 1; `?set=` is not needed). Example, 8 × Parasite Paracide + 1 × Pot the Trick on one page: `/sets/print?cards=PRS0/001-parasite-paracide*8,PRS1/072-pot-the-trick`. `<cardId>` is the card's `id` in `setsData.ts` (`<number>-<slug>`, e.g. `072-pot-the-trick`). Unknown entries are skipped silently; the sheet count follows the total. Cards are numbered by set, so a code like `PKO1-072` means set `PRS1`, card `072` (assumed — the codes aren't stored in the card data). For a bespoke request, build this URL and open it (dev server on 3000, or 3001 if 3000 is taken; no `/rush-hub` prefix in dev) — no code change needed.
- Verified: cells measure 59 × 86 mm at 96 dpi (222.98 × 325.03 px), an A4 PDF of a 9-card sheet is one page. An unknown `?set=` shows "Set not found".
