# Cutout Story Engine

[![test](https://github.com/Bilgehano/cutout-story-engine/actions/workflows/test.yml/badge.svg)](https://github.com/Bilgehano/cutout-story-engine/actions/workflows/test.yml)
![version](https://img.shields.io/badge/version-1.18.0-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![Remotion](https://img.shields.io/badge/Remotion-4-0B84F3)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)

**An AI agent skill that turns a one-line premise into a finished, vertical (9:16) animated episode** for TikTok, Reels and Shorts.

Choose 2D SVG puppets in [Remotion](https://www.remotion.dev) or a native 3D film made with [Code to Video (C++)](https://github.com/petergpt/cpp-3d-styles). Both routes use [ElevenLabs](https://elevenlabs.io) for voices and [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) for dialogue. The agent plans the episode second by second, builds the cast, records the voices and renders a 1080×1920 MP4.

It installs into your AI agent (Claude Code, GitHub Copilot, Codex, Gemini CLI, Cursor and others) instead of being cloned as a project. Your series lives in your own folder and never touches this repository.

## Highlights

- **Six shared workflows**: `setup` → optional `research` → `create` → `video` → `review` → `results`.
- **Schema-validated plans**: every episode is a locked JSON plan, checked against a JSON Schema (Ajv) and a linter for pacing (words per second, speech coverage, silent shots, missing music) before any credits are spent.
- **Direction**: new plans use `direction: "authored"` to preserve planned cuts, pauses and sound cues. Legacy SVG plans retain automatic direction. In 3D the agent directs each shot in C++. Runtime follows the story unless `series.json` sets `maxRuntimeSec`.
- **Deterministic, cached media pipeline**: speech, sound effects, ambience and music are cached by SHA-256, so re-renders and tempo changes cost no credits.
- **Broadcast-style audio**: every clip is levelled to a target loudness (LUFS), music is ducked under speech, and the episode is normalised to −14 LUFS.
- **Speech-fitted timing**: scene timing follows the recorded voice lines; lip sync runs only on dialogue, never on narration or thoughts.
- **Any language**: spoken lines follow the episode language; non-English episodes use Rhubarb's phonetic recognizer.
- **Cross-platform CI**: every push installs the engine into a fresh project and runs typecheck, tests and a Remotion composition check on Linux, Windows and macOS.

## How it works

```mermaid
flowchart LR
    A[Premise] --> B[create<br/>scene-by-scene plan]
    B --> C{Schema check<br/>+ pacing lint}
    C -->|locked| D[direct<br/>transitions, camera, SFX]
    D --> E[ElevenLabs<br/>voices, SFX, music<br/>cached by SHA-256]
    E --> F[ffmpeg + Rhubarb<br/>loudness, lip sync]
    F --> G[Remotion or Code to Video C++<br/>1080x1920 MP4]
    G --> H[review<br/>QA + story bible]
    H -->|continuity| B
```

## Tech stack

| Area | Tools |
| --- | --- |
| Rendering | 2D: Remotion 4, React 19, SVG. 3D: Code to Video, C++20, FFmpeg |
| Language | TypeScript, Node.js (ES modules) |
| Audio | ElevenLabs (TTS, SFX, music) via MCP, ffmpeg, Rhubarb Lip Sync |
| Validation | JSON Schema (Ajv), custom pacing linter |
| Testing / CI | `node --test`, `tsc --noEmit`, GitHub Actions matrix (Linux, Windows, macOS) |
| Distribution | GitHub Copilot CLI and Claude Code plugin marketplaces, standard `SKILL.md` Agent Skill |

## Install

### GitHub Copilot (including GPT-6.3 Astra)

Astra is a model in Copilot, not a separate skill install. Pick **one** of these options:

- **Copilot CLI, multiple projects:** register the local clone as a marketplace. From the clone root, run:

  ```powershell
  copilot plugin marketplace add "$PWD"
  copilot plugin install cutout-story-engine@cutout-story-engine
  ```

- **One project in Copilot or VS Code:** link the whole skill folder, not just `SKILL.md`. For example, in PowerShell from the series folder, with the clone alongside it:

  ```powershell
  $skill = Resolve-Path '..\cutout-story-engine\skills\cutout-story-engine'
  New-Item -ItemType Directory -Force -Path '.github\skills' | Out-Null
  New-Item -ItemType Junction -Path '.github\skills\cutout-story-engine' -Target $skill.Path
  ```

Open a new session in the series folder. In the CLI, `copilot skill list` should show `cutout-story-engine`. Ask **"Use cutout-story-engine to run setup"** or name any workflow in plain language. No Claude slash commands are required.

During [setup](skills/cutout-story-engine/workflows/setup.md), Copilot app/CLI uses `.mcp.json` or `.github/mcp.json` (`mcpServers`); Copilot in VS Code uses `.vscode/mcp.json` (`servers`). Approve ElevenLabs and sign in in your client. Setup requires a live read-only voice lookup, not just an API key.

### Claude Code (plugin)

```
/plugin marketplace add Bilgehano/cutout-story-engine
/plugin install cutout-story-engine@cutout-story-engine
```

This adds the skill and six commands: `/cutout-story-engine:setup`, `:research`, `:create`, `:video`, `:review`, `:results`.

### Any agent that supports Agent Skills

The skill is the folder [`skills/cutout-story-engine`](skills/cutout-story-engine), a standard `SKILL.md` skill with its scripts and engine files inside. Copy it into your agent's skills folder:

```
git clone --depth 1 https://github.com/Bilgehano/cutout-story-engine.git
cp -r cutout-story-engine/skills/cutout-story-engine <skills folder>/
```

For example `~/.claude/skills/` (Claude Code without the plugin), or `.github/skills/` inside a project for GitHub Copilot. Other agents (OpenAI Codex, Gemini CLI, Google Antigravity, Cursor and others) each document their own skills folder. Then ask the agent to "run the cutout-story-engine setup".

To update with `git pull` instead of copying again, keep the clone and link the skill folder to it:

```
# macOS / Linux
ln -s "$PWD/cutout-story-engine/skills/cutout-story-engine" ~/.claude/skills/cutout-story-engine
```
```powershell
# Windows (a junction needs no admin rights)
New-Item -ItemType Junction -Path "$HOME\.claude\skills\cutout-story-engine" -Target "$PWD\cutout-story-engine\skills\cutout-story-engine"
```

From then on `git pull` in the clone updates the skill, and the shared engine follows on its next workflow.

## Requirements

- Node.js 18+, plus `ffmpeg` and `ffprobe` on your `PATH`
- An ElevenLabs account and API key with a tag-capable speech model (Eleven v4 or v3), and the [ElevenLabs MCP server](https://elevenlabs.io/docs/eleven-api/resources/mcp-server) connected in your agent (setup walks you through it)
- Rhubarb Lip Sync is downloaded automatically during setup
- Optional: Python 3.10+ with `venv` and `pip` for local [Agent Reach](https://github.com/Panniantong/Agent-Reach). No social account or Agent Reach Cloud subscription is required.

## Usage

Open your agent in a workspace outside the skill checkout. Use the same workspace for all your series and standalone films.

1. **setup**: creates `Studio/`, installs the shared engine, Rhubarb and local Agent Reach, verifies ElevenLabs and sets the default storyteller. It offers vidIQ separately.
2. **research** (optional): explores your topic and presents three original ideas. It keeps dated pitches and their sources in `research/ideas-YYYY-MM-DD.md` and supported format patterns in `research/formats.md`.
3. **create**: give a premise such as “a creepy elevator”. The agent uses the Library to write one complete, untimed screenplay before offering visual styles. Pick a direction, describe your own or let the agent choose. Existing series keep their look. New authored plans store each `screenplay` passage and its ordered `shots` in `plan.json`. Lock checks coverage and order; the agent checks whether the staged actions actually tell the same story. The final shooting script still comes before any media.
4. **video**: checks SVG artwork using stills or rehearses a short C++ shot, records audio and renders once. The delivery folders receive only the MP4 and its PNG cover. Standalone covers omit episode numbers.
5. **review**: follows the render automatically and inspects the existing MP4, sheet and local audit. Small differences are notes. Serious issues are flagged for your decision. Only after you accept the export does the agent record continuity, collect reusable assets, archive the screenplay locally under `Studio/.engine/Library/Scripts/` and prepare the share kit and results template. Scripts stay out of the shared asset catalogue.
6. **results**: after posting, send the TikTok Studio and Instagram insights (screenshots are fine). It compares episodes per platform against your own median and comparable genre videos you pick, reads the retention curve, and writes up to three fixes that the next **create** applies automatically.

The agent asks for the next decision at each handoff, including separate permission for paid audio and retries. Say “what's next?” to resume a project. After script lock, `npm run session -- status` in the project's `.work` reports `next` based on the current export and saved files. It never grants approval or posts a video.

### Build your 2D and 3D style library

Ask for horror animation references, send a public link or supply a clip for local analysis. Research is free by default. With an approved vidIQ budget, the agent can compare 2D and 3D examples, separating written breakdowns from actual frame measurements. [The style workflow](skills/cutout-story-engine/references/styles.md) keeps research separate from searchable recipes. A 3D recipe points to a native C++ study. The agent applies the chosen direction to the script and checks it during production. Nothing uploads to GitHub automatically.

### Native 3D

Ask for **3D** and describe the look, attach a reference or choose a number from the [630-style viewer](https://cpp-3d-styles.petergostev.chatgpt.site/). For example: “A standalone 3D story in a rainy station, style #503.” The agent follows Code to Video for the entire picture: original characters, sets, acting, lights, camera, transitions and text. No SVG actors or Remotion pass.

The [3D workflow](skills/cutout-story-engine/references/cpp3d.md) installs the [pinned skill](https://github.com/petergpt/cpp-3d-styles/tree/21d98c164488e72c8a36d21b4824247d39ea9118/skills/code-to-video-cpp), guides, scripts and catalogue on demand using Git sparse checkout. Only selected source groups are fetched, not the film collection. Keep `cpp3d/LICENSE` with adaptations. Requires Python 3.11+, FFmpeg with libx264, AAC and analysis filters, ffprobe and a C++20 compiler. Setup uses `clang++`, `g++` or `zig`, installing Zig under `~/.cutout-story-engine` with pip if missing. Existing `cel` and `lowpoly` projects need no C++ tools.

`series.json` stores `look: "cpp3d"` and numeric `cppStyle`. The agent rehearses motion before recording. `npm run produce` passes fitted cues and a stereo mix to the native film and the upstream `print_film.py` shot printer. Unchanged shots are cached. The printer checks the exact encode; independent film approval additionally requires GPT-6.3-Astra with Video Tool. If unavailable, the agent reports that review as outstanding.

### Story research and upgrades

On new installs and upgrades, **setup** runs `node scripts/setup-research.mjs` in your project. It installs a pinned Agent Reach CLI in `~/.cutout-story-engine/agent-reach` and checks the commands locally. It does not change global Python packages, register another agent skill or sign in to a browser. If you already have an older project, update the skill and run **setup** again, or run that command after engine sync. Normal sync never installs Python packages.

For a new topic, the agent first considers your references and recent notes. Where useful it sends a generic topic to YouTube and public web search for Reddit and can read a YouTube caption excerpt. Ask for **offline ideas** to skip external searches. If Python or the sources are unavailable, you still get original ideas, not claims of a verified trend. Only **research** can spend vidIQ credits, after you approve the budget.

[Hook Writer](skills/cutout-story-engine/references/hook-writer.md) compares five ways into the same story for every new opening. For a text-only comparison, try **"Give me two English hooks for a teen Short about a solo singer winning best duet. Keep the ending: a friend was singing through a vent."** You get two opening shots, titles and lines, the next beat and a recommendation without starting an episode.

### Revisions and optional analysis

Ask for a review without starting another render. After an existing or failed render, `npm run produce` stops before spending credits. Only after explicit approval for one retry use `npm run produce -- --approve-rerender`. This uses cached audio only; add `--approve-audio` only with separate permission for new ElevenLabs charges. `--no-render` prepares media before a first render and can cost credits; it is not a review command.

Gemini is off by default, even with a key. Only for a requested external review, set `GEMINI_API_KEY` locally and run `npm run listen -- --gemini` (audio and timeline), `npm run watch -- <file> --gemini` (video and sound) or `npm run benchmark -- <files> --gemini` (all inputs). These send media to Google, with one request per file and a 30-second request timeout. Local review needs none of them.

## Updating

Update the skill the way you installed it: `/plugin marketplace update cutout-story-engine` for Claude Code, or `git pull` in the clone for the local Copilot marketplace or linked skill. Start a new session to pick up changes. Workflows refresh the shared engine and project templates, backing up replaced files to `.engine-backup/`. Existing single-folder projects upgrade in place. For Studio v1, close active renders, back up Studio and run `node "<skill>/scripts/studio.mjs" migrate` from its parent. This moves projects and the library into `.engine` and copies the current videos and covers out without rendering again.

Coming from the old template repository (pipeline under `.github/skills/cutout-animator/`)? Install the skill and run setup in that folder; it upgrades in place.

## Project structure

```text
Studio/
  2D-Series/NightShift/
    episode-1.mp4
    episode-1-cover.png
  2D-Standalone/
    TheSpareKey.mp4
    TheSpareKey-cover.png
  3D/
    Series/Orbit/                  # same numbering as 2D series
    Standalone/                    # named MP4 and cover pairs
  .engine/                         # private, ignored by Git
    Library/                       # assets, research and scripts
    projects/<section>/<name>/     # sources, sessions, QA and original renders
```

The project names above are examples. Run episode commands in the private project's `.work/` directory. Its sibling `Episodes/episode-N/plan.json` holds the script. `Renders/` keeps the originals and previous versions. Run `node "<skill>/scripts/studio.mjs" export <section> <name>` to restore missing delivery copies without rendering. Move aside any edited copy first. Back up the **whole Studio**, including hidden files, preserving directory links. Do not commit the Studio to Git.

**Library:** `npm run session -- accept` checks the reviewed export before indexing the models, effects, transitions, animation and sound used in it. Matching sound effects can be reused without a new request. Browse with `npm run library -- list`, inspect a selection with `npm run library -- get <id>` and import inspected source with `npm run library -- use <id>`. Project files are never overwritten. An existing private repository can optionally supply a read-only catalogue; [Studio instructions](skills/cutout-story-engine/references/studio.md) cover connection. Setup neither creates a repository nor uploads your work.

### Skill checkout

```
.claude-plugin/              Plugin and marketplace manifests
commands/                    Plugin command wrappers for the shared workflows
skills/cutout-story-engine/
├── SKILL.md                 Entry point the agent reads
├── workflows/               The six step-by-step workflows
├── references/              Storytelling, characters, environments, animation, sound
├── scripts/                 Studio manager and engine installer
└── assets/
    ├── engine/              SVG and C++ production, plan schema, pipeline scripts, tests
    └── mcp/                 MCP configs for Copilot, Claude Code, VS Code and Antigravity
```

## Rules at a glance

No external image or video generators: every character and set is drawn in code. `refs/` images are style references only. Nobody narrates physical actions; sound effects, ambience and animation show them. Only `dialogue` moves mouths; thoughts and narration keep them closed. The full rules are in the engine's `AGENTS.md` and the skill's [`SKILL.md`](skills/cutout-story-engine/SKILL.md).

## Development

```
node skills/cutout-story-engine/scripts/init.mjs --target /tmp/project
cd /tmp/project && npm install && npm run typecheck && npm test
```

The same check runs on every push for Linux, Windows and macOS. See [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

[MIT](LICENSE) © Bilgehan Özenver
