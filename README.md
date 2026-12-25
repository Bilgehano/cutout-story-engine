# Cutout Story Engine

[![test](https://github.com/Bilgehano/cutout-story-engine/actions/workflows/test.yml/badge.svg)](https://github.com/Bilgehano/cutout-story-engine/actions/workflows/test.yml)
![version](https://img.shields.io/badge/version-1.17.0-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![Remotion](https://img.shields.io/badge/Remotion-4-0B84F3)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)

**An AI agent skill that turns a one-line premise into a finished, vertical (9:16) animated episode** for TikTok, Reels and Shorts.

Characters are drawn in code as SVG cut-out puppets, with either SVG sets or animated C++ backgrounds. [Remotion](https://www.remotion.dev) composites the episode, [ElevenLabs](https://elevenlabs.io) provides voices and [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) drives mouths. The agent plans the episode second by second, builds the cast, records the voices and renders a 1080×1920 MP4.

It installs into your AI agent (Claude Code, GitHub Copilot, Codex, Gemini CLI, Cursor and others) instead of being cloned as a project. Your series lives in your own folder and never touches this repository.

## Highlights

- **Six shared workflows**: `setup` → optional `research` → `create` → `video` → `review` → `results`.
- **Schema-validated plans**: every episode is a locked JSON plan, checked against a JSON Schema (Ajv) and a linter for pacing (words per second, speech coverage, silent shots, missing music) before any credits are spent.
- **Automatic direction**: transitions, camera moves, cut sounds and text-pop sounds are added to every plan, so a watchable episode never depends on the planner remembering the basics.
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
    F --> G[Remotion render<br/>1080x1920 MP4]
    G --> H[review<br/>QA + story bible]
    H -->|continuity| B
```

## Tech stack

| Area | Tools |
| --- | --- |
| Rendering | Remotion 4, React 19, SVG, optional C++20 backgrounds |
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

From then on `git pull` in the clone updates the skill, and the engine in each series folder follows on its next workflow.

## Requirements

- Node.js 18+, plus `ffmpeg` and `ffprobe` on your `PATH`
- An ElevenLabs account and API key with a tag-capable speech model (Eleven v4 or v3), and the [ElevenLabs MCP server](https://elevenlabs.io/docs/eleven-api/resources/mcp-server) connected in your agent (setup walks you through it)
- Rhubarb Lip Sync is downloaded automatically during setup
- Optional: Python 3.10+ with `venv` and `pip` for local [Agent Reach](https://github.com/Panniantong/Agent-Reach). No social account or Agent Reach Cloud subscription is required.

## Usage

Open your agent in an **empty folder** for your account format or series, then:

1. **setup**: installs the engine, Rhubarb and local Agent Reach, verifies ElevenLabs, picks a storyteller voice and creates `story-bible.json`. It offers vidIQ separately.
2. **research** (optional): explores your topic and presents three original ideas. It keeps dated pitches and their sources in `research/ideas-YYYY-MM-DD.md` and supported format patterns in `research/formats.md`.
3. **create**: start with a sentence. Choose a complete story (recommended) or continuing episodes, in either 2D comic or hybrid 3D. Attach a style reference or put images in `refs/` to skip the style question. A broad theme gets three choices; a selected idea, specific premise or planned episode goes straight to writing. The agent saves the look in `series.json` and proposes a scene-by-scene script before generating media.
4. **video**: checks new puppets and sets using stills, records audio and renders once to `out/episode-<n>/episode_<n>.mp4`. Standalone covers omit episode numbers.
5. **review**: inspects the existing MP4, sheet and local audit. Small differences are notes. Serious issues are flagged for your decision. After acceptance the agent records continuity and writes the share kit.
6. **results**: after posting, send the TikTok Studio and Instagram insights (screenshots are fine). It compares episodes per platform against your own median and comparable genre videos you pick, reads the retention curve, and writes up to three fixes that the next **create** applies automatically.

### Hybrid 3D

Ask for **hybrid 3D** and describe the look, attach a reference or choose a number from the [630-style viewer](https://cpp-3d-styles.petergostev.chatgpt.site/). For example: “A standalone story in a rainy station, style #503.” The agent uses the selected recipe and C++ study to build original sets, not to replay a demo or convert the characters to meshes. Live SVG actors, timed props, lip sync, captions and audio stay in Remotion.

Only the first 3D choice downloads the search index and recipes from [petergpt/cpp-3d-styles](https://github.com/petergpt/cpp-3d-styles/tree/21d98c164488e72c8a36d21b4824247d39ea9118) using Git sparse checkout. Only selected source groups are fetched; no sample film pack. Search needs Python 3.9+. The compiler setup uses `clang++`, `g++` or `zig`, installing Zig with Python/pip under `~/.cutout-story-engine` if missing. FFmpeg needs `libx264`. Ordinary setup and existing `cel` and `lowpoly` projects stay SVG-only.

The [hybrid workflow](skills/cutout-story-engine/references/hybrid-3d.md) saves `look: "cpp3d"` and numeric `cppStyle` in `series.json`. Project `cpp3d/` holds the selected recipe, MIT notice and editable C++ sets. Keep the upstream notice with adaptations. `public/cpp3d/` caches silent three-second loops by source, palette, lighting and style. Missing loops stop production before paid speech. Changing a shot's dialogue does not rebuild the backdrop.

### Story research and upgrades

On new installs and upgrades, **setup** runs `node scripts/setup-research.mjs` in your project. It installs a pinned Agent Reach CLI in `~/.cutout-story-engine/agent-reach` and checks the commands locally. It does not change global Python packages, register another agent skill or sign in to a browser. If you already have an older project, update the skill and run **setup** again, or run that command after engine sync. Normal sync never installs Python packages.

For a new topic, the agent first considers your references and recent notes. Where useful it sends a generic topic to YouTube and public web search for Reddit and can read a YouTube caption excerpt. Ask for **offline ideas** to skip external searches. If Python or the sources are unavailable, you still get original ideas, not claims of a verified trend. Only **research** can spend vidIQ credits, after you approve the budget.

### Revisions and optional analysis

Ask for a review without starting another render. After an existing or failed render, `npm run produce` stops before spending credits. Only after explicit approval for one retry use `npm run produce -- --approve-rerender`. This uses cached audio only; add `--approve-audio` only with separate permission for new ElevenLabs charges. `--no-render` prepares media before a first render and can cost credits; it is not a review command.

Gemini is off by default, even with a key. Only for a requested external review, set `GEMINI_API_KEY` locally and run `npm run listen -- --gemini` (audio and timeline), `npm run watch -- <file> --gemini` (video and sound) or `npm run benchmark -- <files> --gemini` (all inputs). These send media to Google, with one request per file and a 30-second request timeout. Local review needs none of them.

## Updating

Update the skill the way you installed it: `/plugin marketplace update cutout-story-engine` for Claude Code, or `git pull` in the clone for the local Copilot marketplace or linked skill. Start a new session to pick up changes. Before every workflow the skill checks the engine in your series folder and, if this version's engine differs, refreshes the engine files (backing up anything it replaces to `.engine-backup/`). It never touches `story-bible.json`, `sessions/`, `research/`, `.env`, your characters and sets, audio caches or renders.

Coming from the old template repository (pipeline under `.github/skills/cutout-animator/`)? Install the skill and run setup in that folder; it upgrades in place.

## Project structure

```
.claude-plugin/              Plugin and marketplace manifests
commands/                    Plugin command wrappers for the shared workflows
skills/cutout-story-engine/
├── SKILL.md                 Entry point the agent reads
├── workflows/               The six step-by-step workflows
├── references/              Storytelling, characters, environments, animation, sound
├── scripts/init.mjs         Installs or upgrades the engine in a series folder
└── assets/
    ├── engine/              Remotion project: components, plan schema, pipeline scripts, tests
    └── mcp/                 MCP configs for Copilot, Claude Code, VS Code and Antigravity
```

| In this repository (the skill) | In your series folder |
| --- | --- |
| `SKILL.md`, workflows, art/sound/animation references | `story-bible.json`, `research/`, `sessions/episode-N/` (briefs, scripts) |
| The installer and the Remotion engine (`assets/engine/`) | Your characters and sets (`src/components/...`) |
| | Audio caches, `out/` renders, `.env`, `bin/rhubarb` |

Back up your series folder yourself. Its `.gitignore` keeps your story, characters and sets, secrets, caches and renders out of Git, so nothing of your series ends up in a repository by accident.

## Rules at a glance

No external image or video generators: every character and set is React + SVG. `refs/` images are style references only. Nobody narrates physical actions; sound effects, ambience and animation show them. Only `dialogue` moves mouths; thoughts and narration keep them closed. The full rules are in the engine's `AGENTS.md` and the skill's [`SKILL.md`](skills/cutout-story-engine/SKILL.md).

## Development

```
node skills/cutout-story-engine/scripts/init.mjs --target /tmp/project
cd /tmp/project && npm install && npm run typecheck && npm test
```

The same check runs on every push for Linux, Windows and macOS. See [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

[MIT](LICENSE) © Bilgehan Özenver
