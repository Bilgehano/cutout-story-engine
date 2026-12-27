# Native 3D: Code to Video (C++)

Use this route for both standalone and serial 3D films. The story engine owns the creator's brief, continuity, credits and approval gates. **Code to Video owns direction, performance, all pixels, shot printing and film review.** No SVG actors, Remotion render, stock footage or silent downgrade to `lowpoly`.

## Install and load

1. From the project run `node scripts/styles.mjs skill`. The printed directory is `<cpp>`. This installs the pinned skill, guides, scripts and catalogue on demand. On every 3D task load `<cpp>/SKILL.md` and follow its **Make or revise a film** branch, starting at `<cpp>/references/filmmaking.md`. Open linked guides for the current stage. This file-based handoff works even without a client-specific skill command. Resolve upstream paths relative to `<cpp>`; keep all project work outside it.
2. For setup or production run `node scripts/cpp3d.mjs setup`. It checks Python 3.11+, FFmpeg (libx264, AAC, analysis filters), ffprobe and a C++20 compiler. With no compiler it installs Zig under `~/.cutout-story-engine` using pip. Report any missing prerequisite and stop the affected step. Resolve the independent review capability as directed by `filmmaking.md`; a missing reviewer leaves review open, not production blocked.

## Plan

1. Preserve the series `cppStyle` unless the creator requests a change. For a new look honor an explicit [viewer](https://cpp-3d-styles.petergostev.chatgpt.site/) number or the chosen Library card's `cppStyle`. Otherwise run `node scripts/styles.mjs find "material light movement"` using English visual terms. With a supplied reference or an already chosen direction select the closest match directly; otherwise offer up to three looks and a recommendation unless delegated.
2. Run `node scripts/styles.mjs select 503` with the chosen number. It fetches that source group, its reference still and a preview if present. Use `<cpp>/scripts/styles.py show 503` and `code 503` via Python. Read the indicated functions under the returned `source`. Keep `cpp3d/LICENSE` with adaptations. Save `look: "cpp3d"` and integer `cppStyle` in `series.json`; record the reference, one quality to match and how the new film differs in `styleNotes`.
3. Apply upstream direction to the shared `/create` script. Use scene IDs as shot names and `component` equal to the asset ID. Specify dimensional construction, contact, gaze, weight transfer, light, lens and the hardest moving beat in `brief.md`. Plan camera, transitions, text and sound explicitly. `events[].sfx` stays synchronized; automatic cut/pop sounds are opt-in (`autoSfx: true`). Preserve the locked episode language, voice cast, timing and creator choices. Stop at the normal script verdict.

## Produce

1. Follow upstream photography, performance, rendering and sound guidance. Compare motion with a supplied passage or the selected source study; report exactly what was available. Use `styles.py extract` into a fresh study directory if needed. Inspect code before building. Use the technique, not the study's subject or footage. Keep reference images out of the render.
2. Write reusable models in `cpp3d/characters/<Id>.hpp` and sets in `cpp3d/backgrounds/<Id>.hpp`. Write `sessions/episode-N/film.hpp` including those headers (`#include "characters/Mara.hpp"`, etc.). Keep all code in these tracked inputs plus standard C++20 headers. `scripts/film.cpp` supplies the upstream `render` entry point and this interface:

   ```cpp
   void paint(const std::string& id, int width, int height, int total, int frame,
              const std::vector<Cue>& cues, unsigned char* rgb);
   ```

   Dispatch every scene ID; fail on an unknown one. Write all top-down RGB24 pixels in display-encoded Rec. 709. `frame` is local at 30 fps; `total` follows fitted speech. Support independent frames and preview sizes. Implement planned blocking, camera, lights, transitions, HUD, titles and captions **inside the film**. Each `Cue` has `frame`, `length`, `type`, `actor` (`-` if absent), `value` (UTF-8 text or JSON) and `active(frame)`. Use fitted events for action, `mouth` (Rhubarb shapes, dialogue only; otherwise closed), `caption` and `highlight` for synchronized text. Use the approved series fonts or a local type solution covering the episode language.

   In Studio, put reusable animation, effect and transition implementations in `cpp3d/actions/<cue>.hpp`, named for the exact event type, effect, transition or exit in the plan. Include each directly in `film.hpp`, e.g. `#include "actions/jump.hpp"`, and call it on the matching cue. Keep story text and shot-specific logic in `film.hpp`. Only matching direct includes are tracked for rehearsal and collected on acceptance. Keep the applicable license with adapted code.
3. Prove the hardest beat with `npm run session -- preview-3d <sceneId> [startFrame]` before recording. Inspect `sessions/episode-N/cpp3d/preview-<sceneId>.mp4` in motion and extract a still for each new asset. This silent rehearsal covers up to 90 frames from the specified frame (default 0) using planned events, not recorded speech. Inspect contacts, performance, camera and safe areas. Resolve material problems together. Register approved assets with `npm run session -- finish-character` and `npm run session -- finish-environment`. `npm run session -- video` must pass before spending. Changes to the source, recipe, executable or plan require a new rehearsal.
4. Return to `/video` step 3. `npm run produce` fits cached ElevenLabs and Rhubarb cues, mixes stereo and runs upstream `scripts/print_film.py` with the generated `cpp3d/cut.json` in the episode directory. Preserve `.film-cache`, sources and takes. Only the shared production command may print the full episode, including an approved retry.

## Review

Use the exact delivered MP4 and `filmmaking.md` **Independent review and release**. Record reviewer, file, coverage, gaps and verdicts. Independent GPT-6.3-Astra with Video Tool (`get_metadata`, `video_view`) must see and hear the export for an independent KEEP. Without that access, report the missing review explicitly; neither local checks nor Gemini substitute for it. Never treat a review verdict as permission to spend credits or rerender. For a cover use `npm run cover -- N --scene <sceneId>` to extract the middle frame of a suitable printed shot.
