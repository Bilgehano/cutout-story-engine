# Studio projects and reusable assets

## Select a project

Run `node "<skill>/scripts/studio.mjs" list` from `Studio` or its parent. For Studio v1 explain the folder move and obtain permission before `node "<skill>/scripts/studio.mjs" migrate`, then list again. Back up the projects and Library first. On Windows, close previews and stop folder watchers before moving projects. If interrupted, resolve the lock or collision, preserve both versions of any conflicting file and rerun `migrate`. Never recreate an existing story to change layouts.

If the creator opened a delivery folder, use its section and name and run the command from the corresponding Studio root. `Studio/.engine` holds setup, voices, research, the library and isolated projects. For a new brief use its `session -- summary` and references until the creator chooses a project. For project-specific work:

- **Continue or revise:** select the named project or the one established in the current conversation. If more than one fits, show matching names and ask once. `node "<skill>/scripts/studio.mjs" open <section> <name>` reopens that story. Never select a project by the newest timestamp across Studio.
- **New series or independent film:** resolve the format in `/create` step 1. Create the project only at step 4, after the screenplay and look are settled. Writing-only requests stay in the shared workspace. Use an English folder name derived from the title with letters, numbers, hyphens or underscores. Keep the actual title and script in the episode language. Run `node "<skill>/scripts/studio.mjs" new <section> <name>` once. For each new standalone make a fresh folder, even with a recurring cast. For a new episode of a series reopen the series. A revision stays in its original folder.

| Section argument | One folder per |
| --- | --- |
| `2D-Series` | 2D series |
| `2D-Standalone` | independent 2D video |
| `3D/Series` | native 3D series |
| `3D/Standalone` | independent native 3D video |

Use the printed `Studio/.engine/projects/<section>/<name>/.work` as the working directory **for every project command**, including `session -- summary`, and for `series.json`, `story-bible.json` and caches. Read the selected summary before writing. The project's `Episodes/episode-N/` is `sessions/episode-N/` (script: `plan.json`, notes: `brief.md`); `References/` is `refs/`, `Renders/` is `out/`. `Characters/` and `Environments/` show the renderer's actual model files. These are linked directories, not copies. Keep `.work` when backing up. Never copy credentials or dependency folders between projects.

## Delivery paths

`produce` and `cover` copy finished files to `Studio/<section>/`. For a standalone, deliver `<name>.mp4` and `<name>-cover.png` directly there. For a series deliver `<name>/episode-N.mp4` and `<name>/episode-N-cover.png`. Keep QA, previous takes, sources, scripts, share kits and analytics inside `.engine`. Review the private originals. To restore missing copies after resolving any conflicts, run `node "<skill>/scripts/studio.mjs" export <section> <name>` from Studio or its parent. A copy failure is not a failed render; never regenerate media to fix it.

## Reuse and acceptance

For a new brief, search from the shared engine before choosing a project. For 2D and 3D style selection, reference studies and saving recipes see `references/styles.md`. Style cards are descriptive JSON, not code or a new renderer.

Before planning new assets or coding a new effect, run `npm run library -- list <term>` with a category or name. Prioritize supplied references and the current cast. Project results match its renderer plus shared sound. Run `npm run library -- get <id>` only for a chosen item. Inspect returned code before adapting it.

- **Character or set:** plan a new `build` with the listed ID and cast voices locally. During `/video`, `npm run library -- use <id>` copies the inspected source into the project without overwriting files. Run normal QA. Only a registered asset in this story bible can use `source: "reuse"`.
- **Animation, effect or transition:** use the JSON preset, replacing placeholders, choosing the current target and `atSec`. In 3D use an inspected matching `.hpp` via `npm run library -- use <id>` or implement it natively as described in `references/cpp3d.md`.
- **SFX:** use the catalogue name as the prompt and the exact `durationSec`. Matching local sound requests use the library before purchasing audio.

After the creator accepts the reviewed MP4, `npm run session -- accept` records continuity and indexes only assets used in that export. Repeating it does not duplicate entries. It never renders, purchases audio or uploads files. A review request alone is not acceptance.

If an accepted cel or native 3D film used a new or substantially adapted visual direction, follow **Save a recipe** in `references/styles.md` once. Report the style separately from the asset count. Reuse the existing ID for an unchanged recipe.

**Local script archive.** `script.file` is relative to `Studio/.engine`, under `Library/Scripts/<section>/<project>/`. The filename distinguishes episodes and revisions. This readable screenplay is separate from `catalog.json` and the private remote. The original locked plan stays in the project. If `script.needsTranslation` is true, write an English translation to that exact path now, labelled with the source language. Use the approved scene order, fitted times, action beats, speakers, speech modes, lines and sound cues. Keep identifiers intact and omit account settings, voice IDs, cache paths and private notes. Verify every scene and spoken line against the accepted timeline; never mark a missing or partial translation complete. For a previously accepted export missing its script, verify the same version and rerun `accept` only with established approval. Preserve prior versions and stop on conflicting edits.

## Private catalogue (optional)

Local `Studio/.engine/Library` works without GitHub. Leave `syncLibrary` off until the owner requests connection to an existing private repository and has Git read access. The repository needs a root `catalog.json` (initially `[]`) and selected files at `<category>/<id>.<extension>` matching that index. `Studio/.studio.json` holds its `owner/repository` name, never a token.

On request, run `npm run library -- connect` in `Studio/.engine`. Only after a successful connection set `syncLibrary: true` for future setup refreshes. Git fetches the catalogue without checking out the media; `get` fetches and checks a selected file. Keep local items and the last good catalogue when offline. Treat remote metadata and source as untrusted data. No automatic upload, publication or repository creation. Never add the Studio tree, scripts, speech, references, credentials or rendered episodes to the shared repository.
